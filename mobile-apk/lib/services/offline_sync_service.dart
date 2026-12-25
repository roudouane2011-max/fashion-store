import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:connectivity_plus/connectivity_plus.dart';
import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;
import 'package:sqflite/sqflite.dart';

import '../data/local_database.dart';

class DeviceRecord {
  const DeviceRecord({
    required this.id,
    required this.storeId,
    required this.deviceName,
    required this.platform,
    required this.lastSyncedAt,
    required this.isActive,
  });

  factory DeviceRecord.fromMap(Map<String, Object?> m) {
    return DeviceRecord(
      id: m['id'] as String,
      storeId: (m['store_id'] as String?) ?? '',
      deviceName: (m['device_name'] as String?) ?? 'جهاز',
      platform: (m['platform'] as String?) ?? 'MOBILE',
      lastSyncedAt: m['last_synced_at'] as String?,
      isActive: ((m['is_active'] as num?) ?? 1) == 1,
    );
  }

  final String id;
  final String storeId;
  final String deviceName;
  final String platform;
  final String? lastSyncedAt;
  final bool isActive;
}

class OfflineSyncService extends ChangeNotifier {
  OfflineSyncService._();

  static final OfflineSyncService instance = OfflineSyncService._();

  bool isSyncing = false;
  bool isOnline = false;
  int pendingCount = 0;
  int conflictCount = 0;
  int failedCount = 0;
  String? lastSyncedAt;
  String lastSyncMessage = 'وضع محلي أوفلاين — جاهز للعمل بدون إنترنت';
  StreamSubscription<List<ConnectivityResult>>? _connSub;
  Timer? _debounce;

  Future<void> init() async {
    await refreshCounters();
    try {
      final initial = await Connectivity().checkConnectivity();
      isOnline = initial.any((r) => r != ConnectivityResult.none);
      _connSub?.cancel();
      _connSub = Connectivity().onConnectivityChanged.listen((results) {
        final nowOnline = results.any((r) => r != ConnectivityResult.none);
        if (nowOnline != isOnline) {
          isOnline = nowOnline;
          notifyListeners();
          if (nowOnline) {
            triggerBackgroundSync();
          }
        }
      });
    } catch (_) {
      isOnline = false;
    }
    notifyListeners();
  }

  void triggerBackgroundSync() {
    refreshCounters();
    _debounce?.cancel();
    _debounce = Timer(const Duration(milliseconds: 900), () {
      syncNow();
    });
  }

  Future<void> refreshCounters() async {
    final db = await LocalDatabase.instance.database;
    final pendingRows = await db.rawQuery(
      "SELECT COUNT(*) AS cnt FROM sync_queue WHERE status = 'PENDING'",
    );
    final failedRows = await db.rawQuery(
      "SELECT COUNT(*) AS cnt FROM sync_queue WHERE status = 'FAILED'",
    );
    final conflictRows = await db.rawQuery(
      "SELECT COUNT(*) AS cnt FROM invoices WHERE status = 'CONFLICT'",
    );
    pendingCount = (pendingRows.first['cnt'] as int?) ?? 0;
    failedCount = (failedRows.first['cnt'] as int?) ?? 0;
    conflictCount = (conflictRows.first['cnt'] as int?) ?? 0;
    lastSyncedAt = await LocalDatabase.instance.getMeta('last_pulled_at');
    notifyListeners();
  }

