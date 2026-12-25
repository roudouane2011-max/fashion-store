import { getDB, nextDocNumber } from '../db/database';
import type { CreateOrderInput, OrderStatus } from '../shared/types';

export function listOrders(status?: string): unknown[] {
  const db = getDB();
  const rows = status && status !== 'all'
    ? db.prepare('SELECT * FROM orders WHERE status = ? ORDER BY id DESC LIMIT 150').all(status)
    : db.prepare('SELECT * FROM orders ORDER BY id DESC LIMIT 150').all();

  const getItems = db.prepare(
    `SELECT oi.*, p.name as product_name, p.image_path, pv.size, pv.color, pv.sku
     FROM order_items oi
     JOIN product_variants pv ON oi.variant_id = pv.id
     JOIN products p ON pv.product_id = p.id
     WHERE oi.order_id = ?`
  );
  return (rows as Array<Record<string, unknown>>).map((o) => ({
    ...o,
    items: getItems.all(o.id)
  }));
}

export function getOrder(orderId: number): Record<string, unknown> | null {
  const db = getDB();
  const row = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId) as Record<string, unknown> | undefined;
  if (!row) return null;
  const items = db
    .prepare(
      `SELECT oi.*, p.name as product_name, p.image_path, pv.size, pv.color, pv.sku
       FROM order_items oi
       JOIN product_variants pv ON oi.variant_id = pv.id
       JOIN products p ON pv.product_id = p.id
       WHERE oi.order_id = ?`
    )
    .all(orderId);
  return { ...row, items };
}

export function createOrder(input: CreateOrderInput): { id: number; order_number: string } {
  const db = getDB();
  const tx = db.transaction(() => {
    if (!input.items.length) throw new Error('الطلبية لا تحتوي على أصناف');

    let subtotal = 0;
    const resolved: Array<{ variant_id: number; quantity: number; unit_price: number; cost_price: number; subtotal: number }> = [];
    for (const item of input.items) {
      const v = db
        .prepare(
          'SELECT pv.stock_quantity, pv.sku, p.cost_price FROM product_variants pv JOIN products p ON pv.product_id = p.id WHERE pv.id = ?'
        )
        .get(item.variant_id) as { stock_quantity: number; sku: string; cost_price: number } | undefined;
      if (!v || v.stock_quantity < item.quantity) {
        throw new Error(`المخزون غير كافٍ لحجز الصنف ${v?.sku ?? item.variant_id}`);
      }
      const lineTotal = item.quantity * item.unit_price;
      subtotal += lineTotal;
      resolved.push({
        variant_id: item.variant_id,
        quantity: item.quantity,
        unit_price: item.unit_price,
        cost_price: v.cost_price ?? 0,
        subtotal: lineTotal
      });
    }

    const orderNumber = nextDocNumber('CMD', 'order');
    const discountAmount = Math.max(0, input.discount_amount ?? 0);
    const shippingFee = Math.max(0, input.shipping_fee);
    const paidBy = input.shipping_paid_by === 'store' ? 'store' : 'customer';
    const totalAmount = Math.max(0, subtotal - discountAmount) + (paidBy === 'store' ? 0 : shippingFee);
    const res = db
      .prepare(
        `INSERT INTO orders (order_number, status, customer_name, customer_phone, wilaya, commune, address, delivery_company, delivery_type, tracking_code, source, shipping_fee, shipping_paid_by, discount_amount, subtotal, total_amount, stock_reserved, notes)
         VALUES (?,'new',?,?,?,?,?,?,?,?,?,?,?,?,?,?,1,?)`
      )
      .run(
        orderNumber,
        input.customer_name.trim(),
        input.customer_phone.trim(),
        input.wilaya,
        input.commune,
        input.address ?? null,
        input.delivery_company ?? 'Yalidine',
        input.delivery_type ?? 'home',
        input.tracking_code?.trim() || null,
        input.source ?? 'instagram',
        shippingFee,
        paidBy,
        discountAmount,
        subtotal,
        totalAmount,
        input.notes ?? null
      );
    const orderId = Number(res.lastInsertRowid);

    const insItem = db.prepare(
      'INSERT INTO order_items (order_id, variant_id, quantity, unit_price, cost_price, subtotal) VALUES (?,?,?,?,?,?)'
    );
    const reserve = db.prepare('UPDATE product_variants SET stock_quantity = MAX(0, stock_quantity - ?) WHERE id = ?');
    const mov = db.prepare(
      'INSERT INTO inventory_movements (variant_id, movement_type, quantity, reference_type, reference_id, notes, created_by) VALUES (?,?,?,?,?,?,1)'
    );
    for (const item of resolved) {
      insItem.run(orderId, item.variant_id, item.quantity, item.unit_price, item.cost_price, item.subtotal);
      reserve.run(item.quantity, item.variant_id);
      mov.run(item.variant_id, 'out', item.quantity, 'order', orderId, `حجز طلبية ${orderNumber}`);
    }

    return { id: orderId, order_number: orderNumber };
  });
  return tx();
}

