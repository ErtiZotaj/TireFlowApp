CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  is_admin TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS warehouses (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NULL,
  guest_key VARCHAR(64) NULL,
  name VARCHAR(100) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_warehouses_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_wh_user (user_id),
  INDEX idx_wh_guest (guest_key)
);

CREATE TABLE IF NOT EXISTS brands (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NULL,
  guest_key VARCHAR(64) NULL,
  name VARCHAR(200) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uniq_brand_owner (user_id, guest_key, name),
  CONSTRAINT fk_brands_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_br_user (user_id),
  INDEX idx_br_guest (guest_key)
);

CREATE TABLE IF NOT EXISTS sessions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NULL,
  guest_key VARCHAR(64) NULL,
  warehouse_id INT NOT NULL,
  name VARCHAR(200) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uniq_session_owner (user_id, guest_key, warehouse_id, name),
  CONSTRAINT fk_sessions_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_sessions_wh FOREIGN KEY (warehouse_id) REFERENCES warehouses(id) ON DELETE CASCADE,
  INDEX idx_s_user (user_id),
  INDEX idx_s_guest (guest_key)
);

CREATE TABLE IF NOT EXISTS session_items (
  id INT AUTO_INCREMENT PRIMARY KEY,
  session_id INT NOT NULL,
  brand VARCHAR(200) NOT NULL,
  size VARCHAR(80) NOT NULL,
  extra_info VARCHAR(200) NOT NULL DEFAULT '',
  truck_quantity INT NOT NULL DEFAULT 0,
  quantity INT NOT NULL DEFAULT 0,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_items_session FOREIGN KEY (session_id) REFERENCES sessions(id) ON DELETE CASCADE,
  INDEX idx_item_session (session_id)
);

-- Backwards-compatible upgrade (safe if the column already exists)

CREATE TABLE IF NOT EXISTS adjustment_logs (  id INT AUTO_INCREMENT PRIMARY KEY,
  session_item_id INT NOT NULL,
  delta INT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_logs_item (session_item_id)
);

  CREATE TABLE IF NOT EXISTS adjustment_logs (  id INT AUTO_INCREMENT PRIMARY KEY,
  session_item_id INT NOT NULL,
  delta INT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_logs_item (session_item_id)
);

-- Lightweight "migration" for older installs
	
CREATE TABLE IF NOT EXISTS adjustment_logs (  id INT AUTO_INCREMENT PRIMARY KEY,
  session_item_id INT NOT NULL,
  delta INT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_logs_item (session_item_id)
);
