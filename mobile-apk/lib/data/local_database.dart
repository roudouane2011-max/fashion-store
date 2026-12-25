import 'dart:io';

import 'package:path/path.dart' as p;
import 'package:sqflite/sqflite.dart';
import 'package:uuid/uuid.dart';

class LocalDatabase {
  LocalDatabase._();

  static final LocalDatabase instance = LocalDatabase._();
  static const Uuid _uuid = Uuid();
  Database? _db;

  Future<Database> get database async {
    if (_db != null && _db!.isOpen) return _db!;
    _db = await _open();
    return _db!;
  }

  Future<Database> _open() async {
    final dir = await getDatabasesPath();
    final dbPath = p.join(dir, 'elgolea_fashion_offline_v1.db');
    return openDatabase(
      dbPath,
      version: 2,
      onCreate: (db, version) async {
        await _createSchema(db);
        await _seedInitialMetaAndDevice(db);
      },
      onUpgrade: (db, oldVersion, newVersion) async {
        if (oldVersion < 2) {
          await _createStoreUsersTable(db);
        }
      },
    );
  }

  Future<void> _createStoreUsersTable(Database db) async {
    await db.execute('''
      CREATE TABLE IF NOT EXISTS store_users (
        id TEXT PRIMARY KEY,
        store_id TEXT NOT NULL,
        username TEXT NOT NULL UNIQUE,
        full_name TEXT NOT NULL,
        phone TEXT NOT NULL DEFAULT '',
        password_hash TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'OWNER',
        can_sell INTEGER NOT NULL DEFAULT 1,
        can_manage_stock INTEGER NOT NULL DEFAULT 1,
        can_view_reports INTEGER NOT NULL DEFAULT 1,
        can_cancel_invoice INTEGER NOT NULL DEFAULT 1,
        is_active INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL,
        sync_status TEXT NOT NULL DEFAULT 'PENDING'
      )
    ''');
  }

  Future<void> _createSchema(Database db) async {
    await db.execute('''
      CREATE TABLE local_meta (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      )
    ''');

    await db.execute('''
      CREATE TABLE devices (
        id TEXT PRIMARY KEY,
        store_id TEXT NOT NULL,
        device_name TEXT NOT NULL,
        platform TEXT NOT NULL,
        last_synced_at TEXT,
        is_active INTEGER NOT NULL DEFAULT 1
      )
    ''');

    await db.execute('''
      CREATE TABLE products (
        id TEXT PRIMARY KEY,
        store_id TEXT NOT NULL,
        sku TEXT NOT NULL,
        barcode TEXT NOT NULL,
        name TEXT NOT NULL,
        category TEXT NOT NULL DEFAULT 'قمصان',
        size TEXT NOT NULL DEFAULT 'M',
        color TEXT NOT NULL DEFAULT 'أسود',
        unit_price REAL NOT NULL DEFAULT 0,
        cost_price REAL NOT NULL DEFAULT 0,
        wholesale_price REAL NOT NULL DEFAULT 0,
        stock_qty REAL NOT NULL DEFAULT 0,
        min_stock REAL NOT NULL DEFAULT 3,
        allow_negative_stock INTEGER NOT NULL DEFAULT 1,
        image_path TEXT,
        updated_at TEXT NOT NULL,
        updated_by_device TEXT NOT NULL,
        version INTEGER NOT NULL DEFAULT 1,
        is_deleted INTEGER NOT NULL DEFAULT 0,
        sync_status TEXT NOT NULL DEFAULT 'PENDING'
      )
    ''');

    await db.execute('''
      CREATE INDEX idx_products_barcode ON products(barcode)
    ''');

    await db.execute('''
      CREATE TABLE stock_movements (
        id TEXT PRIMARY KEY,
        store_id TEXT NOT NULL,
        product_id TEXT NOT NULL,
        device_id TEXT NOT NULL,
        movement_type TEXT NOT NULL,
        qty_delta REAL NOT NULL,
        unit_cost REAL NOT NULL DEFAULT 0,
        reference_id TEXT,
        notes TEXT,
        created_offline_at TEXT NOT NULL,
        synced_at TEXT,
        idempotency_key TEXT NOT NULL UNIQUE,
        sync_status TEXT NOT NULL DEFAULT 'PENDING'
      )
    ''');

    await db.execute('''
      CREATE TABLE customers (
        id TEXT PRIMARY KEY,
        store_id TEXT NOT NULL,
        name TEXT NOT NULL,
        phone TEXT,
        address TEXT,
        customer_type TEXT NOT NULL DEFAULT 'retail',
        total_credit REAL NOT NULL DEFAULT 0,
        total_purchases REAL NOT NULL DEFAULT 0,
        loyalty_points INTEGER NOT NULL DEFAULT 0,
        updated_at TEXT NOT NULL,
        sync_status TEXT NOT NULL DEFAULT 'PENDING'
      )
    ''');

    await db.execute('''
      CREATE TABLE invoices (
        id TEXT PRIMARY KEY,
        store_id TEXT NOT NULL,
        device_id TEXT NOT NULL,
        invoice_number TEXT NOT NULL,
        invoice_type TEXT NOT NULL,
        customer_id TEXT,
        supplier_name TEXT,
        payment_method TEXT NOT NULL DEFAULT 'cash',
        discount_amount REAL NOT NULL DEFAULT 0,
        amount_paid REAL NOT NULL DEFAULT 0,
        total_amount REAL NOT NULL DEFAULT 0,
        status TEXT NOT NULL DEFAULT 'COMPLETED',
        notes TEXT,
        created_offline_at TEXT NOT NULL,
        synced_at TEXT,
        idempotency_key TEXT NOT NULL UNIQUE,
        sync_status TEXT NOT NULL DEFAULT 'PENDING',
        sync_error TEXT
      )
    ''');

    await db.execute('''
      CREATE TABLE invoice_items (
        id TEXT PRIMARY KEY,
        invoice_id TEXT NOT NULL,
        product_id TEXT NOT NULL,
        product_name TEXT NOT NULL,
        sku TEXT NOT NULL,
        quantity REAL NOT NULL,
        unit_price REAL NOT NULL,
        cost_price REAL NOT NULL,
        line_total REAL NOT NULL
      )
    ''');

    await db.execute('''
      CREATE TABLE orders (
        id TEXT PRIMARY KEY,
        store_id TEXT NOT NULL,
        device_id TEXT NOT NULL,
        order_number TEXT NOT NULL,
        customer_name TEXT NOT NULL,
        customer_phone TEXT NOT NULL,
        wilaya TEXT NOT NULL,
        commune TEXT NOT NULL,
        address TEXT,
        delivery_company TEXT NOT NULL,
        delivery_type TEXT NOT NULL DEFAULT 'home',
        tracking_code TEXT NOT NULL DEFAULT '',
        shipping_fee REAL NOT NULL DEFAULT 0,
        total_amount REAL NOT NULL DEFAULT 0,
        status TEXT NOT NULL DEFAULT 'new',
        product_id TEXT NOT NULL,
        product_name TEXT NOT NULL,
        quantity REAL NOT NULL DEFAULT 1,
        unit_price REAL NOT NULL DEFAULT 0,
        created_offline_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        idempotency_key TEXT NOT NULL UNIQUE,
        sync_status TEXT NOT NULL DEFAULT 'PENDING'
      )
    ''');

    await db.execute('''
      CREATE TABLE sync_queue (
        id TEXT PRIMARY KEY,
        entity_type TEXT NOT NULL,
        entity_id TEXT NOT NULL,
        payload_json TEXT NOT NULL,
        idempotency_key TEXT NOT NULL UNIQUE,
        status TEXT NOT NULL DEFAULT 'PENDING',
        retry_count INTEGER NOT NULL DEFAULT 0,
        next_retry_at TEXT,
        last_error TEXT,
        created_at TEXT NOT NULL
      )
    ''');

    await _createStoreUsersTable(db);
  }

