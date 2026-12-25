import 'dart:convert';

import 'package:sqflite/sqflite.dart';
import 'package:uuid/uuid.dart';

import '../data/local_database.dart';
import '../data/wilayas_and_templates.dart';
import 'offline_sync_service.dart';

class ProductItem {
  const ProductItem({
    required this.id,
    required this.storeId,
    required this.sku,
    required this.barcode,
    required this.name,
    required this.category,
    required this.size,
    required this.color,
    required this.unitPrice,
    required this.costPrice,
    required this.wholesalePrice,
    required this.stockQty,
    required this.minStock,
    required this.allowNegativeStock,
    required this.imagePath,
    required this.updatedAt,
    required this.version,
    required this.syncStatus,
  });

  factory ProductItem.fromMap(Map<String, Object?> m) {
    return ProductItem(
      id: m['id'] as String,
      storeId: m['store_id'] as String,
      sku: (m['sku'] as String?) ?? '',
      barcode: (m['barcode'] as String?) ?? '',
      name: (m['name'] as String?) ?? '',
      category: (m['category'] as String?) ?? 'قمصان',
      size: (m['size'] as String?) ?? 'M',
      color: (m['color'] as String?) ?? 'أسود',
      unitPrice: ((m['unit_price'] as num?) ?? 0).toDouble(),
      costPrice: ((m['cost_price'] as num?) ?? 0).toDouble(),
      wholesalePrice: ((m['wholesale_price'] as num?) ?? 0).toDouble(),
      stockQty: ((m['stock_qty'] as num?) ?? 0).toDouble(),
      minStock: ((m['min_stock'] as num?) ?? 3).toDouble(),
      allowNegativeStock: ((m['allow_negative_stock'] as int?) ?? 1) == 1,
      imagePath: m['image_path'] as String?,
      updatedAt: (m['updated_at'] as String?) ?? '',
      version: (m['version'] as int?) ?? 1,
      syncStatus: (m['sync_status'] as String?) ?? 'PENDING',
    );
  }

  final String id;
  final String storeId;
  final String sku;
  final String barcode;
  final String name;
  final String category;
  final String size;
  final String color;
  final double unitPrice;
  final double costPrice;
  final double wholesalePrice;
  final double stockQty;
  final double minStock;
  final bool allowNegativeStock;
  final String? imagePath;
  final String updatedAt;
  final int version;
  final String syncStatus;
}

class CartLine {
  CartLine({
    required this.product,
    required this.quantity,
    double? customPrice,
  }) : unitPrice = customPrice ?? product.unitPrice;

  final ProductItem product;
  double quantity;
  double unitPrice;

  double get lineTotal => quantity * unitPrice;
}

class CustomerItem {
  const CustomerItem({
    required this.id,
    required this.name,
    required this.phone,
    required this.address,
    required this.customerType,
    required this.totalCredit,
    required this.totalPurchases,
    required this.loyaltyPoints,
    required this.syncStatus,
  });

  factory CustomerItem.fromMap(Map<String, Object?> m) {
    return CustomerItem(
      id: m['id'] as String,
      name: (m['name'] as String?) ?? '',
      phone: (m['phone'] as String?) ?? '',
      address: (m['address'] as String?) ?? '',
      customerType: (m['customer_type'] as String?) ?? 'retail',
      totalCredit: ((m['total_credit'] as num?) ?? 0).toDouble(),
      totalPurchases: ((m['total_purchases'] as num?) ?? 0).toDouble(),
      loyaltyPoints: (m['loyalty_points'] as int?) ?? 0,
      syncStatus: (m['sync_status'] as String?) ?? 'PENDING',
    );
  }

  final String id;
  final String name;
  final String phone;
  final String address;
  final String customerType;
  final double totalCredit;
  final double totalPurchases;
  final int loyaltyPoints;
  final String syncStatus;
}

class OrderRecord {
  const OrderRecord({
    required this.id,
    required this.orderNumber,
    required this.customerName,
    required this.customerPhone,
    required this.wilaya,
    required this.commune,
    required this.address,
    required this.deliveryCompany,
    required this.deliveryType,
    required this.trackingCode,
    required this.shippingFee,
    required this.totalAmount,
    required this.status,
    required this.productId,
    required this.productName,
    required this.quantity,
    required this.unitPrice,
    required this.createdOfflineAt,
    required this.updatedAt,
    required this.syncStatus,
  });

