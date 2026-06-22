const express = require('express');
const router = express.Router();
const db = require('../config/db');
const auth = require('../middleware/auth');
const admin = require('../middleware/admin');

router.get('/', async (req, res) => {
  try {
    const { category, search, featured, sort } = req.query;
    let query = `SELECT p.*, c.name as category_name FROM products p LEFT JOIN categories c ON p.category_id = c.id WHERE 1=1`;
    const params = [];
    if (category) { query += ' AND p.category_id = ?'; params.push(category); }
    if (featured === 'true') { query += ' AND p.featured = TRUE'; }
    if (search) { query += ' AND (p.name LIKE ? OR p.description LIKE ?)'; params.push(`%${search}%`, `%${search}%`); }
    if (sort === 'price_asc') query += ' ORDER BY p.price ASC';
    else if (sort === 'price_desc') query += ' ORDER BY p.price DESC';
    else if (sort === 'rating') query += ' ORDER BY p.rating DESC';
    else query += ' ORDER BY p.featured DESC, p.created_at DESC';
    const [rows] = await db.query(query, params);
    res.json({ success: true, data: rows });
  } catch { res.status(500).json({ success: false, error: 'Failed to fetch products.' }); }
});

router.get('/meta/categories', async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM categories ORDER BY display_order');
    res.json({ success: true, data: rows });
  } catch { res.status(500).json({ success: false, error: 'Failed.' }); }
});

router.get('/:id', async (req, res) => {
  try {
    const [rows] = await db.query('SELECT p.*, c.name as category_name FROM products p LEFT JOIN categories c ON p.category_id = c.id WHERE p.id = ?', [req.params.id]);
    if (!rows.length) return res.status(404).json({ success: false, error: 'Product not found.' });
    res.json({ success: true, data: rows[0] });
  } catch { res.status(500).json({ success: false, error: 'Failed.' }); }
});

router.post('/', auth, admin, async (req, res) => {
  const { category_id, name, description, price, original_price, stock, image_emoji, featured, rating, reviews_count } = req.body;
  if (!name || !price) return res.status(400).json({ success: false, error: 'Name and price required.' });
  try {
    const [result] = await db.query('INSERT INTO products (category_id,name,description,price,original_price,stock,image_emoji,featured,rating,reviews_count) VALUES (?,?,?,?,?,?,?,?,?,?)',
      [category_id||null,name,description||null,price,original_price||null,stock||0,image_emoji||'📦',featured||false,rating||null,reviews_count||0]);
    const [rows] = await db.query('SELECT * FROM products WHERE id = ?', [result.insertId]);
    res.status(201).json({ success: true, data: rows[0] });
  } catch { res.status(500).json({ success: false, error: 'Failed to create product.' }); }
});

router.put('/:id', auth, admin, async (req, res) => {
  const { name, description, price, original_price, stock, image_emoji, featured, category_id, rating, reviews_count } = req.body;
  try {
    await db.query('UPDATE products SET name=?,description=?,price=?,original_price=?,stock=?,image_emoji=?,featured=?,category_id=?,rating=?,reviews_count=? WHERE id=?',
      [name,description,price,original_price,stock,image_emoji,featured,category_id,rating||null,reviews_count||0,req.params.id]);
    const [rows] = await db.query('SELECT * FROM products WHERE id = ?', [req.params.id]);
    res.json({ success: true, data: rows[0] });
  } catch { res.status(500).json({ success: false, error: 'Failed to update.' }); }
});

router.delete('/:id', auth, admin, async (req, res) => {
  try {
    await db.query('DELETE FROM products WHERE id = ?', [req.params.id]);
    res.json({ success: true, message: 'Product deleted.' });
  } catch { res.status(500).json({ success: false, error: 'Failed to delete.' }); }
});

module.exports = router;
