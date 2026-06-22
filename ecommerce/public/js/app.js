/* ═══════════════════════════════════════
   SHOPEASE — Frontend App JS
═══════════════════════════════════════ */

const API = '';
let token = localStorage.getItem('token');
let currentUser = JSON.parse(localStorage.getItem('user') || 'null');
let allProducts = [];
let currentCategory = 'all';
let currentSort = '';
let currentSearch = '';
let wishlistedIds = new Set();

// ── INIT ──────────────────────────────
window.addEventListener('DOMContentLoaded', () => {
  if (token && currentUser) setupUser();
  loadCategories();
  loadProducts();
});

// ── PAGE NAVIGATION ───────────────────
function showPage(name) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.getElementById(`page-${name}`).classList.add('active');
  closeDropdown();
  if (name === 'cart') loadCart();
  if (name === 'checkout') loadCheckoutSummary();
  if (name === 'orders') loadOrders();
  if (name === 'wishlist') loadWishlist();
  if (name === 'profile') loadProfile();
  if (name === 'admin') loadAdminDashboard();
  if (name === 'home') loadProducts();
  window.scrollTo(0, 0);
}

// ── USER SETUP ────────────────────────
function setupUser() {
  document.getElementById('authBtns').style.display = 'none';
  document.getElementById('userMenu').style.display = 'block';
  document.getElementById('navUserName').textContent = currentUser.name.split(' ')[0];
  if (currentUser.role === 'admin') {
    document.getElementById('adminLink').style.display = 'block';
  }
  loadCartCount();
  loadWishlistCount();
}

function saveAuth(t, user) {
  token = t; currentUser = user;
  localStorage.setItem('token', t);
  localStorage.setItem('user', JSON.stringify(user));
}

function logout() {
  token = null; currentUser = null;
  localStorage.removeItem('token');
  localStorage.removeItem('user');
  document.getElementById('authBtns').style.display = 'flex';
  document.getElementById('userMenu').style.display = 'none';
  document.getElementById('cartBadge').textContent = '0';
  document.getElementById('wishlistBadge').textContent = '0';
  document.getElementById('adminLink').style.display = 'none';
  showPage('home');
  showToast('Logged out successfully!');
}

// ── DROPDOWN ──────────────────────────
function toggleDropdown() {
  const menu = document.getElementById('dropdownMenu');
  menu.style.display = menu.style.display === 'none' ? 'block' : 'none';
}
function closeDropdown() {
  document.getElementById('dropdownMenu').style.display = 'none';
}
document.addEventListener('click', e => {
  if (!e.target.closest('.user-dropdown')) closeDropdown();
});

// ── AUTH MODAL ────────────────────────
function showAuthModal(tab = 'login') {
  document.getElementById('authModal').style.display = 'flex';
  switchAuthTab(tab);
  document.getElementById('authError').textContent = '';
}
function closeAuthModal() {
  document.getElementById('authModal').style.display = 'none';
}
function switchAuthTab(tab) {
  document.getElementById('loginForm').style.display = tab === 'login' ? 'block' : 'none';
  document.getElementById('registerForm').style.display = tab === 'register' ? 'block' : 'none';
  document.getElementById('loginTab').classList.toggle('active', tab === 'login');
  document.getElementById('registerTab').classList.toggle('active', tab === 'register');
  document.getElementById('authError').textContent = '';
}

// ── LOGIN ─────────────────────────────
async function login() {
  const email = document.getElementById('loginEmail').value.trim();
  const password = document.getElementById('loginPassword').value;
  const errEl = document.getElementById('authError');
  const btn = document.getElementById('loginBtnText');
  if (!email || !password) { errEl.textContent = 'Please fill all fields.'; return; }
  btn.textContent = 'Logging in...';
  try {
    const res = await fetch(`${API}/api/auth/login`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });
    const data = await res.json();
    if (!data.success) { errEl.textContent = data.error; return; }
    saveAuth(data.token, data.user);
    setupUser();
    closeAuthModal();
    showToast(`Welcome back, ${data.user.name.split(' ')[0]}! 👋`, 'success');
  } catch { errEl.textContent = 'Network error.'; }
  finally { btn.textContent = 'Login →'; }
}

// ── REGISTER ──────────────────────────
async function register() {
  const name = document.getElementById('regName').value.trim();
  const email = document.getElementById('regEmail').value.trim();
  const password = document.getElementById('regPassword').value;
  const errEl = document.getElementById('authError');
  const btn = document.getElementById('regBtnText');
  if (!name || !email || !password) { errEl.textContent = 'Please fill all fields.'; return; }
  btn.textContent = 'Creating account...';
  try {
    const res = await fetch(`${API}/api/auth/register`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email, password })
    });
    const data = await res.json();
    if (!data.success) { errEl.textContent = data.error; return; }
    saveAuth(data.token, data.user);
    setupUser();
    closeAuthModal();
    showToast(`Account created! Welcome, ${data.user.name.split(' ')[0]}! 🎉`, 'success');
  } catch { errEl.textContent = 'Network error.'; }
  finally { btn.textContent = 'Create Account →'; }
}

// ── API HELPER ────────────────────────
async function api(method, path, body) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const res = await fetch(`${API}/api${path}`, {
    method, headers, body: body ? JSON.stringify(body) : undefined
  });
  if (res.status === 401) { logout(); return null; }
  return res.json();
}

