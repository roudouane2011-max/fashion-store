import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import nodeMachineId from 'node-machine-id';
import { getSetting, setSetting } from '../db/database';
import type { LicenseDeviceIds, LicenseStatus } from '../shared/types';

const PRODUCT_CODE = 'ELGOLEA_FASHION';
const ACCEPTED_PRODUCT_CODES = new Set(['ELGOLEA_FASHION', 'FASHION', 'EL_GOLEA_FASHION']);
const DEFAULT_DC_BASE_URL = 'https://api.elgoleadevl.com';
const APP_VERSION = '2.0.0';
const TRIAL_DAYS = 7;
const JWT_GRACE_DAYS_DEFAULT = 7;
const MAX_CLOCK_ROLLBACK_MS = 48 * 60 * 60 * 1000;
const REFUSAL_CODES = new Set(['LICENSE_SUSPENDED', 'LICENSE_REVOKED', 'LICENSE_EXPIRED']);

const STORE_DIR = path.join(os.homedir(), '.elgolea-fashion');
const STORE_FILE = path.join(STORE_DIR, 'offline-license.json');
const INST_ID_FILE = path.join(STORE_DIR, 'installation_id.txt');
const TRIAL_FILE = path.join(STORE_DIR, 'trial_start.txt');
const CLOCK_GUARD_FILE = path.join(STORE_DIR, 'clock_guard.txt');

const PUBLIC_KEY_DC_B = `-----BEGIN PUBLIC KEY-----
MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEA8QeYHVhn60RFTWV9Qhfj
ET8KebZBaQZ57hTRhB60GU1wDhHhWk8E8TD8EzjnBNJ6nmL6I6kMOormur3ir/nW
/zpenNVZlw2evCcicmiVWRikMmUKnz6A5PagHC04NfvKzgMaOZ2oO1jqa8roR7c1
sj57XvOBm7pXMXFzJtp7tJF34BlHIkT8puCa3ON8HOkyn2rQB/iNQ8CEXciVtCEE
EnRMnpu/A2sW24dWxBtQmcuStPAAdIzfYFypxVC3Foc/c7Lx99PRHWcQQJNQD5ra
D+uxT226CK5mkVK2KOukQ2TFziZHf0mEOhaZAxXHRezoow18ieY5DLk353q1uDnD
3QIDAQAB
-----END PUBLIC KEY-----`;

const PUBLIC_KEY_DC_C = `-----BEGIN PUBLIC KEY-----
MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAp8Tb4GQGtQASlxfvBCoG
xha6jnzVrlwGH92+/qGo/g5pIR8AH8j11bwsuYhhTNyNPjZjcMXd2jt9i81ZQrHD
htVV7QRk9h6Nx9Nf3XupCAKtfu+IAUAlIZlpwC6j11fFS5QP2mYMiTcwhxJjoWco
iH5y0M1P70eu1gJc5NKPUW1N2zCoHkMgtZPyNyda/afr92SIN+EcTlyLt1RUIp0N
DXUn1ptdIftPySfEjaOqgG1epalDn4pSoaLznkDFDs3UIpMDFmLY2vs0CCgUM7/I
TxG+PLVbc5wxutVRmhr7vB4cNbg5SgLZkoa9YHPWqqX9UXcj0un0gxaS6fqLrM0S
YwIDAQAB
-----END PUBLIC KEY-----`;

const KEYRING: Record<string, string> = {
  'dc-B': PUBLIC_KEY_DC_B,
  'dc-C': PUBLIC_KEY_DC_C
};

interface StoredLicenseRecord {
  token: string;
  tokenKind: 'JWT' | 'ACT2' | 'ACT1' | 'LEGACY_RSA' | 'KEY';
  customerRef?: string | null;
  plan?: string;
  keyHint?: string | null;
  licenseExpiresAt?: string | null;
  serverRefusal?: { code: string; at: string } | null;
  storedAt: string;
}

let cachedInstId = '';
let cachedHwGuid = '';
let cachedMachineId = '';
let cachedStatus: LicenseStatus | null = null;
let lastPanelSyncAt: string | null = null;
let lastPanelConnected = false;
let schedulerStarted = false;

function ensureStoreDir(): void {
  if (!fs.existsSync(STORE_DIR)) fs.mkdirSync(STORE_DIR, { recursive: true });
}

