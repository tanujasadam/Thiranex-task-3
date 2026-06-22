const express = require('express');
const router = express.Router();
const db = require('../config/db');
const auth = require('../middleware/auth');
router.use(auth);

router.get('/', async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT c.id, c.quantity, p.id as product_id, p.name, p.price, p.original_price, p.image_emoji, p.stock FROM cart c JOIN products p ON c.product_id = p.id WHERE c.user_id = ?`,
      [req.user.id]
    );
    const total = rows.reduce((sum, i) => sum + (i.price * i.quantity), 0);
    res.json({ success: true, data: rows, total: total.toFixed(2), count: rows.length });
  } catch { res.status(500).json({ success: false, error: 'Failed to fetch cart.' }); }
});

router.post('/add', async (req, res) => {
  const { product_id, quantity = 1 } = req.body;
  if (!product_id) return res.status(400).json({ success: false, error: 'Product ID required.' });
  try {
    const [product] = await db.query('SELECT * FROM products WHERE id = ?', [product_id]);
    if (!product.length) return res.status(404).json({ success: false, error: 'Product not found.' });
    if (product[0].stock < quantity) return res.status(400).json({ success: false, error: 'Insufficient stock.' });
    await db.query('INSERT INTO cart (user_id, product_id, quantity) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE quantity = quantity + ?', [req.user.id, product_id, quantity, quantity]);
    res.json({ success: true, message: 'Added to cart!' });
  } catch { res.status(500).json({ success: false, error: 'Failed to add to cart.' }); }
});

router.put('/:id', async (req, res) => {
  const { quantity } = req.body;
  try {
    await db.query('UPDATE cart SET quantity = ? WHERE id = ? AND user_id = ?', [quantity, req.params.id, req.user.id]);
    res.json({ success: true, message: 'Cart updated.' });
  } catch { res.status(500).json({ success: false, error: 'Failed to update cart.' }); }
});

router.delete('/:id', async (req, res) => {
  try {
    await db.query('DELETE FROM cart WHERE id = ? AND user_id = ?', [req.params.id, req.user.id]);
    res.json({ success: true, message: 'Removed from cart.' });
  } catch { res.status(500).json({ success: false, error: 'Failed to remove.' }); }
});

router.delete('/', async (req, res) => {
  try {
    await db.query('DELETE FROM cart WHERE user_id = ?', [req.user.id]);
    res.json({ success: true, message: 'Cart cleared.' });
  } catch { res.status(500).json({ success: false, error: 'Failed to clear cart.' }); }
});

module.exports = router;
