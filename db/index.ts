import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import * as schema from './schema.ts';

function resolveDataDir(): string {
  if (process.env.SQLITE_DB_DIR) {
    return path.resolve(process.env.SQLITE_DB_DIR);
  }
  const isServerless = Boolean(
    process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME || process.env.NETLIFY
  );
  if (isServerless) {
    const tmpDir = path.join(os.tmpdir(), 'maroc-lead-seo-data');
    if (!fs.existsSync(tmpDir)) {
      fs.mkdirSync(tmpDir, { recursive: true });
    }
    return tmpDir;
  }
  const localDir = path.resolve(process.cwd(), 'data');
  try {
    if (!fs.existsSync(localDir)) {
      fs.mkdirSync(localDir, { recursive: true });
    }
    fs.accessSync(localDir, fs.constants.W_OK);
    return localDir;
  } catch {
    const tmpDir = path.join(os.tmpdir(), 'maroc-lead-seo-data');
    if (!fs.existsSync(tmpDir)) {
      fs.mkdirSync(tmpDir, { recursive: true });
    }
    return tmpDir;
  }
}

const dataDir = resolveDataDir();
const dbPath = path.join(dataDir, 'maroc_lead_seo.db');
export const sqlite = new Database(dbPath);
try {
  sqlite.pragma('journal_mode = WAL');
} catch {
  // Fallback safely if filesystem does not support WAL shared memory
}
sqlite.pragma('foreign_keys = ON');

