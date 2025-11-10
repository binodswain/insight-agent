-- Ecommerce Database Schema with Sample Data (PostgreSQL)
-- Created: October 29, 2025

-- ============================================================================
-- TABLE CREATION (DDL)
-- ============================================================================

-- Users/Customers Table
CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    username VARCHAR(50) UNIQUE NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    first_name VARCHAR(50),
    last_name VARCHAR(50),
    phone VARCHAR(20),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    is_active BOOLEAN DEFAULT TRUE
);

-- Categories Table
CREATE TABLE IF NOT EXISTS categories (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) UNIQUE NOT NULL,
    description TEXT,
    image_url VARCHAR(255),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    is_active BOOLEAN DEFAULT TRUE
);

-- Products Table
CREATE TABLE IF NOT EXISTS products (
    id SERIAL PRIMARY KEY,
    name VARCHAR(200) NOT NULL,
    description TEXT,
    category_id INT NOT NULL,
    price DECIMAL(10, 2) NOT NULL,
    cost DECIMAL(10, 2),
    stock_quantity INT DEFAULT 0,
    sku VARCHAR(50) UNIQUE NOT NULL,
    image_url VARCHAR(255),
    rating DECIMAL(3, 2) DEFAULT 0,
    review_count INT DEFAULT 0,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (category_id) REFERENCES categories(id)
);

CREATE INDEX idx_category_id ON products(category_id);
CREATE INDEX idx_sku ON products(sku);

-- Orders Table
CREATE TABLE IF NOT EXISTS orders (
    id SERIAL PRIMARY KEY,
    user_id INT NOT NULL,
    order_number VARCHAR(50) UNIQUE NOT NULL,
    order_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    total_amount DECIMAL(10, 2) NOT NULL,
    tax_amount DECIMAL(10, 2) DEFAULT 0,
    shipping_amount DECIMAL(10, 2) DEFAULT 0,
    status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'shipped', 'delivered', 'cancelled')),
    payment_method VARCHAR(20) DEFAULT 'credit_card' CHECK (payment_method IN ('credit_card', 'debit_card', 'paypal', 'upi', 'bank_transfer')),
    payment_status VARCHAR(20) DEFAULT 'unpaid' CHECK (payment_status IN ('unpaid', 'paid', 'failed', 'refunded')),
    shipping_address TEXT,
    billing_address TEXT,
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE INDEX idx_user_id ON orders(user_id);
CREATE INDEX idx_order_date ON orders(order_date);
CREATE INDEX idx_status ON orders(status);

-- Order Items Table
CREATE TABLE IF NOT EXISTS order_items (
    id SERIAL PRIMARY KEY,
    order_id INT NOT NULL,
    product_id INT NOT NULL,
    quantity INT NOT NULL,
    unit_price DECIMAL(10, 2) NOT NULL,
    total_price DECIMAL(10, 2) NOT NULL,
    discount_amount DECIMAL(10, 2) DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
    FOREIGN KEY (product_id) REFERENCES products(id)
);

CREATE INDEX idx_order_id_items ON order_items(order_id);
CREATE INDEX idx_product_id_items ON order_items(product_id);

