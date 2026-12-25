import bcrypt from 'bcryptjs';
import { getDB } from '../db/database';
import type { Shift, User, UserRole } from '../shared/types';

let activeUser: User | null = null;

export function getActiveUser(): User | null {
  return activeUser;
}

export function login(username: string, password: string): User | null {
  const row = getDB()
    .prepare('SELECT * FROM users WHERE username = ? AND is_active = 1')
    .get(username.trim()) as (User & { password_hash: string }) | undefined;
  if (!row || !bcrypt.compareSync(password, row.password_hash)) return null;

  const user: User = {
    id: row.id,
    username: row.username,
    full_name: row.full_name,
    role: row.role,
    phone: row.phone,
    is_active: row.is_active
  };
  activeUser = user;
  return user;
}

export function logout(): void {
  activeUser = null;
}

export function listLoginProfiles(): Array<{ id: number; username: string; full_name: string; role: UserRole }> {
  return getDB()
    .prepare('SELECT id, username, full_name, role FROM users WHERE is_active = 1 ORDER BY id ASC')
    .all() as Array<{ id: number; username: string; full_name: string; role: UserRole }>;
}

export function listUsers(): User[] {
  return getDB()
    .prepare('SELECT id, username, full_name, role, phone, is_active FROM users ORDER BY id ASC')
    .all() as User[];
}

export function saveUser(input: {
  id?: number;
  username: string;
  password?: string;
  full_name: string;
  role: UserRole;
  phone?: string;
  is_active?: number;
}): number {
  const db = getDB();
  if (input.id) {
    db.prepare('UPDATE users SET full_name = ?, role = ?, phone = ?, is_active = ? WHERE id = ?').run(
      input.full_name,
      input.role,
      input.phone ?? null,
      input.is_active ?? 1,
      input.id
    );
    if (input.password) {
      db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(
        bcrypt.hashSync(input.password, 10),
        input.id
      );
    }
    return input.id;
  }
  const hash = bcrypt.hashSync(input.password || '1234', 10);
  const res = db
    .prepare('INSERT INTO users (username, password_hash, full_name, role, phone) VALUES (?,?,?,?,?)')
    .run(input.username.trim(), hash, input.full_name, input.role, input.phone ?? null);
  return Number(res.lastInsertRowid);
}

export function getShiftLiveCash(shiftId: number): number {
  const db = getDB();
  const shift = db.prepare('SELECT opening_cash FROM shifts WHERE id = ?').get(shiftId) as
    | { opening_cash: number }
    | undefined;
  if (!shift) return 0;

  const sum = (sql: string): number =>
    (db.prepare(sql).get(shiftId) as { total: number } | undefined)?.total ?? 0;

  const salesIn = sum(
    "SELECT COALESCE(SUM(sp.amount), 0) as total FROM sale_payments sp JOIN sales s ON sp.sale_id = s.id WHERE s.shift_id = ? AND sp.method = 'cash'"
  );
  const wholesaleIn = sum(
    "SELECT COALESCE(SUM(amount), 0) as total FROM wholesale_payments WHERE shift_id = ? AND payment_method = 'cash'"
  );
  const debtIn = sum(
    "SELECT COALESCE(SUM(amount), 0) as total FROM debt_payments WHERE shift_id = ? AND party_type = 'customer' AND payment_method = 'cash'"
  );
  const debtOut = sum(
    "SELECT COALESCE(SUM(amount), 0) as total FROM debt_payments WHERE shift_id = ? AND party_type = 'supplier' AND payment_method = 'cash'"
  );
  const expensesOut = sum(
    "SELECT COALESCE(SUM(amount), 0) as total FROM expenses WHERE shift_id = ? AND payment_method = 'cash' AND is_deleted = 0"
  );
  const refundsOut = sum(
    "SELECT COALESCE(SUM(total_refund), 0) as total FROM sale_returns WHERE shift_id = ? AND refund_method = 'cash'"
  );

  return shift.opening_cash + salesIn + wholesaleIn + debtIn - debtOut - expensesOut - refundsOut;
}

export function getCurrentShift(cashierId?: number): Shift | null {
  const db = getDB();
  const row = cashierId
    ? db
        .prepare(
          "SELECT s.*, u.full_name as cashier_name FROM shifts s JOIN users u ON s.cashier_id = u.id WHERE s.cashier_id = ? AND s.status = 'open' ORDER BY s.id DESC LIMIT 1"
        )
        .get(cashierId)
    : db
        .prepare(
          "SELECT s.*, u.full_name as cashier_name FROM shifts s JOIN users u ON s.cashier_id = u.id WHERE s.status = 'open' ORDER BY s.id DESC LIMIT 1"
        )
        .get();
  return (row as Shift) ?? null;
}

export function openShift(cashierId: number, openingCash: number): Shift {
  const existing = getCurrentShift(cashierId);
  if (existing) throw new Error('توجد وردية مفتوحة حالياً لهذا المستخدم');
  const res = getDB()
    .prepare("INSERT INTO shifts (cashier_id, opened_at, opening_cash, status) VALUES (?, datetime('now'), ?, 'open')")
    .run(cashierId, Math.max(0, openingCash));
  return getCurrentShift(cashierId) ?? ({ id: Number(res.lastInsertRowid) } as Shift);
}

export function closeShift(shiftId: number, closingCash: number): Shift {
  const expected = getShiftLiveCash(shiftId);
  const diff = closingCash - expected;
  getDB()
    .prepare(
      "UPDATE shifts SET closed_at = datetime('now'), closing_cash = ?, expected_cash = ?, cash_difference = ?, status = 'closed' WHERE id = ?"
    )
    .run(closingCash, expected, diff, shiftId);
  return getDB()
    .prepare('SELECT s.*, u.full_name as cashier_name FROM shifts s JOIN users u ON s.cashier_id = u.id WHERE s.id = ?')
    .get(shiftId) as Shift;
}

export function listShifts(limit = 30): Shift[] {
  return getDB()
    .prepare(
      'SELECT s.*, u.full_name as cashier_name FROM shifts s JOIN users u ON s.cashier_id = u.id ORDER BY s.id DESC LIMIT ?'
    )
    .all(limit) as Shift[];
}