  factory OrderRecord.fromMap(Map<String, Object?> m) {
    return OrderRecord(
      id: m['id'] as String,
      orderNumber: (m['order_number'] as String?) ?? '',
      customerName: (m['customer_name'] as String?) ?? '',
      customerPhone: (m['customer_phone'] as String?) ?? '',
      wilaya: (m['wilaya'] as String?) ?? '',
      commune: (m['commune'] as String?) ?? '',
      address: (m['address'] as String?) ?? '',
      deliveryCompany: (m['delivery_company'] as String?) ?? 'Yalidine',
      deliveryType: (m['delivery_type'] as String?) ?? 'home',
      trackingCode: (m['tracking_code'] as String?) ?? '',
      shippingFee: ((m['shipping_fee'] as num?) ?? 0).toDouble(),
      totalAmount: ((m['total_amount'] as num?) ?? 0).toDouble(),
      status: (m['status'] as String?) ?? 'new',
      productId: (m['product_id'] as String?) ?? '',
      productName: (m['product_name'] as String?) ?? '',
      quantity: ((m['quantity'] as num?) ?? 1).toDouble(),
      unitPrice: ((m['unit_price'] as num?) ?? 0).toDouble(),
      createdOfflineAt: (m['created_offline_at'] as String?) ?? '',
      updatedAt: (m['updated_at'] as String?) ?? '',
      syncStatus: (m['sync_status'] as String?) ?? 'PENDING',
    );
  }

  final String id;
  final String orderNumber;
  final String customerName;
  final String customerPhone;
  final String wilaya;
  final String commune;
  final String address;
  final String deliveryCompany;
  final String deliveryType;
  final String trackingCode;
  final double shippingFee;
  final double totalAmount;
  final String status;
  final String productId;
  final String productName;
  final double quantity;
  final double unitPrice;
  final String createdOfflineAt;
  final String updatedAt;
  final String syncStatus;
}

class InvoiceSummary {
  const InvoiceSummary({
    required this.id,
    required this.invoiceNumber,
    required this.invoiceType,
    required this.partyName,
    required this.paymentMethod,
    required this.totalAmount,
    required this.amountPaid,
    required this.status,
    required this.syncStatus,
    required this.syncError,
    required this.createdOfflineAt,
  });

  factory InvoiceSummary.fromMap(Map<String, Object?> m) {
    return InvoiceSummary(
      id: m['id'] as String,
      invoiceNumber: (m['invoice_number'] as String?) ?? '',
      invoiceType: (m['invoice_type'] as String?) ?? 'SALE',
      partyName: (m['party_name'] as String?) ??
          (m['supplier_name'] as String?) ??
          'زبون عابر',
      paymentMethod: (m['payment_method'] as String?) ?? 'cash',
      totalAmount: ((m['total_amount'] as num?) ?? 0).toDouble(),
      amountPaid: ((m['amount_paid'] as num?) ?? 0).toDouble(),
      status: (m['status'] as String?) ?? 'COMPLETED',
      syncStatus: (m['sync_status'] as String?) ?? 'PENDING',
      syncError: m['sync_error'] as String?,
      createdOfflineAt: (m['created_offline_at'] as String?) ?? '',
    );
  }

  final String id;
  final String invoiceNumber;
  final String invoiceType;
  final String partyName;
  final String paymentMethod;
  final double totalAmount;
  final double amountPaid;
  final String status;
  final String syncStatus;
  final String? syncError;
  final String createdOfflineAt;
}

class DashboardSnapshot {
  const DashboardSnapshot({
    required this.salesRevenue,
    required this.purchaseTotal,
    required this.netProfit,
    required this.salesCount,
    required this.purchasesCount,
    required this.stockCostValue,
    required this.totalUnits,
    required this.pendingSyncCount,
    required this.conflictCount,
    required this.ordersNewPrep,
    required this.ordersShipped,
    required this.ordersDelivered,
    required this.ordersReturned,
    required this.lowStockProducts,
    required this.recentInvoices,
  });

  final double salesRevenue;
  final double purchaseTotal;
  final double netProfit;
  final int salesCount;
  final int purchasesCount;
  final double stockCostValue;
  final double totalUnits;
  final int pendingSyncCount;
  final int conflictCount;
  final int ordersNewPrep;
  final int ordersShipped;
  final int ordersDelivered;
  final int ordersReturned;
  final List<ProductItem> lowStockProducts;
  final List<InvoiceSummary> recentInvoices;
}

class OfflineSalesService {
  OfflineSalesService._();

  static final OfflineSalesService instance = OfflineSalesService._();
  static const Uuid _uuid = Uuid();

  Future<List<ProductItem>> listProducts({String query = ''}) async {
    final db = await LocalDatabase.instance.database;
    final clean = query.trim();
    final rows = clean.isEmpty
        ? await db.query(
            'products',
            where: 'is_deleted = 0',
            orderBy: 'updated_at DESC',
          )
        : await db.query(
            'products',
            where:
                'is_deleted = 0 AND (LOWER(name) LIKE ? OR LOWER(sku) LIKE ? OR LOWER(barcode) LIKE ?)',
            whereArgs: [
              '%${clean.toLowerCase()}%',
              '%${clean.toLowerCase()}%',
              '%${clean.toLowerCase()}%',
            ],
            orderBy: 'updated_at DESC',
          );
    return rows.map(ProductItem.fromMap).toList();
  }

  Future<ProductItem?> findProductByBarcode(String code) async {
    final db = await LocalDatabase.instance.database;
    final clean = code.trim();
    if (clean.isEmpty) return null;
    final rows = await db.query(
      'products',
      where: 'is_deleted = 0 AND (barcode = ? OR sku = ?)',
      whereArgs: [clean, clean],
      limit: 1,
    );
    if (rows.isEmpty) return null;
    return ProductItem.fromMap(rows.first);
  }

