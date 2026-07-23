require('dotenv').config();
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');

async function initDatabase() {
  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    multipleStatements: true,
  });

  const sql = fs.readFileSync(path.join(__dirname, 'init-db.sql'), 'utf8');
  await connection.query(sql);

  const dbName = process.env.DB_NAME || 'vr_campus_tour';
  await connection.query(`USE ${dbName}`);

  const username = process.env.ADMIN_USERNAME || 'admin';
  const password = process.env.ADMIN_PASSWORD || 'admin123';
  const passwordHash = await bcrypt.hash(password, 10);

  const [existing] = await connection.query(
    'SELECT id FROM admins WHERE username = ?',
    [username]
  );

  if (existing.length === 0) {
    await connection.query(
      'INSERT INTO admins (username, password_hash) VALUES (?, ?)',
      [username, passwordHash]
    );
    console.log(`Admin user created: ${username}`);
  } else {
    console.log(`Admin user "${username}" already exists`);
  }

  await connection.end();
  console.log('Database initialized successfully.');
}

initDatabase().catch((err) => {
  console.error('Database initialization failed:', err.message);
  process.exit(1);
});
