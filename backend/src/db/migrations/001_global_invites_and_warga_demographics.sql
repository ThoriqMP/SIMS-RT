-- 1. Tabel tracking Global Multi-Use JWT Invitation
CREATE TABLE registration_invites (
  id INT AUTO_INCREMENT PRIMARY KEY,
  jti VARCHAR(36) NOT NULL UNIQUE,
  short_code VARCHAR(16) NULL UNIQUE,
  signed_jwt TEXT NULL,
  label VARCHAR(100) NULL,
  created_by INT NOT NULL,
  max_uses INT NULL, -- NULL = tidak terbatas selama belum expired/revoked
  used_count INT NOT NULL DEFAULT 0,
  expires_at DATETIME NOT NULL,
  revoked_at DATETIME NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (created_by) REFERENCES users(id)
);

-- 2. Penambahan 4 atribut demografis pada tabel warga
ALTER TABLE warga
  ADD COLUMN tanggal_lahir DATE NULL AFTER nama_lengkap,
  ADD COLUMN jenis_kelamin ENUM('L', 'P') NULL AFTER tanggal_lahir,
  ADD COLUMN pekerjaan VARCHAR(100) NULL AFTER jenis_kelamin,
  ADD COLUMN status_nikah ENUM('BELUM_KAWIN', 'KAWIN', 'CERAI_HIDUP', 'CERAI_MATI') NULL AFTER pekerjaan;
