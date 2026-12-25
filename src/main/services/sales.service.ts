import { getDB, nextDocNumber } from '../db/database';
import type { CreateSaleInput, CreateWholesaleInput } from '../shared/types';

export function createSale(input: CreateSaleInput): { id: number; sale_number: string; total_amount: number } {
  const db = getDB();
  const tx = db.transaction(() => {
    if (!input.items.length) throw new Error('السلة فارغة');

    const now = new Date();
    const saleDate = now.toISOString().slice(0, 10);
    const saleTime = now.toTimeString().slice(0, 8);
    const saleNumber = nextDocNumber('VTE', 'sale');
    const isExchange = input.sale_mode === 'exchange';

    let subtotal = 0;
    const resolvedItems: Array<{ variant_id: number; quantity: number; unit_price: number; cost_price: number; subtotal: number }> = [];

    for (const item of input.items) {
      const variant = db
        .prepare(
          'SELECT pv.stock_quantity, pv.sku, p.cost_price FROM product_variants pv JOIN products p ON pv.product_id = p.id WHERE pv.id = ?'
        )
        .get(item.variant_id) as { stock_quantity: number; sku: string; cost_price: number } | undefined;
      if (!variant) throw new Error('أحد الأصناف غير موجود');
      if (item.quantity > 0 && variant.stock_quantity < item.quantity) {
        throw new Error(`المخزون غير كافٍ للصنف ${variant.sku} (المتوفر: ${variant.stock_quantity})`);
      }
      const linePrice = isExchange ? 0 : item.unit_price;
      const lineTotal = linePrice * item.quantity;
      subtotal += lineTotal;
      resolvedItems.push({
        variant_id: item.variant_id,
        quantity: item.quantity,
        unit_price: linePrice,
        cost_price: variant.cost_price ?? 0,
        subtotal: lineTotal
      });
    }

    const discount = Math.max(0, input.discount_amount ?? 0);
    const totalAmount = Math.max(0, subtotal - discount);
    const amountPaid = isExchange ? 0 : input.amount_paid;
    const changeAmount = Math.max(0, amountPaid - totalAmount);

    const res = db
      .prepare(
        `INSERT INTO sales (sale_number, sale_date, sale_time, customer_id, shift_id, subtotal, discount_amount, total_amount, amount_paid, change_amount, payment_method, sale_mode, cashier_id, notes)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`
      )
      .run(
        saleNumber,
        saleDate,
        saleTime,
        input.customer_id ?? null,
        input.shift_id ?? null,
        subtotal,
        discount,
        totalAmount,
        amountPaid,
        changeAmount,
        input.payment_method,
        input.sale_mode ?? 'retail',
        input.cashier_id,
        input.notes ?? null
      );
    const saleId = Number(res.lastInsertRowid);

    const insItem = db.prepare(
      'INSERT INTO sale_items (sale_id, variant_id, quantity, unit_price, cost_price, subtotal) VALUES (?,?,?,?,?,?)'
    );
    const updStock = db.prepare('UPDATE product_variants SET stock_quantity = MAX(0, stock_quantity - ?) WHERE id = ?');
    const insMov = db.prepare(
      'INSERT INTO inventory_movements (variant_id, movement_type, quantity, reference_type, reference_id, notes, created_by) VALUES (?,?,?,?,?,?,?)'
    );

    for (const item of resolvedItems) {
      insItem.run(saleId, item.variant_id, item.quantity, item.unit_price, item.cost_price, item.subtotal);
      updStock.run(item.quantity, item.variant_id);
      insMov.run(
        item.variant_id,
        item.quantity >= 0 ? 'out' : 'return',
        Math.abs(item.quantity),
        isExchange ? 'exchange' : 'sale',
        saleId,
        isExchange ? 'تبديل مقاس' : 'بيع كاشير',
        input.cashier_id
      );
    }

    if (totalAmount > 0) {
      const payments = input.payments?.length
        ? input.payments
        : [{ method: input.payment_method, amount: Math.min(amountPaid, totalAmount) }];
      const insPay = db.prepare('INSERT INTO sale_payments (sale_id, method, amount) VALUES (?,?,?)');
      for (const p of payments) {
        if (p.amount > 0) insPay.run(saleId, p.method, p.amount);
      }
    }

    if (input.customer_id && totalAmount > 0) {
      const unpaid = input.payment_method === 'credit' ? totalAmount : Math.max(0, totalAmount - amountPaid);
      db.prepare(
        'UPDATE customers SET total_purchases = total_purchases + ?, total_credit = total_credit + ?, loyalty_points = loyalty_points + ? WHERE id = ?'
      ).run(totalAmount, unpaid, Math.floor(totalAmount / 1000), input.customer_id);
    }

    return { id: saleId, sale_number: saleNumber, total_amount: totalAmount };
  });
  return tx();
}