export function updateOrderStatus(orderId: number, status: OrderStatus, userId: number): void {
  const db = getDB();
  const tx = db.transaction(() => {
    const order = db.prepare('SELECT status, stock_reserved, order_number FROM orders WHERE id = ?').get(orderId) as
      | { status: OrderStatus; stock_reserved: number; order_number: string }
      | undefined;
    if (!order) throw new Error('الطلبية غير موجودة');

    const shouldRelease = status === 'returned' || status === 'canceled';
    if (shouldRelease && order.stock_reserved === 1) {
      const items = db.prepare('SELECT variant_id, quantity FROM order_items WHERE order_id = ?').all(orderId) as Array<{
        variant_id: number;
        quantity: number;
      }>;
      const restock = db.prepare('UPDATE product_variants SET stock_quantity = stock_quantity + ? WHERE id = ?');
      const mov = db.prepare(
        'INSERT INTO inventory_movements (variant_id, movement_type, quantity, reference_type, reference_id, notes, created_by) VALUES (?,?,?,?,?,?,?)'
      );
      for (const item of items) {
        restock.run(item.quantity, item.variant_id);
        mov.run(item.variant_id, 'return', item.quantity, 'order', orderId, `استرجاع مخزون ${order.order_number}`, userId);
      }
      db.prepare('UPDATE orders SET status = ?, stock_reserved = 0, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(
        status,
        orderId
      );
      return;
    }

    if (!shouldRelease && order.stock_reserved === 0) {
      const items = db.prepare('SELECT variant_id, quantity FROM order_items WHERE order_id = ?').all(orderId) as Array<{
        variant_id: number;
        quantity: number;
      }>;
      for (const item of items) {
        const v = db.prepare('SELECT stock_quantity, sku FROM product_variants WHERE id = ?').get(item.variant_id) as
          | { stock_quantity: number; sku: string }
          | undefined;
        if (!v || v.stock_quantity < item.quantity) {
          throw new Error(`المخزون غير كافٍ لإعادة تفعيل الطلبية (${v?.sku ?? item.variant_id})`);
        }
      }
      const reserve = db.prepare('UPDATE product_variants SET stock_quantity = MAX(0, stock_quantity - ?) WHERE id = ?');
      const mov = db.prepare(
        'INSERT INTO inventory_movements (variant_id, movement_type, quantity, reference_type, reference_id, notes, created_by) VALUES (?,?,?,?,?,?,?)'
      );
      for (const item of items) {
        reserve.run(item.quantity, item.variant_id);
        mov.run(item.variant_id, 'out', item.quantity, 'order', orderId, `إعادة حجز طلبية ${order.order_number}`, userId);
      }
      db.prepare('UPDATE orders SET status = ?, stock_reserved = 1, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(
        status,
        orderId
      );
      return;
    }

    db.prepare('UPDATE orders SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(status, orderId);
  });
  tx();
}

export function updateOrderTracking(orderId: number, trackingCode: string, deliveryCompany?: string): void {
  const db = getDB();
  if (deliveryCompany) {
    db.prepare(
      'UPDATE orders SET tracking_code = ?, delivery_company = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?'
    ).run(trackingCode.trim() || null, deliveryCompany, orderId);
    return;
  }
  db.prepare('UPDATE orders SET tracking_code = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(
    trackingCode.trim() || null,
    orderId
  );
}

export function getOrderStats(): Record<string, unknown> {
  const db = getDB();
  const rows = db
    .prepare('SELECT status, COUNT(*) as count, COALESCE(SUM(total_amount), 0) as amount FROM orders GROUP BY status')
    .all() as Array<{ status: OrderStatus; count: number; amount: number }>;

  const byStatus: Record<string, { count: number; amount: number }> = {
    new: { count: 0, amount: 0 },
    preparing: { count: 0, amount: 0 },
    shipped: { count: 0, amount: 0 },
    delivered: { count: 0, amount: 0 },
    returned: { count: 0, amount: 0 },
    canceled: { count: 0, amount: 0 }
  };
  let totalCount = 0;
  for (const r of rows) {
    byStatus[r.status] = { count: r.count, amount: r.amount };
    totalCount += r.count;
  }
  const completedPool = byStatus.delivered.count + byStatus.returned.count;
  const returnRate = completedPool > 0 ? Math.round((byStatus.returned.count / completedPool) * 100) : 0;

  return {
    total_count: totalCount,
    pending_count: byStatus.new.count + byStatus.preparing.count,
    shipped_count: byStatus.shipped.count,
    shipped_cod_total: byStatus.shipped.amount,
    delivered_count: byStatus.delivered.count,
    delivered_total: byStatus.delivered.amount,
    returned_count: byStatus.returned.count,
    canceled_count: byStatus.canceled.count,
    return_rate: returnRate,
    by_status: byStatus
  };
}

export function listCustomers(): unknown[] {
  return getDB().prepare('SELECT * FROM customers ORDER BY total_purchases DESC, id DESC').all();
}

export function saveCustomer(input: {
  id?: number;
  name: string;
  phone?: string;
  address?: string;
  customer_type?: 'retail' | 'wholesale';
  rc?: string;
  nif?: string;
  nis?: string;
  art?: string;
}): number {
  const db = getDB();
  const cleanPhone = input.phone?.trim() || null;
  if (cleanPhone) {
    const dup = db
      .prepare('SELECT id FROM customers WHERE phone = ? AND id != ? LIMIT 1')
      .get(cleanPhone, input.id ?? 0) as { id: number } | undefined;
    if (dup) throw new Error('رقم الهاتف مسجل لعميل آخر بالفعل');
  }
  if (input.id) {
    db.prepare(
      'UPDATE customers SET name = ?, phone = ?, address = ?, customer_type = ?, rc = ?, nif = ?, nis = ?, art = ? WHERE id = ?'
    ).run(
      input.name.trim(),
      cleanPhone,
      input.address?.trim() || null,
      input.customer_type ?? 'retail',
      input.rc?.trim() || null,
      input.nif?.trim() || null,
      input.nis?.trim() || null,
      input.art?.trim() || null,
      input.id
    );
    return input.id;
  }
  const res = db
    .prepare('INSERT INTO customers (name, phone, address, customer_type, rc, nif, nis, art) VALUES (?,?,?,?,?,?,?,?)')
    .run(
      input.name.trim(),
      cleanPhone,
      input.address?.trim() || null,
      input.customer_type ?? 'retail',
      input.rc?.trim() || null,
      input.nif?.trim() || null,
      input.nis?.trim() || null,
      input.art?.trim() || null
    );
  return Number(res.lastInsertRowid);
}

export function getCustomerStatement(customerId: number): Record<string, unknown> {
  const db = getDB();
  const sales = db
    .prepare('SELECT id, sale_number, sale_date, total_amount, amount_paid, payment_method FROM sales WHERE customer_id = ? ORDER BY id DESC LIMIT 20')
    .all(customerId);
  const wholesale = db
    .prepare('SELECT id, invoice_number, invoice_date, total_amount, amount_paid, status FROM wholesale_invoices WHERE customer_id = ? ORDER BY id DESC LIMIT 20')
    .all(customerId);
  const payments = db
    .prepare("SELECT id, amount, payment_method, created_at FROM debt_payments WHERE party_type = 'customer' AND party_id = ? ORDER BY id DESC LIMIT 20")
    .all(customerId);
  return { sales, wholesale, payments };
}

export function listSuppliers(): unknown[] {
  return getDB().prepare('SELECT * FROM suppliers ORDER BY id DESC').all();
}

export function saveSupplier(input: { id?: number; name: string; phone?: string; address?: string; total_debt?: number }): number {
  const db = getDB();
  if (input.id) {
    db.prepare('UPDATE suppliers SET name = ?, phone = ?, address = ? WHERE id = ?').run(
      input.name.trim(),
      input.phone?.trim() || null,
      input.address?.trim() || null,
      input.id
    );
    return input.id;
  }
  const res = db
    .prepare('INSERT INTO suppliers (name, phone, address, total_debt) VALUES (?,?,?,?)')
    .run(input.name.trim(), input.phone?.trim() || null, input.address?.trim() || null, input.total_debt ?? 0);
  return Number(res.lastInsertRowid);
}

export function listPurchaseInvoices(): unknown[] {
  return getDB()
    .prepare(
      `SELECT pi.*, s.name as supplier_name
       FROM purchase_invoices pi
       JOIN suppliers s ON pi.supplier_id = s.id
       ORDER BY pi.id DESC LIMIT 50`
    )
    .all();
}

export function createPurchaseInvoice(input: {
  supplier_id: number;
  amount_paid: number;
  notes?: string;
  created_by: number;
  items: Array<{ variant_id: number; quantity: number; unit_cost: number }>;
}): { id: number; invoice_number: string; total_amount: number } {
  const db = getDB();
  const tx = db.transaction(() => {
    const valid = input.items.filter((i) => i.quantity > 0);
    if (!valid.length) throw new Error('أضف صنفاً واحداً على الأقل لفاتورة الشراء');

    const invoiceNumber = nextDocNumber('ACH', 'purchase');
    const invoiceDate = new Date().toISOString().slice(0, 10);
    const totalAmount = valid.reduce((s, i) => s + i.quantity * i.unit_cost, 0);
    const amountPaid = Math.min(totalAmount, Math.max(0, input.amount_paid || 0));

    const res = db
      .prepare(
        'INSERT INTO purchase_invoices (invoice_number, supplier_id, invoice_date, total_amount, amount_paid, notes, created_by) VALUES (?,?,?,?,?,?,?)'
      )
      .run(invoiceNumber, input.supplier_id, invoiceDate, totalAmount, amountPaid, input.notes ?? null, input.created_by);
    const purchaseId = Number(res.lastInsertRowid);

    const insItem = db.prepare(
      'INSERT INTO purchase_items (purchase_id, variant_id, quantity, unit_cost, subtotal) VALUES (?,?,?,?,?)'
    );
    const addStock = db.prepare('UPDATE product_variants SET stock_quantity = stock_quantity + ? WHERE id = ?');
    const updProdCost = db.prepare(
      'UPDATE products SET cost_price = ? WHERE id = (SELECT product_id FROM product_variants WHERE id = ?)'
    );
    const insMov = db.prepare(
      'INSERT INTO inventory_movements (variant_id, movement_type, quantity, reference_type, reference_id, notes, created_by) VALUES (?,?,?,?,?,?,?)'
    );

    for (const item of valid) {
      insItem.run(purchaseId, item.variant_id, item.quantity, item.unit_cost, item.quantity * item.unit_cost);
      addStock.run(item.quantity, item.variant_id);
      if (item.unit_cost > 0) updProdCost.run(item.unit_cost, item.variant_id);
      insMov.run(item.variant_id, 'in', item.quantity, 'purchase', purchaseId, `توريد ${invoiceNumber}`, input.created_by);
    }

    const addedDebt = Math.max(0, totalAmount - amountPaid);
    if (addedDebt > 0) {
      db.prepare('UPDATE suppliers SET total_debt = total_debt + ? WHERE id = ?').run(addedDebt, input.supplier_id);
    }

    return { id: purchaseId, invoice_number: invoiceNumber, total_amount: totalAmount };
  });
  return tx();
}

export function payPartyDebt(
  partyType: 'customer' | 'supplier',
  partyId: number,
  amount: number,
  method: string,
  userId: number,
  shiftId?: number | null
): void {
  if (amount <= 0) throw new Error('المبلغ يجب أن يكون أكبر من 0');
  const db = getDB();
  const tx = db.transaction(() => {
    if (partyType === 'customer') {
      db.prepare('UPDATE customers SET total_credit = MAX(0, total_credit - ?) WHERE id = ?').run(amount, partyId);
    } else {
      db.prepare('UPDATE suppliers SET total_debt = MAX(0, total_debt - ?) WHERE id = ?').run(amount, partyId);
    }
    db.prepare(
      'INSERT INTO debt_payments (party_type, party_id, amount, payment_method, shift_id, received_by) VALUES (?,?,?,?,?,?)'
    ).run(partyType, partyId, amount, method, shiftId ?? null, userId);
  });
  tx();
}

export function listExpenses(): unknown[] {
  return getDB().prepare('SELECT * FROM expenses WHERE is_deleted = 0 ORDER BY id DESC LIMIT 100').all();
}

export function saveExpense(input: {
  category: string;
  amount: number;
  description?: string;
  payment_method?: string;
  channel?: string;
  expense_date?: string;
  shift_id?: number | null;
  created_by: number;
}): number {
  const res = getDB()
    .prepare(
      'INSERT INTO expenses (category, amount, description, payment_method, channel, expense_date, shift_id, created_by) VALUES (?,?,?,?,?,?,?,?)'
    )
    .run(
      input.category,
      Math.abs(input.amount),
      input.description ?? null,
      input.payment_method ?? 'cash',
      input.channel ?? 'global',
      input.expense_date ?? new Date().toISOString().slice(0, 10),
      input.shift_id ?? null,
      input.created_by
    );
  return Number(res.lastInsertRowid);
}

export function deleteExpense(id: number): void {
  getDB().prepare('UPDATE expenses SET is_deleted = 1 WHERE id = ?').run(id);
}
