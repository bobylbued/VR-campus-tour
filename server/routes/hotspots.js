const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const pool = require('../config/database');
const authMiddleware = require('../middleware/auth');

const router = express.Router();

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    const dir = path.join(__dirname, '../../public/uploads');
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (_req, file, cb) => {
    const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `${unique}${path.extname(file.originalname)}`);
  },
});

const upload = multer({ storage, limits: { fileSize: 20 * 1024 * 1024 } });

router.get('/panorama/:panoramaId', async (req, res) => {
  try {
    const [rows] = await pool.query(
      'SELECT * FROM hotspots WHERE panorama_id = ?',
      [req.params.panoramaId]
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', authMiddleware, upload.fields([
  { name: 'image', maxCount: 1 },
  { name: 'audio', maxCount: 1 },
]), async (req, res) => {
  try {
    const { panorama_id, yaw, pitch, title, description } = req.body;
    if (!panorama_id || !title) {
      return res.status(400).json({ error: 'Panorama ID and title are required' });
    }

    const imagePath = req.files?.image?.[0]
      ? `/uploads/${req.files.image[0].filename}`
      : null;
    const audioPath = req.files?.audio?.[0]
      ? `/uploads/${req.files.audio[0].filename}`
      : null;

    const [result] = await pool.query(
      `INSERT INTO hotspots (panorama_id, yaw, pitch, title, description, image_path, audio_path)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [panorama_id, yaw || 0, pitch || 0, title, description || '', imagePath, audioPath]
    );

    res.status(201).json({ id: result.insertId, title });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/:id', authMiddleware, upload.fields([
  { name: 'image', maxCount: 1 },
  { name: 'audio', maxCount: 1 },
]), async (req, res) => {
  try {
    const [existing] = await pool.query('SELECT * FROM hotspots WHERE id = ?', [req.params.id]);
    if (existing.length === 0) {
      return res.status(404).json({ error: 'Hotspot not found' });
    }

    const { yaw, pitch, title, description } = req.body;
    let imagePath = existing[0].image_path;
    let audioPath = existing[0].audio_path;

    if (req.files?.image?.[0]) {
      if (imagePath) {
        const old = path.join(__dirname, '../../public', imagePath);
        if (fs.existsSync(old)) fs.unlinkSync(old);
      }
      imagePath = `/uploads/${req.files.image[0].filename}`;
    }

    if (req.files?.audio?.[0]) {
      if (audioPath) {
        const old = path.join(__dirname, '../../public', audioPath);
        if (fs.existsSync(old)) fs.unlinkSync(old);
      }
      audioPath = `/uploads/${req.files.audio[0].filename}`;
    }

    await pool.query(
      `UPDATE hotspots SET yaw = ?, pitch = ?, title = ?, description = ?, image_path = ?, audio_path = ?
       WHERE id = ?`,
      [
        yaw ?? existing[0].yaw,
        pitch ?? existing[0].pitch,
        title || existing[0].title,
        description ?? existing[0].description,
        imagePath,
        audioPath,
        req.params.id,
      ]
    );

    res.json({ id: req.params.id, title: title || existing[0].title });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:id', authMiddleware, async (req, res) => {
  try {
    const [existing] = await pool.query('SELECT image_path, audio_path FROM hotspots WHERE id = ?', [req.params.id]);
    if (existing.length === 0) {
      return res.status(404).json({ error: 'Hotspot not found' });
    }

    for (const field of ['image_path', 'audio_path']) {
      if (existing[0][field]) {
        const filePath = path.join(__dirname, '../../public', existing[0][field]);
        if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
      }
    }

    await pool.query('DELETE FROM hotspots WHERE id = ?', [req.params.id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