export function listSales(limit = 40): unknown[] {
  return getDB()
    .prepare(
      `SELECT s.*, u.full_name as cashier_name, c.name as customer_name
       FROM sales s
       JOIN users u ON s.cashier_id = u.id
       LEFT JOIN customers c ON s.customer_id = c.id
       ORDER BY s.id DESC LIMIT ?`
    )
    .all(limit);
}

export function getSale(id: number): unknown | null {
  const db = getDB();
  const sale = db
    .prepare(
      'SELECT s.*, u.full_name as cashier_name, c.name as customer_name FROM sales s JOIN users u ON s.cashier_id = u.id LEFT JOIN customers c ON s.customer_id = c.id WHERE s.id = ?'
    )
    .get(id) as Record<string, unknown> | undefined;
  if (!sale) return null;
  sale.items = db
    .prepare(
      `SELECT si.*, p.name as product_name, pv.size, pv.color, pv.sku
       FROM sale_items si
       JOIN product_variants pv ON si.variant_id = pv.id
       JOIN products p ON pv.product_id = p.id
       WHERE si.sale_id = ?`
    )
    .all(id);
  return sale;
}

export function createReturn(input: {
  sale_id: number;
  variant_id: number;
  quantity: number;
  refund_amount: number;
  refund_method: 'cash' | 'store_credit';
  reason?: string;
  user_id: number;
  shift_id?: number | null;
}): string {
  const db = getDB();
  const tx = db.transaction(() => {
    const returnNumber = nextDocNumber('RET', 'return');
    const returnDate = new Date().toISOString().slice(0, 10);
    const sale = db.prepare('SELECT customer_id FROM sales WHERE id = ?').get(input.sale_id) as
      | { customer_id: number | null }
      | undefined;
    if (!sale) throw new Error('الفاتورة الأصلية غير موجودة');

    const res = db
      .prepare(
        'INSERT INTO sale_returns (return_number, original_sale_id, return_date, reason, total_refund, refund_method, processed_by, shift_id) VALUES (?,?,?,?,?,?,?,?)'
      )
      .run(
        returnNumber,
        input.sale_id,
        returnDate,
        input.reason ?? null,
        input.refund_amount,
        input.refund_method,
        input.user_id,
        input.shift_id ?? null
      );

    db.prepare('UPDATE product_variants SET stock_quantity = stock_quantity + ? WHERE id = ?').run(
      input.quantity,
      input.variant_id
    );
    db.prepare(
      'INSERT INTO inventory_movements (variant_id, movement_type, quantity, reference_type, reference_id, notes, created_by) VALUES (?,?,?,?,?,?,?)'
    ).run(input.variant_id, 'return', input.quantity, 'return', Number(res.lastInsertRowid), input.reason ?? 'مرتجع', input.user_id);

    if (input.refund_method === 'store_credit' && sale.customer_id) {
      db.prepare('UPDATE customers SET store_credit = store_credit + ? WHERE id = ?').run(
        input.refund_amount,
        sale.customer_id
      );
    }
    return returnNumber;
  });
  return tx();
}

export function listWholesaleInvoices(): unknown[] {
  return getDB()
    .prepare(
      `SELECT wi.*, c.name as customer_name, c.phone as customer_phone
       FROM wholesale_invoices wi
       LEFT JOIN customers c ON wi.customer_id = c.id
       ORDER BY wi.id DESC LIMIT 50`
    )
    .all();
}

