export const IPC = {
  // Auth & Users
  AUTH_LOGIN: 'auth:login',
  AUTH_LOGOUT: 'auth:logout',
  AUTH_CURRENT: 'auth:current',
  AUTH_LOGIN_PROFILES: 'auth:loginProfiles',
  USERS_LIST: 'users:list',
  USERS_SAVE: 'users:save',

  // DevAdminPanel Licensing & Activation
  LICENSE_STATUS: 'license:status',
  LICENSE_DEVICE_IDS: 'license:deviceIds',
  LICENSE_ACTIVATE: 'license:activate',
  LICENSE_SYNC: 'license:sync',
  LICENSE_REGISTER_STORE: 'license:registerStore',
  LICENSE_SET_PANEL_URL: 'license:setPanelUrl',
  LICENSE_CLEAR: 'license:clear',

  // Settings & System
  SETTINGS_GET_ALL: 'settings:getAll',
  SETTINGS_SET_BATCH: 'settings:setBatch',
  BACKUP_NOW: 'backup:now',
  BACKUP_LIST: 'backup:list',
  BACKUP_RESTORE: 'backup:restore',
  LAN_INFO: 'lan:info',
  SYNC_IDENTITY: 'sync:identity',
  SYNC_ROTATE_TOKEN: 'sync:rotateToken',
  SYNC_DEVICES_LIST: 'sync:devicesList',
  SYNC_DEVICES_TOGGLE: 'sync:devicesToggle',
  TUNNEL_STATUS: 'tunnel:status',
  TUNNEL_START: 'tunnel:start',
  TUNNEL_STOP: 'tunnel:stop',

  // Catalog & Variants
  PRODUCTS_LIST: 'products:list',
  PRODUCTS_GET: 'products:get',
  PRODUCTS_SAVE: 'products:save',
  PRODUCTS_IMPORT_BATCH: 'products:importBatch',
  PRODUCTS_ARCHIVE: 'products:archive',
  PRODUCTS_PICK_IMAGE: 'products:pickImage',
  PRODUCTS_PICK_RAW_IMAGE: 'products:pickRawImage',
  PRODUCTS_READ_DATA_URL: 'products:readDataUrl',
  PRODUCTS_UPLOAD_IMAGE: 'products:uploadImage',
  PRODUCTS_CLEAR_IMAGE: 'products:clearImage',
  TEMPLATES_LIST: 'templates:list',
  TEMPLATES_SAVE: 'templates:save',
  TEMPLATES_DELETE: 'templates:delete',
  VARIANTS_BY_BARCODE: 'variants:byBarcode',
  VARIANTS_ADJUST_STOCK: 'variants:adjustStock',
  MOVEMENTS_LIST: 'movements:list',

  // POS Sales & Returns
  SALES_CREATE: 'sales:create',
  SALES_LIST: 'sales:list',
  SALES_GET: 'sales:get',
  RETURNS_CREATE: 'returns:create',

  // Shifts
  SHIFTS_CURRENT: 'shifts:current',
  SHIFTS_OPEN: 'shifts:open',
  SHIFTS_CLOSE: 'shifts:close',
  SHIFTS_LIST: 'shifts:list',
  SHIFTS_LIVE_CASH: 'shifts:liveCash',

  // Customers & Suppliers & Expenses
  CUSTOMERS_LIST: 'customers:list',
  CUSTOMERS_SAVE: 'customers:save',
  CUSTOMERS_PAY_CREDIT: 'customers:payCredit',
  CUSTOMERS_STATEMENT: 'customers:statement',
  SUPPLIERS_LIST: 'suppliers:list',
  SUPPLIERS_SAVE: 'suppliers:save',
  SUPPLIERS_PAY_DEBT: 'suppliers:payDebt',
  SUPPLIERS_PURCHASES_LIST: 'suppliers:purchasesList',
  SUPPLIERS_PURCHASE_CREATE: 'suppliers:purchaseCreate',
  EXPENSES_LIST: 'expenses:list',
  EXPENSES_SAVE: 'expenses:save',
  EXPENSES_DELETE: 'expenses:delete',

  // Wholesale
  WHOLESALE_LIST: 'wholesale:list',
  WHOLESALE_GET: 'wholesale:get',
  WHOLESALE_CREATE: 'wholesale:create',
  WHOLESALE_VALIDATE: 'wholesale:validate',
  WHOLESALE_CANCEL: 'wholesale:cancel',
  WHOLESALE_PAYMENT: 'wholesale:payment',

  // Online 58-Wilaya Orders
  ORDERS_LIST: 'orders:list',
  ORDERS_CREATE: 'orders:create',
  ORDERS_UPDATE_STATUS: 'orders:updateStatus',
  ORDERS_UPDATE_TRACKING: 'orders:updateTracking',
  ORDERS_STATS: 'orders:stats',

  // Reports
  REPORTS_DASHBOARD: 'reports:dashboard',
  REPORTS_PERIOD: 'reports:period',

  // Printing
  PRINT_PRINTERS: 'print:printers',
  PRINT_RECEIPT: 'print:receipt',
  PRINT_RECEIPT_HTML: 'print:receiptHtml',
  PRINT_TEST_RECEIPT: 'print:testReceipt',
  PRINT_LABEL: 'print:label',
  PRINT_WHOLESALE: 'print:wholesale',
  PRINT_WHOLESALE_HTML: 'print:wholesaleHtml',
  PRINT_WHOLESALE_PDF: 'print:wholesalePdf',
  PRINT_ORDER_BORDEREAU: 'print:orderBordereau',
  PRINT_ORDER_BORDEREAU_HTML: 'print:orderBordereauHtml',
  PRINT_ORDER_BORDEREAU_PDF: 'print:orderBordereauPdf'
} as const;
