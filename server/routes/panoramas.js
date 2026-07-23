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

const upload = multer({
  storage,
  limits: { fileSize: 50 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = ['.jpg', '.jpeg', '.png', '.webp'];
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, allowed.includes(ext));
  },
});

router.get('/', async (_req, res) => {
  try {
    const [panoramas] = await pool.query(
      'SELECT id, name, description, image_path, is_start FROM panoramas ORDER BY name'
    );
    res.json(panoramas);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/start', async (_req, res) => {
  try {
    const [rows] = await pool.query(
      'SELECT id, name, description, image_path, is_start FROM panoramas WHERE is_start = TRUE LIMIT 1'
    );
    if (rows.length === 0) {
      const [fallback] = await pool.query(
        'SELECT id, name, description, image_path, is_start FROM panoramas ORDER BY id LIMIT 1'
      );
      return res.json(fallback[0] || null);
    }
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const [panoramas] = await pool.query(
      'SELECT id, name, description, image_path, is_start FROM panoramas WHERE id = ?',
      [req.params.id]
    );
    if (panoramas.length === 0) {
      return res.status(404).json({ error: 'Panorama not found' });
    }

    const [links] = await pool.query(
      `SELECT nl.id, nl.yaw, nl.pitch, nl.label,
              tp.id AS to_id, tp.name AS to_name, tp.image_path AS to_image
       FROM navigation_links nl
       JOIN panoramas tp ON nl.to_panorama_id = tp.id
       WHERE nl.from_panorama_id = ?`,
      [req.params.id]
    );

    const [hotspots] = await pool.query(
      'SELECT id, yaw, pitch, title, description, image_path, audio_path FROM hotspots WHERE panorama_id = ?',
      [req.params.id]
    );

    res.json({ ...panoramas[0], links, hotspots });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', authMiddleware, upload.single('image'), async (req, res) => {
  try {
    const { name, description, is_start } = req.body;
    if (!name || !req.file) {
      return res.status(400).json({ error: 'Name and image are required' });
    }

    const imagePath = `/uploads/${req.file.filename}`;

    if (is_start === 'true' || is_start === true) {
      await pool.query('UPDATE panoramas SET is_start = FALSE');
    }

    const [result] = await pool.query(
      'INSERT INTO panoramas (name, description, image_path, is_start) VALUES (?, ?, ?, ?)',
      [name, description || '', imagePath, is_start === 'true' || is_start === true]
    );

    res.status(201).json({ id: result.insertId, name, image_path: imagePath });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/:id', authMiddleware, upload.single('image'), async (req, res) => {
  try {
    const { name, description, is_start } = req.body;
    const [existing] = await pool.query('SELECT * FROM panoramas WHERE id = ?', [req.params.id]);
    if (existing.length === 0) {
      return res.status(404).json({ error: 'Panorama not found' });
    }

    let imagePath = existing[0].image_path;
    if (req.file) {
      const oldPath = path.join(__dirname, '../../public', existing[0].image_path);
      if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
      imagePath = `/uploads/${req.file.filename}`;
    }

    if (is_start === 'true' || is_start === true) {
      await pool.query('UPDATE panoramas SET is_start = FALSE');
    }

    await pool.query(
      'UPDATE panoramas SET name = ?, description = ?, image_path = ?, is_start = ? WHERE id = ?',
      [
        name || existing[0].name,
        description ?? existing[0].description,
        imagePath,
        is_start === 'true' || is_start === true,
        req.params.id,
      ]
    );

    res.json({ id: req.params.id, name, image_path: imagePath });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:id', authMiddleware, async (req, res) => {
  try {
    const [existing] = await pool.query('SELECT image_path FROM panoramas WHERE id = ?', [req.params.id]);
    if (existing.length === 0) {
      return res.status(404).json({ error: 'Panorama not found' });
    }

    const filePath = path.join(__dirname, '../../public', existing[0].image_path);
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);

    await pool.query('DELETE FROM panoramas WHERE id = ?', [req.params.id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
