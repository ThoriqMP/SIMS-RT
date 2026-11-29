import fs from 'fs';
import path from 'path';
import { DatabaseSync } from 'node:sqlite';
import { RtSettings } from '../types';

let dbInstance: DatabaseSync | null = null;

export function getDbPath(): string {
  if (process.env.DB_PATH) {
    return process.env.DB_PATH;
  }
  if (process.env.VERCEL) {
    return '/tmp/simrt.db';
  }
  const dataDir = path.resolve(__dirname, '../../data');
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  return path.join(dataDir, 'simrt.db');
}

export function getDb(): DatabaseSync {
  if (!dbInstance) {
    const dbPath = getDbPath();
    if (dbPath !== ':memory:') {
      const dir = path.dirname(dbPath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
    }
    dbInstance = new DatabaseSync(dbPath);
    dbInstance.exec('PRAGMA foreign_keys = ON;');
    dbInstance.exec('PRAGMA journal_mode = WAL;');
  }
  return dbInstance;
}

export function closeDb(): void {
  if (dbInstance) {
    dbInstance.close();
    dbInstance = null;
  }
}

export function resetDbInstance(newPath?: string): DatabaseSync {
  closeDb();
  if (newPath) {
    process.env.DB_PATH = newPath;
  }
  return getDb();
}

export function getSettings(): RtSettings {
  const db = getDb();
  return db.prepare('SELECT * FROM rt_settings WHERE id = 1').get() as unknown as RtSettings;
}