export function getControlPanelBaseUrl(): string {
  let dbUrl: string | null = null;
  try {
    dbUrl = getSetting('_dc_base_url');
  } catch {}
  return (process.env.ELGOLEA_DC_BASE_URL || dbUrl || DEFAULT_DC_BASE_URL).trim().replace(/\/+$/, '');
}

export function setControlPanelBaseUrl(url: string): string {
  const clean = (url || DEFAULT_DC_BASE_URL).trim().replace(/\/+$/, '');
  setSetting('_dc_base_url', clean);
  return clean;
}

export function getInstallationId(): string {
  if (cachedInstId) return cachedInstId;
  try {
    ensureStoreDir();
    if (fs.existsSync(INST_ID_FILE)) {
      const val = fs.readFileSync(INST_ID_FILE, 'utf-8').trim();
      if (val) {
        cachedInstId = val;
        return val;
      }
    }
    const raw = crypto.randomBytes(8).toString('hex').toUpperCase();
    cachedInstId = `INST-FASH-${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}`;
    fs.writeFileSync(INST_ID_FILE, cachedInstId, 'utf-8');
    return cachedInstId;
  } catch {
    return 'INST-FASH-LOCAL';
  }
}

export function getHardwareGuid(): string {
  if (cachedHwGuid) return cachedHwGuid;
  const cpus = os.cpus();
  const cpuModel = cpus.length > 0 ? cpus[0].model : 'GENERIC_CPU';
  const rawFingerprint = [os.hostname(), os.platform(), os.arch(), cpuModel, String(os.totalmem()), os.homedir()].join(
    '|'
  );
  const hash = crypto.createHash('sha256').update(rawFingerprint).digest('hex').toUpperCase();
  cachedHwGuid = `HW-${hash.slice(0, 4)}-${hash.slice(4, 8)}-${hash.slice(8, 12)}`;
  return cachedHwGuid;
}

export function getMachineId(): string {
  if (cachedMachineId) return cachedMachineId;
  try {
    const id = nodeMachineId.machineIdSync(true);
    cachedMachineId = crypto.createHash('sha256').update(id).digest('hex').slice(0, 16).toUpperCase();
    return cachedMachineId;
  } catch {
    cachedMachineId = getHardwareGuid().replace(/[^A-Z0-9]/g, '').slice(0, 16);
    return cachedMachineId;
  }
}

export function getDeviceIds(): LicenseDeviceIds {
  return {
    installationId: getInstallationId(),
    hardwareGuid: getHardwareGuid(),
    machineId: getMachineId(),
    productCode: PRODUCT_CODE,
    panelUrl: getControlPanelBaseUrl()
  };
}

function getLastSeenAt(): Date | null {
  try {
    if (fs.existsSync(CLOCK_GUARD_FILE)) {
      const ts = parseInt(fs.readFileSync(CLOCK_GUARD_FILE, 'utf-8').trim(), 10);
      if (!isNaN(ts) && ts > 0) return new Date(ts);
    }
  } catch {}
  return null;
}

function recordLastSeenAt(now: Date): void {
  try {
    ensureStoreDir();
    const prev = getLastSeenAt();
    const nextTs = prev ? Math.max(prev.getTime(), now.getTime()) : now.getTime();
    fs.writeFileSync(CLOCK_GUARD_FILE, String(nextTs), 'utf-8');
  } catch {}
}

function checkClockRollback(now: Date): string | null {
  const lastSeen = getLastSeenAt();
  if (lastSeen && now.getTime() < lastSeen.getTime() - MAX_CLOCK_ROLLBACK_MS) {
    return 'تم اكتشاف تراجع غير طبيعي في ساعة النظام — يرجى ضبط التاريخ والوقت الصحيحين.';
  }
  return null;
}

function readStoredRecord(): StoredLicenseRecord | null {
  try {
    if (fs.existsSync(STORE_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(STORE_FILE, 'utf-8')) as StoredLicenseRecord;
      if (parsed?.token) return parsed;
    }
  } catch {}
  try {
    const dbRaw = getSetting('_license_record_json');
    if (dbRaw) {
      const parsed = JSON.parse(dbRaw) as StoredLicenseRecord;
      if (parsed?.token) return parsed;
    }
  } catch {}
  return null;
}

