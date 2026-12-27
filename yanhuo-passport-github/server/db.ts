import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export const DATA_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.resolve(process.cwd(), 'data');
export const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');
export const DB_PATH = path.join(DATA_DIR, 'yanhuo.db');

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

export const db = new DatabaseSync(DB_PATH);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS passports (
    id TEXT PRIMARY KEY,
    slug TEXT UNIQUE,
    status TEXT NOT NULL DEFAULT 'draft',
    is_demo INTEGER NOT NULL DEFAULT 0,
    seller_name TEXT NOT NULL,
    model_id TEXT NOT NULL,
    storage TEXT NOT NULL,
    color TEXT,
    seller_note TEXT NOT NULL DEFAULT '',
    capture_nonce TEXT NOT NULL,
    analysis_mode TEXT NOT NULL DEFAULT 'pending',
    analysis_summary TEXT,
    analyzed_at TEXT,
    condition_score INTEGER,
    condition_grade TEXT,
    scores_json TEXT,
    checks_json TEXT NOT NULL,
    price_json TEXT,
    limits_json TEXT NOT NULL DEFAULT '[]',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    published_at TEXT,
    seal_id TEXT,
    sealed_at TEXT,
    seal_video_path TEXT,
    seal_video_hash TEXT,
    seal_video_at TEXT,
    seal_poster_path TEXT,
    unboxing_json TEXT,
    unboxed_at TEXT
  );

  CREATE TABLE IF NOT EXISTS captures (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    passport_id TEXT NOT NULL REFERENCES passports(id) ON DELETE CASCADE,
    step_key TEXT NOT NULL,
    clip_path TEXT,
    poster_path TEXT,
    contact_sheet_path TEXT,
    evidence_kind TEXT NOT NULL DEFAULT 'video',
    duration_ms INTEGER,
    quality_json TEXT,
    hash TEXT,
    source TEXT NOT NULL DEFAULT 'camera',
    nonce TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    UNIQUE(passport_id, step_key)
  );

  CREATE TABLE IF NOT EXISTS findings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    passport_id TEXT NOT NULL REFERENCES passports(id) ON DELETE CASCADE,
    step_key TEXT,
    kind TEXT,
    severity TEXT NOT NULL DEFAULT 'info',
    location TEXT NOT NULL DEFAULT '',
    description TEXT NOT NULL,
    confidence REAL,
    source TEXT NOT NULL DEFAULT 'ai',
    evidence_path TEXT,
    evidence_kind TEXT,
    evidence_time_ms INTEGER,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS challenges (
    id TEXT PRIMARY KEY,
    passport_id TEXT NOT NULL REFERENCES passports(id) ON DELETE CASCADE,
    items_json TEXT NOT NULL,
    nonce TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    clip_path TEXT,
    poster_path TEXT,
    evidence_kind TEXT,
    duration_ms INTEGER,
    quality_json TEXT,
    hash TEXT,
    result_json TEXT,
    created_at TEXT NOT NULL,
    submitted_at TEXT,
    reviewed_at TEXT
  );

  CREATE TABLE IF NOT EXISTS events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    passport_id TEXT NOT NULL REFERENCES passports(id) ON DELETE CASCADE,
    type TEXT NOT NULL,
    label TEXT NOT NULL,
    detail_json TEXT,
    created_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_captures_passport ON captures(passport_id);
  CREATE INDEX IF NOT EXISTS idx_findings_passport ON findings(passport_id);
  CREATE INDEX IF NOT EXISTS idx_challenges_passport ON challenges(passport_id);
  CREATE INDEX IF NOT EXISTS idx_events_passport ON events(passport_id);
`);

// Lightweight migration for databases created by earlier local builds.
function ensureColumn(table: string, column: string, definition: string): void {
  const columns = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
  if (!columns.some((item) => item.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

ensureColumn('passports', 'seal_poster_path', 'TEXT');
ensureColumn('captures', 'contact_sheet_path', 'TEXT');

export function closeDatabase(): void {
  db.close();
}
