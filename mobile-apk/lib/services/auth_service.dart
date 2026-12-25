import 'dart:convert';

import 'package:crypto/crypto.dart';
import 'package:http/http.dart' as http;
import 'package:sqflite/sqflite.dart';
import 'package:uuid/uuid.dart';

import '../data/local_database.dart';
import 'offline_sync_service.dart';

class StoreUser {
  const StoreUser({
    required this.id,
    required this.storeId,
    required this.username,
    required this.fullName,
    required this.phone,
    required this.role,
    required this.canSell,
    required this.canManageStock,
    required this.canViewReports,
    required this.canCancelInvoice,
    required this.isActive,
  });

  factory StoreUser.fromMap(Map<String, Object?> m) {
    return StoreUser(
      id: m['id'] as String,
      storeId: (m['store_id'] as String?) ?? '',
      username: (m['username'] as String?) ?? '',
      fullName: (m['full_name'] as String?) ?? '',
      phone: (m['phone'] as String?) ?? '',
      role: (m['role'] as String?) ?? 'OWNER',
      canSell: ((m['can_sell'] as num?) ?? 1) == 1,
      canManageStock: ((m['can_manage_stock'] as num?) ?? 1) == 1,
      canViewReports: ((m['can_view_reports'] as num?) ?? 1) == 1,
      canCancelInvoice: ((m['can_cancel_invoice'] as num?) ?? 1) == 1,
      isActive: ((m['is_active'] as num?) ?? 1) == 1,
    );
  }

  final String id;
  final String storeId;
  final String username;
  final String fullName;
  final String phone;
  final String role;
  final bool canSell;
  final bool canManageStock;
  final bool canViewReports;
  final bool canCancelInvoice;
  final bool isActive;

  bool get isOwner => role == 'OWNER' || role == 'ADMIN';
}

class AuthService {
  AuthService._();

  static final AuthService instance = AuthService._();
  static const Uuid _uuid = Uuid();

  static String hashPassword(String rawPassword, String salt) {
    final bytes = utf8.encode('$salt::${rawPassword.trim()}::elgolea_v2');
    return '$salt:${sha256.convert(bytes).toString()}';
  }

  static bool verifyPassword(String rawPassword, String storedHash) {
    final parts = storedHash.split(':');
    if (parts.length != 2) return false;
    return hashPassword(rawPassword, parts[0]) == storedHash;
  }

  Future<List<StoreUser>> listUsers() async {
    final db = await LocalDatabase.instance.database;
    final rows = await db.query('store_users', orderBy: 'created_at ASC');
    return rows.map(StoreUser.fromMap).toList();
  }

  Future<StoreUser?> restoreSession() async {
    final activeId = await LocalDatabase.instance.getMeta('active_user_id');
    if (activeId.isEmpty) return null;
    final db = await LocalDatabase.instance.database;
    final rows = await db.query(
      'store_users',
      where: 'id = ? AND is_active = 1',
      whereArgs: [activeId],
      limit: 1,
    );
    if (rows.isEmpty) return null;
    return StoreUser.fromMap(rows.first);
  }

  Future<StoreUser> login({
    required String username,
    required String password,
  }) async {
    final cleanUser = username.trim().toLowerCase();
    if (cleanUser.isEmpty || password.trim().isEmpty) {
      throw Exception('يرجى إدخال اسم المستخدم وكلمة المرور');
    }
    final db = await LocalDatabase.instance.database;
    final rows = await db.query(
      'store_users',
      where: 'LOWER(username) = ?',
      whereArgs: [cleanUser],
      limit: 1,
    );
    if (rows.isEmpty) {
      throw Exception('اسم المستخدم غير مسجل');
    }
    final row = rows.first;
    final isActive = ((row['is_active'] as num?) ?? 1) == 1;
    if (!isActive) {
      throw Exception('هذا الحساب موقوف حالياً من طرف المالك');
    }
    final storedHash = (row['password_hash'] as String?) ?? '';
    if (!verifyPassword(password, storedHash)) {
      throw Exception('كلمة المرور غير صحيحة');
    }
    final user = StoreUser.fromMap(row);
    await LocalDatabase.instance.setMeta('active_user_id', user.id);
    return user;
  }