// ── LOAD CATEGORIES ───────────────────
async function loadCategories() {
  try {
    const data = await api('GET', '/products/meta/categories');
    if (!data?.success) return;
    const container = document.getElementById('categoryBtns');
    container.innerHTML = data.data.map(c => `
      <button class="cat-btn" onclick="filterCategory(${c.id}, this)">${c.icon} ${c.name}</button>
    `).join('');
    const pCat = document.getElementById('pCategory');
    if (pCat) {
      pCat.innerHTML = `<option value="">Select Category</option>` +
        data.data.map(c => `<option value="${c.id}">${c.icon} ${c.name}</option>`).join('');
    }
  } catch {}
}

// ── LOAD PRODUCTS ─────────────────────
async function loadProducts() {
  const grid = document.getElementById('productsGrid');
  grid.innerHTML = '<div class="loading">Loading products...</div>';
  try {
    let url = '/products?';
    if (currentCategory !== 'all') url += `category=${currentCategory}&`;
    if (currentSort) url += `sort=${currentSort}&`;
    if (currentSearch) url += `search=${encodeURIComponent(currentSearch)}&`;
    const data = await api('GET', url);
    if (!data?.success) { grid.innerHTML = '<div class="loading">Failed to load products.</div>'; return; }
    allProducts = data.data;
    if (!allProducts.length) { grid.innerHTML = '<div class="loading">No products found.</div>'; return; }
    grid.innerHTML = allProducts.map(p => productCard(p)).join('');
  } catch { grid.innerHTML = '<div class="loading">Failed to load products.</div>'; }
}

function productCard(p) {
  const discount = p.original_price ? Math.round((1 - p.price / p.original_price) * 100) : 0;
  const isWishlisted = wishlistedIds.has(p.id);
  return `
    <div class="product-card" onclick="viewProduct(${p.id})">
      <div class="product-img" style="padding:0;overflow:hidden;position:relative;">
        ${p.image_url 
          ? `<img src="${p.image_url}" alt="${escHtml(p.name)}" style="width:100%;height:100%;object-fit:cover;"
              onerror="this.src='https://via.placeholder.com/300x200?text=No+Image'"/>`
          : `<span style="font-size:5rem;">${p.image_emoji || '📦'}</span>`}
        ${p.featured ? '<span class="featured-badge">⭐ Featured</span>' : ''}
        ${discount > 0 ? `<span class="discount-badge">-${discount}%</span>` : ''}
        <button class="btn-wishlist-heart ${isWishlisted ? 'wishlisted' : ''}" 
          onclick="event.stopPropagation(); toggleWishlist(${p.id})" 
          title="${isWishlisted ? 'Remove from Wishlist' : 'Add to Wishlist'}"
          id="heart-${p.id}">
          ♥
        </button>
      </div>
      <div class="product-body">
        <div class="product-cat">${p.category_name || 'General'}</div>
        <div class="product-name">${escHtml(p.name)}</div>
        <div class="product-rating">
          <span class="stars">${'★'.repeat(Math.round(p.rating || 4))}${'☆'.repeat(5 - Math.round(p.rating || 4))}</span>
          <span class="rating-count">(${p.reviews_count || 0})</span>
        </div>
        <div class="product-price">
          <span class="price-current">₹${Number(p.price).toLocaleString('en-IN')}</span>
          ${p.original_price ? `<span class="price-original">₹${Number(p.original_price).toLocaleString('en-IN')}</span>` : ''}
        </div>
        <div class="product-stock ${p.stock > 0 ? 'in-stock' : 'out-stock'}">
          ${p.stock > 0 ? `✓ In Stock (${p.stock})` : '✗ Out of Stock'}
        </div>
        <button class="btn-add-cart" ${p.stock === 0 ? 'disabled' : ''} 
          onclick="event.stopPropagation(); addToCart(${p.id})">
          ${p.stock === 0 ? 'Out of Stock' : '🛒 Add to Cart'}
        </button>
      </div>
    </div>
  `;
}

function viewProduct(id) {
  const p = allProducts.find(x => x.id === id);
  if (!p) return;
  
  // Set modal title and data
  document.getElementById('detailTitle').textContent = p.name;
  document.getElementById('detailName').textContent = p.name;
  document.getElementById('detailCategory').textContent = p.category_name || 'General';
  document.getElementById('detailDesc').textContent = p.description || 'No description available.';
  document.getElementById('detailQty').textContent = '1';
  
  // Handle image
  const imageUrlEl = document.getElementById('detailImageUrl');
  const emojiEl = document.getElementById('detailEmoji');
  if (p.image_url) {
    imageUrlEl.src = p.image_url;
    imageUrlEl.style.display = 'block';
    emojiEl.style.display = 'none';
  } else {
    imageUrlEl.style.display = 'none';
    emojiEl.style.display = 'flex';
    emojiEl.textContent = p.image_emoji || '📦';
  }
  
  // Price and discount
  document.getElementById('detailPrice').textContent = `₹${Number(p.price).toLocaleString('en-IN')}`;
  if (p.original_price) {
    document.getElementById('detailOrigPrice').textContent = `₹${Number(p.original_price).toLocaleString('en-IN')}`;
    document.getElementById('detailOrigPrice').style.display = 'inline';
    const discount = Math.round((1 - p.price / p.original_price) * 100);
    document.getElementById('detailDiscount').textContent = `-${discount}% OFF`;
    document.getElementById('detailDiscount').style.display = 'inline';
  } else {
    document.getElementById('detailOrigPrice').style.display = 'none';
    document.getElementById('detailDiscount').style.display = 'none';
  }
  
  // Stock
  const stockEl = document.getElementById('detailStock');
  if (p.stock > 0) {
    stockEl.innerHTML = `<span class="stock-badge in-stock">✓ In Stock (${p.stock})</span>`;
  } else {
    stockEl.innerHTML = `<span class="stock-badge out-stock">✗ Out of Stock</span>`;
  }
  
  // Rating
  const rating = Math.round(p.rating || 4);
  document.getElementById('detailStars').textContent = '★'.repeat(rating) + '☆'.repeat(5 - rating);
  document.getElementById('detailRatingCount').textContent = `(${p.reviews_count || 0} reviews)`;
  
  // Store current product id for add to cart
  document.getElementById('currentProductId').value = id;
  document.getElementById('currentProductStock').value = p.stock;
  
  // Show modal
  document.getElementById('productDetailModal').style.display = 'flex';
}