function writeStoredRecord(record: StoredLicenseRecord): void {
  const json = JSON.stringify(record, null, 2);
  try {
    ensureStoreDir();
    fs.writeFileSync(STORE_FILE, json, 'utf-8');
  } catch {}
  try {
    setSetting('_license_record_json', json);
    setSetting('_license_key', record.token);
  } catch {}
}

function enrichStatus(partial: Omit<LicenseStatus, 'installationId' | 'hardwareGuid' | 'machineId' | 'productCode' | 'panelUrl' | 'panelConnected' | 'lastPanelSyncAt'>): LicenseStatus {
  return {
    ...partial,
    installationId: getInstallationId(),
    hardwareGuid: getHardwareGuid(),
    machineId: getMachineId(),
    productCode: PRODUCT_CODE,
    panelUrl: getControlPanelBaseUrl(),
    panelConnected: lastPanelConnected,
    lastPanelSyncAt
  };
}

function makeTrialOrInvalidStatus(errorMsg?: string): LicenseStatus {
  let trialStartStr: string | null = null;
  try {
    trialStartStr = getSetting('_trial_start');
  } catch {}

  try {
    ensureStoreDir();
    if (fs.existsSync(TRIAL_FILE)) {
      const fileStart = fs.readFileSync(TRIAL_FILE, 'utf-8').trim();
      if (/^\d+$/.test(fileStart)) {
        const fsNum = parseInt(fileStart, 10);
        const dbNum = trialStartStr && /^\d+$/.test(trialStartStr) ? parseInt(trialStartStr, 10) : Infinity;
        if (fsNum < dbNum) trialStartStr = fileStart;
      }
    }
  } catch {}

  if (!trialStartStr || !/^\d+$/.test(trialStartStr)) {
    trialStartStr = String(Date.now());
  }

  try {
    setSetting('_trial_start', trialStartStr);
  } catch {}
  try {
    ensureStoreDir();
    fs.writeFileSync(TRIAL_FILE, trialStartStr, 'utf-8');
  } catch {}

  const trialStart = parseInt(trialStartStr, 10);
  const elapsedDays = Math.floor(Math.max(0, Date.now() - trialStart) / (1000 * 60 * 60 * 24));
  const trialDaysLeft = Math.max(0, TRIAL_DAYS - elapsedDays);
  const isTrial = trialDaysLeft > 0;

  return enrichStatus({
    valid: isTrial,
    isLicensed: false,
    isTrial,
    trialDaysLeft,
    plan: isTrial ? 'TRIAL' : 'EXPIRED',
    customerRef: null,
    expiresAt: new Date(trialStart + TRIAL_DAYS * 24 * 60 * 60 * 1000).toISOString(),
    leaseExpiresAt: null,
    renewalDue: false,
    limited: !isTrial,
    limitedReason: isTrial ? null : 'TRIAL_EXPIRED',
    error: errorMsg
  });
}

function limitedStatus(reason: string): LicenseStatus {
  const messages: Record<string, string> = {
    LICENSE_SUSPENDED: 'تم تعليق الترخيص مؤقتاً من لوحة التحكم — البيانات متاحة للقراءة والتصدير.',
    LICENSE_REVOKED: 'تم إلغاء هذا الترخيص من لوحة التحكم — يرجى التواصل مع EL GOLEA DEV.',
    LICENSE_EXPIRED: 'انتهت صلاحية الترخيص — يرجى التجديد من لوحة التحكم.',
    LEASE_EXPIRED: 'انتهت مهلة التجديد دون اتصال — اتصل بالإنترنت واضغط مزامنة مع لوحة التحكم.'
  };
  return enrichStatus({
    valid: false,
    isLicensed: false,
    isTrial: false,
    trialDaysLeft: 0,
    plan: reason === 'LICENSE_SUSPENDED' ? 'SUSPENDED' : reason === 'LICENSE_REVOKED' ? 'REVOKED' : 'LIMITED',
    customerRef: null,
    expiresAt: null,
    leaseExpiresAt: null,
    renewalDue: false,
    limited: true,
    limitedReason: reason,
    error: messages[reason] || messages.LEASE_EXPIRED
  });
}

