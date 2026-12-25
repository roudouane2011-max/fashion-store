import { ChildProcess, spawn } from 'child_process';
import fs from 'fs';
import path from 'path';
import { getSetting, setSetting } from '../db/database';
import { getLicenseStatus } from './license.service';

export type TunnelMode = 'quick' | 'named';

export interface TunnelStatus {
  installed: boolean;
  binaryPath: string | null;
  running: boolean;
  mode: TunnelMode;
  publicUrl: string;
  namedDomain: string;
  hasToken: boolean;
  lastError: string | null;
}

let tunnelProc: ChildProcess | null = null;
let currentMode: TunnelMode = 'quick';
let activeUrl = '';
let lastError: string | null = null;

export function findCloudflaredBinary(): string | null {
  const candidates = [
    path.join(process.resourcesPath || '', 'cloudflared.exe'),
    path.join(process.cwd(), 'resources', 'cloudflared.exe'),
    'C:\\Program Files (x86)\\cloudflared\\cloudflared.exe',
    'C:\\Program Files\\cloudflared\\cloudflared.exe',
    'C:\\ProgramData\\chocolatey\\bin\\cloudflared.exe',
    path.join(process.env.LOCALAPPDATA || '', 'Microsoft', 'WinGet', 'Links', 'cloudflared.exe')
  ];
  for (const c of candidates) {
    try {
      if (c && fs.existsSync(c) && fs.statSync(c).isFile()) return c;
    } catch {}
  }

  const pathDirs = (process.env.PATH || '').split(path.delimiter).filter(Boolean);
  for (const dir of pathDirs) {
    const exe = path.join(dir, process.platform === 'win32' ? 'cloudflared.exe' : 'cloudflared');
    try {
      if (fs.existsSync(exe) && fs.statSync(exe).isFile()) return exe;
    } catch {}
  }
  return null;
}

export function getTunnelStatus(): TunnelStatus {
  const savedMode = (getSetting('cf_tunnel_mode') as TunnelMode) || 'quick';
  const namedDomain = (getSetting('cf_tunnel_domain') || '').trim();
  const token = (getSetting('cf_tunnel_token') || '').trim();
  const bin = findCloudflaredBinary();

  let displayUrl = activeUrl;
  if (!displayUrl && savedMode === 'named' && namedDomain && tunnelProc && !tunnelProc.killed) {
    displayUrl = namedDomain.startsWith('https://') ? namedDomain : `https://${namedDomain}`;
  }

  return {
    installed: Boolean(bin),
    binaryPath: bin,
    running: tunnelProc !== null && !tunnelProc.killed && tunnelProc.exitCode === null,
    mode: tunnelProc ? currentMode : savedMode,
    publicUrl: displayUrl,
    namedDomain,
    hasToken: token.length > 0,
    lastError
  };
}

export function stopCloudflareTunnel(): TunnelStatus {
  if (tunnelProc && !tunnelProc.killed) {
    try {
      tunnelProc.kill('SIGTERM');
    } catch {}
  }
  tunnelProc = null;
  activeUrl = '';
  return getTunnelStatus();
}

export async function startCloudflareTunnel(opts?: {
  mode?: TunnelMode;
  token?: string;
  domain?: string;
  port?: number;
  onStatusChange?: () => void;
}): Promise<TunnelStatus> {
  const lic = getLicenseStatus();
  if (lic.limited) {
    throw new Error('لا يمكن تشغيل النفق السحابي: الاشتراك منتهٍ أو غير مفعل');
  }
  const planUpper = (lic.plan || '').toUpperCase();
  if (planUpper === 'DESKTOP_ONLY') {
    throw new Error('باقتك الحالية (DESKTOP_ONLY) لا تشمل ربط الهاتف والنفق السحابي');
  }

  const bin = findCloudflaredBinary();
  if (!bin) {
    lastError = 'أداة cloudflared غير مثبتة على هذا الجهاز. ثبّتها عبر winget install Cloudflare.cloudflared أو ضع cloudflared.exe في مجلد resources.';
    throw new Error(lastError);
  }

  const mode: TunnelMode = opts?.mode || (getSetting('cf_tunnel_mode') as TunnelMode) || 'quick';
  const token = (opts?.token ?? getSetting('cf_tunnel_token') ?? '').trim();
  const domain = (opts?.domain ?? getSetting('cf_tunnel_domain') ?? '').trim();
  const port = opts?.port || Number(getSetting('lan_port')) || 4040;

  setSetting('cf_tunnel_mode', mode);
  if (opts?.token !== undefined) setSetting('cf_tunnel_token', token);
  if (opts?.domain !== undefined) setSetting('cf_tunnel_domain', domain);

  stopCloudflareTunnel();
  lastError = null;
  currentMode = mode;

  const args =
    mode === 'named'
      ? (() => {
          if (!token) throw new Error('أدخل توكن النفق (Tunnel Token) من لوحة Cloudflare Zero Trust أولاً');
          return ['tunnel', 'run', '--token', token];
        })()
      : ['tunnel', '--url', `http://127.0.0.1:${port}`, '--no-autoupdate'];

  if (mode === 'named' && domain) {
    activeUrl = domain.startsWith('https://') ? domain : `https://${domain}`;
  }

  const child = spawn(bin, args, {
    windowsHide: true,
    stdio: ['ignore', 'pipe', 'pipe']
  });
  tunnelProc = child;

  const handleChunk = (chunk: Buffer): void => {
    const text = chunk.toString('utf8');
    const m = text.match(/https:\/\/[a-zA-Z0-9-]+\.trycloudflare\.com/);
    if (m && m[0]) {
      activeUrl = m[0];
      lastError = null;
      opts?.onStatusChange?.();
    }
    if (/ERR|failed to/i.test(text) && !activeUrl) {
      const firstErr = text.split('\n').find((l) => /ERR|failed/i.test(l));
      if (firstErr) lastError = firstErr.slice(0, 180);
    }
  };

  child.stdout?.on('data', handleChunk);
  child.stderr?.on('data', handleChunk);
  child.on('exit', (code) => {
    if (tunnelProc === child) {
      tunnelProc = null;
      if (code && code !== 0 && !lastError) {
        lastError = `توقف النفق السحابي (رمز الخروج ${code})`;
      }
      opts?.onStatusChange?.();
    }
  });

  if (mode === 'quick') {
    await new Promise<void>((resolve) => {
      const timer = setTimeout(resolve, 6500);
      const poll = setInterval(() => {
        if (activeUrl || tunnelProc !== child) {
          clearTimeout(timer);
          clearInterval(poll);
          resolve();
        }
      }, 250);
    });
  }

  return getTunnelStatus();
}
