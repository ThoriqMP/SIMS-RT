import fs from 'fs';
import path from 'path';
import { DatabaseSync } from 'node:sqlite';
import { Pool, PoolClient, types } from 'pg';
import { RtSettings } from '../types';

// Ensure PostgreSQL COUNT(*) / SUM(...) bigint & numeric return JS numbers
types.setTypeParser(20, (val) => parseInt(val, 10));
types.setTypeParser(1700, (val) => parseFloat(val));

export interface RunResult {
  lastInsertRowid: number;
  changes: number;
}

export interface DbClient {
  dialect: 'postgres' | 'sqlite';
  get<T = Record<string, any>>(sql: string, ...params: any[]): Promise<T | undefined>;
  all<T = Record<string, any>>(sql: string, ...params: any[]): Promise<T[]>;
  run(sql: string, ...params: any[]): Promise<RunResult>;
  exec(sql: string): Promise<void>;
  transaction<T>(fn: (tx: DbClient) => Promise<T>): Promise<T>;
}

function convertPlaceholders(sql: string): string {
  let idx = 0;
  let inSingleQuote = false;
  let out = '';
  for (let i = 0; i < sql.length; i++) {
    const ch = sql[i];
    if (ch === "'" && sql[i - 1] !== '\\') {
      inSingleQuote = !inSingleQuote;
      out += ch;
    } else if (ch === '?' && !inSingleQuote) {
      idx++;
      out += `$${idx}`;
    } else {
      out += ch;
    }
  }
  return out;
}

function appendReturningId(sql: string): string {
  const trimmed = sql.trim().replace(/;+$/, '');
  if (/^insert\s+/i.test(trimmed) && !/\breturning\b/i.test(trimmed)) {
    return `${trimmed} RETURNING id`;
  }
  return trimmed;
}

class PgClientWrapper implements DbClient {
  dialect: 'postgres' = 'postgres';
  constructor(private executor: Pool | PoolClient, private pool?: Pool) {}

  async get<T = Record<string, any>>(sql: string, ...params: any[]): Promise<T | undefined> {
    const res = await this.executor.query(convertPlaceholders(sql), params);
    return res.rows[0] as T | undefined;
  }

  async all<T = Record<string, any>>(sql: string, ...params: any[]): Promise<T[]> {
    const res = await this.executor.query(convertPlaceholders(sql), params);
    return res.rows as T[];
  }

  async run(sql: string, ...params: any[]): Promise<RunResult> {
    const prepared = appendReturningId(convertPlaceholders(sql));
    const res = await this.executor.query(prepared, params);
    const id = res.rows[0]?.id !== undefined ? Number(res.rows[0].id) : 0;
    return { lastInsertRowid: id, changes: res.rowCount ?? 0 };
  }

  async exec(sql: string): Promise<void> {
    await this.executor.query(sql);
  }

  async transaction<T>(fn: (tx: DbClient) => Promise<T>): Promise<T> {
    if (!this.pool) {
      return fn(this);
    }
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const txClient = new PgClientWrapper(client);
      const result = await fn(txClient);
      await client.query('COMMIT');
      return result;
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }
}

class SqliteClientWrapper implements DbClient {
  dialect: 'sqlite' = 'sqlite';
  constructor(private raw: DatabaseSync) {}

  async get<T = Record<string, any>>(sql: string, ...params: any[]): Promise<T | undefined> {
    return this.raw.prepare(sql).get(...params) as T | undefined;
  }

  async all<T = Record<string, any>>(sql: string, ...params: any[]): Promise<T[]> {
    return this.raw.prepare(sql).all(...params) as T[];
  }

  async run(sql: string, ...params: any[]): Promise<RunResult> {
    const info = this.raw.prepare(sql).run(...params);
    return {
      lastInsertRowid: Number(info.lastInsertRowid || 0),
      changes: Number(info.changes || 0),
    };
  }

  async exec(sql: string): Promise<void> {
    this.raw.exec(sql);
  }

  async transaction<T>(fn: (tx: DbClient) => Promise<T>): Promise<T> {
    this.raw.exec('BEGIN TRANSACTION');
    try {
      const result = await fn(this);
      this.raw.exec('COMMIT');
      return result;
    } catch (err) {
      this.raw.exec('ROLLBACK');
      throw err;
    }
  }
}

let pgPool: Pool | null = null;
let sqliteInstance: DatabaseSync | null = null;
let clientInstance: DbClient | null = null;