-- Shopping Cart Table
CREATE TABLE IF NOT EXISTS shopping_cart (
    id SERIAL PRIMARY KEY,
    user_id INT NOT NULL UNIQUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX idx_user_id_cart ON shopping_cart(user_id);

-- Cart Items Table
CREATE TABLE IF NOT EXISTS cart_items (
    id SERIAL PRIMARY KEY,
    cart_id INT NOT NULL,
    product_id INT NOT NULL,
    quantity INT NOT NULL DEFAULT 1,
    added_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (cart_id) REFERENCES shopping_cart(id) ON DELETE CASCADE,
    FOREIGN KEY (product_id) REFERENCES products(id),
    UNIQUE(cart_id, product_id)
);

CREATE INDEX idx_cart_id ON cart_items(cart_id);
CREATE INDEX idx_product_id_cart ON cart_items(product_id);

-- Product Reviews Table
CREATE TABLE IF NOT EXISTS product_reviews (
    id SERIAL PRIMARY KEY,
    product_id INT NOT NULL,
    user_id INT NOT NULL,
    order_id INT NOT NULL,
    rating INT NOT NULL CHECK (rating >= 1 AND rating <= 5),
    title VARCHAR(200),
    comment TEXT,
    helpful_count INT DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (product_id) REFERENCES products(id),
    FOREIGN KEY (user_id) REFERENCES users(id),
    FOREIGN KEY (order_id) REFERENCES orders(id)
);

CREATE INDEX idx_product_id_reviews ON product_reviews(product_id);
CREATE INDEX idx_user_id_reviews ON product_reviews(user_id);
CREATE INDEX idx_rating ON product_reviews(rating);

-- Discounts/Coupons Table
CREATE TABLE IF NOT EXISTS coupons (
    id SERIAL PRIMARY KEY,
    code VARCHAR(50) UNIQUE NOT NULL,
    description TEXT,
    discount_type VARCHAR(20) NOT NULL CHECK (discount_type IN ('percentage', 'fixed')),
    discount_value DECIMAL(10, 2) NOT NULL,
    min_purchase_amount DECIMAL(10, 2) DEFAULT 0,
    max_usage_count INT,
    current_usage_count INT DEFAULT 0,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_code ON coupons(code);
CREATE INDEX idx_active ON coupons(is_active);

-- Wishlist Table
CREATE TABLE IF NOT EXISTS wishlist (
    id SERIAL PRIMARY KEY,
    user_id INT NOT NULL,
    product_id INT NOT NULL,
    added_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (product_id) REFERENCES products(id),
    UNIQUE(user_id, product_id)
);

CREATE INDEX idx_user_id_wishlist ON wishlist(user_id);

-- ============================================================================
-- SEED DATA
-- ============================================================================

-- Insert Users (50 users)
INSERT INTO users (username, email, first_name, last_name, phone, is_active) VALUES
('john_doe', 'john@example.com', 'John', 'Doe', '9876543210', TRUE),
('jane_smith', 'jane@example.com', 'Jane', 'Smith', '9876543211', TRUE),
('mike_wilson', 'mike@example.com', 'Mike', 'Wilson', '9876543212', TRUE),
('sarah_jones', 'sarah@example.com', 'Sarah', 'Jones', '9876543213', TRUE),
('david_brown', 'david@example.com', 'David', 'Brown', '9876543214', TRUE),
('emily_davis', 'emily@example.com', 'Emily', 'Davis', '9876543215', TRUE),
('robert_miller', 'robert@example.com', 'Robert', 'Miller', '9876543216', TRUE),
('lisa_anderson', 'lisa@example.com', 'Lisa', 'Anderson', '9876543217', TRUE),
('james_taylor', 'james@example.com', 'James', 'Taylor', '9876543218', TRUE),
('mary_thomas', 'mary@example.com', 'Mary', 'Thomas', '9876543219', TRUE),
('alex_kumar', 'alex@example.com', 'Alex', 'Kumar', '9876543220', TRUE),
('priya_singh', 'priya@example.com', 'Priya', 'Singh', '9876543221', TRUE),
('vikram_patel', 'vikram@example.com', 'Vikram', 'Patel', '9876543222', TRUE),
('anjali_gupta', 'anjali@example.com', 'Anjali', 'Gupta', '9876543223', TRUE),
('arjun_reddy', 'arjun@example.com', 'Arjun', 'Reddy', '9876543224', TRUE),
('neha_sharma', 'neha@example.com', 'Neha', 'Sharma', '9876543225', TRUE),
('rohan_verma', 'rohan@example.com', 'Rohan', 'Verma', '9876543226', TRUE),
('pooja_malik', 'pooja@example.com', 'Pooja', 'Malik', '9876543227', TRUE),
('aditya_nair', 'aditya@example.com', 'Aditya', 'Nair', '9876543228', TRUE),
('kavya_iyer', 'kavya@example.com', 'Kavya', 'Iyer', '9876543229', TRUE),
('rajesh_kumar', 'rajesh@example.com', 'Rajesh', 'Kumar', '9876543230', TRUE),
('divya_chopra', 'divya@example.com', 'Divya', 'Chopra', '9876543231', TRUE),
('nikhil_ghosh', 'nikhil@example.com', 'Nikhil', 'Ghosh', '9876543232', TRUE),
('shreya_bhat', 'shreya@example.com', 'Shreya', 'Bhat', '9876543233', TRUE),
('varun_sinha', 'varun@example.com', 'Varun', 'Sinha', '9876543234', TRUE),
('swati_ray', 'swati@example.com', 'Swati', 'Ray', '9876543235', TRUE),
('harsh_saxena', 'harsh@example.com', 'Harsh', 'Saxena', '9876543236', TRUE),
('ananya_kapoor', 'ananya@example.com', 'Ananya', 'Kapoor', '9876543237', TRUE),
('siddharth_rao', 'siddharth@example.com', 'Siddharth', 'Rao', '9876543238', TRUE),
('meera_menon', 'meera@example.com', 'Meera', 'Menon', '9876543239', TRUE),
('ashok_pillai', 'ashok@example.com', 'Ashok', 'Pillai', '9876543240', TRUE),
('ritika_das', 'ritika@example.com', 'Ritika', 'Das', '9876543241', TRUE),
('akshay_joshi', 'akshay@example.com', 'Akshay', 'Joshi', '9876543242', TRUE),
('pallavi_sengupta', 'pallavi@example.com', 'Pallavi', 'Sengupta', '9876543243', TRUE),
('deepak_mishra', 'deepak@example.com', 'Deepak', 'Mishra', '9876543244', TRUE),
('sneha_paul', 'sneha@example.com', 'Sneha', 'Paul', '9876543245', TRUE),
('manish_gupta', 'manish@example.com', 'Manish', 'Gupta', '9876543246', TRUE),
('dimple_sharma', 'dimple@example.com', 'Dimple', 'Sharma', '9876543247', TRUE),
('sameer_khan', 'sameer@example.com', 'Sameer', 'Khan', '9876543248', TRUE),
('isha_pandey', 'isha@example.com', 'Isha', 'Pandey', '9876543249', TRUE),
('rahul_mishra', 'rahul@example.com', 'Rahul', 'Mishra', '9876543250', TRUE),
('tanvi_kulkarni', 'tanvi@example.com', 'Tanvi', 'Kulkarni', '9876543251', TRUE),
('vivek_shah', 'vivek@example.com', 'Vivek', 'Shah', '9876543252', TRUE),
('anira_bhattacharya', 'anira@example.com', 'Anira', 'Bhattacharya', '9876543253', TRUE),
('gaurav_jain', 'gaurav@example.com', 'Gaurav', 'Jain', '9876543254', TRUE),
('simran_agarwal', 'simran@example.com', 'Simran', 'Agarwal', '9876543255', TRUE),
('aryan_dutta', 'aryan@example.com', 'Aryan', 'Dutta', '9876543256', TRUE),
('harini_subramanian', 'harini@example.com', 'Harini', 'Subramanian', '9876543257', TRUE),
('karan_yadav', 'karan@example.com', 'Karan', 'Yadav', '9876543258', TRUE),
('nisha_lohani', 'nisha@example.com', 'Nisha', 'Lohani', '9876543259', TRUE);

-- Insert Categories
INSERT INTO categories (name, description, is_active) VALUES
('Electronics', 'Electronic devices and gadgets', TRUE),
('Clothing', 'Apparel and fashion items', TRUE),
('Books', 'Physical and digital books', TRUE),
('Home & Garden', 'Home furnishings and garden supplies', TRUE),
('Sports & Outdoors', 'Sports equipment and outdoor gear', TRUE),
('Beauty & Personal Care', 'Beauty products and personal care items', TRUE),
('Toys & Games', 'Toys and gaming products', TRUE),
('Grocery', 'Food and grocery items', TRUE);

-- Insert Products (65 products)
INSERT INTO products (name, description, category_id, price, cost, stock_quantity, sku, rating, review_count, is_active) VALUES
('Wireless Bluetooth Headphones', 'High-quality wireless headphones with noise cancellation', 1, 2999.00, 1500.00, 150, 'SKU-WBH-001', 4.5, 125, TRUE),
('USB-C Fast Charger', 'Super fast 65W USB-C charger compatible with all devices', 1, 1299.00, 600.00, 200, 'SKU-UFC-001', 4.7, 98, TRUE),
('4K Webcam', 'Professional 4K resolution webcam for streaming and video calls', 1, 5999.00, 3000.00, 50, 'SKU-4KW-001', 4.6, 45, TRUE),
('Portable Power Bank', '20000mAh portable power bank with fast charging', 1, 1899.00, 900.00, 300, 'SKU-PPB-001', 4.4, 210, TRUE),
('Smart Watch', 'Fitness tracking smartwatch with heart rate monitor', 1, 7999.00, 4000.00, 80, 'SKU-SWT-001', 4.3, 156, TRUE),
('USB Hub 7 Port', '7-port USB 3.0 hub with power adapter', 1, 1599.00, 700.00, 180, 'SKU-UH7-001', 4.3, 78, TRUE),
('Wireless Mouse', 'Silent wireless mouse with precision tracking', 1, 899.00, 400.00, 250, 'SKU-WMS-001', 4.4, 156, TRUE),
('Mechanical Keyboard', 'RGB mechanical keyboard with cherry switches', 1, 3499.00, 1600.00, 120, 'SKU-MKB-001', 4.7, 234, TRUE),
('Laptop Stand', 'Adjustable aluminum laptop stand', 1, 1299.00, 500.00, 200, 'SKU-LPS-001', 4.5, 89, TRUE),
('Screen Protector', 'Tempered glass screen protector for laptops', 1, 399.00, 150.00, 400, 'SKU-SPR-001', 4.2, 67, TRUE),
('HDMI Cable 2m', 'High-speed HDMI 2.1 cable', 1, 499.00, 200.00, 350, 'SKU-HDC-001', 4.4, 123, TRUE),
('Wireless Charger', 'Fast wireless charging pad 15W', 1, 1099.00, 450.00, 280, 'SKU-WCH-001', 4.6, 145, TRUE),
('Portable SSD 1TB', '1TB portable external SSD', 1, 7999.00, 3500.00, 70, 'SKU-SSD-001', 4.8, 298, TRUE),
('Webcam Cover', 'Privacy webcam covers pack of 3', 1, 299.00, 100.00, 500, 'SKU-WCC-001', 4.3, 45, TRUE),
('Cable Organizer', 'Desktop cable management organizer', 1, 599.00, 250.00, 300, 'SKU-COR-001', 4.2, 56, TRUE),

('Men''s Cotton T-Shirt', 'Premium quality cotton t-shirt', 2, 499.00, 200.00, 500, 'SKU-MCT-001', 4.2, 87, TRUE),
('Women''s Jeans', 'Classic blue denim jeans', 2, 1299.00, 500.00, 300, 'SKU-WDJ-001', 4.5, 234, TRUE),
('Sports Running Shoes', 'Comfortable running shoes with cushioning', 2, 4999.00, 2000.00, 200, 'SKU-SRS-001', 4.6, 189, TRUE),
('Formal Business Shirt', 'Professional formal shirt for office wear', 2, 1599.00, 700.00, 150, 'SKU-FBS-001', 4.4, 112, TRUE),
('Winter Jacket', 'Warm and waterproof winter jacket', 2, 3999.00, 1800.00, 100, 'SKU-WCJ-001', 4.7, 178, TRUE),
('Summer Dress', 'Light and comfortable summer dress', 2, 1199.00, 500.00, 200, 'SKU-SUD-001', 4.5, 134, TRUE),
('Casual Sneakers', 'Comfortable casual white sneakers', 2, 2499.00, 1000.00, 250, 'SKU-CSN-001', 4.6, 156, TRUE),
('Sports Shorts', 'Breathable sports shorts for gym', 2, 799.00, 350.00, 300, 'SKU-SHS-001', 4.3, 89, TRUE),
('Polo T-Shirt', 'Classic polo t-shirt', 2, 699.00, 300.00, 400, 'SKU-PLS-001', 4.4, 123, TRUE),
('Sweatshirt Hoodie', 'Comfortable cotton hoodie', 2, 1499.00, 600.00, 180, 'SKU-SWH-001', 4.5, 167, TRUE),
('Formal Trousers', 'Premium formal pants', 2, 1899.00, 800.00, 150, 'SKU-FTP-001', 4.4, 98, TRUE),
('Casual Shirt', 'Casual cotton shirt for everyday wear', 2, 999.00, 400.00, 280, 'SKU-CSH-001', 4.3, 76, TRUE),

('The Great Gatsby', 'Classic novel by F. Scott Fitzgerald', 3, 399.00, 150.00, 450, 'SKU-TGG-001', 4.8, 567, TRUE),
('1984 by George Orwell', 'Dystopian novel', 3, 449.00, 180.00, 380, 'SKU-1984-001', 4.7, 432, TRUE),
('To Kill a Mockingbird', 'Classic American novel', 3, 449.00, 180.00, 420, 'SKU-TKAM-001', 4.9, 645, TRUE),
('Python Programming Guide', 'Comprehensive Python programming book', 3, 899.00, 400.00, 200, 'SKU-PPG-001', 4.6, 234, TRUE),
('Data Science Handbook', 'Complete guide to data science', 3, 1299.00, 550.00, 150, 'SKU-DSH-001', 4.5, 178, TRUE),
('JavaScript Mastery', 'Advanced JavaScript programming', 3, 799.00, 350.00, 220, 'SKU-JSM-001', 4.6, 156, TRUE),
('Web Development Bible', 'Complete web development guide', 3, 1199.00, 500.00, 180, 'SKU-WDB-001', 4.7, 198, TRUE),
('AI & Machine Learning', 'Introduction to AI and ML', 3, 1499.00, 650.00, 140, 'SKU-AIM-001', 4.8, 267, TRUE),
('Cloud Computing Essentials', 'Cloud technology fundamentals', 3, 999.00, 450.00, 170, 'SKU-CCE-001', 4.5, 145, TRUE),
('DevOps Handbook', 'Modern DevOps practices', 3, 1099.00, 480.00, 160, 'SKU-DVH-001', 4.6, 134, TRUE),

('Stainless Steel Cookware Set', '12-piece cookware set', 4, 4999.00, 2000.00, 120, 'SKU-SCS-001', 4.6, 156, TRUE),
('Coffee Maker Machine', 'Automatic coffee maker with timer', 4, 3499.00, 1500.00, 90, 'SKU-CMM-001', 4.4, 98, TRUE),
('Table Lamp', 'LED table lamp with adjustable brightness', 4, 1299.00, 500.00, 250, 'SKU-TLP-001', 4.3, 112, TRUE),
('Bed Sheet Set', 'Premium cotton bed sheet set', 4, 1999.00, 800.00, 300, 'SKU-BSS-001', 4.5, 234, TRUE),
('Garden Tool Set', 'Complete garden tools set', 4, 2499.00, 1000.00, 180, 'SKU-GTS-001', 4.2, 89, TRUE),
('Toaster Oven', '4-slice digital toaster oven', 4, 2999.00, 1300.00, 100, 'SKU-TOV-001', 4.5, 145, TRUE),
('Microwave Oven', '20L microwave oven', 4, 3499.00, 1500.00, 80, 'SKU-MOV-001', 4.6, 156, TRUE),
('Dining Table Set', '6-seater dining table set', 4, 15999.00, 7000.00, 40, 'SKU-DTS-001', 4.7, 89, TRUE),
('Wall Clock', 'Decorative wall clock', 4, 799.00, 350.00, 200, 'SKU-WCK-001', 4.3, 67, TRUE),

('Yoga Mat', 'Non-slip exercise yoga mat', 5, 599.00, 250.00, 400, 'SKU-YGM-001', 4.5, 145, TRUE),
('Dumbbells Set', 'Adjustable dumbbells set 10-20kg', 5, 4999.00, 2200.00, 100, 'SKU-DBS-001', 4.7, 198, TRUE),
('Tent Camping', '4-person camping tent', 5, 8999.00, 4000.00, 60, 'SKU-TNT-001', 4.6, 87, TRUE),
('Bicycle Helmet', 'Safety helmet for cycling', 5, 1199.00, 500.00, 200, 'SKU-BCH-001', 4.4, 123, TRUE),
('Sports Water Bottle', 'Insulated sports water bottle 1L', 5, 899.00, 350.00, 350, 'SKU-SWB-001', 4.3, 156, TRUE),
('Resistance Bands', 'Set of 5 resistance bands', 5, 699.00, 300.00, 280, 'SKU-RBD-001', 4.5, 112, TRUE),
('Jump Rope', 'Speed skipping rope', 5, 399.00, 150.00, 400, 'SKU-JRP-001', 4.4, 98, TRUE),
('Running Track Shoes', 'Professional track running shoes', 5, 3499.00, 1500.00, 120, 'SKU-RTS-001', 4.6, 167, TRUE),

('Organic Face Cream', 'Natural organic face moisturizer', 6, 1499.00, 600.00, 250, 'SKU-OFC-001', 4.6, 187, TRUE),
('Shampoo & Conditioner', 'Professional shampoo and conditioner set', 6, 599.00, 250.00, 400, 'SKU-SCP-001', 4.5, 234, TRUE),
('Toothbrush Electric', 'Electric toothbrush with 3 modes', 6, 1999.00, 900.00, 200, 'SKU-ETB-001', 4.4, 145, TRUE),
('Skincare Serum', 'Vitamin C skincare serum', 6, 2499.00, 1000.00, 180, 'SKU-SKS-001', 4.7, 198, TRUE),
('Body Lotion', 'Moisturizing body lotion', 6, 799.00, 350.00, 300, 'SKU-BDL-001', 4.3, 112, TRUE),
('Face Mask', 'Charcoal face mask pack', 6, 399.00, 150.00, 500, 'SKU-FMK-001', 4.4, 145, TRUE),
('Lip Balm', 'Natural lip balm SPF 15', 6, 299.00, 120.00, 600, 'SKU-LPB-001', 4.5, 89, TRUE),

('LEGO Building Set', 'LEGO Architecture Building Set', 7, 3999.00, 1600.00, 150, 'SKU-LBS-001', 4.8, 267, TRUE),
('Board Game Collection', 'Popular board games collection', 7, 2499.00, 1000.00, 200, 'SKU-BGC-001', 4.6, 189, TRUE),
('Action Figures', 'Set of 10 action figures', 7, 1999.00, 800.00, 250, 'SKU-ACF-001', 4.4, 134, TRUE),
('Puzzle Set', '1000-piece puzzle collection', 7, 599.00, 250.00, 350, 'SKU-PZL-001', 4.5, 156, TRUE),
('Video Game Console', 'Next-gen gaming console', 7, 49999.00, 22000.00, 30, 'SKU-VGC-001', 4.9, 456, TRUE),

('Organic Rice 10kg', 'Pure organic basmati rice', 8, 599.00, 300.00, 500, 'SKU-ORC-001', 4.4, 234, TRUE),
('Green Tea Pack', 'Premium green tea 50 bags', 8, 399.00, 150.00, 600, 'SKU-GTP-001', 4.5, 145, TRUE),
('Almonds 500g', 'Premium quality almonds', 8, 799.00, 400.00, 400, 'SKU-ALM-001', 4.6, 178, TRUE),
('Honey Jar', 'Pure organic honey 500ml', 8, 499.00, 200.00, 350, 'SKU-HNY-001', 4.5, 123, TRUE),
('Coffee Beans 1kg', 'Arabica coffee beans premium', 8, 899.00, 400.00, 300, 'SKU-CFB-001', 4.7, 198, TRUE);

-- Insert Shopping Carts (50 users)
INSERT INTO shopping_cart (user_id) VALUES
(1), (2), (3), (4), (5), (6), (7), (8), (9), (10),
(11), (12), (13), (14), (15), (16), (17), (18), (19), (20),
(21), (22), (23), (24), (25), (26), (27), (28), (29), (30),
(31), (32), (33), (34), (35), (36), (37), (38), (39), (40),
(41), (42), (43), (44), (45), (46), (47), (48), (49), (50);

-- Insert Cart Items (40+ items)
INSERT INTO cart_items (cart_id, product_id, quantity) VALUES
(1, 1, 1), (1, 6, 2), (1, 16, 1),
(2, 3, 1), (2, 11, 1), (2, 26, 1),
(3, 5, 1), (3, 16, 2), (3, 31, 1),
(4, 21, 1), (4, 8, 2), (4, 35, 1),
(5, 26, 3), (5, 12, 1),
(6, 31, 1), (6, 36, 2),
(7, 2, 2), (7, 41, 1),
(8, 8, 1), (8, 17, 1), (8, 45, 2),
(9, 14, 1), (9, 28, 1),
(10, 19, 1), (10, 33, 1),
(11, 4, 1), (11, 38, 1), (11, 50, 1),
(12, 7, 2), (12, 43, 1),
(13, 10, 1), (13, 47, 2),
(14, 15, 1), (14, 51, 1), (14, 55, 1),
(15, 20, 1), (15, 48, 1),
(16, 23, 2), (16, 52, 1),
(17, 9, 1), (17, 56, 1), (17, 60, 1),
(18, 13, 1), (18, 49, 2),
(19, 24, 1), (19, 53, 1),
(20, 25, 1), (20, 57, 1), (20, 61, 1),
(21, 11, 2), (21, 54, 1),
(22, 18, 1), (22, 58, 2),
(23, 22, 1), (23, 62, 1),
(24, 27, 1), (24, 59, 1),
(25, 32, 2), (25, 63, 1),
(26, 2, 1), (26, 64, 1),
(27, 37, 1), (27, 65, 2),
(28, 40, 1), (28, 12, 1),
(29, 3, 1), (29, 44, 1),
(30, 6, 2), (30, 21, 1),
(31, 29, 1), (31, 46, 1),
(32, 34, 1), (32, 39, 2),
(33, 5, 1), (33, 30, 1),
(34, 10, 2), (34, 50, 1),
(35, 15, 1), (35, 42, 1),
(36, 20, 1), (36, 35, 2),
(37, 25, 1), (37, 17, 1),
(38, 1, 1), (38, 26, 1),
(39, 7, 1), (39, 51, 2),
(40, 14, 1), (40, 19, 1),
(41, 9, 1), (41, 36, 1),
(42, 13, 2), (42, 43, 1),
(43, 22, 1), (43, 28, 1),
(44, 4, 1), (44, 47, 1),
(45, 8, 1), (45, 32, 2),
(46, 18, 1), (46, 40, 1),
(47, 23, 2), (47, 12, 1),
(48, 27, 1), (48, 38, 1),
(49, 2, 1), (49, 45, 2),
(50, 11, 1), (50, 33, 1);

-- Insert Orders (30 orders) - Dates span across 1 year (Oct 2024 - Oct 2025)
INSERT INTO orders (user_id, order_number, order_date, total_amount, tax_amount, shipping_amount, status, payment_method, payment_status, shipping_address, billing_address) VALUES
(1, 'ORD-2025-00001', '2024-10-15', 8999.00, 1080.00, 100.00, 'delivered', 'credit_card', 'paid', '123 Main St, New York, NY 10001', '123 Main St, New York, NY 10001'),
(2, 'ORD-2025-00002', '2024-11-02', 7599.00, 912.00, 100.00, 'shipped', 'debit_card', 'paid', '456 Oak Ave, Los Angeles, CA 90001', '456 Oak Ave, Los Angeles, CA 90001'),
(3, 'ORD-2025-00003', '2024-11-18', 5999.00, 720.00, 100.00, 'processing', 'paypal', 'paid', '789 Pine Rd, Chicago, IL 60601', '789 Pine Rd, Chicago, IL 60601'),
(4, 'ORD-2025-00004', '2024-12-05', 2998.00, 360.00, 100.00, 'pending', 'credit_card', 'unpaid', '321 Elm St, Houston, TX 77001', '321 Elm St, Houston, TX 77001'),
(5, 'ORD-2025-00005', '2024-12-20', 12998.00, 1560.00, 100.00, 'delivered', 'upi', 'paid', '654 Maple Dr, Phoenix, AZ 85001', '654 Maple Dr, Phoenix, AZ 85001'),
(6, 'ORD-2025-00006', '2025-01-08', 4999.00, 600.00, 100.00, 'delivered', 'bank_transfer', 'paid', '987 Birch Ln, Philadelphia, PA 19101', '987 Birch Ln, Philadelphia, PA 19101'),
(7, 'ORD-2025-00007', '2025-01-22', 2798.00, 336.00, 100.00, 'shipped', 'credit_card', 'paid', '111 Cedar St, San Antonio, TX 78201', '111 Cedar St, San Antonio, TX 78201'),
(8, 'ORD-2025-00008', '2025-02-10', 3999.00, 480.00, 100.00, 'delivered', 'debit_card', 'paid', '222 Ash Ave, San Diego, CA 92101', '222 Ash Ave, San Diego, CA 92101'),
(9, 'ORD-2025-00009', '2025-02-28', 1299.00, 156.00, 100.00, 'cancelled', 'paypal', 'refunded', '333 Spruce Rd, Dallas, TX 75201', '333 Spruce Rd, Dallas, TX 75201'),
(10, 'ORD-2025-00010', '2025-03-14', 8999.00, 1080.00, 100.00, 'delivered', 'credit_card', 'paid', '444 Walnut Dr, San Jose, CA 95101', '444 Walnut Dr, San Jose, CA 95101'),
(11, 'ORD-2025-00011', '2025-03-25', 6499.00, 780.00, 100.00, 'delivered', 'credit_card', 'paid', '555 Cherry Ln, Austin, TX 73301', '555 Cherry Ln, Austin, TX 73301'),
(12, 'ORD-2025-00012', '2025-04-09', 3899.00, 468.00, 100.00, 'shipped', 'debit_card', 'paid', '666 Poplar St, Jacksonville, FL 32099', '666 Poplar St, Jacksonville, FL 32099'),
(13, 'ORD-2025-00013', '2025-04-21', 5499.00, 660.00, 100.00, 'processing', 'credit_card', 'paid', '777 Hickory Ave, Fort Worth, TX 76102', '777 Hickory Ave, Fort Worth, TX 76102'),
(14, 'ORD-2025-00014', '2025-05-05', 9999.00, 1200.00, 100.00, 'delivered', 'upi', 'paid', '888 Ash St, Columbus, OH 43085', '888 Ash St, Columbus, OH 43085'),
(15, 'ORD-2025-00015', '2025-05-18', 4599.00, 552.00, 100.00, 'shipped', 'credit_card', 'paid', '999 Birch Dr, Indianapolis, IN 46204', '999 Birch Dr, Indianapolis, IN 46204'),
(16, 'ORD-2025-00016', '2025-06-02', 7199.00, 864.00, 100.00, 'delivered', 'paypal', 'paid', '1010 Cedar Ave, Charlotte, NC 28202', '1010 Cedar Ave, Charlotte, NC 28202'),
(17, 'ORD-2025-00017', '2025-06-15', 3399.00, 408.00, 100.00, 'pending', 'credit_card', 'unpaid', '1111 Elm Rd, Memphis, TN 37501', '1111 Elm Rd, Memphis, TN 37501'),
(18, 'ORD-2025-00018', '2025-07-01', 6799.00, 816.00, 100.00, 'delivered', 'debit_card', 'paid', '1212 Maple St, Boston, MA 02101', '1212 Maple St, Boston, MA 02101'),
(19, 'ORD-2025-00019', '2025-07-14', 5299.00, 636.00, 100.00, 'shipped', 'credit_card', 'paid', '1313 Oak Ave, Seattle, WA 98101', '1313 Oak Ave, Seattle, WA 98101'),
(20, 'ORD-2025-00020', '2025-08-03', 8199.00, 984.00, 100.00, 'delivered', 'upi', 'paid', '1414 Pine Rd, Denver, CO 80202', '1414 Pine Rd, Denver, CO 80202'),
(21, 'ORD-2025-00021', '2025-08-19', 4399.00, 528.00, 100.00, 'cancelled', 'credit_card', 'refunded', '1515 Ash St, Washington, DC 20001', '1515 Ash St, Washington, DC 20001'),
(22, 'ORD-2025-00022', '2025-09-02', 6899.00, 828.00, 100.00, 'delivered', 'bank_transfer', 'paid', '1616 Spruce Ave, Boston, MA 02115', '1616 Spruce Ave, Boston, MA 02115'),
(23, 'ORD-2025-00023', '2025-09-11', 7499.00, 900.00, 100.00, 'shipped', 'paypal', 'paid', '1717 Walnut Dr, Nashville, TN 37201', '1717 Walnut Dr, Nashville, TN 37201'),
(24, 'ORD-2025-00024', '2025-09-24', 3599.00, 432.00, 100.00, 'processing', 'credit_card', 'paid', '1818 Hickory St, Baltimore, MD 21202', '1818 Hickory St, Baltimore, MD 21202'),
(25, 'ORD-2025-00025', '2025-10-05', 9699.00, 1164.00, 100.00, 'delivered', 'debit_card', 'paid', '1919 Cherry Ln, Louisville, KY 40202', '1919 Cherry Ln, Louisville, KY 40202'),
(26, 'ORD-2025-00026', '2025-10-12', 4899.00, 588.00, 100.00, 'shipped', 'credit_card', 'paid', '2020 Poplar St, Portland, OR 97201', '2020 Poplar St, Portland, OR 97201'),
(27, 'ORD-2025-00027', '2024-10-28', 5599.00, 672.00, 100.00, 'delivered', 'upi', 'paid', '2121 Cedar Ave, Las Vegas, NV 89101', '2121 Cedar Ave, Las Vegas, NV 89101'),
(28, 'ORD-2025-00028', '2025-08-08', 7899.00, 948.00, 100.00, 'pending', 'credit_card', 'unpaid', '2222 Elm Dr, Milwaukee, WI 53202', '2222 Elm Dr, Milwaukee, WI 53202'),
(29, 'ORD-2025-00029', '2025-09-30', 3299.00, 396.00, 100.00, 'delivered', 'paypal', 'paid', '2323 Maple Ave, Albuquerque, NM 87102', '2323 Maple Ave, Albuquerque, NM 87102'),
(30, 'ORD-2025-00030', '2025-10-20', 6299.00, 756.00, 100.00, 'shipped', 'credit_card', 'paid', '2424 Oak St, Tucson, AZ 85701', '2424 Oak St, Tucson, AZ 85701');

-- Insert Order Items (50+ items)
INSERT INTO order_items (order_id, product_id, quantity, unit_price, total_price) VALUES
(1, 1, 2, 2999.00, 5998.00),
(1, 6, 1, 499.00, 499.00),
(2, 3, 1, 5999.00, 5999.00),
(2, 11, 1, 399.00, 399.00),
(3, 5, 1, 7999.00, 7999.00),
(4, 2, 2, 1299.00, 2598.00),
(5, 8, 2, 4999.00, 9998.00),
(5, 6, 2, 499.00, 998.00),
(6, 16, 1, 4999.00, 4999.00),
(7, 9, 1, 1599.00, 1599.00),
(7, 7, 1, 1299.00, 1299.00),
(8, 21, 1, 3999.00, 3999.00),
(9, 14, 1, 1299.00, 1299.00),
(10, 26, 2, 4999.00, 9998.00),
(11, 1, 1, 2999.00, 2999.00),
(11, 12, 1, 5999.00, 5999.00),
(12, 4, 2, 1899.00, 3798.00),
(12, 19, 1, 1999.00, 1999.00),
(13, 5, 1, 7999.00, 7999.00),
(13, 9, 1, 1599.00, 1599.00),
(14, 3, 1, 5999.00, 5999.00),
(14, 7, 2, 1299.00, 2598.00),
(14, 15, 1, 2499.00, 2499.00),
(15, 2, 1, 1299.00, 1299.00),
(15, 22, 2, 1999.00, 3999.00),
(16, 10, 1, 1299.00, 1299.00),
(16, 18, 2, 4999.00, 9998.00),
(17, 6, 2, 499.00, 998.00),
(17, 11, 1, 399.00, 399.00),
(17, 20, 1, 1999.00, 1999.00),
(18, 8, 1, 4999.00, 4999.00),
(18, 13, 1, 1299.00, 1299.00),
(18, 25, 1, 899.00, 899.00),
(19, 4, 2, 1899.00, 3798.00),
(19, 14, 1, 1299.00, 1299.00),
(20, 17, 1, 2499.00, 2499.00),
(20, 21, 1, 3999.00, 3999.00),
(20, 5, 1, 7999.00, 7999.00),
(21, 9, 2, 1599.00, 3198.00),
(21, 16, 1, 4999.00, 4999.00),
(22, 1, 1, 2999.00, 2999.00),
(22, 10, 1, 1299.00, 1299.00),
(22, 26, 2, 4999.00, 9998.00),
(23, 7, 1, 1299.00, 1299.00),
(23, 23, 2, 1999.00, 3999.00),
(23, 11, 1, 399.00, 399.00),
(24, 12, 1, 5999.00, 5999.00),
(24, 2, 1, 1299.00, 1299.00),
(25, 3, 1, 5999.00, 5999.00),
(25, 18, 1, 4999.00, 4999.00),
(25, 20, 1, 1999.00, 1999.00),
(26, 6, 2, 499.00, 998.00),
(26, 14, 2, 1299.00, 2598.00),
(26, 19, 1, 1999.00, 1999.00),
(27, 4, 1, 1899.00, 1899.00),
(27, 22, 2, 1999.00, 3999.00),
(28, 5, 1, 7999.00, 7999.00),
(28, 9, 1, 1599.00, 1599.00),
(29, 10, 1, 1299.00, 1299.00),
(29, 25, 1, 899.00, 899.00),
(30, 1, 1, 2999.00, 2999.00),
(30, 11, 2, 399.00, 798.00),
(30, 23, 1, 1999.00, 1999.00);

-- Insert Product Reviews (35+ reviews)
INSERT INTO product_reviews (product_id, user_id, order_id, rating, title, comment) VALUES
(1, 1, 1, 5, 'Excellent Quality', 'Great headphones with amazing sound quality and noise cancellation'),
(6, 1, 1, 4, 'Good Quality', 'T-shirt is comfortable and fits well. Good value for money'),
(3, 2, 2, 5, 'Perfect Webcam', 'Crystal clear video quality, perfect for professional streaming'),
(11, 2, 2, 5, 'Classic Novel', 'A masterpiece, highly recommend to all literature lovers'),
(5, 3, 3, 4, 'Great Smartwatch', 'Accurate fitness tracking, great battery life'),
(2, 4, 4, 4, 'Fast Charging', 'Charges my phone super fast, very convenient'),
(8, 5, 5, 5, 'Comfortable Shoes', 'Perfect for running, great comfort and durability'),
(6, 5, 5, 4, 'Good Quality Tee', 'Fits perfectly, good quality material'),
(16, 6, 6, 5, 'Excellent Cookware', 'Non-stick coating works great, easy to clean'),
(9, 7, 7, 5, 'Perfect Formal Shirt', 'Professional look, great quality material'),
(21, 8, 8, 4, 'Useful Yoga Mat', 'Good grip and thickness, great for workouts'),
(14, 9, 9, 3, 'Decent Book', 'Good programming guide but some chapters could be clearer'),
(26, 10, 10, 5, 'Amazing Dumbbells', 'Perfect adjustable set, quality is top-notch'),
(1, 11, 11, 5, 'Best Headphones', 'Worth every penny, excellent noise cancellation'),
(12, 11, 11, 4, 'Good Webcam', 'Great for video calls, picture quality is excellent'),
(4, 12, 12, 4, 'Reliable Power Bank', 'Charges fast, holds charge for long time'),
(19, 12, 12, 5, 'Cozy Bed Sheets', 'Very soft and comfortable, great for sleeping'),
(5, 13, 13, 5, 'Perfect Watch', 'Tracks all my activities accurately'),
(9, 13, 13, 4, 'Stylish Shirt', 'Fits great and looks professional'),
(3, 14, 14, 4, 'Professional Webcam', 'Good video quality, works perfectly'),
(7, 14, 14, 5, 'Amazing Jeans', 'Fits perfectly, great quality denim'),
(15, 14, 14, 4, 'Garden Tools', 'Complete set with all tools I need'),
(2, 15, 15, 5, 'Super Fast Charger', 'Charges incredibly fast, very satisfied'),
(22, 15, 15, 4, 'Comfortable Sheets', 'Great quality, very durable'),
(8, 16, 16, 5, 'Running Shoes', 'Perfect fit, very comfortable for long runs'),
(13, 16, 16, 5, 'Must Read Book', 'Engaging story, couldn''t put it down'),
(25, 16, 16, 4, 'Good Water Bottle', 'Keeps water cool, perfect for sports'),
(6, 17, 17, 4, 'Nice T-Shirt', 'Good quality material, comfortable'),
(11, 17, 17, 5, 'Great Novel', 'One of the best books I''ve read'),
(20, 17, 17, 4, 'Quality Sheets', 'Very comfortable to sleep on'),
(8, 18, 18, 4, 'Durable Shoes', 'Lasted me over a year, great value'),
(13, 18, 18, 5, 'Informative Book', 'Lots of useful information'),
(25, 18, 18, 5, 'Perfect Bottle', 'Durable and keeps drinks at right temperature'),
(4, 19, 19, 5, 'Essential Device', 'Can''t live without this power bank'),
(14, 19, 19, 4, 'Good Programming Book', 'Well explained concepts'),
(17, 20, 20, 5, 'Must Have', 'Great quality and functionality'),
(21, 20, 20, 5, 'Excellent Mat', 'Best yoga mat I''ve owned');

-- Insert Coupons/Discounts
INSERT INTO coupons (code, description, discount_type, discount_value, min_purchase_amount, max_usage_count, start_date, end_date, is_active) VALUES
('SAVE10', '10% discount on all items', 'percentage', 10, 500, 1000, '2025-01-01', '2025-12-31', TRUE),
('WELCOME100', 'Welcome bonus - 100 rupees off', 'fixed', 100, 1000, 500, '2025-01-01', '2025-12-31', TRUE),
('BULK20', '20% discount on purchases above 5000', 'percentage', 20, 5000, 300, '2025-01-01', '2025-12-31', TRUE),
('SPECIAL300', '300 rupees off on orders above 3000', 'fixed', 300, 3000, 200, '2025-01-01', '2025-12-31', TRUE),
('SUMMER15', 'Summer sale - 15% off', 'percentage', 15, 2000, 500, '2025-03-01', '2025-05-31', TRUE),
('FLASH50', 'Flash sale - 50 rupees off', 'fixed', 50, 500, 1500, '2025-01-01', '2025-12-31', TRUE);

-- Insert Wishlist Items (40+ items)
INSERT INTO wishlist (user_id, product_id) VALUES
(1, 5), (1, 21), (1, 35), (1, 48),
(2, 3), (2, 14), (2, 42), (2, 55),
(3, 26), (3, 36), (3, 50), (3, 60),
(4, 1), (4, 19), (4, 40), (4, 62),
(5, 8), (5, 28), (5, 51), (5, 64),
(6, 16), (6, 33), (6, 45), (6, 61),
(7, 11), (7, 39), (7, 52), (7, 65),
(8, 31), (8, 44), (8, 56), (8, 63),
(9, 2), (9, 37), (9, 49), (9, 58),
(10, 38), (10, 47), (10, 59), (10, 20);

-- ============================================================================
-- VIEWS FOR COMMON QUERIES
-- ============================================================================

-- View: Customer Order Summary
CREATE OR REPLACE VIEW customer_order_summary AS
SELECT 
    u.id,
    u.username,
    u.email,
    COUNT(o.id) as total_orders,
    SUM(o.total_amount) as total_spent,
    MAX(o.order_date) as last_order_date,
    AVG(o.total_amount) as average_order_value
FROM users u
LEFT JOIN orders o ON u.id = o.user_id
GROUP BY u.id, u.username, u.email;

-- View: Product Inventory Status
CREATE OR REPLACE VIEW product_inventory_status AS
SELECT 
    p.id,
    p.name,
    c.name as category,
    p.sku,
    p.stock_quantity,
    p.price,
    p.rating,
    p.review_count,
    CASE 
        WHEN p.stock_quantity = 0 THEN 'Out of Stock'
        WHEN p.stock_quantity < 10 THEN 'Low Stock'
        WHEN p.stock_quantity < 50 THEN 'Medium Stock'
        ELSE 'In Stock'
    END as inventory_status
FROM products p
JOIN categories c ON p.category_id = c.id
WHERE p.is_active = TRUE;

-- View: Sales by Category
CREATE OR REPLACE VIEW sales_by_category AS
SELECT 
    c.id,
    c.name as category_name,
    COUNT(DISTINCT o.id) as total_orders,
    COUNT(oi.id) as total_items_sold,
    SUM(oi.total_price) as total_revenue,
    AVG(oi.unit_price) as avg_product_price
FROM categories c
LEFT JOIN products p ON c.id = p.category_id
LEFT JOIN order_items oi ON p.id = oi.product_id
LEFT JOIN orders o ON oi.order_id = o.id AND o.status != 'cancelled'
GROUP BY c.id, c.name;

-- ============================================================================
-- END OF SCHEMA
-- ============================================================================
