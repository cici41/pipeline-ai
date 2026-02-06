const sqlite3 = require('sqlite3').verbose();
const path = require('path');

// Buat file database di folder yang sama
const dbPath = path.resolve(__dirname, 'platform.db');
const db = new sqlite3.Database(dbPath, (err) => {
    if (err) {
        console.error('Error opening database:', err.message);
    } else {
        console.log('Connected to the SQLite database.');
    }
});

// Inisialisasi Tabel
db.serialize(() => {
    // Tabel untuk User / Auth
    db.run(`CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT UNIQUE NOT NULL,
        password TEXT NOT NULL,
        role TEXT DEFAULT 'admin',
        avatar_url TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    // Tambahkan kolom jika belum ada (untuk database yang sudah ada)
    // Note: SQLite tidak mengizinkan DEFAULT CURRENT_TIMESTAMP saat ALTER TABLE ADD COLUMN
    db.run(`ALTER TABLE users ADD COLUMN created_at DATETIME`, (err) => {});
    db.run(`ALTER TABLE users ADD COLUMN updated_at DATETIME`, (err) => {});
    db.run(`ALTER TABLE users ADD COLUMN avatar_url TEXT`, (err) => {});

    // Tambahkan user admin default jika belum ada
    db.get("SELECT COUNT(*) as count FROM users", (err, row) => {
        if (!err && row.count === 0) {
            db.run("INSERT INTO users (username, password, role) VALUES (?, ?, ?)", ['admin', 'admin123', 'admin']);
        }
    });

    // Tabel untuk Konfigurasi Fitur (menyimpan JSON blob untuk fleksibilitas prototipe)
    db.run(`CREATE TABLE IF NOT EXISTS feature_configs (
        id TEXT PRIMARY KEY,
        data TEXT
    )`);

    db.run(`CREATE TABLE IF NOT EXISTS knowledge_files (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        agent_id INTEGER,
        filename TEXT NOT NULL,
        original_name TEXT NOT NULL,
        size INTEGER,
        upload_date DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    // Tabel untuk Chunks (Isi Teks Dokumen)
    db.run(`CREATE TABLE IF NOT EXISTS knowledge_chunks (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        file_id INTEGER,
        chunk_index INTEGER,
        chunk_text TEXT,
        FOREIGN KEY(file_id) REFERENCES knowledge_files(id) ON DELETE CASCADE
    )`);

    // Tabel untuk Approval Queue / Escalations
    db.run(`CREATE TABLE IF NOT EXISTS approval_queue (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        type TEXT NOT NULL,          -- 'Escalation', 'ContentReview', etc.
        content TEXT NOT NULL,       -- Pesan user / Context
        request_details TEXT,        -- Jawaban AI atau detail lain
        status TEXT DEFAULT 'pending', -- 'pending', 'approved', 'rejected'
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    // Agents Table - Multi-Agent Support
    db.run(`CREATE TABLE IF NOT EXISTS agents (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        description TEXT,
        status TEXT DEFAULT 'active',  -- 'active', 'inactive'
        configuration TEXT,             -- JSON blob for agent-specific settings
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    // Add configuration column if it doesn't exist (for existing databases)
    db.run(`ALTER TABLE agents ADD COLUMN configuration TEXT`, (err) => {
        // Ignore error if column already exists
    });

    // Insert default agent if empty
    db.get("SELECT COUNT(*) as count FROM agents", (err, row) => {
        if (!err && row.count === 0) {
            const defaultConfig = JSON.stringify({
                identity: { name: 'Default Agent', personality: 'friendly', tone: 'professional', language: 'id' },
                jobSpec: { title: 'General Support', goal: 'Help customers with general inquiries', steps: [] },
                guardrails: { enabled: true, sensitivity: 'medium', customRules: [] }
            });
            db.run(`INSERT INTO agents (name, description, status, configuration) VALUES (?, ?, ?, ?)`,
                ['Default Agent', 'Primary customer service agent', 'active', defaultConfig],
                (err) => {
                    if (!err) console.log('✅ Default agent created');
                }
            );
        }
    });


    // Chat Logs Table - For Monitoring & Analytics
    db.run(`CREATE TABLE IF NOT EXISTS chat_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        agent_id INTEGER,
        user_message TEXT NOT NULL,
        ai_response TEXT NOT NULL,
        response_time_ms INTEGER,
        sources_used INTEGER DEFAULT 0,
        escalated BOOLEAN DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    // Add agent_id columns if they don't exist (handle error if already exists)
    db.run(`ALTER TABLE knowledge_files ADD COLUMN agent_id INTEGER`, (err) => { /* ignore */ });
    db.run(`ALTER TABLE chat_logs ADD COLUMN agent_id INTEGER`, (err) => { /* ignore */ });

    console.log('Database tables initialized.');
});

module.exports = db;
