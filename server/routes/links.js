const express = require('express');
const pool = require('../config/database');
const authMiddleware = require('../middleware/auth');

const router = express.Router();

router.get('/panorama/:panoramaId', async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT nl.*, tp.name AS to_name, tp.image_path AS to_image
       FROM navigation_links nl
       JOIN panoramas tp ON nl.to_panorama_id = tp.id
       WHERE nl.from_panorama_id = ?`,
      [req.params.panoramaId]
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', authMiddleware, async (req, res) => {
  try {
    const { from_panorama_id, to_panorama_id, yaw, pitch, label } = req.body;
    if (!from_panorama_id || !to_panorama_id) {
      return res.status(400).json({ error: 'From and to panorama IDs are required' });
    }

    const [result] = await pool.query(
      `INSERT INTO navigation_links (from_panorama_id, to_panorama_id, yaw, pitch, label)
       VALUES (?, ?, ?, ?, ?)`,
      [from_panorama_id, to_panorama_id, yaw || 0, pitch || 0, label || 'Go']
    );

    res.status(201).json({ id: result.insertId });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/:id', authMiddleware, async (req, res) => {
  try {
    const { yaw, pitch, label, to_panorama_id } = req.body;
    const [existing] = await pool.query('SELECT * FROM navigation_links WHERE id = ?', [req.params.id]);
    if (existing.length === 0) {
      return res.status(404).json({ error: 'Link not found' });
    }

    await pool.query(
      `UPDATE navigation_links SET yaw = ?, pitch = ?, label = ?, to_panorama_id = ? WHERE id = ?`,
      [
        yaw ?? existing[0].yaw,
        pitch ?? existing[0].pitch,
        label ?? existing[0].label,
        to_panorama_id ?? existing[0].to_panorama_id,
        req.params.id,
      ]
    );

    res.json({ id: req.params.id });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:id', authMiddleware, async (req, res) => {
  try {
    const [result] = await pool.query('DELETE FROM navigation_links WHERE id = ?', [req.params.id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Link not found' });
    }
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