function closeProductDetailModal() {
  document.getElementById('productDetailModal').style.display = 'none';
}

function incrementQty() {
  const qtyEl = document.getElementById('detailQty');
  const stock = parseInt(document.getElementById('currentProductStock').value);
  const current = parseInt(qtyEl.textContent);
  if (current < stock) qtyEl.textContent = current + 1;
}

function decrementQty() {
  const qtyEl = document.getElementById('detailQty');
  const current = parseInt(qtyEl.textContent);
  if (current > 1) qtyEl.textContent = current - 1;
}

async function addToCartFromDetail() {
  if (!token) { showAuthModal('login'); showToast('Please login to add to cart!', 'error'); return; }
  const productId = parseInt(document.getElementById('currentProductId').value);
  const quantity = parseInt(document.getElementById('detailQty').textContent);
  try {
    const data = await api('POST', '/cart/add', { product_id: productId, quantity });
    if (!data?.success) { showToast(data?.error || 'Failed to add.', 'error'); return; }
    showToast(`Added ${quantity} to cart! 🛒`, 'success');
    loadCartCount();
    closeProductDetailModal();
  } catch { showToast('Failed to add to cart.', 'error'); }
}

async function buyNowFromDetail() {
  if (!token) { showAuthModal('login'); showToast('Please login to buy!', 'error'); return; }
  const productId = parseInt(document.getElementById('currentProductId').value);
  const quantity = parseInt(document.getElementById('detailQty').textContent);
  try {
    const data = await api('POST', '/cart/add', { product_id: productId, quantity });
    if (!data?.success) { showToast(data?.error || 'Failed to add.', 'error'); return; }
    showToast(`Added ${quantity} to cart! 🛒`, 'success');
    loadCartCount();
    closeProductDetailModal();
    showPage('checkout');
    loadCheckoutSummary();
  } catch { showToast('Failed to process.', 'error'); }
}

async function addToWishlistFromDetail() {
  if (!token) { showAuthModal('login'); showToast('Please login to add to wishlist!', 'error'); return; }
  const productId = parseInt(document.getElementById('currentProductId').value);
  try {
    const data = await api('POST', '/wishlist/add', { product_id: productId });
    if (!data?.success) { showToast(data?.error || 'Failed to add.', 'error'); return; }
    showToast('Added to wishlist! ❤️', 'success');
    loadWishlistCount();
  } catch { showToast('Failed to add to wishlist.', 'error'); }
}

// ── FILTER & SORT ─────────────────────
function filterCategory(cat, btn) {
  currentCategory = cat;
  document.querySelectorAll('.cat-btn').forEach(b => b.classList.remove('active'));
  if (btn) btn.classList.add('active');
  const title = cat === 'all' ? 'All Products' : btn?.textContent || 'Products';
  document.getElementById('sectionTitle').textContent = title;
  loadProducts();
}

function applySort() {
  currentSort = document.getElementById('sortSelect').value;
  loadProducts();
}

let searchTimeout;
function handleSearch() {
  currentSearch = document.getElementById('navSearch').value.trim();
  clearTimeout(searchTimeout);
  searchTimeout = setTimeout(loadProducts, 400);
}

// ── CART ──────────────────────────────
async function addToCart(productId) {
  if (!token) { showAuthModal('login'); showToast('Please login to add to cart!', 'error'); return; }
  try {
    const data = await api('POST', '/cart/add', { product_id: productId, quantity: 1 });
    if (!data?.success) { showToast(data?.error || 'Failed to add.', 'error'); return; }
    showToast('Added to cart! 🛒', 'success');
    loadCartCount();
  } catch { showToast('Failed to add to cart.', 'error'); }
}

async function loadCartCount() {
  if (!token) return;
  try {
    const data = await api('GET', '/cart');
    document.getElementById('cartBadge').textContent = data?.count || 0;
  } catch {}
}

