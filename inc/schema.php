<?php
function create_schema(): void {
  db()->exec(<<<SQL
CREATE TABLE IF NOT EXISTS settings(k TEXT PRIMARY KEY, v TEXT);
CREATE TABLE IF NOT EXISTS categories(id INTEGER PRIMARY KEY, name TEXT NOT NULL, sort INTEGER DEFAULT 0, active INTEGER DEFAULT 1);
CREATE TABLE IF NOT EXISTS products(id INTEGER PRIMARY KEY, cat_id INTEGER NOT NULL REFERENCES categories(id) ON DELETE CASCADE, name TEXT NOT NULL, description TEXT DEFAULT '', price REAL NOT NULL DEFAULT 0, options TEXT DEFAULT '[]', badge TEXT DEFAULT '', image TEXT DEFAULT '', available INTEGER DEFAULT 1, active INTEGER DEFAULT 1, sort INTEGER DEFAULT 0, created_at TEXT);
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, name TEXT NOT NULL, username TEXT NOT NULL UNIQUE COLLATE NOCASE, pass TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'staff', perms TEXT DEFAULT '[]', active INTEGER DEFAULT 1, created_at TEXT, last_login TEXT);
CREATE TABLE IF NOT EXISTS orders(id INTEGER PRIMARY KEY, code TEXT UNIQUE, token TEXT, customer_name TEXT, phone TEXT, type TEXT, address TEXT, area TEXT, lat REAL, lng REAL, distance REAL, items TEXT, subtotal REAL, discount REAL DEFAULT 0, coupon TEXT, delivery_fee REAL DEFAULT 0, total REAL, payment TEXT, preorder_time TEXT, notes TEXT, status TEXT DEFAULT 'new', staff_note TEXT DEFAULT '', created_at TEXT, updated_at TEXT, ip TEXT);
CREATE INDEX IF NOT EXISTS orders_status ON orders(status, id);
CREATE INDEX IF NOT EXISTS orders_date ON orders(created_at);
CREATE TABLE IF NOT EXISTS coupons(id INTEGER PRIMARY KEY, code TEXT NOT NULL UNIQUE COLLATE NOCASE, percent REAL NOT NULL, max_uses INTEGER DEFAULT 0, used INTEGER DEFAULT 0, expires TEXT DEFAULT '', active INTEGER DEFAULT 1);
CREATE TABLE IF NOT EXISTS bank_accounts(id INTEGER PRIMARY KEY, owner_label TEXT, bank TEXT, holder TEXT, iban TEXT NOT NULL, active INTEGER DEFAULT 1, sort INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS log(id INTEGER PRIMARY KEY, user_id INTEGER, user_name TEXT, action TEXT, detail TEXT, created_at TEXT);
CREATE TABLE IF NOT EXISTS rate(k TEXT, ts INTEGER);
CREATE INDEX IF NOT EXISTS rate_k ON rate(k, ts);
SQL);
}
function default_settings(array $o): array {
  return array_merge([
    'name'=>'متجري', 'tagline'=>'', 'logo'=>'', 'cover'=>'', 'phone'=>'', 'currency'=>'ر.س', 'accent'=>'#D9952B',
    'open_at'=>'', 'close_at'=>'', 'accepting'=>'1', 'preorder'=>'1', 'delivery'=>'1', 'pickup'=>'1',
    'delivery_fee'=>'0', 'zones'=>'', 'free_over'=>'0', 'min_order'=>'0', 'lat'=>'', 'lng'=>'', 'map_key'=>'',
    'payments'=>'كاش عند الاستلام, شبكة عند الاستلام, تحويل بنكي', 'require_phone'=>'1', 'show_credit'=>'1',
    'order_prefix'=>'', 'next_order'=>'1001', 'address_text'=>'',
  ], $o);
}