// Ensure all 14 tables exist without requiring external migration steps
sqlite.exec(`
  CREATE TABLE IF NOT EXISTS prospects (
    id TEXT PRIMARY KEY,
    company_name TEXT NOT NULL,
    sector TEXT NOT NULL,
    city TEXT NOT NULL,
    country TEXT NOT NULL DEFAULT 'Maroc',
    address TEXT,
    lat REAL,
    lng REAL,
    google_place_id TEXT,
    rating REAL,
    user_rating_count INTEGER,
    website TEXT,
    professional_phone TEXT,
    professional_email TEXT,
    public_source_url TEXT NOT NULL,
    collection_date TEXT NOT NULL,
    has_website INTEGER NOT NULL DEFAULT 0,
    website_quality TEXT NOT NULL DEFAULT 'inconnue',
    commercial_score INTEGER NOT NULL DEFAULT 0,
    score_breakdown_json TEXT NOT NULL DEFAULT '[]',
    confidence_score INTEGER NOT NULL DEFAULT 50,
    confidence_level TEXT NOT NULL DEFAULT 'moyen',
    detected_needs_json TEXT NOT NULL DEFAULT '[]',
    recommended_service TEXT NOT NULL DEFAULT '',
    personalized_message TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'nouveau',
    requires_human_verification INTEGER NOT NULL DEFAULT 1,
    do_not_contact INTEGER NOT NULL DEFAULT 0,
    is_demo INTEGER NOT NULL DEFAULT 0,
    uncertainties_json TEXT NOT NULL DEFAULT '[]',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS prospect_history (
    id TEXT PRIMARY KEY,
    prospect_id TEXT NOT NULL,
    action TEXT NOT NULL,
    previous_status TEXT,
    new_status TEXT,
    note TEXT,
    actor TEXT NOT NULL DEFAULT 'system',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS audits (
    id TEXT PRIMARY KEY,
    prospect_id TEXT NOT NULL,
    url TEXT,
    source_mode TEXT NOT NULL DEFAULT 'mock',
    performance_mobile INTEGER,
    performance_desktop INTEGER,
    seo_score INTEGER,
    has_https INTEGER,
    is_mobile_friendly INTEGER,
    has_contact_form INTEGER,
    has_whatsapp_link INTEGER,
    title_tag TEXT,
    meta_description TEXT,
    issues_json TEXT NOT NULL DEFAULT '[]',
    recommendations_json TEXT NOT NULL DEFAULT '[]',
    uncertainties_json TEXT NOT NULL DEFAULT '[]',
    analyzed_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS seo_recommendations (
    id TEXT PRIMARY KEY,
    prospect_id TEXT,
    url TEXT,
    keyword TEXT NOT NULL,
    city TEXT NOT NULL,
    language TEXT NOT NULL DEFAULT 'fr',
    search_intent TEXT NOT NULL,
    priority TEXT NOT NULL DEFAULT 'haute',
    recommended_page TEXT NOT NULL,
    secondary_keywords_json TEXT NOT NULL DEFAULT '[]',
    content_outline_json TEXT NOT NULL DEFAULT '[]',
    technical_actions_json TEXT NOT NULL DEFAULT '[]',
    local_seo_actions_json TEXT NOT NULL DEFAULT '[]',
    gbp_actions_json TEXT NOT NULL DEFAULT '[]',
    human_review_required INTEGER NOT NULL DEFAULT 1,
    uncertainties_json TEXT NOT NULL DEFAULT '[]',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS content_drafts (
    id TEXT PRIMARY KEY,
    prospect_id TEXT,
    title TEXT NOT NULL,
    channel TEXT NOT NULL,
    language TEXT NOT NULL DEFAULT 'fr',
    body TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'brouillon',
    uncertainties_json TEXT NOT NULL DEFAULT '[]',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS messages (
    id TEXT PRIMARY KEY,
    prospect_id TEXT NOT NULL,
    channel TEXT NOT NULL,
    subject TEXT,
    body TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'brouillon',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS approvals (
    id TEXT PRIMARY KEY,
    prospect_id TEXT,
    action_type TEXT NOT NULL,
    title TEXT NOT NULL,
    summary TEXT NOT NULL,
    payload_json TEXT NOT NULL DEFAULT '{}',
    status TEXT NOT NULL DEFAULT 'pending',
    reviewer_note TEXT,
    created_at TEXT NOT NULL,
    decided_at TEXT
  );

  CREATE TABLE IF NOT EXISTS jobs (
    id TEXT PRIMARY KEY,
    type TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    progress_percent INTEGER NOT NULL DEFAULT 0,
    input_json TEXT NOT NULL DEFAULT '{}',
    steps_json TEXT NOT NULL DEFAULT '[]',
    decisions_json TEXT NOT NULL DEFAULT '[]',
    uncertainties_json TEXT NOT NULL DEFAULT '[]',
    token_usage_json TEXT NOT NULL DEFAULT '{}',
    result_summary TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS job_logs (
    id TEXT PRIMARY KEY,
    job_id TEXT NOT NULL,
    level TEXT NOT NULL DEFAULT 'info',
    agent_name TEXT NOT NULL,
    message TEXT NOT NULL,
    duration_ms INTEGER,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS keywords (
    id TEXT PRIMARY KEY,
    keyword TEXT NOT NULL,
    city TEXT NOT NULL,
    language TEXT NOT NULL DEFAULT 'fr',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS cities (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    region TEXT NOT NULL DEFAULT 'Maroc',
    lat REAL NOT NULL DEFAULT 33.5731,
    lng REAL NOT NULL DEFAULT -7.5898
  );

  CREATE TABLE IF NOT EXISTS sectors (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    high_interest INTEGER NOT NULL DEFAULT 0,
    places_query_hint TEXT NOT NULL DEFAULT ''
  );

  CREATE TABLE IF NOT EXISTS suppression_list (
    id TEXT PRIMARY KEY,
    company_name TEXT,
    normalized_name TEXT,
    normalized_domain TEXT,
    normalized_phone TEXT,
    normalized_email TEXT,
    reason TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS gsc_metrics (
    id TEXT PRIMARY KEY,
    city TEXT NOT NULL,
    keyword TEXT NOT NULL,
    date TEXT NOT NULL,
    impressions INTEGER NOT NULL DEFAULT 0,
    clicks INTEGER NOT NULL DEFAULT 0,
    ctr REAL NOT NULL DEFAULT 0,
    position REAL NOT NULL DEFAULT 0,
    conversions INTEGER NOT NULL DEFAULT 0,
    source TEXT NOT NULL DEFAULT 'mock'
  );
`);

export const db = drizzle(sqlite, { schema });