export function getWholesaleInvoice(id: number): Record<string, unknown> | null {
  const db = getDB();
  const invoice = db
    .prepare(
      `SELECT wi.*, c.name as customer_name, c.phone as customer_phone, c.address as customer_address, c.rc as customer_rc, c.nif as customer_nif, c.nis as customer_nis, c.art as customer_art
       FROM wholesale_invoices wi
       LEFT JOIN customers c ON wi.customer_id = c.id
       WHERE wi.id = ?`
    )
    .get(id) as Record<string, unknown> | undefined;
  if (!invoice) return null;
  invoice.items = db
    .prepare(
      `SELECT wii.*, p.name as product_name, pv.size, pv.color, pv.sku
       FROM wholesale_invoice_items wii
       JOIN products p ON wii.product_id = p.id
       JOIN product_variants pv ON wii.variant_id = pv.id
       WHERE wii.invoice_id = ?`
    )
    .all(id);
  return invoice;
}

export function createWholesaleInvoice(input: CreateWholesaleInput): { id: number; invoice_number: string } {
  const db = getDB();
  const tx = db.transaction(() => {
    const validItems = input.items.filter((i) => i.quantity > 0);
    if (!validItems.length) throw new Error('أضف صنفاً واحداً على الأقل');

    const invoiceNumber = nextDocNumber('FACT', 'wholesale');
    const invoiceDate = new Date().toISOString().slice(0, 10);
    const subtotal = validItems.reduce((s, i) => s + i.quantity * i.unit_price, 0);
    const discount = Math.max(0, input.discount_amount ?? 0);
    const totalAmount = Math.max(0, subtotal - discount);

    const res = db
      .prepare(
        `INSERT INTO wholesale_invoices (invoice_number, invoice_date, customer_id, subtotal, discount_amount, total_amount, status, notes, created_by)
         VALUES (?,?,?,?,?,?,?,?,?)`
      )
      .run(
        invoiceNumber,
        invoiceDate,
        input.customer_id ?? null,
        subtotal,
        discount,
        totalAmount,
        input.status,
        input.notes ?? null,
        input.created_by
      );
    const invoiceId = Number(res.lastInsertRowid);

    const insItem = db.prepare(
      'INSERT INTO wholesale_invoice_items (invoice_id, product_id, variant_id, series_count, quantity, unit_price, cost_price, subtotal) VALUES (?,?,?,?,?,?,?,?)'
    );
    for (const item of validItems) {
      const prod = db.prepare('SELECT cost_price FROM products WHERE id = ?').get(item.product_id) as
        | { cost_price: number }
        | undefined;
      insItem.run(
        invoiceId,
        item.product_id,
        item.variant_id,
        item.series_count,
        item.quantity,
        item.unit_price,
        prod?.cost_price ?? 0,
        item.quantity * item.unit_price
      );
    }

    if (input.status === 'validated') {
      applyWholesaleStockDelta(db, invoiceId, validItems, -1, input.created_by);
      if (input.customer_id) {
        db.prepare('UPDATE customers SET total_purchases = total_purchases + ?, total_credit = total_credit + ? WHERE id = ?').run(
          totalAmount,
          totalAmount,
          input.customer_id
        );
      }
    }

    return { id: invoiceId, invoice_number: invoiceNumber };
  });
  return tx();
}

export function validateWholesaleInvoice(id: number, userId: number): void {
  const db = getDB();
  const tx = db.transaction(() => {
    const inv = db.prepare('SELECT * FROM wholesale_invoices WHERE id = ?').get(id) as
      | { status: string; customer_id: number | null; total_amount: number; amount_paid: number }
      | undefined;
    if (!inv || inv.status !== 'proforma') throw new Error('لا يمكن اعتماد هذه الفاتورة');
    const items = db.prepare('SELECT * FROM wholesale_invoice_items WHERE invoice_id = ?').all(id) as Array<{
      variant_id: number;
      quantity: number;
    }>;
    applyWholesaleStockDelta(db, id, items, -1, userId);
    db.prepare("UPDATE wholesale_invoices SET status = 'validated' WHERE id = ?").run(id);
    if (inv.customer_id) {
      db.prepare('UPDATE customers SET total_purchases = total_purchases + ?, total_credit = total_credit + ? WHERE id = ?').run(
        inv.total_amount,
        inv.total_amount - inv.amount_paid,
        inv.customer_id
      );
    }
  });
  tx();
}

