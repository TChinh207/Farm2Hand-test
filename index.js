const express = require('express');
const Database = require('better-sqlite3');
const cors = require('cors');
const path = require('path');

const app = express();
const db = new Database('farm2hand.db'); // Tự động tạo file database trên ổ cứng

app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.static(path.join(__dirname, 'public'))); // Phục vụ file index.html

// Tạo bảng lưu trữ dữ liệu dạng Key-Value đồng bộ với cấu trúc của frontend
db.exec(`
  CREATE TABLE IF NOT EXISTS app_storage (
    key TEXT PRIMARY KEY,
    value TEXT
  )
`);

// API lấy toàn bộ dữ liệu từ Server về trình duyệt
app.get('/api/data', (req, res) => {
  const rows = db.prepare('SELECT key, value FROM app_storage').all();
  const result = {};
  rows.forEach(r => {
    try {
      result[r.key] = JSON.parse(r.value);
    } catch {
      result[r.key] = r.value;
    }
  });
  res.json(result);
});

// API lưu dữ liệu từ trình duyệt lên Server
app.post('/api/data/:key', (req, res) => {
  const { key } = req.params;
  const valStr = JSON.stringify(req.body.value);
  db.prepare(`
    INSERT INTO app_storage (key, value) VALUES (?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value
  `).run(key, valStr);
  res.json({ success: true });
});

const PORT = 3000;
app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server Farm2Hand đang chạy tại: http://localhost:${PORT}`);
});