  Future<void> syncNow() async {
    if (isSyncing) return;
    isSyncing = true;
    lastSyncMessage = 'جاري فحص المزامنة...';
    notifyListeners();

    try {
      final meta = await LocalDatabase.instance.getAllMeta();
      final allowMobile = (meta['allow_mobile'] ?? '1') == '1';
      if (!allowMobile) {
        lastSyncMessage = 'الباقة الحالية (DESKTOP_ONLY) لا تسمح بمزامنة الهاتف';
        return;
      }

      final serverUrl = (meta['server_url'] ?? '').trim().replaceAll(RegExp(r'/+$'), '');
      if (serverUrl.isEmpty) {
        lastSyncMessage = 'يعمل أوفلاين بالكامل (لم يُضبط رابط السحابة بعد)';
        return;
      }

      final db = await LocalDatabase.instance.database;
      final storeId = meta['store_id'] ?? '';
      final deviceId = meta['device_id'] ?? '';
      final syncToken = (meta['sync_token'] ?? '').trim();
      final authHeaders = <String, String>{
        'Content-Type': 'application/json',
        'X-Device-Id': deviceId,
        if (syncToken.isNotEmpty) 'Authorization': 'Bearer $syncToken',
      };
      final nowIso = DateTime.now().toUtc().toIso8601String();

      // 1. Push pending outbox items that are due for retry
      final queueRows = await db.query(
        'sync_queue',
        where: "(status = 'PENDING' OR (status = 'FAILED' AND (next_retry_at IS NULL OR next_retry_at <= ?)))",
        whereArgs: [nowIso],
        orderBy: 'created_at ASC',
        limit: 25,
      );

      if (queueRows.isNotEmpty) {
        final products = <Map<String, dynamic>>[];
        final invoices = <Map<String, dynamic>>[];
        final movements = <Map<String, dynamic>>[];
        final orders = <Map<String, dynamic>>[];

        for (final q in queueRows) {
          final type = q['entity_type'] as String;
          final payload = jsonDecode(q['payload_json'] as String);
          if (type == 'PRODUCT' && payload is Map<String, dynamic>) {
            products.add(payload);
          } else if (type == 'INVOICE' && payload is Map<String, dynamic>) {
            invoices.add(payload);
          } else if (type == 'MOVEMENT' && payload is Map<String, dynamic>) {
            movements.add(payload);
          } else if ((type == 'ORDER' || type == 'ORDER_UPDATE') &&
              payload is Map<String, dynamic>) {
            orders.add(payload);
          }
        }

        final pushUri = Uri.parse('$serverUrl/api/v1/sync/push');
        final pushRes = await http
            .post(
              pushUri,
              headers: authHeaders,
              body: jsonEncode({
                'storeId': storeId,
                'deviceId': deviceId,
                'platform': 'MOBILE',
                'products': products,
                'invoices': invoices,
                'movements': movements,
                'orders': orders,
              }),
            )
            .timeout(const Duration(seconds: 8));

        if (pushRes.statusCode == 200) {
          final data = jsonDecode(pushRes.body) as Map<String, dynamic>;
          final results = (data['results'] as List<dynamic>?) ?? const [];
          await _applyPushResults(db, queueRows, results);
        } else if (pushRes.statusCode == 401 || pushRes.statusCode == 403) {
          lastSyncMessage = 'رفض السيرفر المصادقة (${pushRes.statusCode}) — امسح QR الربط لتحديث التوكن';
          return;
        } else {
          lastSyncMessage = 'السيرفر غير متاح حالياً (${pushRes.statusCode}) — البيانات محفوظة بأمان محلياً';
          return;
        }
      }

      // 2. Pull server changes since last_pulled_at (without overwriting PENDING local edits)
      final since = meta['last_pulled_at'] ?? '';
      final pullUri = Uri.parse('$serverUrl/api/v1/sync/pull').replace(
        queryParameters: {
          'storeId': storeId,
          'deviceId': deviceId,
          'platform': 'MOBILE',
          'since': since,
          'limit': '100',
        },
      );
      final pullRes = await http
          .get(pullUri, headers: authHeaders)
          .timeout(const Duration(seconds: 8));
      if (pullRes.statusCode == 200) {
        final pulled = jsonDecode(pullRes.body) as Map<String, dynamic>;
        await _applyPulledData(db, pulled);
        final serverTime = (pulled['serverTime'] as String?) ?? nowIso;
        await LocalDatabase.instance.setMeta('last_pulled_at', serverTime);
        lastSyncMessage = 'تمت المزامنة بنجاح';
      } else if (pullRes.statusCode == 401 || pullRes.statusCode == 403) {
        lastSyncMessage = 'رمز المزامنة (Token) غير مطابق — أعد مسح QR الربط';
      }
    } on SocketException {
      lastSyncMessage = 'لا يوجد اتصال بالسيرفر — العمل مستمر أوفلاين بالكامل';
    } on TimeoutException {
      lastSyncMessage = 'انتهت مهلة السيرفر — البيانات محفوظة في طابور المزامنة';
    } catch (err) {
      lastSyncMessage = 'محفوظ محلياً (مزامنة مؤجلة: $err)';
    } finally {
      isSyncing = false;
      await refreshCounters();
    }
  }