export function cancelWholesaleInvoice(id: number, userId: number): void {
  const db = getDB();
  const tx = db.transaction(() => {
    const inv = db.prepare('SELECT * FROM wholesale_invoices WHERE id = ?').get(id) as
      | { status: string; customer_id: number | null; total_amount: number; amount_paid: number }
      | undefined;
    if (!inv || inv.status === 'cancelled') throw new Error('الفاتورة ملغاة مسبقاً');
    if (inv.status === 'validated') {
      const items = db.prepare('SELECT * FROM wholesale_invoice_items WHERE invoice_id = ?').all(id) as Array<{
        variant_id: number;
        quantity: number;
      }>;
      applyWholesaleStockDelta(db, id, items, 1, userId);
      if (inv.customer_id) {
        db.prepare(
          'UPDATE customers SET total_purchases = MAX(0, total_purchases - ?), total_credit = MAX(0, total_credit - ?) WHERE id = ?'
        ).run(inv.total_amount, inv.total_amount - inv.amount_paid, inv.customer_id);
      }
    }
    db.prepare("UPDATE wholesale_invoices SET status = 'cancelled' WHERE id = ?").run(id);
  });
  tx();
}

export function recordWholesalePayment(id: number, amount: number, method: string, userId: number, shiftId?: number | null): void {
  const db = getDB();
  const tx = db.transaction(() => {
    const inv = db.prepare('SELECT * FROM wholesale_invoices WHERE id = ?').get(id) as
      | { total_amount: number; amount_paid: number; customer_id: number | null; status: string }
      | undefined;
    if (!inv || inv.status === 'cancelled') throw new Error('فاتورة غير صالحة للدفع');
    const nextPaid = Math.min(inv.total_amount, inv.amount_paid + amount);
    db.prepare('UPDATE wholesale_invoices SET amount_paid = ? WHERE id = ?').run(nextPaid, id);
    db.prepare(
      "INSERT INTO wholesale_payments (invoice_id, amount, payment_date, payment_method, received_by, shift_id) VALUES (?,?,date('now'),?,?,?)"
    ).run(id, amount, method, userId, shiftId ?? null);
    if (inv.customer_id && inv.status === 'validated') {
      db.prepare('UPDATE customers SET total_credit = MAX(0, total_credit - ?) WHERE id = ?').run(amount, inv.customer_id);
    }
  });
  tx();
}

function applyWholesaleStockDelta(
  db: ReturnType<typeof getDB>,
  invoiceId: number,
  items: Array<{ variant_id: number; quantity: number }>,
  direction: 1 | -1,
  userId: number
): void {
  if (direction === -1) {
    for (const item of items) {
      const v = db.prepare('SELECT stock_quantity, sku FROM product_variants WHERE id = ?').get(item.variant_id) as
        | { stock_quantity: number; sku: string }
        | undefined;
      if (!v || v.stock_quantity < item.quantity) {
        throw new Error(
          `المخزون غير كافٍ للصنف ${v?.sku ?? item.variant_id} (المتوفر: ${v?.stock_quantity ?? 0}، المطلوب: ${item.quantity}). يمكنك حفظها كـ "بروفورما VIP" أو تقليل العدد.`
        );
      }
    }
  }
  const upd = db.prepare('UPDATE product_variants SET stock_quantity = MAX(0, stock_quantity + ?) WHERE id = ?');
  const mov = db.prepare(
    'INSERT INTO inventory_movements (variant_id, movement_type, quantity, reference_type, reference_id, notes, created_by) VALUES (?,?,?,?,?,?,?)'
  );
  for (const item of items) {
    upd.run(direction * item.quantity, item.variant_id);
    mov.run(
      item.variant_id,
      direction === -1 ? 'out' : 'in',
      item.quantity,
      'wholesale',
      invoiceId,
      direction === -1 ? 'فاتورة جملة' : 'إلغاء فاتورة جملة',
      userId
    );
  }
}
