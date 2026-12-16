import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { hashPassword } from './auth.mjs';

export const KERNEL_VERSION = '2026.12.1';

/**
 * Initialize SQLite database schema, pragmas, settings, and default instructor account.
 */
export function createDatabase(dbPath, { adminPassword } = {}) {
  const isMemory = dbPath === ':memory:';
  if (!isMemory) {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }

  const db = new DatabaseSync(dbPath);
  if (!isMemory) {
    db.exec('PRAGMA journal_mode = WAL;');
  }
  db.exec('PRAGMA foreign_keys = ON;');

  db.exec(`
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE COLLATE NOCASE,
      password_hash TEXT NOT NULL,
      display_name TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('learner', 'instructor')),
      class_group TEXT NOT NULL DEFAULT '',
      student_no TEXT NOT NULL DEFAULT '',
      note TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'disabled')),
      must_change_password INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      last_login_at TEXT,
      last_training_at TEXT
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      user_agent TEXT NOT NULL DEFAULT '',
      ip TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS training_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      mode TEXT NOT NULL CHECK(mode IN ('lesson', 'practice')),
      lesson_stage INTEGER,
      scenario_type TEXT NOT NULL,
      scenario_name TEXT NOT NULL,
      body_id TEXT,
      body_name TEXT,
      difficulty TEXT NOT NULL CHECK(difficulty IN ('easy', 'medium', 'hard')),
      seed TEXT NOT NULL,
      control_mode TEXT NOT NULL CHECK(control_mode IN ('basic', 'pro')),
      hold_at_gates INTEGER NOT NULL DEFAULT 0,
      burns_json TEXT NOT NULL,
      passed INTEGER NOT NULL CHECK(passed IN (0, 1)),
      score REAL,
      grade TEXT,
      total_fuel_used REAL,
      fuel_budget REAL,
      total_dv_ms REAL,
      sim_end_time REAL,
      planning_duration_sec INTEGER NOT NULL DEFAULT 0,
      used_reference_answer INTEGER NOT NULL DEFAULT 0,
      used_principle_guide INTEGER NOT NULL DEFAULT 0,
      is_experiment INTEGER NOT NULL DEFAULT 0,
      diagnosis_title TEXT NOT NULL DEFAULT '',
      diagnosis_summary TEXT NOT NULL DEFAULT '',
      result_snapshot_json TEXT NOT NULL,
      kernel_version TEXT NOT NULL,
      learner_note TEXT NOT NULL DEFAULT '',
      instructor_comment TEXT NOT NULL DEFAULT '',
      instructor_comment_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      instructor_comment_at TEXT,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
    CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at);
    CREATE INDEX IF NOT EXISTS idx_records_user_created ON training_records(user_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_records_scenario_created ON training_records(scenario_type, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_records_created ON training_records(created_at DESC);
  `);

  if (!db.prepare("PRAGMA table_info(training_records)").all().some(c=>c.name==='client_id')) {
    db.exec('ALTER TABLE training_records ADD COLUMN client_id TEXT');
  }
  db.exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_record_request ON training_records(user_id,client_id)');

  const now = new Date().toISOString();
  db.prepare(
    `INSERT OR IGNORE INTO settings (key, value, updated_at) VALUES ('allow_self_register', 'true', ?)`
  ).run(now);

  const instructorRow = db
    .prepare(`SELECT COUNT(*) AS c FROM users WHERE role = 'instructor'`)
    .get();
  let bootstrapInfo = { created: false };

  if ((instructorRow?.c ?? 0) === 0) {
    const envPwd = process.env.PERIGEE_ADMIN_PASSWORD;
    const fromEnv = Boolean(envPwd && envPwd.length >= 6);
    const initialPassword =
      (adminPassword && adminPassword.length >= 6 ? adminPassword : null) ||
      (fromEnv ? envPwd : null) ||
      'admin123456';
    const passwordHash = hashPassword(initialPassword);
    db.prepare(
      `INSERT INTO users (
        username, password_hash, display_name, role, class_group, student_no,
        note, status, must_change_password, created_at, updated_at
      ) VALUES (?, ?, ?, 'instructor', '', '', '系统初始教员账号', 'active', 1, ?, ?)`
    ).run('admin', passwordHash, '初始教员', now, now);
    bootstrapInfo = {
      created: true,
      username: 'admin',
      initialPassword,
      fromEnv: Boolean(!adminPassword && fromEnv),
    };
  }

  return { db, dbPath, bootstrapInfo };
}

