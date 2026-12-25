import electron from 'electron';
import fs from 'fs';
import path from 'path';
import { IPC } from '../shared/ipc';
import { getAllSettings, setSetting } from '../db/database';
import * as auth from '../services/auth.service';
import * as catalog from '../services/catalog.service';
import * as license from '../services/license.service';
import * as media from '../services/media.service';
import * as sales from '../services/sales.service';
import * as orders from '../services/orders.service';
import * as reports from '../services/reports.service';
import * as printer from '../printing/printer';
import { broadcastLanRefresh, getLanServerInfo } from '../server/lanServer';
import * as sync from '../services/sync.service';
import * as tunnel from '../services/tunnel.service';
import type { CreateOrderInput, CreateSaleInput, CreateWholesaleInput, OrderStatus, SaveProductInput } from '../shared/types';

export function registerIpcHandlers(getMainWindow: () => electron.BrowserWindow | null): void {
  license.startLicenseSyncScheduler();

  const notifyAll = (): void => {
    broadcastLanRefresh();
    const win = getMainWindow();
    if (win && !win.isDestroyed()) win.webContents.send('data:updated');
  };

  electron.ipcMain.handle(IPC.AUTH_LOGIN, (_, u: string, p: string) => auth.login(u, p));
  electron.ipcMain.handle(IPC.AUTH_LOGOUT, () => auth.logout());
  electron.ipcMain.handle(IPC.AUTH_CURRENT, () => auth.getActiveUser());
  electron.ipcMain.handle(IPC.AUTH_LOGIN_PROFILES, () => auth.listLoginProfiles());
  electron.ipcMain.handle(IPC.USERS_LIST, () => auth.listUsers());
  electron.ipcMain.handle(IPC.USERS_SAVE, (_, data) => auth.saveUser(data));

  electron.ipcMain.handle(IPC.LICENSE_STATUS, () => license.getLicenseStatus());
  electron.ipcMain.handle(IPC.LICENSE_DEVICE_IDS, () => license.getDeviceIds());
  electron.ipcMain.handle(IPC.LICENSE_ACTIVATE, (_, key: string) => license.activateLicense(key));
  electron.ipcMain.handle(IPC.LICENSE_SYNC, () => license.syncWithControlPanel());
  electron.ipcMain.handle(IPC.LICENSE_REGISTER_STORE, (_, data: { storeName: string; ownerName: string; phone: string }) =>
    license.registerStoreInPanel(data)
  );
  electron.ipcMain.handle(IPC.LICENSE_SET_PANEL_URL, (_, url: string) => license.setControlPanelBaseUrl(url));
  electron.ipcMain.handle(IPC.LICENSE_CLEAR, () => license.clearLicenseRecord());

  electron.ipcMain.handle(IPC.SETTINGS_GET_ALL, () => getAllSettings());
  electron.ipcMain.handle(IPC.SETTINGS_SET_BATCH, (_, batch: Record<string, string>) => {
    for (const [k, v] of Object.entries(batch)) setSetting(k, String(v));
    return getAllSettings();
  });
  electron.ipcMain.handle(IPC.BACKUP_NOW, () => reports.backupDatabaseNow());
  electron.ipcMain.handle(IPC.BACKUP_LIST, () => reports.listBackups());
  electron.ipcMain.handle(IPC.BACKUP_RESTORE, async (_, filePath?: string) => {
    let target = filePath;
    if (!target) {
      const win = getMainWindow();
      const opts: electron.OpenDialogOptions = {
        title: 'اختر ملف النسخة الاحتياطية (.db)',
        properties: ['openFile'],
        filters: [{ name: 'SQLite Database', extensions: ['db'] }]
      };
      const res = win ? await electron.dialog.showOpenDialog(win, opts) : await electron.dialog.showOpenDialog(opts);
      if (res.canceled || !res.filePaths[0]) return { success: false, message: 'تم الإلغاء' };
      target = res.filePaths[0];
    }
    const result = reports.restoreBackup(target);
    if (result.success) notifyAll();
    return result;
  });
  electron.ipcMain.handle(IPC.LAN_INFO, () => getLanServerInfo());
  electron.ipcMain.handle(IPC.SYNC_IDENTITY, () => sync.ensureSyncIdentity());
  electron.ipcMain.handle(IPC.SYNC_ROTATE_TOKEN, () => sync.rotateSyncToken());
  electron.ipcMain.handle(IPC.SYNC_DEVICES_LIST, () => sync.listSyncDevices());
  electron.ipcMain.handle(IPC.SYNC_DEVICES_TOGGLE, (_, deviceId: string, active: boolean) => {
    sync.setSyncDeviceActive(deviceId, active);
    notifyAll();
  });
  electron.ipcMain.handle(IPC.TUNNEL_STATUS, () => tunnel.getTunnelStatus());
  electron.ipcMain.handle(IPC.TUNNEL_START, (_, opts?: { mode?: tunnel.TunnelMode; token?: string; domain?: string }) =>
    tunnel.startCloudflareTunnel({
      ...opts,
      onStatusChange: () => notifyAll()
    })
  );
  electron.ipcMain.handle(IPC.TUNNEL_STOP, () => tunnel.stopCloudflareTunnel());

  electron.ipcMain.handle(IPC.PRODUCTS_LIST, (_, filters) => catalog.listProducts(filters));
  electron.ipcMain.handle(IPC.PRODUCTS_GET, (_, id: number) => catalog.getProduct(id));
  electron.ipcMain.handle(IPC.PRODUCTS_SAVE, (_, data: SaveProductInput) => {
    const id = catalog.saveProduct(data);
    notifyAll();
    return id;
  });
  electron.ipcMain.handle(IPC.PRODUCTS_IMPORT_BATCH, (_, items: SaveProductInput[]) => {
    const res = catalog.importProductsBatch(items);
    notifyAll();
    return res;
  });
  electron.ipcMain.handle(IPC.PRODUCTS_ARCHIVE, (_, id: number) => {
    catalog.archiveProduct(id);
    notifyAll();
  });
  electron.ipcMain.handle(IPC.PRODUCTS_PICK_IMAGE, async (_, productId: number) => {
    const win = getMainWindow();
    const opts: electron.OpenDialogOptions = {
      title: 'اختر صورة الموديل',
      properties: ['openFile'],
      filters: [{ name: 'Images', extensions: ['jpg', 'jpeg', 'png', 'webp'] }]
    };
    const res = win ? await electron.dialog.showOpenDialog(win, opts) : await electron.dialog.showOpenDialog(opts);
    if (res.canceled || !res.filePaths[0]) return null;
    const saved = media.saveProductImageFromFile(productId, res.filePaths[0]);
    notifyAll();
    return saved;
  });
  electron.ipcMain.handle(IPC.PRODUCTS_PICK_RAW_IMAGE, async () => {
    const win = getMainWindow();
    const opts: electron.OpenDialogOptions = {
      title: 'اختر صورة الموديل للمعالجة',
      properties: ['openFile'],
      filters: [{ name: 'Images', extensions: ['jpg', 'jpeg', 'png', 'webp'] }]
    };
    const res = win ? await electron.dialog.showOpenDialog(win, opts) : await electron.dialog.showOpenDialog(opts);
    if (res.canceled || !res.filePaths[0]) return null;
    const ext = path.extname(res.filePaths[0]).slice(1).toLowerCase() || 'jpeg';
    const mime = ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg';
    const b64 = fs.readFileSync(res.filePaths[0]).toString('base64');
    return `data:${mime};base64,${b64}`;
  });
  electron.ipcMain.handle(IPC.PRODUCTS_READ_DATA_URL, (_, filename: string) => {
    const full = media.resolveMediaFile(filename);
    if (!full) return null;
    const ext = path.extname(full).slice(1).toLowerCase() || 'jpeg';
    const mime = ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg';
    return `data:${mime};base64,${fs.readFileSync(full).toString('base64')}`;
  });
  electron.ipcMain.handle(IPC.PRODUCTS_UPLOAD_IMAGE, (_, productId: number, dataUrl: string) => {
    const saved = media.saveProductImageFromDataUrl(productId, dataUrl);
    notifyAll();
    return saved;
  });
  electron.ipcMain.handle(IPC.PRODUCTS_CLEAR_IMAGE, (_, productId: number) => {
    media.clearProductImage(productId);
    notifyAll();
  });
  electron.ipcMain.handle(IPC.TEMPLATES_LIST, () => catalog.listProductTemplates());
  electron.ipcMain.handle(IPC.TEMPLATES_SAVE, (_, data) => {
    const id = catalog.saveProductTemplate(data);
    notifyAll();
    return id;
  });
  electron.ipcMain.handle(IPC.TEMPLATES_DELETE, (_, id: number) => {
    catalog.deleteProductTemplate(id);
    notifyAll();
  });
  electron.ipcMain.handle(IPC.VARIANTS_BY_BARCODE, (_, code: string) => catalog.getVariantByBarcode(code));
  electron.ipcMain.handle(IPC.VARIANTS_ADJUST_STOCK, (_, vid: number, delta: number, notes: string, uid: number) => {
    const q = catalog.adjustVariantStock(vid, delta, notes, uid);
    notifyAll();
    return q;
  });
  electron.ipcMain.handle(IPC.MOVEMENTS_LIST, (_, limit?: number) => catalog.listMovements(limit));

  electron.ipcMain.handle(IPC.SALES_CREATE, (_, input: CreateSaleInput) => {
    const res = sales.createSale(input);
    notifyAll();
    return res;
  });
  electron.ipcMain.handle(IPC.SALES_LIST, (_, limit?: number) => sales.listSales(limit));
  electron.ipcMain.handle(IPC.SALES_GET, (_, id: number) => sales.getSale(id));
  electron.ipcMain.handle(IPC.RETURNS_CREATE, (_, data) => {
    const num = sales.createReturn(data);
    notifyAll();
    return num;
  });

  electron.ipcMain.handle(IPC.SHIFTS_CURRENT, (_, uid?: number) => auth.getCurrentShift(uid));
  electron.ipcMain.handle(IPC.SHIFTS_OPEN, (_, uid: number, cash: number) => auth.openShift(uid, cash));
  electron.ipcMain.handle(IPC.SHIFTS_CLOSE, (_, sid: number, cash: number) => auth.closeShift(sid, cash));
  electron.ipcMain.handle(IPC.SHIFTS_LIST, (_, limit?: number) => auth.listShifts(limit));
  electron.ipcMain.handle(IPC.SHIFTS_LIVE_CASH, (_, sid: number) => auth.getShiftLiveCash(sid));

  electron.ipcMain.handle(IPC.CUSTOMERS_LIST, () => orders.listCustomers());
  electron.ipcMain.handle(IPC.CUSTOMERS_SAVE, (_, data) => {
    const id = orders.saveCustomer(data);
    notifyAll();
    return id;
  });
  electron.ipcMain.handle(IPC.CUSTOMERS_PAY_CREDIT, (_, id: number, amt: number, method: string, uid: number, sid?: number) => {
    orders.payPartyDebt('customer', id, amt, method, uid, sid);
    notifyAll();
  });
  electron.ipcMain.handle(IPC.CUSTOMERS_STATEMENT, (_, id: number) => orders.getCustomerStatement(id));
  electron.ipcMain.handle(IPC.SUPPLIERS_LIST, () => orders.listSuppliers());
  electron.ipcMain.handle(IPC.SUPPLIERS_SAVE, (_, data) => {
    const id = orders.saveSupplier(data);
    notifyAll();
    return id;
  });
  electron.ipcMain.handle(IPC.SUPPLIERS_PAY_DEBT, (_, id: number, amt: number, method: string, uid: number, sid?: number) => {
    orders.payPartyDebt('supplier', id, amt, method, uid, sid);
    notifyAll();
  });
  electron.ipcMain.handle(IPC.SUPPLIERS_PURCHASES_LIST, () => orders.listPurchaseInvoices());
  electron.ipcMain.handle(IPC.SUPPLIERS_PURCHASE_CREATE, (_, data) => {
    const res = orders.createPurchaseInvoice(data);
    notifyAll();
    return res;
  });
  electron.ipcMain.handle(IPC.EXPENSES_LIST, () => orders.listExpenses());
  electron.ipcMain.handle(IPC.EXPENSES_SAVE, (_, data) => orders.saveExpense(data));
  electron.ipcMain.handle(IPC.EXPENSES_DELETE, (_, id: number) => orders.deleteExpense(id));

  electron.ipcMain.handle(IPC.WHOLESALE_LIST, () => sales.listWholesaleInvoices());
  electron.ipcMain.handle(IPC.WHOLESALE_GET, (_, id: number) => sales.getWholesaleInvoice(id));
  electron.ipcMain.handle(IPC.WHOLESALE_CREATE, (_, data: CreateWholesaleInput) => {
    const res = sales.createWholesaleInvoice(data);
    notifyAll();
    return res;
  });
  electron.ipcMain.handle(IPC.WHOLESALE_VALIDATE, (_, id: number, uid: number) => {
    sales.validateWholesaleInvoice(id, uid);
    notifyAll();
  });
  electron.ipcMain.handle(IPC.WHOLESALE_CANCEL, (_, id: number, uid: number) => {
    sales.cancelWholesaleInvoice(id, uid);
    notifyAll();
  });
  electron.ipcMain.handle(IPC.WHOLESALE_PAYMENT, (_, id: number, amt: number, method: string, uid: number, sid?: number) =>
    sales.recordWholesalePayment(id, amt, method, uid, sid)
  );

  electron.ipcMain.handle(IPC.ORDERS_LIST, (_, status?: string) => orders.listOrders(status));
  electron.ipcMain.handle(IPC.ORDERS_CREATE, (_, data: CreateOrderInput) => {
    const res = orders.createOrder(data);
    notifyAll();
    return res;
  });
  electron.ipcMain.handle(IPC.ORDERS_UPDATE_STATUS, (_, id: number, status: OrderStatus, uid: number) => {
    orders.updateOrderStatus(id, status, uid);
    notifyAll();
  });
  electron.ipcMain.handle(IPC.ORDERS_UPDATE_TRACKING, (_, id: number, trackingCode: string, deliveryCompany?: string) => {
    orders.updateOrderTracking(id, trackingCode, deliveryCompany);
    notifyAll();
  });
  electron.ipcMain.handle(IPC.ORDERS_STATS, () => orders.getOrderStats());

  electron.ipcMain.handle(IPC.REPORTS_DASHBOARD, () => reports.getDashboardReport());
  electron.ipcMain.handle(IPC.REPORTS_PERIOD, (_, fromDate: string, toDate: string) =>
    reports.getPeriodReport(fromDate, toDate)
  );

  electron.ipcMain.handle(IPC.PRINT_PRINTERS, async () => {
    const win = getMainWindow();
    return win ? await win.webContents.getPrintersAsync() : [];
  });
  electron.ipcMain.handle(IPC.PRINT_RECEIPT, (_, id: number) => printer.printReceipt(id));
  electron.ipcMain.handle(IPC.PRINT_RECEIPT_HTML, (_, id: number) => printer.getReceiptHtml(id));
  electron.ipcMain.handle(IPC.PRINT_TEST_RECEIPT, () => printer.printTestReceipt());
  electron.ipcMain.handle(IPC.PRINT_LABEL, (_, payload) => printer.printLabel(payload));
  electron.ipcMain.handle(IPC.PRINT_WHOLESALE, (_, id: number) => printer.printWholesaleInvoice(id));
  electron.ipcMain.handle(IPC.PRINT_WHOLESALE_HTML, (_, id: number) => printer.getWholesaleInvoiceHtml(id));
  electron.ipcMain.handle(IPC.PRINT_WHOLESALE_PDF, (_, id: number) =>
    printer.exportWholesaleInvoicePdf(id, getMainWindow())
  );
  electron.ipcMain.handle(IPC.PRINT_ORDER_BORDEREAU, (_, id: number) => printer.printOrderBordereau(id));
  electron.ipcMain.handle(IPC.PRINT_ORDER_BORDEREAU_HTML, (_, id: number) => printer.getOrderBordereauHtml(id));
  electron.ipcMain.handle(IPC.PRINT_ORDER_BORDEREAU_PDF, (_, id: number) =>
    printer.exportOrderBordereauPdf(id, getMainWindow())
  );
}
