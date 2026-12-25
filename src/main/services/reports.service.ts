import path from 'path';
import fs from 'fs';
import { closeDatabase, getDataDir, getDB, reinitDatabaseConnection } from '../db/database';

export function getDashboardReport(): Record<string, unknown> {
  const db = getDB();
  const today = new Date().toISOString().slice(0, 10);

  const posToday = db
    .prepare('SELECT COALESCE(SUM(total_amount), 0) as revenue, COUNT(*) as count FROM sales WHERE sale_date = ?')
    .get(today) as { revenue: number; count: number };

  const wholesaleToday = db
    .prepare(
      "SELECT COALESCE(SUM(total_amount), 0) as revenue, COUNT(*) as count FROM wholesale_invoices WHERE status = 'validated' AND invoice_date = ?"
    )
    .get(today) as { revenue: number; count: number };

  const ordersDeliveredToday = db
    .prepare(
      "SELECT COALESCE(SUM(subtotal), 0) as revenue, COUNT(*) as count FROM orders WHERE status = 'delivered' AND date(updated_at) = ?"
    )
    .get(today) as { revenue: number; count: number };

  const posCost =
    (
      db
        .prepare(
          'SELECT COALESCE(SUM(si.quantity * si.cost_price), 0) as cost FROM sale_items si JOIN sales s ON si.sale_id = s.id WHERE s.sale_date = ?'
        )
        .get(today) as { cost: number }
    ).cost ?? 0;

  const wholesaleCost =
    (
      db
        .prepare(
          "SELECT COALESCE(SUM(wii.quantity * wii.cost_price), 0) as cost FROM wholesale_invoice_items wii JOIN wholesale_invoices wi ON wii.invoice_id = wi.id WHERE wi.status = 'validated' AND wi.invoice_date = ?"
        )
        .get(today) as { cost: number }
    ).cost ?? 0;

  const ordersCost =
    (
      db
        .prepare(
          "SELECT COALESCE(SUM(oi.quantity * oi.cost_price), 0) as cost FROM order_items oi JOIN orders o ON oi.order_id = o.id WHERE o.status = 'delivered' AND date(o.updated_at) = ?"
        )
        .get(today) as { cost: number }
    ).cost ?? 0;

  const expensesToday =
    (
      db
        .prepare('SELECT COALESCE(SUM(amount), 0) as total FROM expenses WHERE expense_date = ? AND is_deleted = 0')
        .get(today) as { total: number }
    ).total ?? 0;

  const totalRevenueToday = posToday.revenue + wholesaleToday.revenue + ordersDeliveredToday.revenue;
  const netProfitToday = totalRevenueToday - (posCost + wholesaleCost + ordersCost) - expensesToday;

  const inventoryCost =
    (
      db
        .prepare(
          'SELECT COALESCE(SUM(pv.stock_quantity * p.cost_price), 0) as total FROM product_variants pv JOIN products p ON pv.product_id = p.id WHERE pv.is_active = 1'
        )
        .get() as { total: number }
    ).total ?? 0;

  const customerCredits =
    (db.prepare('SELECT COALESCE(SUM(total_credit), 0) as total FROM customers').get() as { total: number }).total ?? 0;
  const supplierDebts =
    (db.prepare('SELECT COALESCE(SUM(total_debt), 0) as total FROM suppliers').get() as { total: number }).total ?? 0;

  const zakatableWealth = Math.max(0, inventoryCost + customerCredits - supplierDebts);
  const nisab = 700000;
  const zakatDue = zakatableWealth >= nisab ? zakatableWealth * 0.025 : 0;

  const sizeDemand = db
    .prepare(
      `SELECT pv.size, COALESCE(SUM(si.quantity), 0) as qty
       FROM sale_items si
       JOIN product_variants pv ON si.variant_id = pv.id
       GROUP BY pv.size
       ORDER BY qty DESC LIMIT 6`
    )
    .all();

  const lowStock = db
    .prepare(
      `SELECT pv.id, pv.size, pv.color, pv.stock_quantity, pv.reorder_level, p.name as product_name, p.model_code
       FROM product_variants pv
       JOIN products p ON pv.product_id = p.id
       WHERE pv.is_active = 1 AND p.is_active = 1 AND pv.stock_quantity <= pv.reorder_level
       ORDER BY pv.stock_quantity ASC LIMIT 12`
    )
    .all();

  const orderStats = db
    .prepare('SELECT status, COUNT(*) as count FROM orders GROUP BY status')
    .all();

  return {
    today_revenue: totalRevenueToday,
    pos_revenue: posToday.revenue,
    pos_count: posToday.count,
    wholesale_revenue: wholesaleToday.revenue,
    online_revenue: ordersDeliveredToday.revenue,
    expenses_today: expensesToday,
    net_profit_today: netProfitToday,
    inventory_cost: inventoryCost,
    customer_credits: customerCredits,
    supplier_debts: supplierDebts,
    zakatable_wealth: zakatableWealth,
    zakat_due: zakatDue,
    size_demand: sizeDemand,
    low_stock: lowStock,
    order_stats: orderStats
  };
}

export function backupDatabaseNow(): { success: boolean; path?: string; message: string } {
  try {
    const dir = path.join(getDataDir(), 'backups');
    fs.mkdirSync(dir, { recursive: true });
    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const dest = path.join(dir, `elgolea_v2_${stamp}.db`);
    getDB().prepare('VACUUM INTO ?').run(dest);
    return { success: true, path: dest, message: `تم إنشاء النسخة الاحتياطية: ${dest}` };
  } catch (err) {
    return { success: false, message: err instanceof Error ? err.message : 'فشل النسخ الاحتياطي' };
  }
}

