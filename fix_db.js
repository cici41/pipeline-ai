const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const dbPath = path.resolve(__dirname, 'platform.db');
const db = new sqlite3.Database(dbPath);

db.serialize(() => {
    console.log('Checking and fixing users table...');
    db.run("ALTER TABLE users ADD COLUMN updated_at DATETIME", (err) => {
        if (err) {
            console.log('updated_at column might already exist or error:', err.message);
        } else {
            console.log('Successfully added updated_at column');
        }
    });
    db.run("ALTER TABLE users ADD COLUMN created_at DATETIME", (err) => {
        if (err) {
             console.log('created_at column might already exist or error:', err.message);
        } else {
            console.log('Successfully added created_at column');
        }
    });
    db.run("ALTER TABLE users ADD COLUMN avatar_url TEXT", (err) => {
        if (err) {
             console.log('avatar_url column might already exist or error:', err.message);
        } else {
            console.log('Successfully added avatar_url column');
        }
    });
});
db.close();
