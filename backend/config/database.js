const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const bcrypt = require('bcrypt');

const dbPath = path.join(__dirname, '../../data.db');

class Database {
    constructor() {
        this.db = new sqlite3.Database(dbPath, (err) => {
            if (err) {
                console.error('❌ Database connection error:', err);
            } else {
                console.log('✅ Connected to database');
            }
        });
    }

    // تهيئة قاعدة البيانات
    async init() {
        try {
            // إنشاء الجداول
            await this.run(`
                CREATE TABLE IF NOT EXISTS users (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    email TEXT UNIQUE,
                    phone TEXT UNIQUE,
                    password_hash TEXT NOT NULL,
                    full_name TEXT NOT NULL,
                    role TEXT DEFAULT 'customer',
                    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
                )
            `);

            await this.run(`
                CREATE TABLE IF NOT EXISTS restaurants (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    name TEXT NOT NULL,
                    slug TEXT UNIQUE NOT NULL,
                    phone TEXT,
                    email TEXT,
                    address TEXT,
                    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
                )
            `);

            await this.run(`
                CREATE TABLE IF NOT EXISTS menu_categories (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    restaurant_id INTEGER NOT NULL,
                    name_ar TEXT NOT NULL,
                    name_en TEXT,
                    sort_order INTEGER DEFAULT 0,
                    is_active BOOLEAN DEFAULT 1,
                    FOREIGN KEY (restaurant_id) REFERENCES restaurants(id)
                )
            `);

            await this.run(`
                CREATE TABLE IF NOT EXISTS menu_items (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    category_id INTEGER NOT NULL,
                    name_ar TEXT NOT NULL,
                    name_en TEXT,
                    description_ar TEXT,
                    description_en TEXT,
                    price DECIMAL(10,2) NOT NULL,
                    image_url TEXT,
                    is_available BOOLEAN DEFAULT 1,
                    is_best_seller BOOLEAN DEFAULT 0,
                    sort_order INTEGER DEFAULT 0,
                    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                    FOREIGN KEY (category_id) REFERENCES menu_categories(id)
                )
            `);

            await this.run(`
                CREATE TABLE IF NOT EXISTS addresses (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    user_id INTEGER NOT NULL,
                    address_line TEXT NOT NULL,
                    city TEXT NOT NULL,
                    notes TEXT,
                    is_default BOOLEAN DEFAULT 0,
                    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                    FOREIGN KEY (user_id) REFERENCES users(id)
                )
            `);

            await this.run(`
                CREATE TABLE IF NOT EXISTS orders (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    order_number TEXT UNIQUE NOT NULL,
                    user_id INTEGER NOT NULL,
                    restaurant_id INTEGER NOT NULL,
                    address_id INTEGER,
                    status TEXT DEFAULT 'CREATED',
                    total_amount DECIMAL(10,2) NOT NULL,
                    payment_method TEXT,
                    notes TEXT,
                    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                    FOREIGN KEY (user_id) REFERENCES users(id),
                    FOREIGN KEY (restaurant_id) REFERENCES restaurants(id),
                    FOREIGN KEY (address_id) REFERENCES addresses(id)
                )
            `);

            await this.run(`
                CREATE TABLE IF NOT EXISTS order_items (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    order_id INTEGER NOT NULL,
                    menu_item_id INTEGER NOT NULL,
                    quantity INTEGER NOT NULL,
                    unit_price DECIMAL(10,2) NOT NULL,
                    FOREIGN KEY (order_id) REFERENCES orders(id),
                    FOREIGN KEY (menu_item_id) REFERENCES menu_items(id)
                )
            `);

            await this.run(`
                CREATE TABLE IF NOT EXISTS order_status_history (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    order_id INTEGER NOT NULL,
                    status TEXT NOT NULL,
                    changed_by INTEGER,
                    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                    FOREIGN KEY (order_id) REFERENCES orders(id),
                    FOREIGN KEY (changed_by) REFERENCES users(id)
                )
            `);

            await this.run(`
                CREATE TABLE IF NOT EXISTS whatsapp_logs (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    order_id INTEGER,
                    recipient_phone TEXT NOT NULL,
                    message_body TEXT NOT NULL,
                    status TEXT,
                    provider_response TEXT,
                    error_message TEXT,
                    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                    FOREIGN KEY (order_id) REFERENCES orders(id)
                )
            `);

            // إدخال بيانات افتراضية
            await this.seedData();

            console.log('✅ Database initialized successfully');
        } catch (error) {
            console.error('❌ Database initialization error:', error);
        }
    }

    // إدخال بيانات افتراضية
    async seedData() {
        // إضافة المطعم الرئيسي
        const restaurant = await this.get('SELECT * FROM restaurants WHERE slug = ?', ['solid-fried-chicken']);
        if (!restaurant) {
            await this.run(
                'INSERT INTO restaurants (name, slug, phone, email) VALUES (?, ?, ?, ?)',
                ['سوليد فرايد تشيكن', 'solid-fried-chicken', '0123456789', 'info@solidchicken.com']
            );
        }

        // إضافة حساب مسؤول افتراضي
        const admin = await this.get('SELECT * FROM users WHERE email = ?', ['admin@solidchicken.com']);
        if (!admin) {
            const hashedPassword = await bcrypt.hash('admin123', 10);
            await this.run(
                'INSERT INTO users (email, phone, password_hash, full_name, role) VALUES (?, ?, ?, ?, ?)',
                ['admin@solidchicken.com', '0123456789', hashedPassword, 'مدير النظام', 'admin']
            );
        }

        // إضافة أقسام القائمة
        const categories = [
            { name_ar: 'وجبات دجاج', sort_order: 1 },
            { name_ar: 'ساندوتشات', sort_order: 2 },
            { name_ar: 'إضافات', sort_order: 3 },
            { name_ar: 'مشروبات', sort_order: 4 }
        ];

        for (const cat of categories) {
            const existing = await this.get('SELECT * FROM menu_categories WHERE name_ar = ?', [cat.name_ar]);
            if (!existing) {
                await this.run(
                    'INSERT INTO menu_categories (restaurant_id, name_ar, sort_order) VALUES (?, ?, ?)',
                    [1, cat.name_ar, cat.sort_order]
                );
            }
        }
    }

    // دوال مساعدة لقاعدة البيانات
    run(sql, params = []) {
        return new Promise((resolve, reject) => {
            this.db.run(sql, params, function(err) {
                if (err) reject(err);
                else resolve({ lastID: this.lastID, changes: this.changes });
            });
        });
    }

    get(sql, params = []) {
        return new Promise((resolve, reject) => {
            this.db.get(sql, params, (err, result) => {
                if (err) reject(err);
                else resolve(result);
            });
        });
    }

    all(sql, params = []) {
        return new Promise((resolve, reject) => {
            this.db.all(sql, params, (err, rows) => {
                if (err) reject(err);
                else resolve(rows);
            });
        });
    }
}

module.exports = new Database();