function verifyLicenseJwt(token: string): { code: 'VALID' | 'EXPIRED_LEASE' | 'BAD_SIGNATURE' | 'SUB_MISMATCH' | 'MALFORMED'; claims: Record<string, any> } {
  const parts = (token || '').trim().split('.');
  if (parts.length !== 3) return { code: 'MALFORMED', claims: {} };
  try {
    const header = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf-8')) as { alg?: string; kid?: string };
    const claims = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf-8')) as Record<string, any>;
    const sig = Buffer.from(parts[2], 'base64url');
    if (header.alg !== 'RS256') return { code: 'MALFORMED', claims };
    const pub = (header.kid && KEYRING[header.kid]) || PUBLIC_KEY_DC_C;
    const ok = crypto.verify('RSA-SHA256', Buffer.from(`${parts[0]}.${parts[1]}`, 'utf-8'), pub, sig);
    if (!ok) return { code: 'BAD_SIGNATURE', claims };
    if (claims.sub && String(claims.sub).toUpperCase() !== getInstallationId().toUpperCase()) {
      return { code: 'SUB_MISMATCH', claims };
    }
    if (typeof claims.exp === 'number' && Date.now() > claims.exp * 1000) {
      return { code: 'EXPIRED_LEASE', claims };
    }
    return { code: 'VALID', claims };
  } catch {
    return { code: 'MALFORMED', claims: {} };
  }
}

function parseClaimsLines(lines: string[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const line of lines) {
    const idx = line.indexOf('=');
    if (idx > 0) {
      out[line.slice(0, idx).trim()] = line.slice(idx + 1).trim();
    }
  }
  return out;
}

function verifyOfflineActToken(token: string): { ok: true; kind: 'ACT1' | 'ACT2'; plan: string; customerRef: string | null; expiresAt: string | null } | { ok: false; error: string } {
  const rollback = checkClockRollback(new Date());
  if (rollback) return { ok: false, error: rollback };

  const parts = token.trim().split('.');
  if (parts.length !== 3) return { ok: false, error: 'صيغة كود التفعيل غير صالحة.' };
  const [prefix, payloadB64, sigB64] = parts;
  if (prefix !== 'ACT1' && prefix !== 'ACT2') return { ok: false, error: 'نوع كود التفعيل غير مدعوم.' };

  let payloadBytes: Buffer;
  let sigBytes: Buffer;
  try {
    payloadBytes = Buffer.from(payloadB64, 'base64url');
    sigBytes = Buffer.from(sigB64, 'base64url');
  } catch {
    return { ok: false, error: 'تعذر فك تشفير كود التفعيل.' };
  }

  const lines = payloadBytes
    .toString('utf-8')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (!lines.length) return { ok: false, error: 'بيانات كود التفعيل فارغة.' };

  const claims = parseClaimsLines(lines.slice(1));
  const kid = prefix === 'ACT2' ? claims.kid || 'dc-C' : 'dc-B';
  const pubKey = KEYRING[kid];
  if (!pubKey) return { ok: false, error: `مفتاح التوقيع غير معروف (${kid}).` };

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(payloadBytes);
  verifier.end();
  if (!verifier.verify(pubKey, sigBytes)) {
    return { ok: false, error: 'فشل التحقق من التوقيع الرقمي — الكود غير أصلي أو معدل.' };
  }

  const product = (claims.productCode || '').trim().toUpperCase();
  if (product && !ACCEPTED_PRODUCT_CODES.has(product)) {
    return { ok: false, error: `هذا الكود مخصص لبرنامج آخر (${product}) ولا يطابق EL GOLEA FASHION.` };
  }

  const tokenInst = (claims.installationId || '').trim().toUpperCase();
  const tokenHw = (claims.hardwareGuid || '').trim().toUpperCase();
  if (tokenInst && tokenInst !== '*' && tokenInst !== getInstallationId().toUpperCase()) {
    return { ok: false, error: 'معرّف التثبيت في الكود يخص جهازاً آخر.' };
  }
  if (tokenHw && tokenHw !== '*' && tokenHw !== getHardwareGuid().toUpperCase()) {
    return { ok: false, error: 'بصمة العتاد في الكود تخص جهازاً آخر.' };
  }

  const expiresAt = claims.expiresAt && claims.expiresAt !== 'null' ? claims.expiresAt : null;
  const plan = claims.plan || 'PRO_LIFETIME';
  if (expiresAt && plan !== 'PRO_LIFETIME' && plan !== 'LIFETIME') {
    const expMs = Date.parse(expiresAt);
    if (!isNaN(expMs) && Date.now() > expMs) {
      return { ok: false, error: 'انتهت صلاحية كود التفعيل — يرجى تجديده من لوحة التحكم.' };
    }
  }

  recordLastSeenAt(new Date());
  return {
    ok: true,
    kind: prefix,
    plan,
    customerRef: claims.customerRef || null,
    expiresAt
  };
}