  Future<String> saveOfflineProduct({
    String? existingId,
    required String name,
    required String sku,
    required String barcode,
    required String category,
    required String size,
    required String color,
    required double unitPrice,
    required double costPrice,
    required double wholesalePrice,
    required double stockQty,
    double minStock = 3,
    String? imagePath,
  }) async {
    final db = await LocalDatabase.instance.database;
    final meta = await LocalDatabase.instance.getAllMeta();
    final storeId = meta['store_id'] ?? _uuid.v4();
    final deviceId = meta['device_id'] ?? _uuid.v4();
    final now = DateTime.now().toUtc().toIso8601String();
    final id = existingId ?? _uuid.v4();

    await db.transaction((txn) async {
      var version = 1;
      var oldQty = 0.0;
      if (existingId != null) {
        final oldRows = await txn.query(
          'products',
          where: 'id = ?',
          whereArgs: [existingId],
          limit: 1,
        );
        if (oldRows.isNotEmpty) {
          version = ((oldRows.first['version'] as int?) ?? 1) + 1;
          oldQty = ((oldRows.first['stock_qty'] as num?) ?? 0).toDouble();
        }
      }

      final productPayload = {
        'id': id,
        'store_id': storeId,
        'sku': sku.trim(),
        'barcode': barcode.trim().isEmpty ? sku.trim() : barcode.trim(),
        'name': name.trim(),
        'category': category,
        'size': size.trim().isEmpty ? 'Standard' : size.trim(),
        'color': color.trim().isEmpty ? 'أسود' : color.trim(),
        'unit_price': unitPrice,
        'cost_price': costPrice,
        'wholesale_price': wholesalePrice,
        'stock_qty': stockQty,
        'min_stock': minStock,
        'allow_negative_stock': 1,
        'image_path': imagePath,
        'updated_at': now,
        'updated_by_device': deviceId,
        'version': version,
        'is_deleted': 0,
        'sync_status': 'PENDING',
      };

      await txn.insert(
        'products',
        productPayload,
        conflictAlgorithm: ConflictAlgorithm.replace,
      );

      final delta = stockQty - oldQty;
      if (delta != 0) {
        final movKey = _uuid.v4();
        final movId = _uuid.v4();
        final movPayload = {
          'id': movId,
          'store_id': storeId,
          'product_id': id,
          'device_id': deviceId,
          'movement_type': existingId == null ? 'OPENING' : 'ADJUST',
          'qty_delta': delta,
          'unit_cost': costPrice,
          'reference_id': id,
          'notes': existingId == null ? 'رصيد افتتاحي' : 'تعديل مخزون من الهاتف',
          'created_offline_at': now,
          'idempotency_key': movKey,
          'sync_status': 'PENDING',
        };
        await txn.insert('stock_movements', movPayload);
        await _enqueueTxn(txn, 'MOVEMENT', movId, movKey, movPayload, now);
      }

      final prodKey = _uuid.v4();
      await _enqueueTxn(txn, 'PRODUCT', id, prodKey, productPayload, now);
    });

    OfflineSyncService.instance.triggerBackgroundSync();
    return id;
  }

  Future<double> adjustOfflineStock(
    String productId,
    double delta, {
    String notes = 'جرد سريع من الهاتف',
  }) async {
    final db = await LocalDatabase.instance.database;
    final meta = await LocalDatabase.instance.getAllMeta();
    final storeId = meta['store_id'] ?? '';
    final deviceId = meta['device_id'] ?? '';
    final now = DateTime.now().toUtc().toIso8601String();
    var newQty = 0.0;

    await db.transaction((txn) async {
      final rows = await txn.query(
        'products',
        where: 'id = ?',
        whereArgs: [productId],
        limit: 1,
      );
      if (rows.isEmpty) throw Exception('المنتج غير موجود');
      final current = ProductItem.fromMap(rows.first);
      newQty = (current.stockQty + delta).clamp(0, 9999999).toDouble();
      final actualDelta = newQty - current.stockQty;
      if (actualDelta == 0) return;

      await txn.update(
        'products',
        {
          'stock_qty': newQty,
          'updated_at': now,
          'updated_by_device': deviceId,
          'version': current.version + 1,
          'sync_status': 'PENDING',
        },
        where: 'id = ?',
        whereArgs: [productId],
      );

      final movId = _uuid.v4();
      final movKey = _uuid.v4();
      final movPayload = {
        'id': movId,
        'store_id': storeId,
        'product_id': productId,
        'device_id': deviceId,
        'movement_type': 'ADJUST',
        'qty_delta': actualDelta,
        'unit_cost': current.costPrice,
        'reference_id': productId,
        'notes': notes,
        'created_offline_at': now,
        'idempotency_key': movKey,
        'sync_status': 'PENDING',
      };
      await txn.insert('stock_movements', movPayload);
      await _enqueueTxn(txn, 'MOVEMENT', movId, movKey, movPayload, now);
    });

    OfflineSyncService.instance.triggerBackgroundSync();
    return newQty;
  }