async function loadCart() {
  const container = document.getElementById('cartItems');
  const summary = document.getElementById('cartSummary');
  container.innerHTML = '<div class="loading">Loading cart...</div>';
  if (!token) {
    container.innerHTML = `<div class="cart-empty"><div class="empty-icon">🛒</div><p>Please <a href="#" onclick="showAuthModal('login')" style="color:var(--accent)">login</a> to view your cart.</p></div>`;
    summary.style.display = 'none'; return;
  }
  try {
    const data = await api('GET', '/cart');
    if (!data?.data?.length) {
      container.innerHTML = `<div class="cart-empty"><div class="empty-icon">🛒</div><p>Your cart is empty.</p><button class="btn-primary-lg" onclick="showPage('home')">Shop Now</button></div>`;
      summary.style.display = 'none'; return;
    }
    container.innerHTML = data.data.map(item => `
      <div class="cart-item">
        <div class="cart-item-emoji">${item.image_emoji || '📦'}</div>
        <div class="cart-item-info">
          <div class="cart-item-name">${escHtml(item.name)}</div>
          <div class="cart-item-price">₹${Number(item.price).toLocaleString('en-IN')} each</div>
          <div class="qty-controls">
            <button class="qty-btn" onclick="updateCartQty(${item.id}, ${item.quantity - 1})">−</button>
            <span class="qty-num">${item.quantity}</span>
            <button class="qty-btn" onclick="updateCartQty(${item.id}, ${item.quantity + 1})">+</button>
            <button class="btn-remove" onclick="removeFromCart(${item.id})">Remove</button>
          </div>
        </div>
        <div style="font-weight:700;color:var(--accent);font-size:1rem;white-space:nowrap;">
          ₹${(item.price * item.quantity).toLocaleString('en-IN')}
        </div>
      </div>
    `).join('');
    document.getElementById('summarySubtotal').textContent = `₹${Number(data.total).toLocaleString('en-IN')}`;
    document.getElementById('summaryTotal').textContent = `₹${Number(data.total).toLocaleString('en-IN')}`;
    summary.style.display = 'block';
    document.getElementById('cartBadge').textContent = data.count;
  } catch { container.innerHTML = '<div class="loading">Failed to load cart.</div>'; }
}

async function updateCartQty(cartId, qty) {
  if (qty < 1) { removeFromCart(cartId); return; }
  try {
    await api('PUT', `/cart/${cartId}`, { quantity: qty });
    loadCart(); loadCartCount();
  } catch {}
}

async function removeFromCart(cartId) {
  try {
    await api('DELETE', `/cart/${cartId}`);
    showToast('Removed from cart.');
    loadCart(); loadCartCount();
  } catch {}
}

// ── WISHLIST ──────────────────────────
async function loadWishlistCount() {
  if (!token) return;
  try {
    const data = await api('GET', '/wishlist');
    document.getElementById('wishlistBadge').textContent = data?.count || 0;
  } catch {}
}

async function loadWishlist() {
  const container = document.getElementById('wishlistItems');
  container.innerHTML = '<div class="loading">Loading wishlist...</div>';
  if (!token) {
    container.innerHTML = `<div class="cart-empty"><div class="empty-icon">❤️</div><p>Please <a href="#" onclick="showAuthModal('login')" style="color:var(--accent)">login</a> to view your wishlist.</p></div>`;
    return;
  }
  try {
    const data = await api('GET', '/wishlist');
    if (!data?.data?.length) {
      container.innerHTML = `<div class="cart-empty"><div class="empty-icon">❤️</div><p>Your wishlist is empty.</p><button class="btn-primary-lg" onclick="showPage('home')">Start Shopping</button></div>`;
      return;
    }
    container.innerHTML = data.data.map(item => `
      <div class="wishlist-item">
        <div class="wishlist-item-emoji">
          ${item.image_url 
            ? `<img src="${item.image_url}" alt="${escHtml(item.name)}" style="width:100%;height:100%;object-fit:cover;border-radius:10px;"
                onerror="this.src='https://via.placeholder.com/100x100?text=No+Image'"/>`
            : item.image_emoji || '📦'}
        </div>
        <div class="wishlist-item-info">
          <div class="wishlist-item-name">${escHtml(item.name)}</div>
          <div class="wishlist-item-cat">${item.category_name || 'General'}</div>
          <div class="wishlist-item-price">
            <span class="price-current">₹${Number(item.price).toLocaleString('en-IN')}</span>
            ${item.original_price ? `<span class="price-original">₹${Number(item.original_price).toLocaleString('en-IN')}</span>` : ''}
          </div>
          <div class="wishlist-item-stock ${item.stock > 0 ? 'in-stock' : 'out-stock'}">
            ${item.stock > 0 ? `✓ In Stock (${item.stock})` : '✗ Out of Stock'}
          </div>
        </div>
        <div class="wishlist-item-actions">
          <button onclick="removeFromWishlist(${item.id})"
            style="padding:0.65rem 0.75rem;background:transparent;border:1.5px solid var(--red);
            border-radius:8px;color:var(--red);cursor:pointer;font-size:0.875rem;margin-bottom:0.5rem;width:100%;"
            onmouseover="this.style.background='var(--red)';this.style.color='#fff'"
            onmouseout="this.style.background='transparent';this.style.color='var(--red)'">
            🗑️ Remove
          </button>
          <button class="btn-add-to-cart" onclick="moveWishlistToCart(${item.id})" 
            ${item.stock === 0 ? 'disabled' : ''}
            style="padding:0.65rem 0.75rem;background:var(--accent);border:none;
            border-radius:8px;color:#fff;cursor:pointer;font-size:0.875rem;width:100%;font-weight:600;">
            🛒 Add to Cart
          </button>
        </div>
      </div>
    `).join('');
    document.getElementById('wishlistBadge').textContent = data.count;
  } catch { container.innerHTML = '<div class="loading">Failed to load wishlist.</div>'; }
}

async function loadWishlistedIds() {
  if (!token) return;
  try {
    const data = await api('GET', '/wishlist');
    if (data?.data) {
      wishlistedIds = new Set(data.data.map(item => item.product_id));
    }
  } catch {}
}