  Future<StoreUser> registerStoreAndOwner({
    required String storeName,
    required String ownerName,
    required String username,
    required String password,
    String phone = '',
    String planCode = 'MOBILE_ONLY',
    String licenseKey = '',
  }) async {
    final cleanStore = storeName.trim();
    final cleanOwner = ownerName.trim();
    final cleanUser = username.trim().toLowerCase();
    if (cleanStore.isEmpty || cleanOwner.isEmpty || cleanUser.isEmpty) {
      throw Exception('يرجى ملء اسم المحل واسم المالك واسم المستخدم');
    }
    if (password.trim().length < 4) {
      throw Exception('كلمة المرور يجب أن تكون 4 أحرف أو أرقام على الأقل');
    }

    final db = await LocalDatabase.instance.database;
    final dup = await db.query(
      'store_users',
      where: 'LOWER(username) = ?',
      whereArgs: [cleanUser],
      limit: 1,
    );
    if (dup.isNotEmpty) {
      throw Exception('اسم المستخدم مستخدم مسبقاً — سجل الدخول به أو اختر اسماً آخر');
    }

    final meta = await LocalDatabase.instance.getAllMeta();
    final storeId = meta['store_id'] ?? _uuid.v4();
    final deviceId = meta['device_id'] ?? _uuid.v4();
    final userId = _uuid.v4();
    final now = DateTime.now().toUtc().toIso8601String();
    final hash = hashPassword(password, userId.substring(0, 8));

    var resolvedStatus = licenseKey.trim().isNotEmpty ? 'ACTIVE' : 'TRIAL';
    var resolvedPlan = planCode;

    final cleanKey = licenseKey.trim();
    if (cleanKey.isNotEmpty) {
      final serverUrl = (meta['server_url'] ?? '').trim().replaceAll(RegExp(r'/+$'), '');
      if (serverUrl.isNotEmpty) {
        try {
          final res = await http
              .post(
                Uri.parse('$serverUrl/api/license/activate'),
                headers: {'Content-Type': 'application/json'},
                body: jsonEncode({
                  'key': cleanKey,
                  'productCode': 'ELGOLEA_FASHION',
                  'deviceId': deviceId,
                  'platform': 'MOBILE',
                  'storeName': cleanStore,
                }),
              )
              .timeout(const Duration(seconds: 4));
          if (res.statusCode == 200) {
            final body = jsonDecode(res.body);
            if (body is Map<String, dynamic>) {
              if (body['plan'] is String && (body['plan'] as String).isNotEmpty) {
                resolvedPlan = body['plan'] as String;
              }
              resolvedStatus = 'ACTIVE';
            }
          }
        } catch (_) {
          // Offline activation fallback: keep store usable offline until next sync
        }
      }
    }

    await db.transaction((txn) async {
      await txn.insert(
        'store_users',
        {
          'id': userId,
          'store_id': storeId,
          'username': cleanUser,
          'full_name': cleanOwner,
          'phone': phone.trim(),
          'password_hash': hash,
          'role': 'OWNER',
          'can_sell': 1,
          'can_manage_stock': 1,
          'can_view_reports': 1,
          'can_cancel_invoice': 1,
          'is_active': 1,
          'created_at': now,
          'sync_status': 'PENDING',
        },
        conflictAlgorithm: ConflictAlgorithm.replace,
      );
    });

    await LocalDatabase.instance.setMeta('store_name', cleanStore);
    await LocalDatabase.instance.setMeta('license_key', cleanKey);
    await LocalDatabase.instance.setMeta('active_user_id', userId);
    await OfflineSyncService.instance.updatePlanConfig(
      planCode: resolvedPlan,
      subscriptionStatus: resolvedStatus,
    );

    return StoreUser(
      id: userId,
      storeId: storeId,
      username: cleanUser,
      fullName: cleanOwner,
      phone: phone.trim(),
      role: 'OWNER',
      canSell: true,
      canManageStock: true,
      canViewReports: true,
      canCancelInvoice: true,
      isActive: true,
    );
  }

  Future<StoreUser> createStaffUser({
    required String fullName,
    required String username,
    required String password,
    String phone = '',
    String role = 'CASHIER',
    bool canSell = true,
    bool canManageStock = false,
    bool canViewReports = false,
    bool canCancelInvoice = false,
  }) async {
    final cleanUser = username.trim().toLowerCase();
    if (fullName.trim().isEmpty || cleanUser.isEmpty || password.trim().length < 4) {
      throw Exception('أدخل الاسم، اسم المستخدم، وكلمة مرور من 4 أحرف على الأقل');
    }
    final db = await LocalDatabase.instance.database;
    final storeId = await LocalDatabase.instance.getMeta('store_id');
    final userId = _uuid.v4();
    final now = DateTime.now().toUtc().toIso8601String();
    final hash = hashPassword(password, userId.substring(0, 8));

    final row = {
      'id': userId,
      'store_id': storeId,
      'username': cleanUser,
      'full_name': fullName.trim(),
      'phone': phone.trim(),
      'password_hash': hash,
      'role': role,
      'can_sell': canSell ? 1 : 0,
      'can_manage_stock': canManageStock ? 1 : 0,
      'can_view_reports': canViewReports ? 1 : 0,
      'can_cancel_invoice': canCancelInvoice ? 1 : 0,
      'is_active': 1,
      'created_at': now,
      'sync_status': 'PENDING',
    };
    await db.insert('store_users', row);
    return StoreUser.fromMap(row);
  }

  Future<void> toggleUserActive(String userId, bool active) async {
    final db = await LocalDatabase.instance.database;
    await db.update(
      'store_users',
      {'is_active': active ? 1 : 0, 'sync_status': 'PENDING'},
      where: 'id = ?',
      whereArgs: [userId],
    );
  }

  Future<void> logout() async {
    await LocalDatabase.instance.setMeta('active_user_id', '');
  }
}