  Future<InvoiceSummary> createOfflineSaleInvoice({
    required List<CartLine> items,
    String? customerId,
    String paymentMethod = 'cash',
    double discountAmount = 0,
    double? amountPaid,
    String notes = '',
  }) async {
    if (items.isEmpty) throw Exception('سلة المبيعات فارغة');
    if (paymentMethod == 'credit' && (customerId == null || customerId.isEmpty)) {
      throw Exception('يرجى تحديد الزبون عند البيع بالآجل');
    }

    final db = await LocalDatabase.instance.database;
    final meta = await LocalDatabase.instance.getAllMeta();
    final storeId = meta['store_id'] ?? '';
    final deviceId = meta['device_id'] ?? '';
    final now = DateTime.now().toUtc().toIso8601String();
    final invoiceId = _uuid.v4();
    final idemKey = _uuid.v4();
    final invoiceNumber = 'POS-${DateTime.now().millisecondsSinceEpoch.toString().substring(7)}';

    final subtotal = items.fold<double>(0, (sum, line) => sum + line.lineTotal);
    final total = (subtotal - discountAmount).clamp(0.0, double.infinity);
    final paid = paymentMethod == 'credit' ? 0.0 : (amountPaid ?? total);
    final debtAdded = (total - paid).clamp(0.0, double.infinity);

    late InvoiceSummary createdSummary;

    await db.transaction((txn) async {
      String partyName = 'زبون عابر';
      if (customerId != null && customerId.isNotEmpty) {
        final cRows = await txn.query(
          'customers',
          where: 'id = ?',
          whereArgs: [customerId],
          limit: 1,
        );
        if (cRows.isNotEmpty) {
          partyName = (cRows.first['name'] as String?) ?? 'زبون';
          final oldCredit = ((cRows.first['total_credit'] as num?) ?? 0).toDouble();
          final oldPurchases = ((cRows.first['total_purchases'] as num?) ?? 0).toDouble();
          final oldPoints = (cRows.first['loyalty_points'] as int?) ?? 0;
          await txn.update(
            'customers',
            {
              'total_credit': oldCredit + debtAdded,
              'total_purchases': oldPurchases + total,
              'loyalty_points': oldPoints + (total ~/ 500),
              'updated_at': now,
              'sync_status': 'PENDING',
            },
            where: 'id = ?',
            whereArgs: [customerId],
          );
        }
      }

      final itemMaps = <Map<String, Object?>>[];
      final movementMaps = <Map<String, Object?>>[];

      for (final line in items) {
        final pRows = await txn.query(
          'products',
          where: 'id = ?',
          whereArgs: [line.product.id],
          limit: 1,
        );
        final currentProd = pRows.isNotEmpty ? ProductItem.fromMap(pRows.first) : line.product;
        final newStock = currentProd.stockQty - line.quantity;

        await txn.update(
          'products',
          {
            'stock_qty': newStock,
            'updated_at': now,
            'updated_by_device': deviceId,
            'version': currentProd.version + 1,
            'sync_status': 'PENDING',
          },
          where: 'id = ?',
          whereArgs: [line.product.id],
        );

        final itemId = _uuid.v4();
        final itemMap = {
          'id': itemId,
          'invoice_id': invoiceId,
          'product_id': line.product.id,
          'product_name': line.product.name,
          'sku': line.product.sku,
          'quantity': line.quantity,
          'unit_price': line.unitPrice,
          'cost_price': currentProd.costPrice,
          'line_total': line.lineTotal,
        };
        await txn.insert('invoice_items', itemMap);
        itemMaps.add(itemMap);

        final movId = _uuid.v4();
        final movKey = _uuid.v4();
        final movMap = {
          'id': movId,
          'store_id': storeId,
          'product_id': line.product.id,
          'device_id': deviceId,
          'movement_type': 'SALE',
          'qty_delta': -line.quantity,
          'unit_cost': currentProd.costPrice,
          'reference_id': invoiceId,
          'notes': 'بيع $invoiceNumber',
          'created_offline_at': now,
          'idempotency_key': movKey,
          'sync_status': 'PENDING',
        };
        await txn.insert('stock_movements', movMap);
        movementMaps.add(movMap);
      }

      final invoiceMap = {
        'id': invoiceId,
        'store_id': storeId,
        'device_id': deviceId,
        'invoice_number': invoiceNumber,
        'invoice_type': 'SALE',
        'customer_id': customerId,
        'supplier_name': null,
        'payment_method': paymentMethod,
        'discount_amount': discountAmount,
        'amount_paid': paid,
        'total_amount': total,
        'status': 'COMPLETED',
        'notes': notes,
        'created_offline_at': now,
        'synced_at': null,
        'idempotency_key': idemKey,
        'sync_status': 'PENDING',
        'sync_error': null,
      };
      await txn.insert('invoices', invoiceMap);

      await _enqueueTxn(
        txn,
        'INVOICE',
        invoiceId,
        idemKey,
        {
          'invoice': invoiceMap,
          'items': itemMaps,
          'movements': movementMaps,
        },
        now,
      );

      createdSummary = InvoiceSummary(
        id: invoiceId,
        invoiceNumber: invoiceNumber,
        invoiceType: 'SALE',
        partyName: partyName,
        paymentMethod: paymentMethod,
        totalAmount: total,
        amountPaid: paid,
        status: 'COMPLETED',
        syncStatus: 'PENDING',
        syncError: null,
        createdOfflineAt: now,
      );
    });

    OfflineSyncService.instance.triggerBackgroundSync();
    return createdSummary;
  }

