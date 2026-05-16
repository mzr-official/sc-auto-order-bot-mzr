const Database = require('better-sqlite3');
const fs = require('fs');
const path = require('path');

const dbPath = process.env.DB_PATH || './data/bot.db';
const dbDir = path.dirname(dbPath);

// Create directory if not exists
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

const db = new Database(dbPath);
db.pragma('journal_mode = WAL');

function initializeDatabase() {
  // Users table
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      telegram_id INTEGER UNIQUE,
      username TEXT,
      first_name TEXT,
      last_name TEXT,
      is_blocked INTEGER DEFAULT 0,
      balance INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Products table
  db.exec(`
    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      price INTEGER NOT NULL,
      stock INTEGER NOT NULL,
      description TEXT,
      delivery_data TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Orders table
  db.exec(`
    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      product_id INTEGER,
      input_data TEXT,
      total_price INTEGER,
      payment_method TEXT DEFAULT 'qris',
      status TEXT DEFAULT 'pending',
      proof_photo_id TEXT,
      admin_note TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id),
      FOREIGN KEY (product_id) REFERENCES products(id)
    )
  `);

  // Settings table
  db.exec(`
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Ask history table
  db.exec(`
    CREATE TABLE IF NOT EXISTS ask_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      question TEXT,
      answer TEXT,
      answered_by INTEGER,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      answered_at DATETIME,
      FOREIGN KEY (user_id) REFERENCES users(id)
    )
  `);

  // Admin logs table
  db.exec(`
    CREATE TABLE IF NOT EXISTS admin_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      admin_id INTEGER,
      action TEXT,
      target_id INTEGER,
      details TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  console.log('✅ Database initialized successfully');
}

// User functions
const users = {
  getOrCreate: (telegramId, userData = {}) => {
    const stmt = db.prepare('SELECT * FROM users WHERE telegram_id = ?');
    let user = stmt.get(telegramId);
    
    if (!user) {
      const insert = db.prepare(`
        INSERT INTO users (telegram_id, username, first_name, last_name)
        VALUES (?, ?, ?, ?)
      `);
      insert.run(
        telegramId,
        userData.username || '',
        userData.first_name || '',
        userData.last_name || ''
      );
      user = stmt.get(telegramId);
    }
    return user;
  },
  
  getById: (id) => {
    return db.prepare('SELECT * FROM users WHERE id = ?').get(id);
  },
  
  getByTelegramId: (telegramId) => {
    return db.prepare('SELECT * FROM users WHERE telegram_id = ?').get(telegramId);
  },
  
  block: (id) => {
    db.prepare('UPDATE users SET is_blocked = 1 WHERE id = ?').run(id);
  },
  
  unblock: (id) => {
    db.prepare('UPDATE users SET is_blocked = 0 WHERE id = ?').run(id);
  }
};

// Product functions
const products = {
  create: (name, price, stock, description = '', deliveryData = '') => {
    const stmt = db.prepare(`
      INSERT INTO products (name, price, stock, description, delivery_data)
      VALUES (?, ?, ?, ?, ?)
    `);
    const result = stmt.run(name, price, stock, description, deliveryData);
    return result.lastInsertRowid;
  },
  
  getAll: () => {
    return db.prepare('SELECT * FROM products ORDER BY id ASC').all();
  },
  
  getById: (id) => {
    return db.prepare('SELECT * FROM products WHERE id = ?').get(id);
  },
  
  update: (id, updates) => {
    const fields = [];
    const values = [];
    
    Object.entries(updates).forEach(([key, value]) => {
      fields.push(`${key} = ?`);
      values.push(value);
    });
    
    values.push(id);
    const query = `UPDATE products SET ${fields.join(', ')}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`;
    db.prepare(query).run(...values);
  },
  
  decreaseStock: (id, quantity) => {
    db.prepare('UPDATE products SET stock = stock - ? WHERE id = ?').run(quantity, id);
  }
};

// Order functions
const orders = {
  create: (userId, productId, inputData, totalPrice) => {
    const stmt = db.prepare(`
      INSERT INTO orders (user_id, product_id, input_data, total_price)
      VALUES (?, ?, ?, ?)
    `);
    const result = stmt.run(userId, productId, inputData, totalPrice);
    return result.lastInsertRowid;
  },
  
  getById: (id) => {
    return db.prepare('SELECT * FROM orders WHERE id = ?').get(id);
  },
  
  getByUserId: (userId) => {
    return db.prepare(`
      SELECT o.*, p.name as product_name, p.delivery_data
      FROM orders o
      JOIN products p ON o.product_id = p.id
      WHERE o.user_id = ?
      ORDER BY o.created_at DESC
    `).all(userId);
  },
  
  getPending: () => {
    return db.prepare(`
      SELECT o.*, u.telegram_id, u.username, p.name as product_name, p.price
      FROM orders o
      JOIN users u ON o.user_id = u.id
      JOIN products p ON o.product_id = p.id
      WHERE o.status = 'pending'
      ORDER BY o.created_at ASC
    `).all();
  },
  
  updateStatus: (orderId, status, note = '') => {
    db.prepare(`
      UPDATE orders SET status = ?, admin_note = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(status, note, orderId);
  },
  
  setProofPhoto: (orderId, photoId) => {
    db.prepare('UPDATE orders SET proof_photo_id = ? WHERE id = ?').run(photoId, orderId);
  }
};

// Settings functions
const settings = {
  get: (key) => {
    const result = db.prepare('SELECT value FROM settings WHERE key = ?').get(key);
    return result ? result.value : null;
  },
  
  set: (key, value) => {
    db.prepare(`
      INSERT OR REPLACE INTO settings (key, value, updated_at)
      VALUES (?, ?, CURRENT_TIMESTAMP)
    `).run(key, value);
  }
};

// Ask history functions
const askHistory = {
  create: (userId, question) => {
    const stmt = db.prepare(`
      INSERT INTO ask_history (user_id, question)
      VALUES (?, ?)
    `);
    return stmt.run(userId, question).lastInsertRowid;
  },
  
  getUnanswered: () => {
    return db.prepare(`
      SELECT ah.*, u.telegram_id, u.username
      FROM ask_history ah
      JOIN users u ON ah.user_id = u.id
      WHERE ah.answer IS NULL
      ORDER BY ah.created_at ASC
    `).all();
  },
  
  getById: (id) => {
    return db.prepare('SELECT * FROM ask_history WHERE id = ?').get(id);
  },
  
  answer: (id, answer, answeredBy) => {
    db.prepare(`
      UPDATE ask_history SET answer = ?, answered_by = ?, answered_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(answer, answeredBy, id);
  },
  
  getByUserId: (userId) => {
    return db.prepare(`
      SELECT * FROM ask_history
      WHERE user_id = ?
      ORDER BY created_at DESC
    `).all(userId);
  }
};

// Admin logs
const adminLogs = {
  log: (adminId, action, targetId = null, details = '') => {
    db.prepare(`
      INSERT INTO admin_logs (admin_id, action, target_id, details)
      VALUES (?, ?, ?, ?)
    `).run(adminId, action, targetId, details);
  }
};

module.exports = {
  db,
  initializeDatabase,
  users,
  products,
  orders,
  settings,
  askHistory,
  adminLogs
};
