import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import multer from 'multer';

export function getUploadsDir(): string {
  const defaultDir = process.env.VERCEL ? '/tmp/uploads' : path.resolve(__dirname, '../../uploads');
  const dir = process.env.UPLOADS_DIR || defaultDir;
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return dir;
}

export const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = ['.jpg', '.jpeg', '.png', '.webp', '.pdf'];
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowed.includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error('Format file harus JPG, PNG, WEBP, atau PDF.'));
    }
  },
});

let bucketEnsured = false;

async function ensureSupabaseBucket(supabaseUrl: string, serviceKey: string, bucket: string): Promise<void> {
  if (bucketEnsured) return;
  try {
    await fetch(`${supabaseUrl}/storage/v1/bucket`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${serviceKey}`,
        apikey: serviceKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ id: bucket, name: bucket, public: true }),
    });
  } catch {
    // bucket may already exist
  }
  bucketEnsured = true;
}

export async function saveUploadedFile(file?: Express.Multer.File): Promise<string> {
  if (!file) return '';
  const ext = path.extname(file.originalname).toLowerCase() || '.jpg';
  const safeName = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`;

  const supabaseUrl = process.env.SUPABASE_URL?.replace(/\/+$/, '');
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (supabaseUrl && serviceKey) {
    const bucket = process.env.SUPABASE_STORAGE_BUCKET || 'simrt-uploads';
    await ensureSupabaseBucket(supabaseUrl, serviceKey, bucket);

    const res = await fetch(`${supabaseUrl}/storage/v1/object/${bucket}/${safeName}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${serviceKey}`,
        apikey: serviceKey,
        'Content-Type': file.mimetype || 'application/octet-stream',
        'x-upsert': 'true',
      },
      body: new Uint8Array(file.buffer),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Gagal mengunggah file ke Supabase Storage: ${errText}`);
    }
    return `${supabaseUrl}/storage/v1/object/public/${bucket}/${safeName}`;
  }

  const dir = getUploadsDir();
  fs.writeFileSync(path.join(dir, safeName), file.buffer);
  return `/uploads/${safeName}`;
}