  Future<InvoiceSummary> createOfflinePurchaseInvoice({
    required String supplierName,
    required List<CartLine> items,
    double amountPaid = 0,
    String notes = '',
  }) async {
    if (items.isEmpty) throw Exception('أضف صنفاً واحداً على الأقل للشراء');
    final cleanSupplier =
        supplierName.trim().isEmpty ? 'مورّد عام' : supplierName.trim();

    final db = await LocalDatabase.instance.database;
    final meta = await LocalDatabase.instance.getAllMeta();
    final storeId = meta['store_id'] ?? '';
    final deviceId = meta['device_id'] ?? '';
    final now = DateTime.now().toUtc().toIso8601String();
    final invoiceId = _uuid.v4();
    final idemKey = _uuid.v4();
    final invoiceNumber = 'BUY-${DateTime.now().millisecondsSinceEpoch.toString().substring(7)}';
    final total = items.fold<double>(0, (sum, line) => sum + line.lineTotal);
    final paid = amountPaid > 0 ? amountPaid : total;

    late InvoiceSummary created;

    await db.transaction((txn) async {
      final itemMaps = <Map<String, Object?>>[];
      final movementMaps = <Map<String, Object?>>[];

      for (final line in items) {
        final pRows = await txn.query(
          'products',
          where: 'id = ?',
          whereArgs: [line.product.id],
          limit: 1,
        );
        final currentProd = pRows.isNotEmpty ? ProductItem.fromMap(pRows.first) : line.product;
        final newStock = currentProd.stockQty + line.quantity;

        await txn.update(
          'products',
          {
            'stock_qty': newStock,
            'cost_price': line.unitPrice > 0 ? line.unitPrice : currentProd.costPrice,
            'updated_at': now,
            'updated_by_device': deviceId,
            'version': currentProd.version + 1,
            'sync_status': 'PENDING',
          },
          where: 'id = ?',
          whereArgs: [line.product.id],
        );

        final itemMap = {
          'id': _uuid.v4(),
          'invoice_id': invoiceId,
          'product_id': line.product.id,
          'product_name': line.product.name,
          'sku': line.product.sku,
          'quantity': line.quantity,
          'unit_price': line.unitPrice,
          'cost_price': line.unitPrice,
          'line_total': line.lineTotal,
        };
        await txn.insert('invoice_items', itemMap);
        itemMaps.add(itemMap);

        final movMap = {
          'id': _uuid.v4(),
          'store_id': storeId,
          'product_id': line.product.id,
          'device_id': deviceId,
          'movement_type': 'PURCHASE',
          'qty_delta': line.quantity,
          'unit_cost': line.unitPrice,
          'reference_id': invoiceId,
          'notes': 'شراء $invoiceNumber ($cleanSupplier)',
          'created_offline_at': now,
          'idempotency_key': _uuid.v4(),
          'sync_status': 'PENDING',
        };
        await txn.insert('stock_movements', movMap);
        movementMaps.add(movMap);
      }

      final invoiceMap = {
        'id': invoiceId,
        'store_id': storeId,
        'device_id': deviceId,
        'invoice_number': invoiceNumber,
        'invoice_type': 'PURCHASE',
        'customer_id': null,
        'supplier_name': cleanSupplier,
        'payment_method': 'cash',
        'discount_amount': 0.0,
        'amount_paid': paid,
        'total_amount': total,
        'status': 'COMPLETED',
        'notes': notes,
        'created_offline_at': now,
        'synced_at': null,
        'idempotency_key': idemKey,
        'sync_status': 'PENDING',
        'sync_error': null,
      };
      await txn.insert('invoices', invoiceMap);

      await _enqueueTxn(
        txn,
        'INVOICE',
        invoiceId,
        idemKey,
        {
          'invoice': invoiceMap,
          'items': itemMaps,
          'movements': movementMaps,
        },
        now,
      );

      created = InvoiceSummary(
        id: invoiceId,
        invoiceNumber: invoiceNumber,
        invoiceType: 'PURCHASE',
        partyName: cleanSupplier,
        paymentMethod: 'cash',
        totalAmount: total,
        amountPaid: paid,
        status: 'COMPLETED',
        syncStatus: 'PENDING',
        syncError: null,
        createdOfflineAt: now,
      );
    });

    OfflineSyncService.instance.triggerBackgroundSync();
    return created;
  }