function verifyLegacyMachineSignature(rawBase64: string): boolean {
  try {
    const machineId = getMachineId();
    const sigBuf = Buffer.from(rawBase64.trim(), 'base64');
    const v = crypto.createVerify('sha256');
    v.update(machineId);
    v.end();
    return v.verify(PUBLIC_KEY_DC_B, sigBuf);
  } catch {
    return false;
  }
}

function statusFromJwtClaims(claims: Record<string, any>, record: StoredLicenseRecord, renewalDue: boolean): LicenseStatus {
  return enrichStatus({
    valid: true,
    isLicensed: true,
    isTrial: false,
    trialDaysLeft: 0,
    plan: typeof claims.plan === 'string' ? claims.plan : 'PRO',
    customerRef: typeof claims.cid === 'string' ? claims.cid : record.customerRef || null,
    expiresAt: record.licenseExpiresAt ?? null,
    leaseExpiresAt: typeof claims.exp === 'number' ? new Date(claims.exp * 1000).toISOString() : null,
    renewalDue,
    limited: false,
    limitedReason: null
  });
}

function statusFromRecord(record: StoredLicenseRecord): LicenseStatus | null {
  if (record.serverRefusal && REFUSAL_CODES.has(record.serverRefusal.code)) {
    return limitedStatus(record.serverRefusal.code);
  }
  if (record.tokenKind === 'JWT') {
    const check = verifyLicenseJwt(record.token);
    if (check.code === 'VALID') return statusFromJwtClaims(check.claims, record, false);
    if (check.code === 'EXPIRED_LEASE') {
      const expMs = (check.claims.exp as number) * 1000;
      const graceDays = typeof check.claims.offlineGraceDays === 'number' && check.claims.offlineGraceDays > 0 ? check.claims.offlineGraceDays : JWT_GRACE_DAYS_DEFAULT;
      if (Date.now() <= expMs + graceDays * 86400000) {
        return statusFromJwtClaims(check.claims, record, true);
      }
      return limitedStatus('LEASE_EXPIRED');
    }
    return makeTrialOrInvalidStatus('الترخيص المحفوظ لم يجتز التحقق الرقمي — أعد التفعيل من لوحة التحكم.');
  }
  if (record.tokenKind === 'ACT1' || record.tokenKind === 'ACT2') {
    const res = verifyOfflineActToken(record.token);
    if (!res.ok) return makeTrialOrInvalidStatus(res.error);
    return enrichStatus({
      valid: true,
      isLicensed: true,
      isTrial: false,
      trialDaysLeft: 0,
      plan: res.plan,
      customerRef: res.customerRef,
      expiresAt: res.expiresAt,
      leaseExpiresAt: null,
      renewalDue: false,
      limited: false,
      limitedReason: null
    });
  }
  if (record.tokenKind === 'LEGACY_RSA' && verifyLegacyMachineSignature(record.token)) {
    return enrichStatus({
      valid: true,
      isLicensed: true,
      isTrial: false,
      trialDaysLeft: 0,
      plan: 'PRO_LEGACY',
      customerRef: record.customerRef || null,
      expiresAt: null,
      leaseExpiresAt: null,
      renewalDue: false,
      limited: false,
      limitedReason: null
    });
  }
  return null;
}

export function getLicenseStatus(): LicenseStatus {
  if (cachedStatus) return { ...cachedStatus, panelConnected: lastPanelConnected, lastPanelSyncAt };
  const record = readStoredRecord();
  if (record) {
    const st = statusFromRecord(record);
    if (st) {
      cachedStatus = st;
      return st;
    }
  }
  cachedStatus = makeTrialOrInvalidStatus();
  return cachedStatus;
}