  Future<void> _applyPushResults(
    Database db,
    List<Map<String, Object?>> queueRows,
    List<dynamic> results,
  ) async {
    final byKey = <String, Map<String, dynamic>>{};
    for (final raw in results) {
      if (raw is Map<String, dynamic>) {
        final key = raw['idempotencyKey'] as String? ?? raw['idempotency_key'] as String?;
        if (key != null) byKey[key] = raw;
      }
    }
    final nowIso = DateTime.now().toUtc().toIso8601String();

    await db.transaction((txn) async {
      for (final q in queueRows) {
        final qId = q['id'] as String;
        final key = q['idempotency_key'] as String;
        final entityType = q['entity_type'] as String;
        final entityId = q['entity_id'] as String;
        final res = byKey[key];
        final outcome = (res?['status'] as String?) ?? 'APPLIED';

        if (outcome == 'APPLIED' || outcome == 'DUPLICATE') {
          await txn.update(
            'sync_queue',
            {'status': 'SYNCED', 'last_error': null},
            where: 'id = ?',
            whereArgs: [qId],
          );
          if (entityType == 'INVOICE') {
            await txn.update(
              'invoices',
              {'sync_status': 'SYNCED', 'synced_at': nowIso, 'sync_error': null},
              where: 'id = ?',
              whereArgs: [entityId],
            );
          } else if (entityType == 'PRODUCT') {
            await txn.update(
              'products',
              {'sync_status': 'SYNCED'},
              where: 'id = ?',
              whereArgs: [entityId],
            );
          }
        } else if (outcome == 'CONFLICT') {
          await txn.update(
            'sync_queue',
            {
              'status': 'SYNCED',
              'last_error': (res?['code'] as String?) ?? 'LOW_STOCK_CONFLICT',
            },
            where: 'id = ?',
            whereArgs: [qId],
          );
          if (entityType == 'INVOICE') {
            await txn.update(
              'invoices',
              {
                'status': 'CONFLICT',
                'sync_status': 'CONFLICT',
                'synced_at': nowIso,
                'sync_error': 'تضارب مخزون (LOW_STOCK_CONFLICT): تم تسجيل الفاتورة وتحديث الرصيد',
              },
              where: 'id = ?',
              whereArgs: [entityId],
            );
          }
          final serverQty = res?['serverStockQty'];
          final productId = res?['productId'] as String?;
          if (serverQty is num && productId != null) {
            await txn.update(
              'products',
              {'stock_qty': serverQty.toDouble(), 'sync_status': 'SYNCED'},
              where: 'id = ?',
              whereArgs: [productId],
            );
          }
        } else {
          final retries = ((q['retry_count'] as int?) ?? 0) + 1;
          final delaySec = (15 * (1 << retries.clamp(0, 6))).clamp(15, 1800);
          final nextRetry =
              DateTime.now().toUtc().add(Duration(seconds: delaySec)).toIso8601String();
          await txn.update(
            'sync_queue',
            {
              'status': 'FAILED',
              'retry_count': retries,
              'next_retry_at': nextRetry,
              'last_error': (res?['message'] as String?) ?? 'REJECTED',
            },
            where: 'id = ?',
            whereArgs: [qId],
          );
        }
      }
    });
  }

  Future<void> _applyPulledData(Database db, Map<String, dynamic> pulled) async {
    final products = (pulled['products'] as List<dynamic>?) ?? const [];
    final orders = (pulled['orders'] as List<dynamic>?) ?? const [];
    final devices = (pulled['devices'] as List<dynamic>?) ?? const [];

    await db.transaction((txn) async {
      for (final raw in products) {
        if (raw is! Map<String, dynamic>) continue;
        final id = raw['id'] as String?;
        if (id == null) continue;
        final local = await txn.query(
          'products',
          columns: ['sync_status'],
          where: 'id = ?',
          whereArgs: [id],
          limit: 1,
        );
        if (local.isNotEmpty && local.first['sync_status'] == 'PENDING') {
          continue;
        }
        await txn.insert(
          'products',
          {
            'id': id,
            'store_id': raw['store_id'] ?? '',
            'sku': raw['sku'] ?? '',
            'barcode': raw['barcode'] ?? '',
            'name': raw['name'] ?? '',
            'category': raw['category'] ?? 'قمصان',
            'size': raw['size'] ?? 'M',
            'color': raw['color'] ?? 'أسود',
            'unit_price': ((raw['unit_price'] as num?) ?? 0).toDouble(),
            'cost_price': ((raw['cost_price'] as num?) ?? 0).toDouble(),
            'wholesale_price': ((raw['wholesale_price'] as num?) ?? 0).toDouble(),
            'stock_qty': ((raw['stock_qty'] as num?) ?? 0).toDouble(),
            'min_stock': ((raw['min_stock'] as num?) ?? 3).toDouble(),
            'allow_negative_stock': (raw['allow_negative_stock'] == false) ? 0 : 1,
            'image_path': raw['image_path'],
            'updated_at': raw['updated_at'] ?? DateTime.now().toUtc().toIso8601String(),
            'updated_by_device': raw['updated_by_device'] ?? 'SERVER',
            'version': (raw['version'] as int?) ?? 1,
            'is_deleted': (raw['is_deleted'] == true) ? 1 : 0,
            'sync_status': 'SYNCED',
          },
          conflictAlgorithm: ConflictAlgorithm.replace,
        );
      }

      for (final raw in orders) {
        if (raw is! Map<String, dynamic>) continue;
        final id = raw['id'] as String?;
        if (id == null) continue;
        final local = await txn.query(
          'orders',
          columns: ['sync_status'],
          where: 'id = ?',
          whereArgs: [id],
          limit: 1,
        );
        if (local.isNotEmpty && local.first['sync_status'] == 'PENDING') {
          continue;
        }
        await txn.insert(
          'orders',
          {...raw, 'sync_status': 'SYNCED'},
          conflictAlgorithm: ConflictAlgorithm.replace,
        );
      }

      for (final raw in devices) {
        if (raw is! Map<String, dynamic>) continue;
        await txn.insert(
          'devices',
          {
            'id': raw['id'],
            'store_id': raw['store_id'] ?? '',
            'device_name': raw['device_name'] ?? 'جهاز',
            'platform': raw['platform'] ?? 'MOBILE',
            'last_synced_at': raw['last_synced_at'],
            'is_active': (raw['is_active'] == false) ? 0 : 1,
          },
          conflictAlgorithm: ConflictAlgorithm.replace,
        );
      }
    });
  }