  Future<List<OrderRecord>> listOrders({String statusFilter = 'all'}) async {
    final db = await LocalDatabase.instance.database;
    final rows = statusFilter == 'all'
        ? await db.query('orders', orderBy: 'created_offline_at DESC')
        : await db.query(
            'orders',
            where: 'status = ?',
            whereArgs: [statusFilter],
            orderBy: 'created_offline_at DESC',
          );
    return rows.map(OrderRecord.fromMap).toList();
  }

  Future<OrderRecord> createOfflineOrder({
    required String customerName,
    required String customerPhone,
    required String wilaya,
    required String commune,
    required String deliveryCompany,
    required String deliveryType,
    required ProductItem product,
    required double quantity,
    required double shippingFee,
    String address = '',
  }) async {
    if (customerName.trim().isEmpty || customerPhone.trim().isEmpty) {
      throw Exception('يرجى إدخال اسم ورقم هاتف الزبون');
    }

    final db = await LocalDatabase.instance.database;
    final meta = await LocalDatabase.instance.getAllMeta();
    final storeId = meta['store_id'] ?? '';
    final deviceId = meta['device_id'] ?? '';
    final now = DateTime.now().toUtc().toIso8601String();
    final id = _uuid.v4();
    final idemKey = _uuid.v4();
    final orderNum = 'ORD-${DateTime.now().millisecondsSinceEpoch.toString().substring(7)}';
    final total = (product.unitPrice * quantity) + shippingFee;

    late OrderRecord created;

    await db.transaction((txn) async {
      await txn.update(
        'products',
        {
          'stock_qty': product.stockQty - quantity,
          'updated_at': now,
          'updated_by_device': deviceId,
          'version': product.version + 1,
          'sync_status': 'PENDING',
        },
        where: 'id = ?',
        whereArgs: [product.id],
      );

      final movMap = {
        'id': _uuid.v4(),
        'store_id': storeId,
        'product_id': product.id,
        'device_id': deviceId,
        'movement_type': 'ORDER_RESERVE',
        'qty_delta': -quantity,
        'unit_cost': product.costPrice,
        'reference_id': id,
        'notes': 'حجز طلبية $orderNum',
        'created_offline_at': now,
        'idempotency_key': _uuid.v4(),
        'sync_status': 'PENDING',
      };
      await txn.insert('stock_movements', movMap);

      final orderMap = {
        'id': id,
        'store_id': storeId,
        'device_id': deviceId,
        'order_number': orderNum,
        'customer_name': customerName.trim(),
        'customer_phone': customerPhone.trim(),
        'wilaya': wilaya,
        'commune': commune.trim(),
        'address': address.trim(),
        'delivery_company': deliveryCompany,
        'delivery_type': deliveryType,
        'tracking_code': '',
        'shipping_fee': shippingFee,
        'total_amount': total,
        'status': 'new',
        'product_id': product.id,
        'product_name': product.name,
        'quantity': quantity,
        'unit_price': product.unitPrice,
        'created_offline_at': now,
        'updated_at': now,
        'idempotency_key': idemKey,
        'sync_status': 'PENDING',
      };
      await txn.insert('orders', orderMap);

      await _enqueueTxn(
        txn,
        'ORDER',
        id,
        idemKey,
        {'order': orderMap, 'movement': movMap},
        now,
      );

      created = OrderRecord.fromMap(orderMap);
    });

    OfflineSyncService.instance.triggerBackgroundSync();
    return created;
  }

  Future<void> updateOfflineOrderTracking({
    required String orderId,
    required String trackingCode,
    required String deliveryCompany,
  }) async {
    final db = await LocalDatabase.instance.database;
    final now = DateTime.now().toUtc().toIso8601String();
    await db.transaction((txn) async {
      await txn.update(
        'orders',
        {
          'tracking_code': trackingCode.trim(),
          'delivery_company': deliveryCompany,
          'updated_at': now,
          'sync_status': 'PENDING',
        },
        where: 'id = ?',
        whereArgs: [orderId],
      );
      final rows = await txn.query('orders', where: 'id = ?', whereArgs: [orderId]);
      if (rows.isNotEmpty) {
        await _enqueueTxn(
          txn,
          'ORDER_UPDATE',
          orderId,
          _uuid.v4(),
          rows.first,
          now,
        );
      }
    });
    OfflineSyncService.instance.triggerBackgroundSync();
  }

