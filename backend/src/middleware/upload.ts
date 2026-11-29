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

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, getUploadsDir());
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase() || '.jpg';
    const safeName = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`;
    cb(null, safeName);
  },
});

export const upload = multer({
  storage,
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