export async function activateLicense(licenseOrToken: string): Promise<LicenseStatus> {
  const clean = (licenseOrToken || '').trim();
  if (!clean) return makeTrialOrInvalidStatus('يرجى إدخال مفتاح الترخيص أو رمز التفعيل.');

  if (clean.startsWith('ACT1.') || clean.startsWith('ACT2.')) {
    const offline = verifyOfflineActToken(clean);
    if (!offline.ok) return makeTrialOrInvalidStatus(offline.error);
    const rec: StoredLicenseRecord = {
      token: clean,
      tokenKind: offline.kind,
      plan: offline.plan,
      customerRef: offline.customerRef,
      licenseExpiresAt: offline.expiresAt,
      serverRefusal: null,
      storedAt: new Date().toISOString()
    };
    writeStoredRecord(rec);
    cachedStatus = statusFromRecord(rec);
    return cachedStatus!;
  }

  if (clean.length > 80 && !clean.includes('-') && verifyLegacyMachineSignature(clean)) {
    const rec: StoredLicenseRecord = {
      token: clean,
      tokenKind: 'LEGACY_RSA',
      plan: 'PRO_LEGACY',
      storedAt: new Date().toISOString()
    };
    writeStoredRecord(rec);
    cachedStatus = statusFromRecord(rec);
    return cachedStatus!;
  }

  const baseUrl = getControlPanelBaseUrl();
  let res: Response;
  let json: any;
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 8000);
    res = await fetch(`${baseUrl}/api/v1/licensing/activate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': `ELGOLEA_FASHION/${APP_VERSION}`
      },
      body: JSON.stringify({
        licenseKey: clean,
        installationId: getInstallationId(),
        deviceId: getHardwareGuid(),
        productCode: PRODUCT_CODE,
        appVersion: APP_VERSION
      }),
      signal: ctrl.signal
    });
    clearTimeout(timer);
    json = await res.json().catch(() => ({}));
  } catch {
    return makeTrialOrInvalidStatus(
      'تعذر الاتصال بلوحة التحكم المركزية — تفعيل المفتاح يتطلب اتصالاً بالإنترنت مرة واحدة (أو استخدم رمز ACT2/ACT1 أوفلاين).'
    );
  }

  lastPanelConnected = true;
  lastPanelSyncAt = new Date().toISOString();

  if (res.ok && json && typeof json.licenseToken === 'string' && json.licenseToken) {
    const check = verifyLicenseJwt(json.licenseToken);
    if (check.code === 'VALID' || check.code === 'EXPIRED_LEASE') {
      const rec: StoredLicenseRecord = {
        token: json.licenseToken,
        tokenKind: 'JWT',
        customerRef: json.data?.customerRef ?? null,
        keyHint: clean.slice(-4),
        licenseExpiresAt: json.data?.expiresAt ?? null,
        serverRefusal: null,
        storedAt: new Date().toISOString()
      };
      writeStoredRecord(rec);
      cachedStatus = statusFromJwtClaims(check.claims, rec, check.code === 'EXPIRED_LEASE');
      return cachedStatus;
    }
    return makeTrialOrInvalidStatus('استجاب الخادم برمز لم يمر بالتحقق الرقمي المحلي — يرجى المحاولة مجدداً.');
  }

  const errCode = json?.code as string | undefined;
  if (errCode && REFUSAL_CODES.has(errCode)) {
    cachedStatus = limitedStatus(errCode);
    return cachedStatus;
  }

  const translated: Record<string, string> = {
    KEY_NOT_FOUND: 'مفتاح الترخيص غير موجود في لوحة التحكم — تأكد من نسخه كاملاً.',
    DEVICE_LIMIT: 'تم بلوغ الحد الأقصى للأجهزة المسموح بها لهذا الترخيص.',
    DEVICE_BLOCKED: 'هذا الجهاز محظور إدارياً من لوحة التحكم.',
    DEVICE_NOT_BOUND: 'هذا الجهاز غير مربوط بهذا المفتاح.'
  };
  return makeTrialOrInvalidStatus(
    (errCode && translated[errCode]) || json?.message || 'رفضت لوحة التحكم التفعيل — تحقق من المفتاح.'
  );
}

export async function syncWithControlPanel(): Promise<LicenseStatus> {
  const baseUrl = getControlPanelBaseUrl();
  const record = readStoredRecord();

  // 1. Handshake to register / update device presence in Connected Products
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 5000);
    const hsRes = await fetch(`${baseUrl}/api/v1/licensing/handshake`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'User-Agent': `ELGOLEA_FASHION/${APP_VERSION}` },
      body: JSON.stringify({
        productCode: PRODUCT_CODE,
        installationId: getInstallationId(),
        hardwareGuid: getHardwareGuid(),
        appVersion: APP_VERSION
      }),
      signal: ctrl.signal
    });
    clearTimeout(timer);
    if (hsRes.ok) {
      lastPanelConnected = true;
      lastPanelSyncAt = new Date().toISOString();
    }
  } catch {
    lastPanelConnected = false;
  }

  // 2. If we have a JWT license, renew/verify lease with /verify
  if (record && record.tokenKind === 'JWT') {
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 6000);
      const vRes = await fetch(`${baseUrl}/api/v1/licensing/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'User-Agent': `ELGOLEA_FASHION/${APP_VERSION}` },
        body: JSON.stringify({
          licenseToken: record.token,
          installationId: getInstallationId(),
          deviceId: getHardwareGuid()
        }),
        signal: ctrl.signal
      });
      clearTimeout(timer);
      const json = (await vRes.json().catch(() => ({}))) as any;
      if (vRes.ok && json?.success && typeof json.licenseToken === 'string' && json.licenseToken) {
        const check = verifyLicenseJwt(json.licenseToken);
        if (check.code === 'VALID' || check.code === 'EXPIRED_LEASE') {
          const updated: StoredLicenseRecord = {
            ...record,
            token: json.licenseToken,
            serverRefusal: null,
            storedAt: new Date().toISOString()
          };
          writeStoredRecord(updated);
          cachedStatus = statusFromJwtClaims(check.claims, updated, check.code === 'EXPIRED_LEASE');
          return cachedStatus;
        }
      } else if (json?.success === false && typeof json.code === 'string' && REFUSAL_CODES.has(json.code)) {
        const updated: StoredLicenseRecord = {
          ...record,
          serverRefusal: { code: json.code, at: new Date().toISOString() }
        };
        writeStoredRecord(updated);
        cachedStatus = limitedStatus(json.code);
        return cachedStatus;
      }
    } catch {}
  }

  cachedStatus = null;
  return getLicenseStatus();
}