  Future<void> updateOfflineOrderStatus(String orderId, String newStatus) async {
    final db = await LocalDatabase.instance.database;
    final meta = await LocalDatabase.instance.getAllMeta();
    final storeId = meta['store_id'] ?? '';
    final deviceId = meta['device_id'] ?? '';
    final now = DateTime.now().toUtc().toIso8601String();

    await db.transaction((txn) async {
      final rows = await txn.query('orders', where: 'id = ?', whereArgs: [orderId]);
      if (rows.isEmpty) return;
      final ord = OrderRecord.fromMap(rows.first);
      final wasReturn = ord.status == 'returned' || ord.status == 'canceled';
      final isNowReturn = newStatus == 'returned' || newStatus == 'canceled';

      if (!wasReturn && isNowReturn) {
        final pRows = await txn.query(
          'products',
          where: 'id = ?',
          whereArgs: [ord.productId],
        );
        if (pRows.isNotEmpty) {
          final prod = ProductItem.fromMap(pRows.first);
          await txn.update(
            'products',
            {
              'stock_qty': prod.stockQty + ord.quantity,
              'updated_at': now,
              'updated_by_device': deviceId,
              'version': prod.version + 1,
              'sync_status': 'PENDING',
            },
            where: 'id = ?',
            whereArgs: [prod.id],
          );
          final movMap = {
            'id': _uuid.v4(),
            'store_id': storeId,
            'product_id': prod.id,
            'device_id': deviceId,
            'movement_type': 'RETURN',
            'qty_delta': ord.quantity,
            'unit_cost': prod.costPrice,
            'reference_id': orderId,
            'notes': 'إرجاع مخزون طلبية ${ord.orderNumber}',
            'created_offline_at': now,
            'idempotency_key': _uuid.v4(),
            'sync_status': 'PENDING',
          };
          await txn.insert('stock_movements', movMap);
          await _enqueueTxn(txn, 'MOVEMENT', movMap['id'] as String, movMap['idempotency_key'] as String, movMap, now);
        }
      }

      await txn.update(
        'orders',
        {
          'status': newStatus,
          'updated_at': now,
          'sync_status': 'PENDING',
        },
        where: 'id = ?',
        whereArgs: [orderId],
      );
      final updatedRows = await txn.query('orders', where: 'id = ?', whereArgs: [orderId]);
      if (updatedRows.isNotEmpty) {
        await _enqueueTxn(txn, 'ORDER_UPDATE', orderId, _uuid.v4(), updatedRows.first, now);
      }
    });

    OfflineSyncService.instance.triggerBackgroundSync();
  }

  Future<List<CustomerItem>> listCustomers({String query = ''}) async {
    final db = await LocalDatabase.instance.database;
    final clean = query.trim();
    final rows = clean.isEmpty
        ? await db.query('customers', orderBy: 'total_purchases DESC, name ASC')
        : await db.query(
            'customers',
            where: 'LOWER(name) LIKE ? OR phone LIKE ?',
            whereArgs: ['%${clean.toLowerCase()}%', '%$clean%'],
            orderBy: 'total_purchases DESC, name ASC',
          );
    return rows.map(CustomerItem.fromMap).toList();
  }

  Future<String> saveOfflineCustomer({
    required String name,
    String phone = '',
    String address = '',
    String customerType = 'retail',
  }) async {
    if (name.trim().isEmpty) throw Exception('أدخل اسم الزبون');
    final db = await LocalDatabase.instance.database;
    final storeId = await LocalDatabase.instance.getMeta('store_id');
    final now = DateTime.now().toUtc().toIso8601String();
    final id = _uuid.v4();
    final payload = {
      'id': id,
      'store_id': storeId,
      'name': name.trim(),
      'phone': phone.trim(),
      'address': address.trim(),
      'customer_type': customerType,
      'total_credit': 0.0,
      'total_purchases': 0.0,
      'loyalty_points': 0,
      'updated_at': now,
      'sync_status': 'PENDING',
    };
    await db.transaction((txn) async {
      await txn.insert('customers', payload);
      await _enqueueTxn(txn, 'CUSTOMER', id, _uuid.v4(), payload, now);
    });
    OfflineSyncService.instance.triggerBackgroundSync();
    return id;
  }

  Future<void> collectOfflineDebt(String customerId, double amount) async {
    if (amount <= 0) throw Exception('المبلغ يجب أن يكون أكبر من 0');
    final db = await LocalDatabase.instance.database;
    final now = DateTime.now().toUtc().toIso8601String();
    await db.transaction((txn) async {
      final rows = await txn.query('customers', where: 'id = ?', whereArgs: [customerId]);
      if (rows.isEmpty) return;
      final cur = CustomerItem.fromMap(rows.first);
      final updatedCredit = (cur.totalCredit - amount).clamp(0.0, double.infinity);
      await txn.update(
        'customers',
        {
          'total_credit': updatedCredit,
          'updated_at': now,
          'sync_status': 'PENDING',
        },
        where: 'id = ?',
        whereArgs: [customerId],
      );
      await _enqueueTxn(
        txn,
        'CUSTOMER_PAY',
        customerId,
        _uuid.v4(),
        {'customer_id': customerId, 'amount': amount, 'paid_at': now},
        now,
      );
    });
    OfflineSyncService.instance.triggerBackgroundSync();
  }

