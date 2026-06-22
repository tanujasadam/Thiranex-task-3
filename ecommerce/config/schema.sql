CREATE DATABASE IF NOT EXISTS ecommerce_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE ecommerce_db;

CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  password VARCHAR(255) NOT NULL,
  role ENUM('admin','user') DEFAULT 'user',
  phone VARCHAR(20),
  address TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS categories (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  icon VARCHAR(10) DEFAULT '📦',
  display_order INT DEFAULT 0
);

CREATE TABLE IF NOT EXISTS products (
  id INT AUTO_INCREMENT PRIMARY KEY,
  category_id INT,
  name VARCHAR(255) NOT NULL,
  description TEXT,
  price DECIMAL(10,2) NOT NULL,
  original_price DECIMAL(10,2),
  stock INT DEFAULT 0,
  image_emoji VARCHAR(10) DEFAULT '📦',
  rating DECIMAL(3,1) DEFAULT 4.0,
  reviews_count INT DEFAULT 0,
  featured BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS orders (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  total_amount DECIMAL(10,2) NOT NULL,
  status ENUM('pending','confirmed','shipped','delivered','cancelled') DEFAULT 'pending',
  payment_status ENUM('pending','paid','failed') DEFAULT 'pending',
  payment_method VARCHAR(50) DEFAULT 'dummy',
  shipping_address TEXT,
  notes TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS order_items (
  id INT AUTO_INCREMENT PRIMARY KEY,
  order_id INT NOT NULL,
  product_id INT NOT NULL,
  quantity INT NOT NULL,
  price DECIMAL(10,2) NOT NULL,
  FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
  FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS cart (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  product_id INT NOT NULL,
  quantity INT DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY unique_cart_item (user_id, product_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS wishlist (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  product_id INT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY unique_wishlist_item (user_id, product_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS order_tracking (
  id INT AUTO_INCREMENT PRIMARY KEY,
  order_id INT NOT NULL,
  stage VARCHAR(50) NOT NULL,
  status VARCHAR(50),
  location VARCHAR(255),
  description TEXT,
  estimated_delivery DATE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
);

INSERT INTO users (name, email, password, role) VALUES
('Admin User', 'admin@store.com', '$2a$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/lewfBkDmn6DzJsJGy', 'admin');

INSERT INTO categories (name, icon, display_order) VALUES
('Electronics','💻',1),('Clothing','👕',2),('Books','📚',3),
('Home & Kitchen','🏠',4),('Sports','⚽',5),('Beauty','💄',6);

INSERT INTO products (category_id, name, description, price, original_price, stock, image_emoji, rating, reviews_count, featured) VALUES
(1,'Wireless Headphones','Premium noise-cancelling wireless headphones with 30hr battery life.',2999.00,4999.00,50,'🎧',4.5,128,TRUE),
(1,'Smart Watch','Feature-rich smartwatch with health tracking and GPS.',8999.00,12999.00,30,'⌚',4.3,95,TRUE),
(1,'Bluetooth Speaker','Portable waterproof speaker with 360 sound and 24hr playtime.',1999.00,3499.00,75,'🔊',4.4,210,FALSE),
(1,'USB-C Hub','7-in-1 USB-C hub with HDMI and fast charging.',1499.00,2499.00,100,'🔌',4.2,67,FALSE),
(2,'Classic T-Shirt','100% cotton premium quality t-shirt.',499.00,799.00,200,'👕',4.1,342,FALSE),
(2,'Denim Jacket','Stylish denim jacket with modern slim fit design.',1799.00,2999.00,45,'🧥',4.3,88,TRUE),
(2,'Running Shoes','Lightweight breathable running shoes with cushioned sole.',2499.00,3999.00,60,'👟',4.6,175,TRUE),
(3,'JavaScript Mastery','Complete guide to modern JavaScript and ES6+.',599.00,899.00,150,'📖',4.7,412,FALSE),
(3,'Clean Code','A handbook of agile software craftsmanship.',699.00,999.00,80,'📗',4.8,589,TRUE),
(4,'Coffee Maker','Automatic drip coffee maker with built-in grinder.',3499.00,5999.00,25,'☕',4.4,134,FALSE),
(4,'Air Fryer','5.5L digital air fryer with 8 preset cooking modes.',4999.00,7999.00,20,'🍳',4.6,267,TRUE),
(5,'Yoga Mat','Non-slip premium yoga mat 6mm thick.',899.00,1499.00,90,'🧘',4.5,198,FALSE),
(6,'Skincare Set','Complete skincare set with cleanser toner and moisturizer.',1299.00,2199.00,55,'✨',4.3,156,FALSE);