async function toggleWishlist(productId) {
  if (!token) { showAuthModal('login'); showToast('Please login!', 'error'); return; }
  const isWishlisted = wishlistedIds.has(productId);
  const heartBtn = document.getElementById(`heart-${productId}`);
  if (isWishlisted) {
    // Remove from wishlist
    try {
      const data = await api('GET', '/wishlist');
      const item = data?.data?.find(i => i.product_id === productId);
      if (item) {
        await api('DELETE', `/wishlist/${item.id}`);
        wishlistedIds.delete(productId);
        if (heartBtn) heartBtn.classList.remove('wishlisted');
        showToast('Removed from wishlist!');
        loadWishlistCount();
      }
    } catch { showToast('Failed.', 'error'); }
  } else {
    // Add to wishlist
    try {
      const data = await api('POST', '/wishlist/add', { product_id: productId });
      if (!data?.success) { showToast(data?.error || 'Failed.', 'error'); return; }
      wishlistedIds.add(productId);
      if (heartBtn) heartBtn.classList.add('wishlisted');
      showToast('Added to wishlist! ❤️', 'success');
      loadWishlistCount();
    } catch { showToast('Failed.', 'error'); }
  }
}

async function addToWishlist(productId) {
  toggleWishlist(productId);
}

async function removeFromWishlist(wishlistId) {
  try {
    await api('DELETE', `/wishlist/${wishlistId}`);
    showToast('Removed from wishlist.');
    loadWishlist(); loadWishlistCount();
  } catch {}
}

async function moveWishlistToCart(wishlistId) {
  try {
    const data = await api('POST', `/wishlist/${wishlistId}/to-cart`, {});
    if (!data?.success) { showToast(data?.error || 'Failed to move.', 'error'); return; }
    showToast(data.message || 'Moved to cart!', 'success');
    loadWishlist(); loadCartCount(); loadWishlistCount();
  } catch { showToast('Failed to move to cart.', 'error'); }
}

// ── CHECKOUT ──────────────────────────
async function loadCheckoutSummary() {
  if (!token) { showPage('home'); showAuthModal('login'); return; }
  try {
    const data = await api('GET', '/cart');
    if (!data?.data?.length) { showPage('cart'); return; }
    document.getElementById('checkoutItems').innerHTML = data.data.map(item => `
      <div class="checkout-item">
        <div class="checkout-item-emoji">${item.image_emoji}</div>
        <div class="checkout-item-name">${escHtml(item.name)} × ${item.quantity}</div>
        <div class="checkout-item-price">₹${(item.price * item.quantity).toLocaleString('en-IN')}</div>
      </div>
    `).join('');
    document.getElementById('checkoutTotal').textContent = `₹${Number(data.total).toLocaleString('en-IN')}`;
    
    // Load saved address
    loadSavedAddress();
  } catch {}
}

function loadSavedAddress() {
  const savedAddr = JSON.parse(localStorage.getItem('savedAddress') || 'null');
  if (savedAddr) {
    // Show saved address
    document.getElementById('savedNameView').textContent = savedAddr.name || 'Your Name';
    document.getElementById('savedPhoneView').textContent = savedAddr.phone || '9876543210';
    document.getElementById('savedAddressView').textContent = savedAddr.address || 'Address';
    document.getElementById('savedAddressView').style.display = 'block';
    document.getElementById('addressFormView').style.display = 'none';
    document.getElementById('changeAddressBtn').style.display = 'inline-block';
  } else {
    // Show form for first time
    document.getElementById('savedAddressView').style.display = 'none';
    document.getElementById('addressFormView').style.display = 'block';
    document.getElementById('changeAddressBtn').style.display = 'none';
  }
}

function toggleAddressEdit() {
  const formView = document.getElementById('addressFormView');
  const savedView = document.getElementById('savedAddressView');
  const isFormVisible = formView.style.display !== 'none';
  
  if (isFormVisible) {
    formView.style.display = 'none';
    savedView.style.display = 'block';
  } else {
    formView.style.display = 'block';
    savedView.style.display = 'none';
  }
}

function saveAndUseAddress() {
  const name = document.getElementById('shipName').value.trim();
  const phone = document.getElementById('shipPhone').value.trim();
  const address = document.getElementById('shipAddress').value.trim();
  
  if (!name || !phone || !address) {
    showToast('Please fill all address fields!', 'error');
    return;
  }
  
  const savedAddr = { name, phone, address };
  localStorage.setItem('savedAddress', JSON.stringify(savedAddr));
  
  // Update display
  document.getElementById('savedNameView').textContent = name;
  document.getElementById('savedPhoneView').textContent = phone;
  document.getElementById('savedAddressView').textContent = address;
  document.getElementById('addressFormView').style.display = 'none';
  document.getElementById('savedAddressView').style.display = 'block';
  document.getElementById('changeAddressBtn').style.display = 'inline-block';
  
  showToast('Address saved successfully! ✓', 'success');
}

