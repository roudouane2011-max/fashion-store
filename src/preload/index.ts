import { contextBridge, ipcRenderer } from 'electron';
import { IPC } from '../main/shared/ipc';

const api = {
  login: (u: string, p: string) => ipcRenderer.invoke(IPC.AUTH_LOGIN, u, p),
  logout: () => ipcRenderer.invoke(IPC.AUTH_LOGOUT),
  getCurrentUser: () => ipcRenderer.invoke(IPC.AUTH_CURRENT),
  getLoginProfiles: () => ipcRenderer.invoke(IPC.AUTH_LOGIN_PROFILES),
  listUsers: () => ipcRenderer.invoke(IPC.USERS_LIST),
  saveUser: (d: unknown) => ipcRenderer.invoke(IPC.USERS_SAVE, d),

  getLicenseStatus: () => ipcRenderer.invoke(IPC.LICENSE_STATUS),
  getLicenseDeviceIds: () => ipcRenderer.invoke(IPC.LICENSE_DEVICE_IDS),
  activateLicense: (keyOrToken: string) => ipcRenderer.invoke(IPC.LICENSE_ACTIVATE, keyOrToken),
  syncLicenseWithPanel: () => ipcRenderer.invoke(IPC.LICENSE_SYNC),
  registerStoreInPanel: (d: { storeName: string; ownerName: string; phone: string }) =>
    ipcRenderer.invoke(IPC.LICENSE_REGISTER_STORE, d),
  setLicensePanelUrl: (url: string) => ipcRenderer.invoke(IPC.LICENSE_SET_PANEL_URL, url),
  clearLicense: () => ipcRenderer.invoke(IPC.LICENSE_CLEAR),

  getSettings: () => ipcRenderer.invoke(IPC.SETTINGS_GET_ALL),
  saveSettings: (batch: Record<string, string>) => ipcRenderer.invoke(IPC.SETTINGS_SET_BATCH, batch),
  backupNow: () => ipcRenderer.invoke(IPC.BACKUP_NOW),
  listBackups: () => ipcRenderer.invoke(IPC.BACKUP_LIST),
  restoreBackup: (filePath?: string) => ipcRenderer.invoke(IPC.BACKUP_RESTORE, filePath),
  getLanInfo: () => ipcRenderer.invoke(IPC.LAN_INFO),
  getSyncIdentity: () => ipcRenderer.invoke(IPC.SYNC_IDENTITY),
  rotateSyncToken: () => ipcRenderer.invoke(IPC.SYNC_ROTATE_TOKEN),
  listSyncDevices: () => ipcRenderer.invoke(IPC.SYNC_DEVICES_LIST),
  toggleSyncDevice: (deviceId: string, active: boolean) => ipcRenderer.invoke(IPC.SYNC_DEVICES_TOGGLE, deviceId, active),
  getTunnelStatus: () => ipcRenderer.invoke(IPC.TUNNEL_STATUS),
  startCloudflareTunnel: (opts?: unknown) => ipcRenderer.invoke(IPC.TUNNEL_START, opts),
  stopCloudflareTunnel: () => ipcRenderer.invoke(IPC.TUNNEL_STOP),

  listProducts: (filters?: { search?: string; category?: string }) => ipcRenderer.invoke(IPC.PRODUCTS_LIST, filters),
  getProduct: (id: number) => ipcRenderer.invoke(IPC.PRODUCTS_GET, id),
  saveProduct: (d: unknown) => ipcRenderer.invoke(IPC.PRODUCTS_SAVE, d),
  importProductsBatch: (items: unknown[]) => ipcRenderer.invoke(IPC.PRODUCTS_IMPORT_BATCH, items),
  archiveProduct: (id: number) => ipcRenderer.invoke(IPC.PRODUCTS_ARCHIVE, id),
  pickProductImage: (productId: number) => ipcRenderer.invoke(IPC.PRODUCTS_PICK_IMAGE, productId),
  pickRawImageDataUrl: () => ipcRenderer.invoke(IPC.PRODUCTS_PICK_RAW_IMAGE),
  readProductImageDataUrl: (filename: string) => ipcRenderer.invoke(IPC.PRODUCTS_READ_DATA_URL, filename),
  uploadProductImage: (productId: number, dataUrl: string) =>
    ipcRenderer.invoke(IPC.PRODUCTS_UPLOAD_IMAGE, productId, dataUrl),
  clearProductImage: (productId: number) => ipcRenderer.invoke(IPC.PRODUCTS_CLEAR_IMAGE, productId),
  listProductTemplates: () => ipcRenderer.invoke(IPC.TEMPLATES_LIST),
  saveProductTemplate: (d: unknown) => ipcRenderer.invoke(IPC.TEMPLATES_SAVE, d),
  deleteProductTemplate: (id: number) => ipcRenderer.invoke(IPC.TEMPLATES_DELETE, id),
  getVariantByBarcode: (code: string) => ipcRenderer.invoke(IPC.VARIANTS_BY_BARCODE, code),
  adjustStock: (vid: number, delta: number, notes: string, uid: number) =>
    ipcRenderer.invoke(IPC.VARIANTS_ADJUST_STOCK, vid, delta, notes, uid),
  listMovements: (limit?: number) => ipcRenderer.invoke(IPC.MOVEMENTS_LIST, limit),

  createSale: (d: unknown) => ipcRenderer.invoke(IPC.SALES_CREATE, d),
  listSales: (limit?: number) => ipcRenderer.invoke(IPC.SALES_LIST, limit),
  getSale: (id: number) => ipcRenderer.invoke(IPC.SALES_GET, id),
  createReturn: (d: unknown) => ipcRenderer.invoke(IPC.RETURNS_CREATE, d),

  getCurrentShift: (uid?: number) => ipcRenderer.invoke(IPC.SHIFTS_CURRENT, uid),
  openShift: (uid: number, cash: number) => ipcRenderer.invoke(IPC.SHIFTS_OPEN, uid, cash),
  closeShift: (sid: number, cash: number) => ipcRenderer.invoke(IPC.SHIFTS_CLOSE, sid, cash),
  listShifts: (limit?: number) => ipcRenderer.invoke(IPC.SHIFTS_LIST, limit),
  getShiftLiveCash: (sid: number) => ipcRenderer.invoke(IPC.SHIFTS_LIVE_CASH, sid),

  listCustomers: () => ipcRenderer.invoke(IPC.CUSTOMERS_LIST),
  saveCustomer: (d: unknown) => ipcRenderer.invoke(IPC.CUSTOMERS_SAVE, d),
  payCustomerCredit: (id: number, amt: number, method: string, uid: number, sid?: number) =>
    ipcRenderer.invoke(IPC.CUSTOMERS_PAY_CREDIT, id, amt, method, uid, sid),
  getCustomerStatement: (id: number) => ipcRenderer.invoke(IPC.CUSTOMERS_STATEMENT, id),
  listSuppliers: () => ipcRenderer.invoke(IPC.SUPPLIERS_LIST),
  saveSupplier: (d: unknown) => ipcRenderer.invoke(IPC.SUPPLIERS_SAVE, d),
  paySupplierDebt: (id: number, amt: number, method: string, uid: number, sid?: number) =>
    ipcRenderer.invoke(IPC.SUPPLIERS_PAY_DEBT, id, amt, method, uid, sid),
  listPurchases: () => ipcRenderer.invoke(IPC.SUPPLIERS_PURCHASES_LIST),
  createPurchase: (d: unknown) => ipcRenderer.invoke(IPC.SUPPLIERS_PURCHASE_CREATE, d),
  listExpenses: () => ipcRenderer.invoke(IPC.EXPENSES_LIST),
  saveExpense: (d: unknown) => ipcRenderer.invoke(IPC.EXPENSES_SAVE, d),
  deleteExpense: (id: number) => ipcRenderer.invoke(IPC.EXPENSES_DELETE, id),

  listWholesale: () => ipcRenderer.invoke(IPC.WHOLESALE_LIST),
  getWholesale: (id: number) => ipcRenderer.invoke(IPC.WHOLESALE_GET, id),
  createWholesale: (d: unknown) => ipcRenderer.invoke(IPC.WHOLESALE_CREATE, d),
  validateWholesale: (id: number, uid: number) => ipcRenderer.invoke(IPC.WHOLESALE_VALIDATE, id, uid),
  cancelWholesale: (id: number, uid: number) => ipcRenderer.invoke(IPC.WHOLESALE_CANCEL, id, uid),
  payWholesale: (id: number, amt: number, method: string, uid: number, sid?: number) =>
    ipcRenderer.invoke(IPC.WHOLESALE_PAYMENT, id, amt, method, uid, sid),

  listOrders: (status?: string) => ipcRenderer.invoke(IPC.ORDERS_LIST, status),
  createOrder: (d: unknown) => ipcRenderer.invoke(IPC.ORDERS_CREATE, d),
  updateOrderStatus: (id: number, status: string, uid: number) =>
    ipcRenderer.invoke(IPC.ORDERS_UPDATE_STATUS, id, status, uid),
  updateOrderTracking: (id: number, trackingCode: string, deliveryCompany?: string) =>
    ipcRenderer.invoke(IPC.ORDERS_UPDATE_TRACKING, id, trackingCode, deliveryCompany),
  getOrderStats: () => ipcRenderer.invoke(IPC.ORDERS_STATS),

  getDashboardReport: () => ipcRenderer.invoke(IPC.REPORTS_DASHBOARD),
  getPeriodReport: (fromDate: string, toDate: string) => ipcRenderer.invoke(IPC.REPORTS_PERIOD, fromDate, toDate),

  getPrinters: () => ipcRenderer.invoke(IPC.PRINT_PRINTERS),
  printReceipt: (id: number) => ipcRenderer.invoke(IPC.PRINT_RECEIPT, id),
  getReceiptHtml: (id: number) => ipcRenderer.invoke(IPC.PRINT_RECEIPT_HTML, id),
  printTestReceipt: () => ipcRenderer.invoke(IPC.PRINT_TEST_RECEIPT),
  printLabel: (payload: unknown) => ipcRenderer.invoke(IPC.PRINT_LABEL, payload),
  printWholesale: (id: number) => ipcRenderer.invoke(IPC.PRINT_WHOLESALE, id),
  getWholesaleHtml: (id: number) => ipcRenderer.invoke(IPC.PRINT_WHOLESALE_HTML, id),
  exportWholesalePdf: (id: number) => ipcRenderer.invoke(IPC.PRINT_WHOLESALE_PDF, id),
  printOrderBordereau: (id: number) => ipcRenderer.invoke(IPC.PRINT_ORDER_BORDEREAU, id),
  getOrderBordereauHtml: (id: number) => ipcRenderer.invoke(IPC.PRINT_ORDER_BORDEREAU_HTML, id),
  exportOrderBordereauPdf: (id: number) => ipcRenderer.invoke(IPC.PRINT_ORDER_BORDEREAU_PDF, id),

  onDataUpdated: (cb: () => void) => {
    const handler = (): void => cb();
    ipcRenderer.on('data:updated', handler);
    return () => ipcRenderer.removeListener('data:updated', handler);
  }
};

export type ElectronApi = typeof api;
contextBridge.exposeInMainWorld('api', api);