  Future<void> _seedInitialMetaAndDevice(Database db) async {
    final storeId = _uuid.v4();
    final deviceId = _uuid.v4();
    final now = DateTime.now().toUtc().toIso8601String();
    final deviceName = Platform.isAndroid ? 'هاتف الأندرويد الرئيسي' : 'جهاز محمول';

    final defaults = <String, String>{
      'store_id': storeId,
      'store_name': 'EL GOLEA FASHION',
      'device_id': deviceId,
      'device_name': deviceName,
      'platform': 'MOBILE',
      'plan_code': 'MOBILE_ONLY',
      'subscription_status': 'TRIAL',
      'expires_at': DateTime.now().add(const Duration(days: 7)).toUtc().toIso8601String(),
      'allow_desktop': '0',
      'allow_mobile': '1',
      'max_desktop_devices': '0',
      'max_mobile_devices': '2',
      'server_url': 'https://api.elgoleadevl.com',
      'lan_url': '',
      'last_pulled_at': '',
      'theme_mode': 'dark',
      'active_user_id': '',
      'license_key': '',
      'sync_token': '',
    };

    for (final entry in defaults.entries) {
      await db.insert('local_meta', {'key': entry.key, 'value': entry.value});
    }

    await db.insert('devices', {
      'id': deviceId,
      'store_id': storeId,
      'device_name': deviceName,
      'platform': 'MOBILE',
      'last_synced_at': now,
      'is_active': 1,
    });
  }

  Future<Map<String, String>> getAllMeta() async {
    final db = await database;
    final rows = await db.query('local_meta');
    return {
      for (final r in rows) (r['key'] as String): (r['value'] as String),
    };
  }

  Future<String> getMeta(String key, {String fallback = ''}) async {
    final db = await database;
    final rows = await db.query(
      'local_meta',
      where: 'key = ?',
      whereArgs: [key],
      limit: 1,
    );
    if (rows.isEmpty) return fallback;
    return (rows.first['value'] as String?) ?? fallback;
  }

  Future<void> setMeta(String key, String value) async {
    final db = await database;
    await db.insert(
      'local_meta',
      {'key': key, 'value': value},
      conflictAlgorithm: ConflictAlgorithm.replace,
    );
  }
}
