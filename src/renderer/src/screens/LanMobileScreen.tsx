import React, { useEffect, useState } from 'react';
import { QRCodeCanvas } from 'qrcode.react';
import { Cloud, Copy, KeyRound, Play, RefreshCw, ShieldCheck, Smartphone, Square, Wifi } from 'lucide-react';
import { useAppStore } from '../stores/useAppStore';

interface LanInfo {
  running: boolean;
  port: number;
  ip: string;
  url: string;
  urls?: string[];
  connectedClients: number;
}

interface SyncIdentity {
  storeId: string;
  syncToken: string;
  desktopDeviceId: string;
}

interface TunnelStatus {
  installed: boolean;
  binaryPath: string | null;
  running: boolean;
  mode: 'quick' | 'named';
  publicUrl: string;
  namedDomain: string;
  hasToken: boolean;
  lastError: string | null;
}

interface SyncDevice {
  id: string;
  store_id: string;
  device_name: string;
  platform: string;
  last_synced_at: string | null;
  is_active: boolean;
}

export function LanMobileScreen(): React.ReactElement {
  const { refreshTick, showToast } = useAppStore();
  const [info, setInfo] = useState<LanInfo | null>(null);
  const [identity, setIdentity] = useState<SyncIdentity | null>(null);
  const [tunnel, setTunnel] = useState<TunnelStatus | null>(null);
  const [devices, setDevices] = useState<SyncDevice[]>([]);
  const [qrMode, setQrMode] = useState<'pair' | 'connect' | 'apk'>('pair');
  const [cfMode, setCfMode] = useState<'quick' | 'named'>('quick');
  const [cfToken, setCfToken] = useState('');
  const [cfDomain, setCfDomain] = useState('');
  const [busyTunnel, setBusyTunnel] = useState(false);

  const loadAll = async (): Promise<void> => {
    const [lanRes, idRes, tunRes, devRes] = await Promise.all([
      window.api.getLanInfo(),
      window.api.getSyncIdentity(),
      window.api.getTunnelStatus(),
      window.api.listSyncDevices()
    ]);
    setInfo(lanRes as LanInfo);
    setIdentity(idRes as SyncIdentity);
    const t = tunRes as TunnelStatus;
    setTunnel(t);
    setCfMode(t.mode || 'quick');
    if (t.namedDomain) setCfDomain(t.namedDomain);
    setDevices((devRes as SyncDevice[]) || []);
  };

  useEffect(() => {
    void loadAll();
  }, [refreshTick]);

  const lanBaseUrl = info?.url || 'http://127.0.0.1:4040';
  const activeSyncUrl = tunnel?.running && tunnel.publicUrl ? tunnel.publicUrl : lanBaseUrl;
  const pairPayload = `elgolea://pair?url=${encodeURIComponent(activeSyncUrl)}&token=${encodeURIComponent(identity?.syncToken || '')}&storeId=${encodeURIComponent(identity?.storeId || '')}`;
  const qrValue =
    qrMode === 'apk'
      ? `${lanBaseUrl}/download/elgolea-fashion.apk`
      : qrMode === 'pair'
        ? pairPayload
        : lanBaseUrl;

  const handleStartTunnel = async (): Promise<void> => {
    setBusyTunnel(true);
    try {
      const next = (await window.api.startCloudflareTunnel({
        mode: cfMode,
        token: cfToken.trim() || undefined,
        domain: cfDomain.trim() || undefined
      })) as TunnelStatus;
      setTunnel(next);
      showToast(next.publicUrl ? `تم تشغيل النفق السحابي: ${next.publicUrl}` : 'تم تشغيل النفق السحابي بنجاح');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر تشغيل Cloudflare Tunnel', 'error');
    } finally {
      setBusyTunnel(false);
    }
  };

  const handleStopTunnel = async (): Promise<void> => {
    const next = (await window.api.stopCloudflareTunnel()) as TunnelStatus;
    setTunnel(next);
    showToast('تم إيقاف النفق السحابي');
  };

  const handleRotateToken = async (): Promise<void> => {
    const next = (await window.api.rotateSyncToken()) as SyncIdentity;
    setIdentity(next);
    showToast('تم تجديد رمز المزامنة السري — أعد مسح QR من الهاتف');
  };

  const copyText = (val: string, label: string): void => {
    void navigator.clipboard?.writeText(val);
    showToast(`تم نسخ ${label}`);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
      <div className="lg:col-span-7 space-y-4">
        <div className="glass-panel rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5">
              <Wifi className="w-5 h-5" style={{ color: 'var(--p-success)' }} />
              <div>
                <h2 className="text-base font-extrabold">خادم المحل والمزامنة (Wi-Fi + Cloudflare Tunnel)</h2>
                <p className="text-xs" style={{ color: 'var(--p-muted)' }}>
                  يعمل محلياً عبر Wi-Fi داخل المحل، وعن بُعد عبر نفق Cloudflare الآمن بدون استضافة مدفوعة
                </p>
              </div>
            </div>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold" style={{ background: 'var(--p-success-soft)', color: 'var(--p-success)' }}>
              {info?.running ? 'الخادم نشط' : 'متوقف'}
            </span>
          </div>

          <div className="neu-inset rounded-2xl p-4 space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span>عنوان Wi-Fi المحلي:</span>
              <strong className="tabular-nums text-sm" dir="ltr" style={{ color: 'var(--p-primary-light)' }}>
                {lanBaseUrl}
              </strong>
            </div>
            <div className="flex items-center justify-between">
              <span>الأجهزة المتصلة لحظياً (SSE):</span>
              <strong className="tabular-nums">{info?.connectedClients ?? 0} جهاز</strong>
            </div>
            <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/10">
              <span className="flex items-center gap-1">
                <KeyRound className="w-3.5 h-3.5" style={{ color: 'var(--p-gold)' }} />
                رمز الأمان (Bearer Token):
              </span>
              <div className="flex items-center gap-1.5">
                <code className="text-[11px] font-mono opacity-80" dir="ltr">
                  {identity?.syncToken ? `${identity.syncToken.slice(0, 12)}••••` : '...'}
                </code>
                <button
                  type="button"
                  onClick={() => identity?.syncToken && copyText(identity.syncToken, 'رمز المزامنة')}
                  className="p-1 rounded-lg hover:bg-white/10"
                  title="نسخ التوكن"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={handleRotateToken}
                  className="p-1 rounded-lg hover:bg-white/10"
                  title="تدوير التوكن الأمني"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Cloudflare Tunnel Panel */}
        <div className="glass-panel rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Cloud className="w-5 h-5" style={{ color: 'var(--p-gold)' }} />
              <div>
                <h3 className="text-sm font-extrabold">النفق السحابي Cloudflare Tunnel (4G / خارج المحل)</h3>
                <p className="text-[11px]" style={{ color: 'var(--p-muted)' }}>
                  محمي برمز Bearer Token — يرفض أي وصول غير مصرح به من الإنترنت (`401`)
                </p>
              </div>
            </div>
            <span
              className="px-2.5 py-0.5 rounded-full text-[11px] font-bold"
              style={{
                background: tunnel?.running ? 'var(--p-success-soft)' : 'rgba(255,255,255,0.08)',
                color: tunnel?.running ? 'var(--p-success)' : 'var(--p-muted)'
              }}
            >
              {tunnel?.running ? 'متصل بالسحابة' : tunnel?.installed ? 'جاهز للتشغيل' : 'cloudflared غير مثبت'}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs">
            <button
              type="button"
              onClick={() => setCfMode('quick')}
              className="rounded-xl py-2 font-bold border transition"
              style={{
                background: cfMode === 'quick' ? 'var(--p-gold)' : 'transparent',
                color: cfMode === 'quick' ? '#111827' : 'var(--p-text)',
                borderColor: cfMode === 'quick' ? 'var(--p-gold)' : 'rgba(255,255,255,0.14)'
              }}
            >
              نفق سريع للتجربة (trycloudflare)
            </button>
            <button
              type="button"
              onClick={() => setCfMode('named')}
              className="rounded-xl py-2 font-bold border transition"
              style={{
                background: cfMode === 'named' ? 'var(--p-gold)' : 'transparent',
                color: cfMode === 'named' ? '#111827' : 'var(--p-text)',
                borderColor: cfMode === 'named' ? 'var(--p-gold)' : 'rgba(255,255,255,0.14)'
              }}
            >
              نفق مخصص ثابت للزبون (Token)
            </button>
          </div>

          {cfMode === 'named' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs">
              <input
                type="text"
                dir="ltr"
                value={cfDomain}
                onChange={(e) => setCfDomain(e.target.value)}
                placeholder="https://shop1.elgoleadevl.com"
                className="neu-inset rounded-xl px-3 py-2 text-xs"
              />
              <input
                type="password"
                dir="ltr"
                value={cfToken}
                onChange={(e) => setCfToken(e.target.value)}
                placeholder={tunnel?.hasToken ? 'تم حفظ التوكن مسبقاً (أدخل لتغييره)' : 'Cloudflare Tunnel Token'}
                className="neu-inset rounded-xl px-3 py-2 text-xs"
              />
            </div>
          )}

          {tunnel?.publicUrl && (
            <div className="neu-inset rounded-xl p-3 flex items-center justify-between text-xs" dir="ltr">
              <span className="font-mono font-bold truncate" style={{ color: 'var(--p-success)' }}>
                {tunnel.publicUrl}
              </span>
              <button
                type="button"
                onClick={() => copyText(tunnel.publicUrl, 'رابط النفق السحابي')}
                className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[11px]"
              >
                نسخ
              </button>
            </div>
          )}

          {tunnel?.lastError && (
            <div className="rounded-xl p-2.5 text-[11px] bg-red-500/10 text-red-300 border border-red-500/30">
              {tunnel.lastError}
            </div>
          )}

          <div className="flex flex-wrap gap-2 text-xs">
            {!tunnel?.running ? (
              <button
                type="button"
                disabled={busyTunnel}
                onClick={handleStartTunnel}
                className="flex items-center gap-1.5 rounded-xl px-4 py-2 font-bold text-slate-900"
                style={{ background: 'var(--p-gold)' }}
              >
                <Play className="w-3.5 h-3.5" />
                {busyTunnel ? 'جاري تشغيل النفق...' : 'تشغيل النفق السحابي'}
              </button>
            ) : (
              <button
                type="button"
                onClick={handleStopTunnel}
                className="flex items-center gap-1.5 rounded-xl px-4 py-2 font-bold bg-red-500/20 text-red-300 border border-red-500/30"
              >
                <Square className="w-3.5 h-3.5" />
                إيقاف النفق
              </button>
            )}
          </div>
        </div>

        {/* Paired Sync Devices */}
        <div className="glass-panel rounded-2xl p-5 space-y-2.5">
          <div className="flex items-center gap-2 text-sm font-extrabold">
            <ShieldCheck className="w-4 h-4" style={{ color: 'var(--p-success)' }} />
            <span>الأجهزة المقترنة بالمزامنة ({devices.length})</span>
          </div>
          <div className="space-y-2 text-xs">
            {devices.map((d) => (
              <div key={d.id} className="neu-card rounded-xl p-3 flex items-center justify-between">
                <div>
                  <strong className="block">{d.device_name} ({d.platform})</strong>
                  <span className="text-[11px] opacity-70" dir="ltr">
                    {d.id.slice(0, 12)}... • آخر مزامنة: {d.last_synced_at ? d.last_synced_at.slice(0, 19).replace('T', ' ') : 'لم يتزامن بعد'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await window.api.toggleSyncDevice(d.id, !d.is_active);
                    await loadAll();
                  }}
                  className="px-3 py-1 rounded-lg font-bold text-[11px]"
                  style={{
                    background: d.is_active ? 'var(--p-success-soft)' : 'rgba(239,68,68,0.2)',
                    color: d.is_active ? 'var(--p-success)' : '#FCA5A5'
                  }}
                >
                  {d.is_active ? 'مفعل' : 'موقوف'}
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Right Column: QR Switcher */}
      <div className="lg:col-span-5 glass-panel rounded-2xl p-6 flex flex-col items-center text-center space-y-4">
        <div className="flex items-center gap-2 text-sm font-extrabold">
          <Smartphone className="w-4 h-4" style={{ color: 'var(--p-gold)' }} />
          <span>
            {qrMode === 'apk'
              ? 'امسح الرمز لتحميل تطبيق Android APK'
              : qrMode === 'pair'
                ? 'امسح من تطبيق الهاتف للربط الفوري والمشفر'
                : 'امسح لفتح واجهة المتصفح على Wi-Fi'}
          </span>
        </div>

        <div className="grid grid-cols-3 gap-1.5 w-full text-[11px]">
          <button
            type="button"
            onClick={() => setQrMode('pair')}
            className="rounded-xl py-2 font-bold border transition"
            style={{
              background: qrMode === 'pair' ? 'var(--p-gold)' : 'transparent',
              color: qrMode === 'pair' ? '#111827' : 'var(--p-text)',
              borderColor: qrMode === 'pair' ? 'var(--p-gold)' : 'rgba(255,255,255,0.14)'
            }}
          >
            QR ربط التطبيق
          </button>
          <button
            type="button"
            onClick={() => setQrMode('apk')}
            className="rounded-xl py-2 font-bold border transition"
            style={{
              background: qrMode === 'apk' ? 'var(--p-gold)' : 'transparent',
              color: qrMode === 'apk' ? '#111827' : 'var(--p-text)',
              borderColor: qrMode === 'apk' ? 'var(--p-gold)' : 'rgba(255,255,255,0.14)'
            }}
          >
            تحميل APK
          </button>
          <button
            type="button"
            onClick={() => setQrMode('connect')}
            className="rounded-xl py-2 font-bold border transition"
            style={{
              background: qrMode === 'connect' ? 'var(--p-gold)' : 'transparent',
              color: qrMode === 'connect' ? '#111827' : 'var(--p-text)',
              borderColor: qrMode === 'connect' ? 'var(--p-gold)' : 'rgba(255,255,255,0.14)'
            }}
          >
            رابط المتصفح
          </button>
        </div>

        <div className="bg-white p-4 rounded-2xl shadow-lg">
          <QRCodeCanvas value={qrValue} size={200} level="M" />
        </div>

        <p className="text-[11px] font-mono opacity-85 break-all" dir="ltr">
          {qrMode === 'pair' ? activeSyncUrl : qrValue}
        </p>

        {qrMode === 'pair' && (
          <p className="text-[11px]" style={{ color: 'var(--p-muted)' }}>
            يحمل هذا الرمز تلقائياً عنوان {tunnel?.running && tunnel.publicUrl ? 'النفق السحابي HTTPS' : 'شبكة المحل Wi-Fi'} + معرّف المتجر + رمز الأمان Bearer Token.
          </p>
        )}

        {(info?.urls?.length || 0) > 1 && (
          <div className="text-[11px] space-y-1 w-full pt-2 border-t border-white/10" dir="ltr">
            <div style={{ color: 'var(--p-muted)' }}>جميع عناوين الشبكة المتاحة:</div>
            {info?.urls?.map((u) => (
              <div key={u} className="font-mono opacity-80">
                {u}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
