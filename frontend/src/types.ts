export type UserRole = 'WARGA' | 'SEKRETARIS' | 'KETUA_RT' | 'BENDAHARA' | 'RW';
export type ApprovalStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface User {
  id: number;
  warga_id: number | null;
  kk_id: number | null;
  nik: string | null;
  no_wa: string | null;
  nama: string;
  role: UserRole;
  foto_url?: string;
  approval_status?: ApprovalStatus;
}

export interface RtSettings {
  id: number;
  nama_rt: string;
  rt_nomor: string;
  rw_nomor: string;
  kelurahan: string;
  kecamatan: string;
  kota: string;
  alamat_sekretariat: string;
  ketua_nama: string;
  sekretaris_nama: string;
  bendahara_nama: string;
  iuran_kas_rt: number;
  iuran_sampah: number;
  iuran_keamanan: number;
  wa_webhook_url: string;
}

export interface EmergencyAlert {
  id: number;
  nama_pelapor: string;
  kategori: string;
  judul: string;
  deskripsi: string;
  lokasi: string;
  status: string;
  created_at: string;
}