async function placeOrder() {
  // Check if form is visible (user editing)
  const formVisible = document.getElementById('addressFormView').style.display !== 'none';
  let address, name, phone;
  
  if (formVisible) {
    // Get from form
    address = document.getElementById('shipAddress').value.trim();
    name = document.getElementById('shipName').value.trim();
    phone = document.getElementById('shipPhone').value.trim();
    if (!address) { showToast('Please enter shipping address!', 'error'); return; }
  } else {
    // Get from saved address
    const savedAddr = JSON.parse(localStorage.getItem('savedAddress') || 'null');
    if (!savedAddr) { showToast('Please add an address!', 'error'); return; }
    name = savedAddr.name;
    phone = savedAddr.phone;
    address = savedAddr.address;
  }
  
  const notes = document.getElementById('orderNotes').value.trim();
  const fullAddress = `${name}, ${phone}\n${address}`;
  const btn = document.getElementById('placeOrderBtn');
  btn.textContent = 'Placing Order...'; btn.disabled = true;
  try {
    const data = await api('POST', '/orders', { shipping_address: fullAddress, notes });
    if (!data?.success) { 
      showToast(data?.error || 'Failed to place order.', 'error'); 
      btn.textContent = 'Place Order →'; btn.disabled = false; 
      return; 
    }
    
    // Save address for future orders
    const savedAddr = { name, phone, address };
    localStorage.setItem('savedAddress', JSON.stringify(savedAddr));
    
    document.getElementById('successOrderId').textContent = `#${data.order_id}`;
    
    // Clear checkout form
    document.getElementById('shipName').value = '';
    document.getElementById('shipPhone').value = '';
    document.getElementById('shipAddress').value = '';
    document.getElementById('orderNotes').value = '';
    
    loadCartCount();
    showPage('success');
    window.scrollTo(0, 0);
    showToast('Order placed successfully! 🎉', 'success');
  } catch (e) { 
    showToast('Failed to place order.', 'error'); 
    btn.textContent = 'Place Order →'; btn.disabled = false;
  }
}