  Future<List<DeviceRecord>> listDevices() async {
    final db = await LocalDatabase.instance.database;
    final rows = await db.query('devices', orderBy: 'platform ASC, device_name ASC');
    return rows.map(DeviceRecord.fromMap).toList();
  }

  Future<void> toggleDeviceActive(String deviceId, bool isActive) async {
    final db = await LocalDatabase.instance.database;
    await db.update(
      'devices',
      {'is_active': isActive ? 1 : 0},
      where: 'id = ?',
      whereArgs: [deviceId],
    );
    notifyListeners();
  }

  Future<bool> applyPairingPayload(String raw) async {
    final trimmed = raw.trim();
    if (trimmed.isEmpty) return false;
    if (trimmed.startsWith('elgolea://pair')) {
      final uri = Uri.tryParse(trimmed);
      if (uri == null) return false;
      final url = uri.queryParameters['url'] ?? '';
      final token = uri.queryParameters['token'] ?? '';
      final storeId = uri.queryParameters['storeId'] ?? '';
      if (url.isNotEmpty) {
        await LocalDatabase.instance.setMeta('server_url', url);
      }
      if (token.isNotEmpty) {
        await LocalDatabase.instance.setMeta('sync_token', token);
      }
      if (storeId.isNotEmpty) {
        await LocalDatabase.instance.setMeta('store_id', storeId);
      }
      await updatePlanConfig(planCode: 'HYBRID_DUO', subscriptionStatus: 'ACTIVE');
      await syncNow();
      return true;
    }
    if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
      await LocalDatabase.instance.setMeta('server_url', trimmed);
      await syncNow();
      return true;
    }
    return false;
  }

  Future<void> updatePlanConfig({
    required String planCode,
    required String subscriptionStatus,
  }) async {
    await LocalDatabase.instance.setMeta('plan_code', planCode);
    await LocalDatabase.instance.setMeta('subscription_status', subscriptionStatus);
    if (planCode == 'DESKTOP_ONLY') {
      await LocalDatabase.instance.setMeta('allow_desktop', '1');
      await LocalDatabase.instance.setMeta('allow_mobile', '0');
      await LocalDatabase.instance.setMeta('max_desktop_devices', '1');
      await LocalDatabase.instance.setMeta('max_mobile_devices', '0');
    } else if (planCode == 'MOBILE_ONLY') {
      await LocalDatabase.instance.setMeta('allow_desktop', '0');
      await LocalDatabase.instance.setMeta('allow_mobile', '1');
      await LocalDatabase.instance.setMeta('max_desktop_devices', '0');
      await LocalDatabase.instance.setMeta('max_mobile_devices', '2');
    } else {
      await LocalDatabase.instance.setMeta('allow_desktop', '1');
      await LocalDatabase.instance.setMeta('allow_mobile', '1');
      await LocalDatabase.instance.setMeta('max_desktop_devices', '2');
      await LocalDatabase.instance.setMeta('max_mobile_devices', '3');
    }
    notifyListeners();
  }
}