export function getPostgresUrl(): string | undefined {
  const raw = process.env.DATABASE_URL || process.env.POSTGRES_URL || process.env.POSTGRES_PRISMA_URL || '';
  const cleaned = raw.trim().replace(/^['"]|['"]$/g, '');
  return cleaned || undefined;
}

function safeDecode(val: string): string {
  try {
    return decodeURIComponent(val);
  } catch {
    return val;
  }
}

function buildPgPoolConfig(pgUrl: string) {
  const schemeMatch = pgUrl.match(/^postgres(?:ql)?:\/\/(.+)$/i);
  if (!schemeMatch) {
    return { connectionString: pgUrl, ssl: { rejectUnauthorized: false }, max: 5 };
  }

  const rest = schemeMatch[1];
  const lastAt = rest.lastIndexOf('@');
  if (lastAt === -1) {
    throw new Error('Format DATABASE_URL tidak valid: user/password dan host tidak ditemukan.');
  }

  const authPart = rest.slice(0, lastAt);
  const hostDbPart = rest.slice(lastAt + 1);

  const firstColon = authPart.indexOf(':');
  const user = firstColon >= 0 ? safeDecode(authPart.slice(0, firstColon)) : safeDecode(authPart);
  let password = firstColon >= 0 ? safeDecode(authPart.slice(firstColon + 1)) : '';

  if (!password) {
    password = (process.env.POSTGRES_PASSWORD || process.env.DATABASE_PASSWORD || '').trim();
  }

  if (!password || password === '[YOUR-PASSWORD]' || password === 'YOUR-PASSWORD') {
    throw new Error(
      'Password database pada DATABASE_URL di Vercel belum diisi atau masih berisi [YOUR-PASSWORD]. Periksa Settings -> Environment Variables.'
    );
  }

  const [hostPath] = hostDbPart.split('?');
  const firstSlash = hostPath.indexOf('/');
  const hostPort = firstSlash >= 0 ? hostPath.slice(0, firstSlash) : hostPath;
  const database = firstSlash >= 0 && hostPath.slice(firstSlash + 1) ? hostPath.slice(firstSlash + 1) : 'postgres';

  const portColon = hostPort.lastIndexOf(':');
  const host = portColon >= 0 ? hostPort.slice(0, portColon) : hostPort;
  const port = portColon >= 0 ? Number(hostPort.slice(portColon + 1)) || 5432 : 5432;
  const isLocal = host === 'localhost' || host === '127.0.0.1';

  return {
    host,
    port,
    user,
    password: String(password),
    database,
    ssl: isLocal ? false : { rejectUnauthorized: false },
    max: 5,
  };
}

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

export function getDb(): DbClient {
  if (clientInstance) return clientInstance;

  const pgUrl = getPostgresUrl();
  if (pgUrl) {
    pgPool = new Pool(buildPgPoolConfig(pgUrl));
    clientInstance = new PgClientWrapper(pgPool, pgPool);
    return clientInstance;
  }

  const dbPath = getDbPath();
  if (dbPath !== ':memory:') {
    const dir = path.dirname(dbPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }
  sqliteInstance = new DatabaseSync(dbPath);
  sqliteInstance.exec('PRAGMA foreign_keys = ON;');
  sqliteInstance.exec('PRAGMA journal_mode = WAL;');
  clientInstance = new SqliteClientWrapper(sqliteInstance);
  return clientInstance;
}

export async function closeDb(): Promise<void> {
  if (pgPool) {
    await pgPool.end();
    pgPool = null;
  }
  if (sqliteInstance) {
    sqliteInstance.close();
    sqliteInstance = null;
  }
  clientInstance = null;
}

export async function resetDbInstance(newPath?: string): Promise<DbClient> {
  await closeDb();
  if (newPath) {
    delete process.env.DATABASE_URL;
    delete process.env.POSTGRES_URL;
    delete process.env.POSTGRES_PRISMA_URL;
    process.env.DB_PATH = newPath;
  }
  return getDb();
}

export async function getSettings(): Promise<RtSettings> {
  const db = getDb();
  return (await db.get<RtSettings>('SELECT * FROM rt_settings WHERE id = 1')) as RtSettings;
}

export function nowDateTimeStr(): string {
  return new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 19).replace('T', ' ');
}

export function todayDateStr(): string {
  return new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);
}