export function listBackups(): Array<{ name: string; path: string; size: number; created_at: string }> {
  const dir = path.join(getDataDir(), 'backups');
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.db'))
    .map((f) => {
      const full = path.join(dir, f);
      const st = fs.statSync(full);
      return { name: f, path: full, size: st.size, created_at: st.mtime.toISOString() };
    })
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export function restoreBackup(backupPath: string): { success: boolean; message: string } {
  try {
    if (!fs.existsSync(backupPath)) throw new Error('ملف النسخة الاحتياطية غير موجود');
    const dir = getDataDir();
    const liveDb = path.join(dir, 'elgolea_v2.db');
    const safetyCopy = path.join(dir, 'backups', `pre_restore_${Date.now()}.db`);
    fs.mkdirSync(path.dirname(safetyCopy), { recursive: true });
    if (fs.existsSync(liveDb)) {
      getDB().prepare('VACUUM INTO ?').run(safetyCopy);
    }
    closeDatabase();
    for (const suffix of ['', '-wal', '-shm']) {
      if (suffix && fs.existsSync(liveDb + suffix)) fs.unlinkSync(liveDb + suffix);
    }
    fs.copyFileSync(backupPath, liveDb);
    reinitDatabaseConnection();
    return { success: true, message: 'تمت استعادة قاعدة البيانات بنجاح' };
  } catch (err) {
    try {
      reinitDatabaseConnection();
    } catch {}
    return { success: false, message: err instanceof Error ? err.message : 'فشلت استعادة النسخة الاحتياطية' };
  }
}

export function getPeriodReport(fromDate: string, toDate: string): Record<string, unknown> {
  const db = getDB();
  const pos = db
    .prepare('SELECT COALESCE(SUM(total_amount), 0) as revenue, COUNT(*) as count FROM sales WHERE sale_date BETWEEN ? AND ?')
    .get(fromDate, toDate) as { revenue: number; count: number };
  const wholesale = db
    .prepare("SELECT COALESCE(SUM(total_amount), 0) as revenue, COUNT(*) as count FROM wholesale_invoices WHERE status = 'validated' AND invoice_date BETWEEN ? AND ?")
    .get(fromDate, toDate) as { revenue: number; count: number };
  const online = db
    .prepare("SELECT COALESCE(SUM(subtotal), 0) as revenue, COUNT(*) as count FROM orders WHERE status = 'delivered' AND date(updated_at) BETWEEN ? AND ?")
    .get(fromDate, toDate) as { revenue: number; count: number };
  const expenses =
    (db
      .prepare('SELECT COALESCE(SUM(amount), 0) as total FROM expenses WHERE is_deleted = 0 AND expense_date BETWEEN ? AND ?')
      .get(fromDate, toDate) as { total: number }).total ?? 0;

  const posCost =
    (db
      .prepare('SELECT COALESCE(SUM(si.quantity * si.cost_price), 0) as cost FROM sale_items si JOIN sales s ON si.sale_id = s.id WHERE s.sale_date BETWEEN ? AND ?')
      .get(fromDate, toDate) as { cost: number }).cost ?? 0;
  const wholesaleCost =
    (db
      .prepare("SELECT COALESCE(SUM(wii.quantity * wii.cost_price), 0) as cost FROM wholesale_invoice_items wii JOIN wholesale_invoices wi ON wii.invoice_id = wi.id WHERE wi.status = 'validated' AND wi.invoice_date BETWEEN ? AND ?")
      .get(fromDate, toDate) as { cost: number }).cost ?? 0;
  const ordersCost =
    (db
      .prepare("SELECT COALESCE(SUM(oi.quantity * oi.cost_price), 0) as cost FROM order_items oi JOIN orders o ON oi.order_id = o.id WHERE o.status = 'delivered' AND date(o.updated_at) BETWEEN ? AND ?")
      .get(fromDate, toDate) as { cost: number }).cost ?? 0;

  const topProducts = db
    .prepare(
      `SELECT p.name, p.model_code, COALESCE(SUM(si.quantity), 0) as qty, COALESCE(SUM(si.subtotal), 0) as revenue
       FROM sale_items si
       JOIN sales s ON si.sale_id = s.id
       JOIN product_variants pv ON si.variant_id = pv.id
       JOIN products p ON pv.product_id = p.id
       WHERE s.sale_date BETWEEN ? AND ?
       GROUP BY p.id
       ORDER BY qty DESC LIMIT 8`
    )
    .all(fromDate, toDate);

  const slowProducts = db
    .prepare(
      `SELECT p.name, p.model_code, COALESCE(SUM(pv.stock_quantity), 0) as total_stock
       FROM products p
       JOIN product_variants pv ON pv.product_id = p.id AND pv.is_active = 1
       WHERE p.is_active = 1
         AND NOT EXISTS (
           SELECT 1 FROM sale_items si
           JOIN sales s ON si.sale_id = s.id
           JOIN product_variants pv2 ON si.variant_id = pv2.id
           WHERE pv2.product_id = p.id AND s.sale_date BETWEEN ? AND ?
         )
       GROUP BY p.id
       HAVING total_stock > 0
       ORDER BY total_stock DESC LIMIT 8`
    )
    .all(fromDate, toDate);

  const totalRevenue = pos.revenue + wholesale.revenue + online.revenue;
  const cogs = posCost + wholesaleCost + ordersCost;
  return {
    from_date: fromDate,
    to_date: toDate,
    pos_revenue: pos.revenue,
    pos_count: pos.count,
    wholesale_revenue: wholesale.revenue,
    wholesale_count: wholesale.count,
    online_revenue: online.revenue,
    online_count: online.count,
    total_revenue: totalRevenue,
    cogs,
    expenses,
    net_profit: totalRevenue - cogs - expenses,
    top_products: topProducts,
    slow_products: slowProducts
  };
}
