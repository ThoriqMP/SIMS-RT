import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import { createApp } from '../src/app';
import { closeDb, resetDbInstance } from '../src/db/database';

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'simrt-test-'));
const dbFile = path.join(tmpDir, 'test.db');
process.env.DB_PATH = dbFile;
process.env.UPLOADS_DIR = path.join(tmpDir, 'uploads');

let server: http.Server;
let baseUrl = '';

async function req(
  method: string,
  urlPath: string,
  token?: string,
  body?: unknown
): Promise<{ status: number; json: any; buffer: Buffer; contentType: string }> {
  const headers: Record<string, string> = {};
  if (token) headers['Authorization'] = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  const res = await fetch(`${baseUrl}${urlPath}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const contentType = res.headers.get('content-type') || '';
  const buffer = Buffer.from(await res.arrayBuffer());
  let json: any = null;
  if (contentType.includes('application/json')) {
    json = JSON.parse(buffer.toString('utf8'));
  }
  return { status: res.status, json, buffer, contentType };
}

test.before(async () => {
  await resetDbInstance(dbFile);
  const app = createApp();
  await new Promise<void>((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const addr = server.address() as { port: number };
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
});

test.after(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
  await closeDb();
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test('Auth, RBAC, and Privacy NFR', async () => {
  const health = await req('GET', '/api/health');
  assert.equal(health.status, 200);
  assert.equal(health.json.status, 'ok');

  // Invalid login
  const badLogin = await req('POST', '/api/auth/login', undefined, {
    identifier: '081234567804',
    password: 'wrong',
  });
  assert.equal(badLogin.status, 401);

  // Warga login
  const wargaLogin = await req('POST', '/api/auth/login', undefined, {
    identifier: '081234567804',
    password: 'simrt123',
  });
  assert.equal(wargaLogin.status, 200);
  const wargaToken = wargaLogin.json.token;

  // Warga only sees own KK (1 KK)
  const wargaKks = await req('GET', '/api/kependudukan/kk', wargaToken);
  assert.equal(wargaKks.status, 200);
  assert.equal(wargaKks.json.items.length, 1);

  // Warga cannot generate bills (RBAC 403)
  const forbidGen = await req('POST', '/api/keuangan/tagihan/generate', wargaToken, { periode: '2026-12' });
  assert.equal(forbidGen.status, 403);
});

test('Full E-Surat workflow, QR Verification, and PDF generation', async () => {
  const wargaRes = await req('POST', '/api/auth/login', undefined, { identifier: '081234567804', password: 'simrt123' });
  const sekRes = await req('POST', '/api/auth/login', undefined, { identifier: '081234567802', password: 'simrt123' });
  const ketuaRes = await req('POST', '/api/auth/login', undefined, { identifier: '081234567801', password: 'simrt123' });

  const wargaToken = wargaRes.json.token;
  const sekToken = sekRes.json.token;
  const ketuaToken = ketuaRes.json.token;

  // 1. Warga submits surat
  const createSurat = await req('POST', '/api/surat', wargaToken, {
    jenis_surat: 'Keterangan Domisili',
    keperluan: 'Pengajuan paspor imigrasi',
  });
  assert.equal(createSurat.status, 201);
  const suratId = createSurat.json.item.id;
  assert.equal(createSurat.json.item.status, 'Menunggu');

  // 2. Sekretaris verifies and assigns sequential nomor_surat
  const verif = await req('PATCH', `/api/surat/${suratId}/verifikasi`, sekToken, { action: 'verifikasi' });
  assert.equal(verif.status, 200);
  assert.equal(verif.json.item.status, 'Diverifikasi');
  assert.ok(verif.json.item.nomor_surat);

  // 3. Ketua RT approves and embeds qr_token
  const approve = await req('PATCH', `/api/surat/${suratId}/setujui`, ketuaToken, { action: 'setujui' });
  assert.equal(approve.status, 200);
  assert.equal(approve.json.item.status, 'Disetujui');
  const qrToken = approve.json.item.qr_token;
  assert.ok(qrToken);

  // 4. Public QR Verification endpoint (no token required)
  const publicVerify = await req('GET', `/api/verifikasi/${qrToken}`);
  assert.equal(publicVerify.status, 200);
  assert.equal(publicVerify.json.valid, true);
  assert.equal(publicVerify.json.type, 'SURAT');

  // 5. PDF download returns valid PDF bytes
  const pdfRes = await req('GET', `/api/surat/${suratId}/pdf`, wargaToken);
  assert.equal(pdfRes.status, 200);
  assert.ok(pdfRes.contentType.includes('application/pdf'));
  assert.equal(pdfRes.buffer.subarray(0, 4).toString('utf8'), '%PDF');
});

test('Keuangan, Inventaris stock tracking, Panic Button, and Reporting PDF/Excel', async () => {
  const bendaharaToken = (
    await req('POST', '/api/auth/login', undefined, { identifier: '081234567803', password: 'simrt123' })
  ).json.token;
  const sekToken = (
    await req('POST', '/api/auth/login', undefined, { identifier: '081234567802', password: 'simrt123' })
  ).json.token;
  const wargaToken = (
    await req('POST', '/api/auth/login', undefined, { identifier: '081234567804', password: 'simrt123' })
  ).json.token;

  // Keuangan: generate next month bills, pay, verify -> balance increases
  const beforeSum = (await req('GET', '/api/keuangan/summary', wargaToken)).json.saldoAkhir;
  const genRes = await req('POST', '/api/keuangan/tagihan/generate', bendaharaToken, { periode: '2027-01' });
  assert.equal(genRes.status, 201);
  assert.ok(genRes.json.generatedCount >= 1);

  const wargaBills = (await req('GET', '/api/keuangan/tagihan?periode=2027-01', wargaToken)).json.items;
  assert.equal(wargaBills.length, 1);
  const billId = wargaBills[0].id;

  const payRes = await req('POST', `/api/keuangan/tagihan/${billId}/bayar`, wargaToken, {
    metode_bayar: 'Tunai',
    catatan_warga: 'Bayar test',
  });
  assert.equal(payRes.status, 200);
  assert.equal(payRes.json.item.status, 'Menunggu Verifikasi');

  const verifyPay = await req('PATCH', `/api/keuangan/tagihan/${billId}/verifikasi`, bendaharaToken, {
    action: 'lunas',
  });
  assert.equal(verifyPay.status, 200);
  assert.equal(verifyPay.json.item.status, 'Lunas');

  const afterSum = (await req('GET', '/api/keuangan/summary', wargaToken)).json.saldoAkhir;
  assert.equal(afterSum, beforeSum + wargaBills[0].total_tagihan);

  // Inventaris: borrow -> stock decreases -> return -> stock restores
  const invItems = (await req('GET', '/api/inventaris', wargaToken)).json.items;
  const targetInv = invItems.find((i: any) => i.stok_tersedia >= 2);
  const initialStok = targetInv.stok_tersedia;

  const pinjamRes = await req('POST', '/api/inventaris/peminjaman', wargaToken, {
    inventaris_id: targetInv.id,
    jumlah: 1,
    tanggal_pinjam: '2026-11-29',
    tanggal_rencana_kembali: '2026-11-30',
    keperluan: 'Kerja bakti',
  });
  assert.equal(pinjamRes.status, 201);
  const pinjamId = pinjamRes.json.item.id;

  await req('PATCH', `/api/inventaris/peminjaman/${pinjamId}/status`, sekToken, { action: 'setujui' });
  const afterApproveInv = (await req('GET', '/api/inventaris', wargaToken)).json.items.find(
    (i: any) => i.id === targetInv.id
  );
  assert.equal(afterApproveInv.stok_tersedia, initialStok - 1);

  await req('PATCH', `/api/inventaris/peminjaman/${pinjamId}/status`, sekToken, { action: 'kembalikan' });
  const afterReturnInv = (await req('GET', '/api/inventaris', wargaToken)).json.items.find(
    (i: any) => i.id === targetInv.id
  );
  assert.equal(afterReturnInv.stok_tersedia, initialStok);

  // Panic Button
  const panicRes = await req('POST', '/api/pengaduan', wargaToken, {
    kategori: 'Kebakaran',
    judul: 'DARURAT: Korsleting Tiang Listrik',
    lokasi: 'Gang Melati No. 10',
    deskripsi: 'Muncul percikan api di kabel tiang listrik',
    is_darurat: 1,
  });
  assert.equal(panicRes.status, 201);
  const activeAlerts = (await req('GET', '/api/pengaduan/darurat-aktif', sekToken)).json.alerts;
  assert.ok(activeAlerts.some((a: any) => a.id === panicRes.json.item.id));

  // Reports: PDF & Excel endpoints
  const lampidPdf = await req('GET', '/api/laporan/lampid/pdf?periode=tahunan&tahun=2026', sekToken);
  assert.equal(lampidPdf.status, 200);
  assert.equal(lampidPdf.buffer.subarray(0, 4).toString('utf8'), '%PDF');

  const lpjXlsx = await req('GET', '/api/laporan/lpj/excel?periode=tahunan&tahun=2026', bendaharaToken);
  assert.equal(lpjXlsx.status, 200);
  assert.equal(lpjXlsx.buffer.subarray(0, 2).toString('utf8'), 'PK'); // ZIP/XLSX magic bytes
});

test('Public Portal RT endpoint returns safe aggregate data and announcements RBAC', async () => {
  // Accessible without auth token
  const portalRes = await req('GET', '/api/public/portal');
  assert.equal(portalRes.status, 200);
  assert.ok(portalRes.json.settings?.nama_rt);
  assert.ok(portalRes.json.stats?.totalKkAktif > 0);
  assert.ok(Array.isArray(portalRes.json.stats?.monthlyCashflow));
  assert.ok(Array.isArray(portalRes.json.pengumuman));
  assert.ok(portalRes.json.pengumuman.length >= 3);
  assert.equal(portalRes.json.galeri, undefined);
  assert.ok(Array.isArray(portalRes.json.inventaris));

  // Pengurus endpoint returns officer photos
  const pengurusRes = await req('GET', '/api/public/pengurus');
  assert.equal(pengurusRes.status, 200);
  assert.ok(pengurusRes.json.settings?.ketua_foto_url);
  assert.ok(pengurusRes.json.settings?.sekretaris_foto_url);
  assert.ok(pengurusRes.json.settings?.bendahara_foto_url);

  // Public/Guest CAN read Galeri and Pengumuman, but CANNOT create them (401)
  const guestGaleriRead = await req('GET', '/api/galeri');
  assert.equal(guestGaleriRead.status, 200);
  assert.ok(guestGaleriRead.json.items.length >= 4);

  const guestAnnRead = await req('GET', '/api/public/pengumuman');
  assert.equal(guestAnnRead.status, 200);
  assert.ok(guestAnnRead.json.items.length >= 3);

  const guestGaleriWrite = await req('POST', '/api/galeri', undefined, {
    judul: 'Guest Post',
    deskripsi: 'Ditolak',
    tanggal_kegiatan: '2026-12-01',
    foto_url: '/galeri/kerja-bakti.svg',
  });
  assert.equal(guestGaleriWrite.status, 401);

  const guestAnnWrite = await req('POST', '/api/public/pengumuman', undefined, {
    judul: 'Guest Ann',
    isi: 'Ditolak',
    tanggal_kegiatan: '2026-12-01',
  });
  assert.equal(guestAnnWrite.status, 401);

  // Ensure no sensitive NIK or No KK leaks in public payload
  const rawPayload = JSON.stringify(portalRes.json);
  assert.equal(rawPayload.includes('327301'), false);

  // Registered Warga RT 03 CAN post both Pengumuman and Galeri (201)
  const wargaToken = (
    await req('POST', '/api/auth/login', undefined, { identifier: '081234567804', password: 'simrt123' })
  ).json.token;
  const wargaAnnPost = await req('POST', '/api/public/pengumuman', wargaToken, {
    judul: 'Info Kerja Bakti Blok D',
    kategori: 'Agenda Warga',
    isi: 'Besok pagi pukul 07.00 di blok D',
    tanggal_kegiatan: '2026-12-01',
  });
  assert.equal(wargaAnnPost.status, 201);

  const wargaGaleriPost = await req('POST', '/api/galeri', wargaToken, {
    judul: 'Senam Pagi Bersama Warga RT 03',
    kategori: 'Kesehatan & Sosial',
    deskripsi: 'Senam rutin hari Minggu pagi',
    tanggal_kegiatan: '2026-12-07',
    lokasi: 'Lapangan RT 003 Wahana Cikarang',
    foto_url: '/galeri/kerja-bakti.svg',
  });
  assert.equal(wargaGaleriPost.status, 201);

  // External RW account CANNOT post to RT 03 Galeri or Pengumuman (403)
  const rwToken = (
    await req('POST', '/api/auth/login', undefined, { identifier: '081234567809', password: 'simrt123' })
  ).json.token;
  const rwForbidGaleri = await req('POST', '/api/galeri', rwToken, {
    judul: 'Tes RW',
    deskripsi: 'Tidak boleh',
    tanggal_kegiatan: '2026-12-08',
    foto_url: '/galeri/kerja-bakti.svg',
  });
  assert.equal(rwForbidGaleri.status, 403);

  const rwForbidAnn = await req('POST', '/api/public/pengumuman', rwToken, {
    judul: 'Tes RW Ann',
    isi: 'Tidak boleh',
    tanggal_kegiatan: '2026-12-08',
  });
  assert.equal(rwForbidAnn.status, 403);
});

test('User registration requires RT review before login, user management RBAC, and self profile edit', async () => {
  // 1. Warga registers -> stays PENDING (no token returned)
  const regRes = await req('POST', '/api/auth/register', undefined, {
    nama: 'Bambang Baru',
    no_wa: '081299998888',
    nik: '3216000011112222',
    password: 'password123',
  });
  assert.equal(regRes.status, 201);
  assert.equal(regRes.json.pendingReview, true);
  assert.equal(regRes.json.token, undefined);

  // 2. Attempting login before review fails with 403
  const pendingLogin = await req('POST', '/api/auth/login', undefined, {
    identifier: '081299998888',
    password: 'password123',
  });
  assert.equal(pendingLogin.status, 403);

  // 3. Regular WARGA cannot access user management (403)
  const wargaToken = (
    await req('POST', '/api/auth/login', undefined, { identifier: '081234567804', password: 'simrt123' })
  ).json.token;
  const wargaListUsers = await req('GET', '/api/auth/users', wargaToken);
  assert.equal(wargaListUsers.status, 403);

  // 4. Ketua RT lists pending users & approves Bambang Baru
  const ketuaToken = (
    await req('POST', '/api/auth/login', undefined, { identifier: '081234567801', password: 'simrt123' })
  ).json.token;
  const pendingList = await req('GET', '/api/auth/users?status=PENDING', ketuaToken);
  assert.equal(pendingList.status, 200);
  const newUser = pendingList.json.items.find((u: any) => u.no_wa === '081299998888');
  assert.ok(newUser);

  const approveRes = await req('PATCH', `/api/auth/users/${newUser.id}/review`, ketuaToken, {
    action: 'approve',
    review_note: 'Terverifikasi warga Blok D',
  });
  assert.equal(approveRes.status, 200);
  assert.equal(approveRes.json.user.approval_status, 'APPROVED');
  assert.equal(approveRes.json.user.is_active, 1);

  // 5. Now Bambang can log in and update his own profile + password
  const loginRes = await req('POST', '/api/auth/login', undefined, {
    identifier: '081299998888',
    password: 'password123',
  });
  assert.equal(loginRes.status, 200);
  const newUserToken = loginRes.json.token;

  const profileRes = await req('PUT', '/api/auth/profile', newUserToken, {
    nama: 'Bambang Santoso',
    no_wa: '081299998889',
    current_password: 'password123',
    new_password: 'newpass456',
  });
  assert.equal(profileRes.status, 200);
  assert.equal(profileRes.json.user.nama, 'Bambang Santoso');
  assert.equal(profileRes.json.user.no_wa, '081299998889');

  const reloginRes = await req('POST', '/api/auth/login', undefined, {
    identifier: '081299998889',
    password: 'newpass456',
  });
  assert.equal(reloginRes.status, 200);
});
