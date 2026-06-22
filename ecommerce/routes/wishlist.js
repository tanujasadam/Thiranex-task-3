const express = require('express');
const router = express.Router();
const db = require('../config/db');
const auth = require('../middleware/auth');

router.use(auth);

// GET WISHLIST
router.get('/', async (req, res) => {
  try {
    const [wishlist] = await db.query(
      `SELECT w.id, p.id as product_id, p.name, p.description, p.price, p.original_price, 
              p.stock, p.image_emoji, p.rating, p.reviews_count, p.featured, p.category_id,
              c.name as category_name FROM wishlist w 
       JOIN products p ON w.product_id = p.id 
       LEFT JOIN categories c ON p.category_id = c.id
       WHERE w.user_id = ? ORDER BY w.created_at DESC`,
      [req.user.id]
    );
    res.json({ success: true, data: wishlist, count: wishlist.length });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, error: 'Failed to fetch wishlist.' });
  }
});

// ADD TO WISHLIST
router.post('/add', async (req, res) => {
  const { product_id } = req.body;
  if (!product_id) return res.status(400).json({ success: false, error: 'Product ID is required.' });
  
  try {
    // Check if product exists and has stock
    const [products] = await db.query('SELECT id, name FROM products WHERE id = ?', [product_id]);
    if (!products.length) return res.status(404).json({ success: false, error: 'Product not found.' });
    
    // Check if already in wishlist
    const [existing] = await db.query(
      'SELECT id FROM wishlist WHERE user_id = ? AND product_id = ?',
      [req.user.id, product_id]
    );
    
    if (existing.length) {
      return res.status(400).json({ success: false, error: 'Already in wishlist.' });
    }
    
    // Add to wishlist
    await db.query(
      'INSERT INTO wishlist (user_id, product_id) VALUES (?, ?)',
      [req.user.id, product_id]
    );
    
    res.json({ success: true, message: 'Added to wishlist! ❤️' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, error: 'Failed to add to wishlist.' });
  }
});

// REMOVE FROM WISHLIST
router.delete('/:id', async (req, res) => {
  try {
    const [result] = await db.query(
      'DELETE FROM wishlist WHERE id = ? AND user_id = ?',
      [req.params.id, req.user.id]
    );
    
    if (result.affectedRows === 0) {
      return res.status(404).json({ success: false, error: 'Wishlist item not found.' });
    }
    
    res.json({ success: true, message: 'Removed from wishlist.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, error: 'Failed to remove from wishlist.' });
  }
});

// CHECK IF PRODUCT IN WISHLIST
router.get('/check/:product_id', async (req, res) => {
  try {
    const [result] = await db.query(
      'SELECT id FROM wishlist WHERE user_id = ? AND product_id = ?',
      [req.user.id, req.params.product_id]
    );
    
    res.json({ success: true, inWishlist: result.length > 0 });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, error: 'Failed to check wishlist.' });
  }
});

// MOVE FROM WISHLIST TO CART
router.post('/:id/to-cart', async (req, res) => {
  try {
    // Get product from wishlist
    const [wishlistItem] = await db.query(
      'SELECT product_id FROM wishlist WHERE id = ? AND user_id = ?',
      [req.params.id, req.user.id]
    );
    
    if (!wishlistItem.length) {
      return res.status(404).json({ success: false, error: 'Wishlist item not found.' });
    }
    
    const productId = wishlistItem[0].product_id;
    
    // Check stock
    const [product] = await db.query('SELECT stock FROM products WHERE id = ?', [productId]);
    if (!product.length || product[0].stock === 0) {
      return res.status(400).json({ success: false, error: 'Product out of stock.' });
    }
    
    // Add to cart (or update quantity if already exists)
    const [existing] = await db.query(
      'SELECT id FROM cart WHERE user_id = ? AND product_id = ?',
      [req.user.id, productId]
    );
    
    if (existing.length) {
      await db.query(
        'UPDATE cart SET quantity = quantity + 1 WHERE user_id = ? AND product_id = ?',
        [req.user.id, productId]
      );
    } else {
      await db.query(
        'INSERT INTO cart (user_id, product_id, quantity) VALUES (?, ?, ?)',
        [req.user.id, productId, 1]
      );
    }
    
    // Remove from wishlist
    await db.query('DELETE FROM wishlist WHERE id = ?', [req.params.id]);
    
    res.json({ success: true, message: 'Moved to cart! 🛒' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, error: 'Failed to move to cart.' });
  }
});

module.exports = router;