  Future<DashboardSnapshot> getDashboardSnapshot(String range) async {
    final db = await LocalDatabase.instance.database;
    final nowLocal = DateTime.now();
    final startLocal = range == 'month'
        ? nowLocal.subtract(const Duration(days: 29))
        : range == 'week'
            ? nowLocal.subtract(const Duration(days: 6))
            : DateTime(nowLocal.year, nowLocal.month, nowLocal.day);
    final fromIso = DateTime(startLocal.year, startLocal.month, startLocal.day)
        .toUtc()
        .toIso8601String();

    final invRows = await db.rawQuery('''
      SELECT i.*, c.name AS party_name
      FROM invoices i
      LEFT JOIN customers c ON c.id = i.customer_id
      ORDER BY i.created_offline_at DESC
    ''');

    var salesRev = 0.0;
    var purchaseTotal = 0.0;
    var salesCount = 0;
    var purchasesCount = 0;
    var conflictCount = 0;

    for (final r in invRows) {
      final status = (r['status'] as String?) ?? '';
      if (status == 'CONFLICT') conflictCount++;
      final created = (r['created_offline_at'] as String?) ?? '';
      if (created.compareTo(fromIso) < 0) continue;
      final type = (r['invoice_type'] as String?) ?? 'SALE';
      final total = ((r['total_amount'] as num?) ?? 0).toDouble();
      if (type == 'SALE') {
        salesRev += total;
        salesCount++;
      } else if (type == 'PURCHASE') {
        purchaseTotal += total;
        purchasesCount++;
      }
    }

    final cogsRow = await db.rawQuery('''
      SELECT COALESCE(SUM(ii.quantity * ii.cost_price), 0) AS cogs
      FROM invoice_items ii
      JOIN invoices i ON i.id = ii.invoice_id
      WHERE i.invoice_type = 'SALE' AND i.created_offline_at >= ?
    ''', [fromIso]);
    final cogs = ((cogsRow.first['cogs'] as num?) ?? 0).toDouble();

    final prodRows = await db.query('products', where: 'is_deleted = 0');
    final allProds = prodRows.map(ProductItem.fromMap).toList();
    var stockCost = 0.0;
    var totalUnits = 0.0;
    final lowStock = <ProductItem>[];
    for (final prod in allProds) {
      if (prod.stockQty > 0) {
        stockCost += prod.stockQty * prod.costPrice;
        totalUnits += prod.stockQty;
      }
      if (prod.stockQty <= prod.minStock) {
        lowStock.add(prod);
      }
    }

    final ordRows = await db.query('orders');
    var newPrep = 0;
    var shipped = 0;
    var delivered = 0;
    var returned = 0;
    for (final o in ordRows) {
      final st = (o['status'] as String?) ?? 'new';
      if (st == 'new' || st == 'preparing') newPrep++;
      if (st == 'shipped') shipped++;
      if (st == 'delivered') delivered++;
      if (st == 'returned' || st == 'canceled') returned++;
    }

    final pendingQ = await db.rawQuery(
      "SELECT COUNT(*) AS cnt FROM sync_queue WHERE status != 'SYNCED'",
    );
    final pendingCount = (pendingQ.first['cnt'] as int?) ?? 0;

    return DashboardSnapshot(
      salesRevenue: salesRev,
      purchaseTotal: purchaseTotal,
      netProfit: salesRev - cogs,
      salesCount: salesCount,
      purchasesCount: purchasesCount,
      stockCostValue: stockCost,
      totalUnits: totalUnits,
      pendingSyncCount: pendingCount,
      conflictCount: conflictCount,
      ordersNewPrep: newPrep,
      ordersShipped: shipped,
      ordersDelivered: delivered,
      ordersReturned: returned,
      lowStockProducts: lowStock,
      recentInvoices: invRows.take(25).map(InvoiceSummary.fromMap).toList(),
    );
  }

  Future<void> seedStarterDemoCatalog() async {
    final existing = await listProducts();
    if (existing.isNotEmpty) return;

    final savedIds = <String>[];
    var codeNum = 101;
    for (final tpl in starterFashionTemplates) {
      final id = await saveOfflineProduct(
        name: tpl.name,
        sku: 'ELG-$codeNum',
        barcode: '200000000$codeNum',
        category: tpl.category,
        size: tpl.defaultSizes.first,
        color: tpl.defaultColors.first,
        unitPrice: tpl.defaultRetailPrice,
        costPrice: tpl.defaultCostPrice,
        wholesalePrice: tpl.defaultWholesalePrice,
        stockQty: 12,
      );
      savedIds.add(id);
      codeNum++;
    }

    final prods = await listProducts();
    if (prods.isNotEmpty) {
      await createOfflineOrder(
        customerName: 'سارة بن علي',
        customerPhone: '0550123456',
        wilaya: '16 - الجزائر',
        commune: 'الجزائر الوسطى',
        deliveryCompany: 'Yalidine',
        deliveryType: 'home',
        product: prods.first,
        quantity: 1,
        shippingFee: 600,
      );
    }
  }

  Future<void> _enqueueTxn(
    Transaction txn,
    String entityType,
    String entityId,
    String idempotencyKey,
    Object payload,
    String nowIso,
  ) async {
    await txn.insert(
      'sync_queue',
      {
        'id': _uuid.v4(),
        'entity_type': entityType,
        'entity_id': entityId,
        'payload_json': jsonEncode(payload),
        'idempotency_key': idempotencyKey,
        'status': 'PENDING',
        'retry_count': 0,
        'next_retry_at': null,
        'last_error': null,
        'created_at': nowIso,
      },
      conflictAlgorithm: ConflictAlgorithm.ignore,
    );
  }
}