export async function registerStoreInPanel(input: {
  storeName: string;
  ownerName: string;
  phone: string;
}): Promise<{ ok: boolean; message: string; status: LicenseStatus }> {
  const baseUrl = getControlPanelBaseUrl();
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 7000);
    const res = await fetch(`${baseUrl}/api/v1/licensing/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'User-Agent': `ELGOLEA_FASHION/${APP_VERSION}` },
      body: JSON.stringify({
        productCode: PRODUCT_CODE,
        installationId: getInstallationId(),
        hardwareGuid: getHardwareGuid(),
        deviceId: getHardwareGuid(),
        shopName: input.storeName.trim(),
        storeName: input.storeName.trim(),
        ownerName: input.ownerName.trim(),
        phone: input.phone.trim(),
        appVersion: APP_VERSION,
        osVersion: `${os.platform()} ${os.release()}`
      }),
      signal: ctrl.signal
    });
    clearTimeout(timer);
    const json = (await res.json().catch(() => ({}))) as any;
    if (res.ok && json?.success) {
      lastPanelConnected = true;
      lastPanelSyncAt = new Date().toISOString();
      return {
        ok: true,
        message: 'تم تسجيل المحل والجهاز في لوحة التحكم المركزية بنجاح',
        status: getLicenseStatus()
      };
    }
    return {
      ok: false,
      message: json?.message || 'تعذر تسجيل الجهاز في لوحة التحكم',
      status: getLicenseStatus()
    };
  } catch {
    return {
      ok: false,
      message: 'لا يوجد اتصال بلوحة التحكم المركزية حالياً',
      status: getLicenseStatus()
    };
  }
}

export function clearLicenseRecord(): LicenseStatus {
  try {
    if (fs.existsSync(STORE_FILE)) fs.unlinkSync(STORE_FILE);
  } catch {}
  try {
    setSetting('_license_record_json', '');
    setSetting('_license_key', '');
  } catch {}
  cachedStatus = null;
  return getLicenseStatus();
}

export function startLicenseSyncScheduler(): void {
  if (schedulerStarted) return;
  schedulerStarted = true;
  const run = (): void => {
    void syncWithControlPanel().catch(() => {});
  };
  const t = setTimeout(run, 2500);
  (t as any).unref?.();
  const interval = setInterval(run, 12 * 60 * 60 * 1000);
  (interval as any).unref?.();
}