// ── ORDERS ────────────────────────────
async function loadOrders() {
  if (!token) { showPage('home'); showAuthModal('login'); return; }
  const container = document.getElementById('ordersList');
  container.innerHTML = '<div class="loading">Loading orders...</div>';
  try {
    const data = await api('GET', '/orders/my');
    if (!data?.data?.length) {
      container.innerHTML = `<div class="cart-empty"><div class="empty-icon">📦</div><p>No orders yet.</p><button class="btn-primary-lg" onclick="showPage('home')">Start Shopping</button></div>`;
      return;
    }
    container.innerHTML = data.data.map(o => `
      <div class="order-card">
        <div class="order-header">
          <div>
            <div class="order-id">Order #${o.id}</div>
            <div class="order-date">${new Date(o.created_at).toLocaleDateString('en-IN', {day:'numeric',month:'long',year:'numeric'})}</div>
          </div>
          <span class="order-status status-${o.status}">${o.status.toUpperCase()}</span>
        </div>
        <div class="order-items-list">
          ${(o.items || []).map(i => `<span class="order-item-chip">${i.image_emoji} ${i.name} ×${i.quantity}</span>`).join('')}
        </div>
       <div class="order-footer">
  <div class="order-total">Total: ₹${Number(o.total_amount).toLocaleString('en-IN')}</div>
  <div class="order-dates">
    <span>📅 Ordered: ${new Date(o.created_at).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'})}</span>
    ${o.estimated_delivery ? `<span>🚚 Est. Delivery: ${new Date(o.estimated_delivery).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'})}</span>` : ''}
    ${o.delivered_at ? `<span>✅ Delivered: ${new Date(o.delivered_at).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'})}</span>` : ''}
  </div>
</div>
        <button class="btn-track-order" onclick="showTrackingModal(${o.id}, ${o.id})">📍 Track Order</button>
      </div>
    `).join('');
  } catch { container.innerHTML = '<div class="loading">Failed to load orders.</div>'; }
}

// ── PROFILE ───────────────────────────
async function loadProfile() {
  if (!token) { showPage('home'); return; }
  try {
    const data = await api('GET', '/auth/me');
    if (!data?.user) return;
    const u = data.user;
    document.getElementById('profileAvatar').textContent = u.name.charAt(0).toUpperCase();
    document.getElementById('profileInfo').innerHTML = `
      <div class="profile-row"><span class="profile-label">Name</span><span class="profile-value">${u.name}</span></div>
      <div class="profile-row"><span class="profile-label">Email</span><span class="profile-value">${u.email}</span></div>
      <div class="profile-row"><span class="profile-label">Role</span><span class="profile-value" style="text-transform:capitalize">${u.role}</span></div>
      <div class="profile-row"><span class="profile-label">Member Since</span><span class="profile-value">${new Date(u.created_at).toLocaleDateString('en-IN',{year:'numeric',month:'long'})}</span></div>
    `;
  } catch {}
}

// ── ADMIN DASHBOARD ───────────────────
async function loadAdminDashboard() {
  if (currentUser?.role !== 'admin') { showPage('home'); return; }
  try {
    const data = await api('GET', '/orders/admin/stats');
    if (data?.data) {
      const s = data.data;
      document.getElementById('adminStats').innerHTML = `
        <div class="admin-stat"><div class="admin-stat-num">₹${Number(s.total_revenue||0).toLocaleString('en-IN')}</div><div class="admin-stat-label">Total Revenue</div></div>
        <div class="admin-stat"><div class="admin-stat-num">${s.total_orders||0}</div><div class="admin-stat-label">Total Orders</div></div>
        <div class="admin-stat"><div class="admin-stat-num">${s.total_products||0}</div><div class="admin-stat-label">Products</div></div>
        <div class="admin-stat"><div class="admin-stat-num">${s.total_users||0}</div><div class="admin-stat-label">Customers</div></div>
      `;
    }
    loadAdminProducts();
  } catch {}
}

async function loadAdminProducts() {
  const container = document.getElementById('adminProductsTable');
  try {
    const data = await api('GET', '/products');
    if (!data?.data) return;
    container.innerHTML = `
      <table class="admin-table">
        <thead><tr><th>Product</th><th>Category</th><th>Price</th><th>Stock</th><th>Featured</th><th>Actions</th></tr></thead>
        <tbody>
          ${data.data.map(p => `
            <tr>
              <td>${p.image_emoji} ${escHtml(p.name)}</td>
              <td>${p.category_name || '-'}</td>
              <td>₹${Number(p.price).toLocaleString('en-IN')}</td>
              <td>${p.stock}</td>
              <td>${p.featured ? '⭐' : '-'}</td>
              <td>
                <button class="btn-edit" onclick="openProductModal(${p.id})">Edit</button>
                <button class="btn-del" onclick="deleteProduct(${p.id})">Delete</button>
              </td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    `;
  } catch {}
}

async function loadAdminOrders() {
  const container = document.getElementById('adminOrdersTable');
  try {
    const data = await api('GET', '/orders/admin/all');
    if (!data?.data) return;
    container.innerHTML = `
      <table class="admin-table">
        <thead><tr><th>Order ID</th><th>Customer</th><th>Amount</th><th>Status</th><th>Date</th><th>Action</th></tr></thead>
        <tbody>
          ${data.data.map(o => `
            <tr>
              <td>#${o.id}</td>
              <td>${escHtml(o.user_name)}<br><small style="color:var(--text3)">${o.email}</small></td>
              <td>₹${Number(o.total_amount).toLocaleString('en-IN')}</td>
              <td><span class="order-status status-${o.status}">${o.status}</span></td>
              <td>${new Date(o.created_at).toLocaleDateString('en-IN')}</td>
              <td>
                <button class="btn-edit" onclick="openTrackingUpdateModal(${o.id})">📍 Track</button>
                <select class="status-select" onchange="updateOrderStatus(${o.id}, this.value)">
                  <option value="pending" ${o.status==='pending'?'selected':''}>Pending</option>
                  <option value="confirmed" ${o.status==='confirmed'?'selected':''}>Confirmed</option>
                  <option value="shipped" ${o.status==='shipped'?'selected':''}>Shipped</option>
                  <option value="delivered" ${o.status==='delivered'?'selected':''}>Delivered</option>
                  <option value="cancelled" ${o.status==='cancelled'?'selected':''}>Cancelled</option>
                </select>
              </td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    `;
  } catch {}
}

function showAdminTab(tab, btn) {
  document.querySelectorAll('.admin-tab').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  document.getElementById('adminProducts').style.display = tab === 'products' ? 'block' : 'none';
  document.getElementById('adminOrders').style.display = tab === 'orders' ? 'block' : 'none';
  if (tab === 'orders') loadAdminOrders();
}

async function updateOrderStatus(id, status) {
  try {
    await api('PATCH', `/orders/${id}/status`, { status });
    showToast('Order status updated!', 'success');
  } catch {}
}

// ── ADMIN PRODUCT MODAL ───────────────
function openProductModal(id = null) {
  document.getElementById('productModal').style.display = 'flex';
  document.getElementById('productError').textContent = '';
  if (id) {
    const p = allProducts.find(x => x.id === id) || {};
    document.getElementById('productModalTitle').textContent = 'Edit Product';
    document.getElementById('editProductId').value = id;
    document.getElementById('pName').value = p.name || '';
    document.getElementById('pEmoji').value = p.image_emoji || '';
    document.getElementById('pDesc').value = p.description || '';
    document.getElementById('pPrice').value = p.price || '';
    document.getElementById('pOrigPrice').value = p.original_price || '';
    document.getElementById('pStock').value = p.stock || '';
    document.getElementById('pCategory').value = p.category_id || '';
    document.getElementById('pRating').value = p.rating || '';
    document.getElementById('pReviewsCount').value = p.reviews_count || '';
    document.getElementById('pFeatured').checked = p.featured || false;
  } else {
    document.getElementById('productModalTitle').textContent = 'Add Product';
    document.getElementById('editProductId').value = '';
    document.getElementById('pName').value = '';
    document.getElementById('pEmoji').value = '📦';
    document.getElementById('pDesc').value = '';
    document.getElementById('pPrice').value = '';
    document.getElementById('pOrigPrice').value = '';
    document.getElementById('pStock').value = '';
    document.getElementById('pCategory').value = '';
    document.getElementById('pRating').value = '';
    document.getElementById('pReviewsCount').value = '';
    document.getElementById('pFeatured').checked = false;
  }
}

function closeProductModal() {
  document.getElementById('productModal').style.display = 'none';
}

async function saveProduct() {
  const id = document.getElementById('editProductId').value;
  const body = {
    name: document.getElementById('pName').value.trim(),
    image_emoji: document.getElementById('pEmoji').value.trim() || '📦',
    description: document.getElementById('pDesc').value.trim(),
    price: parseFloat(document.getElementById('pPrice').value),
    original_price: parseFloat(document.getElementById('pOrigPrice').value) || null,
    stock: parseInt(document.getElementById('pStock').value),
    category_id: document.getElementById('pCategory').value || null,
    rating: parseFloat(document.getElementById('pRating').value) || null,
    reviews_count: parseInt(document.getElementById('pReviewsCount').value) || 0,
    featured: document.getElementById('pFeatured').checked,
  };
  const errEl = document.getElementById('productError');
  if (!body.name || !body.price) { errEl.textContent = 'Name and price are required.'; return; }
  try {
    const data = id
      ? await api('PUT', `/products/${id}`, body)
      : await api('POST', '/products', body);
    if (!data?.success) { errEl.textContent = data?.error || 'Failed.'; return; }
    closeProductModal();
    loadProducts();
    loadAdminProducts();
    showToast(id ? 'Product updated!' : 'Product added!', 'success');
  } catch { errEl.textContent = 'Network error.'; }
}

async function deleteProduct(id) {
  if (!confirm('Delete this product?')) return;
  try {
    await api('DELETE', `/products/${id}`);
    showToast('Product deleted!', 'success');
    loadProducts();
    loadAdminProducts();
  } catch { showToast('Failed to delete.', 'error'); }
}

// ── ORDER TRACKING ───────────────────
async function showTrackingModal(orderId, displayId) {
  document.getElementById('trackingModal').style.display = 'flex';
  document.getElementById('trackingTitle').textContent = `Order Tracking #${displayId}`;
  document.getElementById('trackingContent').innerHTML = '<div class="loading">Loading tracking...</div>';
  try {
    const data = await api('GET', `/orders/${orderId}/tracking`);
    if (!data?.success || !data.data?.length) {
      document.getElementById('trackingContent').innerHTML = '<div class="loading">No tracking data available.</div>';
      return;
    }
    const timeline = data.data.map((t, i) => {
      const isLast = i === data.data.length - 1;
      const stageEmojis = {
        'order_placed': '📦',
        'packed': '📋',
        'in_transit': '🚚',
        'out_for_delivery': '📍',
        'delivered': '✅'
      };
      const emoji = stageEmojis[t.stage] || '📍';
      return `
        <div class="tracking-item ${isLast ? 'latest' : ''}">
          <div class="tracking-dot">${emoji}</div>
          <div class="tracking-content">
            <div class="tracking-stage">${(t.stage || '').replace(/_/g, ' ').toUpperCase()}</div>
            ${t.location ? `<div class="tracking-location">📍 ${escHtml(t.location)}</div>` : ''}
            <div class="tracking-time">${new Date(t.created_at).toLocaleDateString('en-IN', {day:'numeric',month:'long',year:'numeric'})} at ${new Date(t.created_at).toLocaleTimeString('en-IN', {hour:'2-digit',minute:'2-digit'})}</div>
            ${t.description ? `<div class="tracking-desc">${escHtml(t.description)}</div>` : ''}
            ${t.estimated_delivery ? `<div class="tracking-delivery">📅 Est. Delivery: ${new Date(t.estimated_delivery).toLocaleDateString('en-IN', {day:'numeric',month:'long'})}</div>` : ''}
          </div>
        </div>
      `;
    }).join('');
    document.getElementById('trackingContent').innerHTML = `<div class="tracking-timeline">${timeline}</div>`;
  } catch { document.getElementById('trackingContent').innerHTML = '<div class="loading">Failed to load tracking.</div>'; }
}

function closeTrackingModal() {
  document.getElementById('trackingModal').style.display = 'none';
}

// ADMIN: TRACKING UPDATE MODAL
function openTrackingUpdateModal(orderId) {
  document.getElementById('trackingUpdateModal').style.display = 'flex';
  document.getElementById('trackingOrderId').value = orderId;
  document.getElementById('trackingStage').value = 'out_for_delivery';
  document.getElementById('trackingLocation').value = '';
  document.getElementById('trackingDescription').value = '';
  document.getElementById('trackingEstDelivery').value = '';
  document.getElementById('trackingUpdateError').textContent = '';
  
  // Set estimated delivery to 2-3 days from now
  const estDate = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000);
  document.getElementById('trackingEstDelivery').value = estDate.toISOString().split('T')[0];
}

function closeTrackingUpdateModal() {
  document.getElementById('trackingUpdateModal').style.display = 'none';
}

async function saveTrackingUpdate() {
  const orderId = document.getElementById('trackingOrderId').value;
  const stage = document.getElementById('trackingStage').value;
  const location = document.getElementById('trackingLocation').value.trim();
  const description = document.getElementById('trackingDescription').value.trim();
  const estDelivery = document.getElementById('trackingEstDelivery').value;
  const errEl = document.getElementById('trackingUpdateError');
  
  if (!stage || !location) {
    errEl.textContent = 'Stage and location are required.';
    return;
  }
  
  try {
    const data = await api('POST', `/orders/${orderId}/tracking`, {
      stage,
      location,
      description: description || undefined,
      estimated_delivery: estDelivery || undefined
    });
    
    if (!data?.success) {
      errEl.textContent = data?.error || 'Failed to update.';
      return;
    }
    
    showToast('Tracking updated successfully! 📍', 'success');
    closeTrackingUpdateModal();
    loadAdminOrders();
  } catch (err) {
    errEl.textContent = 'Network error.';
  }
}

// ── UTILS ─────────────────────────────
function escHtml(str) {
  return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}

function showToast(msg, type = 'success') {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.className = `toast ${type} show`;
  setTimeout(() => t.classList.remove('show'), 3000);
}

document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    closeAuthModal();
    closeProductModal();
    closeProductDetailModal();
    closeTrackingModal();
    closeTrackingUpdateModal();
    closeDropdown();
  }
});
