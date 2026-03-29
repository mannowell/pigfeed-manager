const initSqlJs = require('sql.js');
const path = require('path');
const fs = require('fs');

const DATA_DIR = path.join(__dirname, 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DB_PATH = path.join(DATA_DIR, 'pigfeed.db');
const BACKUP_PATH = path.join(DATA_DIR, 'pigfeed.db.backup');

let db = null;

async function initDatabase() {
  const SQL = await initSqlJs();

  if (fs.existsSync(DB_PATH)) {
    const buffer = fs.readFileSync(DB_PATH);
    db = new SQL.Database(buffer);
  } else {
    db = new SQL.Database();
  }

  db.run(`
    CREATE TABLE IF NOT EXISTS silos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      numero INTEGER NOT NULL UNIQUE,
      capacidade_ton REAL NOT NULL,
      capacidade_kg REAL NOT NULL,
      racao_atual_kg REAL NOT NULL DEFAULT 0,
      tipo_racao TEXT NOT NULL DEFAULT 'Crescimento',
      ativo INTEGER NOT NULL DEFAULT 1,
      localizacao TEXT
    );

    CREATE TABLE IF NOT EXISTS pavilhoes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      silo_id INTEGER NOT NULL,
      numero INTEGER NOT NULL UNIQUE,
      nome TEXT NOT NULL,
      tem_anexo INTEGER DEFAULT 0,
      quantidade_principal INTEGER NOT NULL,
      quantidade_anexo INTEGER DEFAULT 0,
      fase_crescimento TEXT NOT NULL,
      data_entrada TEXT NOT NULL,
      status_saude TEXT DEFAULT 'Saudável',
      notas TEXT,
      FOREIGN KEY (silo_id) REFERENCES silos(id)
    );

    CREATE TABLE IF NOT EXISTS historico_silos (
      id TEXT PRIMARY KEY,
      silo_id INTEGER,
      tipo TEXT NOT NULL,
      quantidade_kg REAL,
      racao_anterior REAL,
      racao_atual REAL,
      tipo_racao TEXT,
      motivo TEXT,
      timestamp TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS historico_animais (
      id TEXT PRIMARY KEY,
      pavilhao_id INTEGER,
      tipo_evento TEXT NOT NULL,
      local_afetado TEXT NOT NULL,
      quantidade INTEGER,
      doenca_tipo TEXT,
      notas TEXT,
      timestamp TEXT NOT NULL,
      FOREIGN KEY (pavilhao_id) REFERENCES pavilhoes(id)
    );

    CREATE TABLE IF NOT EXISTS alertas_config (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tipo TEXT NOT NULL, -- 'whatsapp'
      destino TEXT NOT NULL, -- telefone
      apikey TEXT, -- callmebot apikey
      nome_responsavel TEXT,
      ativo INTEGER DEFAULT 1
    );
  `);

  saveDatabase();
  return db;
}

function saveDatabase() {
  if (!db) return;
  const data = db.export();
  fs.writeFileSync(DB_PATH, Buffer.from(data));
}

function createBackup() {
  if (fs.existsSync(DB_PATH)) {
    fs.copyFileSync(DB_PATH, BACKUP_PATH);
    return true;
  }
  return false;
}

function restoreBackup() {
  if (fs.existsSync(BACKUP_PATH)) {
    fs.copyFileSync(BACKUP_PATH, DB_PATH);
    const buffer = fs.readFileSync(DB_PATH);
    return true;
  }
  return false;
}

function getDb() {
  if (!db) throw new Error('DB off.');
  return db;
}

function queryAll(sql, params = []) {
  const stmt = db.prepare(sql);
  if (params.length > 0) stmt.bind(params);
  const results = [];
  while (stmt.step()) results.push(stmt.getAsObject());
  stmt.free();
  return results;
}

function queryOne(sql, params = []) {
  const results = queryAll(sql, params);
  return results.length > 0 ? results[0] : null;
}

function execute(sql, params = []) {
  db.run(sql, params);
  saveDatabase();
}

module.exports = {
  initDatabase, saveDatabase, getDb, queryAll, queryOne, execute, createBackup, restoreBackup, DB_PATH
};
