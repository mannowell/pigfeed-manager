const Database = require('better-sqlite3');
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
  // better-sqlite3 é síncrono na abertura, mas mantemos o async por compatibilidade com o servidor
  db = new Database(DB_PATH, { verbose: null });
  
  // Otimizações de performance silo
  db.pragma('journal_mode = WAL');
  db.pragma('synchronous = NORMAL');

  db.exec(`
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
      tipo TEXT NOT NULL, 
      destino TEXT NOT NULL, 
      apikey TEXT, 
      nome_responsavel TEXT,
      ativo INTEGER DEFAULT 1
    );
  `);

  return db;
}

async function createBackup() {
  if (db) {
    try {
      await db.backup(BACKUP_PATH);
      return true;
    } catch (err) {
      console.error('Erro ao criar backup:', err);
      return false;
    }
  }
  return false;
}

function restoreBackup() {
  if (fs.existsSync(BACKUP_PATH)) {
    if (db) db.close();
    fs.copyFileSync(BACKUP_PATH, DB_PATH);
    db = new Database(DB_PATH);
    return true;
  }
  return false;
}

function queryAll(sql, params = []) {
  if (!db) throw new Error('Database not initialized');
  return db.prepare(sql).all(params);
}

function queryOne(sql, params = []) {
  if (!db) throw new Error('Database not initialized');
  return db.prepare(sql).get(params);
}

function execute(sql, params = []) {
  if (!db) throw new Error('Database not initialized');
  return db.prepare(sql).run(params);
}

module.exports = {
  initDatabase, queryAll, queryOne, execute, createBackup, restoreBackup, DB_PATH
};