export function serializeUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    username: row.username,
    displayName: row.display_name,
    role: row.role,
    classGroup: row.class_group || '',
    studentNo: row.student_no || '',
    note: row.note || '',
    status: row.status,
    mustChangePassword: Boolean(row.must_change_password),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    lastLoginAt: row.last_login_at || null,
    lastTrainingAt: row.last_training_at || null,
  };
}

function safeJsonParse(raw, fallback) {
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function serializeRecordSummary(row) {
  if (!row) return null;
  return {
    id: row.id,
    userId: row.user_id,
    username: row.username ?? undefined,
    displayName: row.display_name ?? undefined,
    classGroup: row.class_group ?? '',
    studentNo: row.student_no ?? '',
    mode: row.mode,
    lessonStage: row.lesson_stage ?? null,
    scenarioType: row.scenario_type,
    scenarioName: row.scenario_name,
    bodyId: row.body_id ?? null,
    bodyName: row.body_name ?? null,
    difficulty: row.difficulty,
    seed: row.seed,
    controlMode: row.control_mode,
    holdAtGates: Boolean(row.hold_at_gates),
    passed: Boolean(row.passed),
    score: row.score ?? null,
    grade: row.grade ?? null,
    totalFuelUsed: row.total_fuel_used ?? null,
    fuelBudget: row.fuel_budget ?? null,
    totalDvMs: row.total_dv_ms ?? null,
    simEndTime: row.sim_end_time ?? null,
    planningDurationSec: row.planning_duration_sec ?? 0,
    usedReferenceAnswer: Boolean(row.used_reference_answer),
    usedPrincipleGuide: Boolean(row.used_principle_guide),
    isExperiment: Boolean(row.is_experiment),
    diagnosisTitle: row.diagnosis_title || '',
    diagnosisSummary: row.diagnosis_summary || '',
    kernelVersion: row.kernel_version,
    learnerNote: row.learner_note || '',
    instructorComment: row.instructor_comment || '',
    instructorCommentBy: row.instructor_comment_by ?? null,
    instructorCommentByName: row.instructor_comment_by_name ?? null,
    instructorCommentAt: row.instructor_comment_at ?? null,
    createdAt: row.created_at,
  };
}

export function serializeRecordDetail(row) {
  if (!row) return null;
  return {
    ...serializeRecordSummary(row),
    burns: safeJsonParse(row.burns_json, []),
    resultSnapshot: safeJsonParse(row.result_snapshot_json, {}),
  };
}

export function getSetting(db, key, fallback = null) {
  const row = db.prepare(`SELECT value FROM settings WHERE key = ?`).get(key);
  return row ? row.value : fallback;
}

export function setSetting(db, key, value) {
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`
  ).run(key, String(value), now);
}

export function countActiveInstructors(db) {
  const row = db
    .prepare(`SELECT COUNT(*) AS c FROM users WHERE role = 'instructor' AND status = 'active'`)
    .get();
  return row?.c ?? 0;
}

export function deleteUserSessions(db, userId) {
  db.prepare(`DELETE FROM sessions WHERE user_id = ?`).run(userId);
}

export function pruneExpiredSessions(db) {
  const now = new Date().toISOString();
  db.prepare(`DELETE FROM sessions WHERE expires_at <= ?`).run(now);
}

export function getDbInfo(db, dbPath) {
  let sizeBytes = 0;
  if (dbPath && dbPath !== ':memory:') {
    try {
      sizeBytes = fs.statSync(dbPath).size;
      const walPath = `${dbPath}-wal`;
      if (fs.existsSync(walPath)) {
        sizeBytes += fs.statSync(walPath).size;
      }
    } catch {
      sizeBytes = 0;
    }
  }
  const userCount = db.prepare(`SELECT COUNT(*) AS c FROM users`).get()?.c ?? 0;
  const recordCount = db.prepare(`SELECT COUNT(*) AS c FROM training_records`).get()?.c ?? 0;
  return {
    dbPath,
    sizeBytes,
    userCount,
    recordCount,
  };
}
