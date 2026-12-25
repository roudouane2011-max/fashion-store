export const MOBILE_COMPANION_HTML = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover" />
  <meta name="theme-color" content="#10131B" />
  <meta name="apple-mobile-web-app-capable" content="yes" />
  <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
  <meta name="apple-mobile-web-app-title" content="EL GOLEA PRO" />
  <link rel="manifest" href="/manifest.webmanifest" />
  <link rel="icon" type="image/png" href="/icon.png" />
  <link rel="apple-touch-icon" href="/icon.png" />
  <title>EL GOLEA FASHION — Mobile Pro PWA</title>
  <style>
    @font-face {
      font-family: 'Cairo';
      src: url('/fonts/Cairo.ttf') format('truetype');
      font-weight: 100 900;
      font-display: swap;
    }
    :root {
      --m-bg: #10131B;
      --m-surface-lowest: #0B0E16;
      --m-surface-low: #181B24;
      --m-surface: #1C1F28;
      --m-surface-high: #272A32;
      --m-surface-highest: #32353D;
      --m-text: #E0E2EE;
      --m-muted: #D1C5B3;
      --m-outline: #4E4638;
      --m-primary: #EAC170;
      --m-on-primary: #402D00;
      --m-primary-container: #B89347;
      --m-success: #4EDEA3;
      --m-success-bg: #005236;
      --m-success-fg: #6FFBBE;
      --m-warning: #FFB95F;
      --m-warning-bg: #653E00;
      --m-warning-fg: #FFDDB8;
      --m-error: #FFB4AB;
      --m-error-bg: #93000A;
      --m-error-fg: #FFDAD6;
      --m-info: #AEC6FE;
    }
    html[data-theme="light"] {
      --m-bg: #FAF8FF;
      --m-surface-lowest: #FFFFFF;
      --m-surface-low: #F2F3FF;
      --m-surface: #ECEDF9;
      --m-surface-high: #E6E7F3;
      --m-surface-highest: #E0E2EE;
      --m-text: #181B24;
      --m-muted: #4E4638;
      --m-outline: #D1C5B3;
      --m-primary: #785911;
      --m-on-primary: #FFFFFF;
      --m-primary-container: #B89347;
      --m-success: #006C49;
      --m-success-bg: #6FFBBE;
      --m-success-fg: #002113;
      --m-warning: #855300;
      --m-warning-bg: #FFDDB8;
      --m-warning-fg: #2A1700;
      --m-error: #BA1A1A;
      --m-error-bg: #FFDAD6;
      --m-error-fg: #93000A;
      --m-info: #465E8F;
    }
    * { box-sizing: border-box; -webkit-tap-highlight-color: transparent; font-family: 'Cairo', system-ui, -apple-system, 'Segoe UI', Tahoma, sans-serif; }
    html, body { margin: 0; padding: 0; background: var(--m-bg); color: var(--m-text); min-height: 100%; }
    .app-shell { max-width: 480px; margin: 0 auto; min-height: 100dvh; display: flex; flex-direction: column; padding-bottom: 76px; }
    .tabular { font-variant-numeric: tabular-nums; }
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-variant-numeric: tabular-nums; }

    .topbar {
      position: sticky; top: 0; z-index: 30;
      background: var(--m-surface-lowest);
      border-bottom: 1px solid var(--m-outline);
      padding: 10px 14px;
      display: flex; align-items: center; justify-content: space-between; gap: 8px;
    }
    .brand-box { display: flex; align-items: center; gap: 10px; }
    .brand-icon {
      width: 38px; height: 38px; border-radius: 10px; object-fit: cover;
      border: 1px solid var(--m-outline); background: #10131B; flex-shrink: 0;
    }
    .header-title { font-size: 15px; font-weight: 800; line-height: 1.2; }
    .header-sub { font-size: 10px; color: var(--m-muted); }

    .pill {
      display: inline-flex; align-items: center; gap: 5px;
      padding: 4px 10px; border-radius: 999px; font-size: 11px; font-weight: 700;
    }
    .pill-ok { background: var(--m-success-bg); color: var(--m-success-fg); }
    .pill-warn { background: var(--m-warning-bg); color: var(--m-warning-fg); }
    .pill-err { background: var(--m-error-bg); color: var(--m-error-fg); }
    .pill-gold { background: var(--m-primary); color: var(--m-on-primary); }

    .main-pad { padding: 14px; display: flex; flex-direction: column; gap: 12px; flex: 1; }
    .card {
      background: var(--m-surface);
      border: 1px solid var(--m-outline);
      border-radius: 16px;
      padding: 14px;
    }
    .card-low {
      background: var(--m-surface-low);
      border: 1px solid var(--m-outline);
      border-radius: 14px;
      padding: 12px;
    }
    .card-lowest {
      background: var(--m-surface-lowest);
      border: 1px solid var(--m-outline);
      border-radius: 14px;
      padding: 12px;
    }
    .row { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
    .grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
    .grid3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
    .stack { display: flex; flex-direction: column; gap: 8px; }

    .input, .select {
      width: 100%; border-radius: 11px; padding: 10px 12px; font-size: 13px;
      background: var(--m-surface-low); color: var(--m-text);
      border: 1px solid var(--m-outline); outline: none;
    }
    .input:focus, .select:focus { border-color: var(--m-primary); }
    .btn {
      border: 1px solid var(--m-outline); border-radius: 11px; padding: 9px 12px;
      font-size: 12px; font-weight: 700; cursor: pointer;
      background: var(--m-surface-high); color: var(--m-text);
      display: inline-flex; align-items: center; justify-content: center; gap: 6px;
      text-decoration: none;
    }
    .btn:active { transform: scale(0.97); }
    .btn-gold { background: var(--m-primary); color: var(--m-on-primary); border-color: var(--m-primary); font-weight: 800; }
    .btn-err { background: var(--m-error-bg); color: var(--m-error-fg); border-color: var(--m-error); }
    .btn-sm { padding: 5px 9px; font-size: 11px; border-radius: 9px; }
    .icon-btn {
      width: 34px; height: 34px; padding: 0; border-radius: 10px;
      background: var(--m-surface-high); color: var(--m-text); border: 1px solid var(--m-outline);
      display: inline-flex; align-items: center; justify-content: center; cursor: pointer;
    }

    .hscroll { display: flex; gap: 6px; overflow-x: auto; padding-bottom: 2px; }
    .hscroll::-webkit-scrollbar { display: none; }
    .chip {
      padding: 6px 12px; border-radius: 999px; font-size: 11px; font-weight: 700;
      border: 1px solid var(--m-outline); background: var(--m-surface-high); color: var(--m-text);
      white-space: nowrap; cursor: pointer;
    }
    .chip.active { background: var(--m-primary); color: var(--m-on-primary); border-color: var(--m-primary); }

    .divider-list > * { padding: 11px 0; border-bottom: 1px solid var(--m-outline); }
    .divider-list > *:last-child { border-bottom: none; padding-bottom: 0; }
    .divider-list > *:first-child { padding-top: 0; }

    .stage-white {
      background: #FFFFFF; color: #181B24; border-radius: 12px;
      border: 1px solid var(--m-outline); padding: 12px;
      display: flex; flex-direction: column; align-items: center; gap: 8px;
    }
    .thumb-white {
      width: 48px; height: 48px; border-radius: 10px; background: #FFFFFF;
      border: 1px solid var(--m-outline); object-fit: contain; padding: 3px; flex-shrink: 0;
    }

    .bottom-nav {
      position: fixed; bottom: 0; left: 0; right: 0; z-index: 40;
      max-width: 480px; margin: 0 auto;
      background: var(--m-surface-lowest);
      border-top: 1px solid var(--m-outline);
      padding: 6px 6px calc(6px + env(safe-area-inset-bottom));
      display: grid; grid-template-columns: repeat(6, 1fr); gap: 2px;
    }
    .nav-btn {
      border: none; background: transparent; color: var(--m-muted);
      padding: 6px 2px; border-radius: 10px; cursor: pointer;
      display: flex; flex-direction: column; align-items: center; gap: 3px;
      font-size: 10px; font-weight: 700; position: relative;
    }
    .nav-btn.active { background: var(--m-surface); color: var(--m-primary); }
    .nav-badge {
      position: absolute; top: 2px; left: 6px;
      background: var(--m-primary); color: var(--m-on-primary);
      border-radius: 999px; font-size: 9px; font-weight: 800; padding: 0 5px;
    }

    .toast {
      position: fixed; top: 64px; left: 50%; transform: translateX(-50%); z-index: 80;
      max-width: 92%; width: max-content; padding: 9px 14px; border-radius: 12px;
      font-size: 12px; font-weight: 800; box-shadow: 0 10px 28px rgba(0,0,0,0.45);
      background: var(--m-success-bg); color: var(--m-success-fg); border: 1px solid var(--m-success);
      display: none;
    }
    .toast.err { background: var(--m-error-bg); color: var(--m-error-fg); border-color: var(--m-error); }

    .modal-bg {
      position: fixed; inset: 0; z-index: 70; background: rgba(0,0,0,0.72);
      backdrop-filter: blur(6px); display: none; align-items: flex-end; justify-content: center; padding: 10px;
    }
    .modal-bg.open { display: flex; }
    .modal-sheet {
      width: 100%; max-width: 480px; max-height: 90dvh; overflow-y: auto;
      background: var(--m-surface); border: 1px solid var(--m-outline);
      border-radius: 22px; padding: 16px; display: flex; flex-direction: column; gap: 12px;
    }

    .bars-7 { display: grid; grid-template-columns: repeat(7, 1fr); gap: 6px; align-items: end; height: 56px; }
    .bar-col { border-radius: 4px 4px 0 0; min-height: 6px; }
    .timeline-dot {
      width: 22px; height: 22px; border-radius: 999px; font-size: 11px; font-weight: 900;
      display: flex; align-items: center; justify-content: center; flex-shrink: 0; margin-top: 2px;
    }
  </style>
</head>
<body>
  <div class="app-shell">
    <header class="topbar">
      <div class="brand-box">
        <img src="/icon.png" alt="EL GOLEA FASHION" class="brand-icon" />
        <div>
          <div id="topTitle" class="header-title">القيادة والربح</div>
          <div id="topSub" class="header-sub mono">EL GOLEA FASHION</div>
        </div>
      </div>
      <div style="display:flex;align-items:center;gap:6px;">
        <button id="installBtn" class="btn btn-gold btn-sm" style="display:none;" onclick="triggerInstall()">تثبيت</button>
        <span id="sseBadge" class="pill pill-ok mono">SSE :4040</span>
        <button class="icon-btn" onclick="toggleTheme()" title="تبديل المظهر">
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>
        </button>
      </div>
    </header>

    <div id="toast" class="toast"></div>
    <main id="mainView" class="main-pad"></main>

    <nav class="bottom-nav" aria-label="التنقل الرئيسي">
      <button class="nav-btn active" data-tab="command" onclick="setTab('command')">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 3v18h18"/><path d="M18 17V9"/><path d="M13 17V5"/><path d="M8 17v-3"/></svg>
        <span>القيادة</span>
      </button>
      <button class="nav-btn" data-tab="pos" onclick="setTab('pos')">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2"/><line x1="7" y1="12" x2="17" y2="12"/></svg>
        <span>كاشير</span>
      </button>
      <button class="nav-btn" data-tab="stock" onclick="setTab('stock')">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/></svg>
        <span>الجرد</span>
      </button>
      <button class="nav-btn" data-tab="orders" onclick="setTab('orders')">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="1" y="3" width="15" height="13"/><polygon points="16 8 20 8 23 11 23 16 16 16 16 8"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/></svg>
        <span>الطلبيات</span>
        <span id="ordersNavBadge" class="nav-badge" style="display:none;">0</span>
      </button>
      <button class="nav-btn" data-tab="tracking" onclick="setTab('tracking')">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s-8-4.5-8-11.8A8 8 0 0 1 12 2a8 8 0 0 1 8 8.2c0 7.3-8 11.8-8 11.8z"/><circle cx="12" cy="10" r="3"/></svg>
        <span>الطرود</span>
      </button>
      <button class="nav-btn" data-tab="customers" onclick="setTab('customers')">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/></svg>
        <span>العملاء</span>
      </button>
    </nav>
  </div>

  <div id="modalBg" class="modal-bg" onclick="if(event.target===this)closeModal()">
    <div id="modalSheet" class="modal-sheet"></div>
  </div>

<script>
const WILAYAS = [
  '01 - أدرار','02 - الشلف','03 - الأغواط','04 - أم البواقي','05 - باتنة','06 - بجاية','07 - بسكرة','08 - بشار',
  '09 - البليدة','10 - البويرة','11 - تمنراست','12 - تبسة','13 - تلمسان','14 - تيارت','15 - تيزي وزو','16 - الجزائر',
  '17 - الجلفة','18 - جيجل','19 - سطيف','20 - سعيدة','21 - سكيكدة','22 - سيدي بلعباس','23 - عنابة','24 - قالمة',
  '25 - قسنطينة','26 - المدية','27 - مستغانم','28 - المسيلة','29 - معسكر','30 - ورقلة','31 - وهران','32 - البيض',
  '33 - إليزي','34 - برج بوعريريج','35 - بومرداس','36 - الطارف','37 - تندوف','38 - تيسمسيلت','39 - الوادي','40 - خنشلة',
  '41 - سوق أهراس','42 - تيبازة','43 - ميلة','44 - عين الدفلى','45 - النعامة','46 - عين تموشنت','47 - غرداية','48 - غليزان',
  '49 - تيميمون','50 - برج باجي مختار','51 - أولاد جلال','52 - بني عباس','53 - عين صالح','54 - عين قزام','55 - تقرت',
  '56 - جانت','57 - المغير','58 - المنيعة'
];

const S = {
  tab: localStorage.getItem('elg_mob_tab') || 'command',
  theme: localStorage.getItem('elg_mob_theme') || 'dark',
  range: 'today',
  bootstrap: null,
  dash: null,
  period: null,
  products: [],
  templates: [],
  orders: [],
  orderStats: null,
  customers: [],
  heldCarts: [],
  staffUser: JSON.parse(localStorage.getItem('elg_mob_user') || 'null'),
  cart: [],
  payMethod: 'cash',
  posCustomerId: null,
  posDiscount: 0,
  posQuery: '',
  posCat: 'الكل',
  stockQuery: '',
  stockFilter: 'all',
  studioProductId: null,
  studioPreviewRaw: '',
  studioPreviewWhite: '',
  studioShowWhite: true,
  orderFilter: 'all',
  trackQuery: '',
  trackCompanyFilter: 'all',
  selectedOrderId: null,
  custQuery: '',
  deferredPrompt: null,
  sseOk: true
};

const TITLES = {
  command: 'القيادة والربح',
  pos: 'كاشير والباركود',
  stock: 'الجرد والاستوديو',
  orders: 'طلبيات 58 ولاية',
  tracking: 'تتبع الطرود والشحن',
  customers: 'العملاء والربط'
};

function esc(v) {
  return String(v ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
}
function dzd(n) { return (Number(n) || 0).toLocaleString('en-US') + ' د.ج'; }
function toast(msg, isErr) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.className = 'toast' + (isErr ? ' err' : '');
  el.style.display = 'block';
  clearTimeout(window._tTimer);
  window._tTimer = setTimeout(() => { el.style.display = 'none'; }, 2600);
}
function applyTheme() {
  document.documentElement.setAttribute('data-theme', S.theme);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', S.theme === 'dark' ? '#10131B' : '#FAF8FF');
}
function toggleTheme() {
  S.theme = S.theme === 'dark' ? 'light' : 'dark';
  localStorage.setItem('elg_mob_theme', S.theme);
  applyTheme();
}

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  S.deferredPrompt = e;
  document.getElementById('installBtn').style.display = 'inline-flex';
});
async function triggerInstall() {
  if (!S.deferredPrompt) return;
  S.deferredPrompt.prompt();
  await S.deferredPrompt.userChoice;
  S.deferredPrompt = null;
  document.getElementById('installBtn').style.display = 'none';
}
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js').catch(() => {});
}

async function api(url, opts) {
  const res = await fetch(url, opts);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'فشل الاتصال بالخادم');
  return data;
}

async function loadAll() {
  try {
    const [boot, dash, period, prods, tpls, orders, stats, custs, held] = await Promise.all([
      api('/api/bootstrap'),
      api('/api/dashboard'),
      api('/api/report?range=' + encodeURIComponent(S.range)),
      api('/api/products'),
      api('/api/templates'),
      api('/api/orders'),
      api('/api/orders/stats'),
      api('/api/customers'),
      api('/api/sales/held')
    ]);
    S.bootstrap = boot;
    S.dash = dash;
    S.period = period;
    S.products = prods;
    S.templates = tpls;
    S.orders = orders;
    S.orderStats = stats;
    S.customers = custs;
    S.heldCarts = held;
    if (!S.studioProductId && S.products.length) S.studioProductId = S.products[0].id;
    if (!S.selectedOrderId && S.orders.length) S.selectedOrderId = S.orders[0].id;

    document.getElementById('topSub').textContent = (boot.store_name || 'EL GOLEA FASHION') + ' • ' + (S.staffUser ? S.staffUser.full_name : 'وضع المتجر');
    const pending = (stats.pending_count || 0) + (stats.shipped_count || 0);
    const badge = document.getElementById('ordersNavBadge');
    badge.textContent = pending;
    badge.style.display = pending > 0 ? 'inline-block' : 'none';
    render();
  } catch (err) {
    toast(err.message || 'تعذر مزامنة البيانات', true);
  }
}

function setTab(tab) {
  S.tab = tab;
  localStorage.setItem('elg_mob_tab', tab);
  document.getElementById('topTitle').textContent = TITLES[tab] || 'EL GOLEA PRO';
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
  render();
}

function render() {
  const el = document.getElementById('mainView');
  if (S.tab === 'command') el.innerHTML = viewCommand();
  else if (S.tab === 'pos') el.innerHTML = viewPos();
  else if (S.tab === 'stock') el.innerHTML = viewStock();
  else if (S.tab === 'orders') el.innerHTML = viewOrders();
  else if (S.tab === 'tracking') el.innerHTML = viewTracking();
  else el.innerHTML = viewCustomers();
}

/* ==================== 1. COMMAND & PROFIT ==================== */
function viewCommand() {
  const d = S.dash || {};
  const p = S.period || {};
  const rev = S.range === 'today' ? (d.today_revenue || 0) : (p.total_revenue || 0);
  const profit = S.range === 'today' ? (d.net_profit_today || 0) : (p.net_profit || 0);
  const count = S.range === 'today' ? (d.pos_count || 0) : ((p.pos_count || 0) + (p.online_count || 0));
  const margin = rev > 0 ? Math.round((profit / rev) * 1000) / 10 : 0;
  const st = S.orderStats || {};
  const low = d.low_stock || [];
  const top = p.top_products || [];
  const maxQ = Math.max(1, ...top.map(x => x.qty || 1));

  return \`
    <div class="grid3 card-low" style="padding:4px;">
      \${[['today','اليوم'],['week','الأسبوع'],['month','الشهر']].map(([k,l])=>\`
        <button class="btn \${S.range===k?'btn-gold':''}" style="border:none;\${S.range!==k?'background:transparent;':''}" onclick="S.range='\${k}';loadAll()">\${l}</button>
      \`).join('')}
    </div>

    <section class="card stack">
      <div class="row">
        <span style="font-size:12px;color:var(--m-muted);font-weight:700;">صافي الربح المحقق</span>
        <span class="pill pill-ok tabular">هامش \${margin}%</span>
      </div>
      <div class="row" style="align-items:baseline;">
        <div class="tabular" style="font-size:28px;font-weight:900;color:\${profit>=0?'var(--m-primary)':'var(--m-error)'};">\${dzd(profit)}</div>
        <span style="font-size:12px;color:var(--m-muted);">\${count} فاتورة</span>
      </div>
      \${top.length ? \`
        <div class="bars-7">
          \${top.slice(0,7).map((item, idx) => {
            const h = Math.max(14, Math.round(((item.qty || 1) / maxQ) * 54));
            return \`<div class="bar-col" title="\${esc(item.name)}" style="height:\${h}px;background:\${idx===0?'var(--m-primary)':idx===1?'var(--m-primary-container)':'var(--m-surface-highest)'}"></div>\`;
          }).join('')}
        </div>
      \` : ''}
      <div class="grid2" style="padding-top:10px;border-top:1px solid var(--m-outline);font-size:12px;">
        <div><span style="color:var(--m-muted);display:block;font-size:11px;">إجمالي المبيعات</span><strong class="tabular">\${dzd(rev)}</strong></div>
        <div><span style="color:var(--m-muted);display:block;font-size:11px;">مصاريف اليوم</span><strong class="tabular">\${dzd(d.expenses_today || 0)}</strong></div>
      </div>
    </section>

    <section class="grid2" style="font-size:12px;">
      <button class="card-low stack" style="text-align:right;cursor:pointer;" onclick="setTab('tracking')">
        <span style="font-size:11px;color:var(--m-muted);">طلبيات 58 ولاية</span>
        <div class="row"><strong class="tabular" style="font-size:20px;">\${(st.pending_count||0)+(st.shipped_count||0)}</strong><span style="font-size:11px;color:var(--m-warning);font-weight:700;">تتبع الطرود ←</span></div>
      </button>
      <button class="card-low stack" style="text-align:right;cursor:pointer;" onclick="S.stockFilter='low';setTab('stock')">
        <span style="font-size:11px;color:var(--m-muted);">مقاسات حرجة</span>
        <div class="row"><strong class="tabular" style="font-size:20px;">\${low.length}</strong><span style="font-size:11px;color:var(--m-error);font-weight:700;">نقص مخزون</span></div>
      </button>
      <div class="card-low stack">
        <span style="font-size:11px;color:var(--m-muted);">تحصيل COD بالطريق</span>
        <strong class="tabular" style="font-size:15px;color:var(--m-primary);">\${dzd(st.shipped_cod_total || 0)}</strong>
      </div>
      <div class="card-low stack">
        <span style="font-size:11px;color:var(--m-muted);">ديون العملاء</span>
        <strong class="tabular" style="font-size:15px;">\${dzd(d.customer_credits || 0)}</strong>
      </div>
    </section>

    <section class="card stack">
      <div class="row"><strong style="font-size:14px;">تنبيهات المخزون الحرجة</strong><button class="btn btn-sm" onclick="S.stockFilter='low';setTab('stock')">عرض الجرد</button></div>
      <div class="divider-list">
        \${low.length ? low.slice(0,5).map(v => \`
          <div class="row" style="font-size:12px;">
            <div>
              <strong>\${esc(v.product_name)}</strong>
              <div style="font-size:11px;color:var(--m-muted);">\${esc(v.color)} • مقاس \${esc(v.size)} — متبقي <b style="color:var(--m-error);">\${v.stock_quantity}</b></div>
            </div>
            <button class="btn btn-gold btn-sm" onclick="adjStock(\${v.id}, 5)">+5 توريد</button>
          </div>
        \`).join('') : '<div style="font-size:12px;color:var(--m-success);">المخزون في مستوى آمن لجميع المقاسات</div>'}
      </div>
    </section>

    <div class="grid2">
      <button class="btn btn-gold" onclick="loadAll().then(()=>toast('تمت مزامنة البيانات لحظياً'))">مزامنة الخادم :4040</button>
      <button class="btn" onclick="openQrPairingModal()">مشاركة QR للموظفين</button>
    </div>
  \`;
}

/* ==================== 2. MOBILE POS & BARCODE ==================== */
function viewPos() {
  const q = S.posQuery.trim().toLowerCase();
  const cats = ['الكل', ...new Set(S.products.map(p => p.category).filter(Boolean))];
  const filtered = S.products.filter(p => {
    const catOk = S.posCat === 'الكل' || p.category === S.posCat;
    if (!catOk) return false;
    if (!q) return true;
    return (p.name||'').toLowerCase().includes(q) || (p.model_code||'').toLowerCase().includes(q) ||
      (p.variants||[]).some(v => (v.barcode||'').toLowerCase().includes(q) || (v.sku||'').toLowerCase().includes(q));
  });
  const subtotal = S.cart.reduce((s, c) => s + c.unit_price * c.qty, 0);
  const total = Math.max(0, subtotal - (Number(S.posDiscount) || 0));
  const count = S.cart.reduce((s, c) => s + c.qty, 0);
  const selCust = S.customers.find(c => c.id === S.posCustomerId);

  return \`
    <section class="card stack">
      <div class="row">
        <strong style="font-size:13px;">مسح الباركود بالكاميرا</strong>
        <button class="btn btn-gold btn-sm" onclick="openCameraBarcodeModal()">فتح الكاميرا</button>
      </div>
      <div style="display:flex;gap:8px;">
        <input id="posSearchInp" class="input" placeholder="امسح الباركود أو ابحث بالاسم أو الكود..." value="\${esc(S.posQuery)}" oninput="S.posQuery=this.value;renderPosFiltered()" onkeydown="if(event.key==='Enter')searchAndAddBarcode()" />
        <button class="btn btn-gold" onclick="searchAndAddBarcode()">إضافة</button>
      </div>
      <div class="hscroll">
        \${cats.map(c => \`<button class="chip \${S.posCat===c?'active':''}" onclick="S.posCat='\${esc(c)}';render()">\${esc(c)}</button>\`).join('')}
      </div>
      <div id="posQuickResults" class="stack" style="max-height:190px;overflow-y:auto;">
        \${renderPosProductListHtml(filtered)}
      </div>
    </section>

    <section class="card stack">
      <div class="row">
        <strong style="font-size:14px;">السلة (\${count} قطعة)</strong>
        <div style="display:flex;gap:6px;">
          \${S.heldCarts.length ? \`<button class="btn btn-sm" onclick="openHeldCartsModal()">المعلّقة (\${S.heldCarts.length})</button>\` : ''}
          \${S.cart.length ? \`<button class="btn btn-err btn-sm" onclick="S.cart=[];render()">إفراغ</button>\` : ''}
        </div>
      </div>
      <div class="divider-list">
        \${S.cart.length ? S.cart.map((c, idx) => \`
          <div class="row" style="font-size:12px;">
            <div>
              <strong>\${esc(c.product_name)}</strong>
              <div style="font-size:11px;color:var(--m-muted);">\${esc(c.color)} / \${esc(c.size)} • <span class="mono">\${esc(c.sku)}</span></div>
              <strong class="tabular" style="color:var(--m-primary);">\${dzd(c.unit_price * c.qty)}</strong>
            </div>
            <div style="display:flex;align-items:center;gap:4px;">
              <button class="btn btn-sm" onclick="posQty(\${idx}, 1)">+</button>
              <strong class="tabular" style="min-width:20px;text-align:center;">\${c.qty}</strong>
              <button class="btn btn-sm" onclick="posQty(\${idx}, -1)">-</button>
              <button class="btn btn-err btn-sm" onclick="S.cart.splice(\${idx},1);render()">×</button>
            </div>
          </div>
        \`).join('') : '<div style="text-align:center;font-size:12px;color:var(--m-muted);padding:12px;">أضف قطعاً من القائمة أو بالباركود للبدء</div>'}
      </div>
    </section>

    <section class="card stack">
      <div class="grid3">
        \${[['cash','نقداً'],['edahabia','بطاقة ذهبية'],['cib','CIB'],['credit','آجل (دين)']].slice(0,3).map(([k,l])=>\`
          <button class="btn \${S.payMethod===k?'btn-gold':''}" onclick="S.payMethod='\${k}';render()">\${l}</button>
        \`).join('')}
      </div>
      <div class="grid2">
        <button class="btn \${S.payMethod==='credit'?'btn-gold':''}" onclick="S.payMethod='credit';render()">بيع آجل (على الحساب)</button>
        <button class="btn" onclick="openCustomerPickerForPos()">\${selCust ? 'الزبون: ' + esc(selCust.name) : 'ربط زبون (اختياري)'}</button>
      </div>
      <div class="row" style="font-size:12px;">
        <span style="color:var(--m-muted);">تخفيض (د.ج):</span>
        <input type="number" min="0" class="input" style="max-width:130px;padding:7px 10px;" value="\${S.posDiscount}" onchange="S.posDiscount=Math.max(0, Number(this.value)||0);render()" />
      </div>
      <div class="row" style="padding-top:8px;border-top:1px solid var(--m-outline);">
        <span style="font-size:13px;color:var(--m-muted);font-weight:700;">الإجمالي المستحق</span>
        <strong class="tabular" style="font-size:22px;font-weight:900;color:var(--m-primary);">\${dzd(total)}</strong>
      </div>
      <div class="grid2">
        <button class="btn btn-gold" onclick="submitMobileSale(false)">تأكيد البيع</button>
        <button class="btn" onclick="holdCurrentCart()">تعليق للكاشير PC</button>
      </div>
      <button class="btn" onclick="submitMobileSale(true)">تأكيد البيع + طباعة الوصل 80mm</button>
    </section>
  \`;
}

function renderPosProductListHtml(list) {
  return list.slice(0, 12).map(p => {
    const img = p.image_path ? \`<img src="/media/\${encodeURIComponent(p.image_path)}" class="thumb-white" />\` : '';
    const activeVars = (p.variants || []).filter(v => v.stock_quantity > 0);
    return \`
      <div class="card-low row" style="padding:8px 10px;">
        <div style="display:flex;align-items:center;gap:8px;min-width:0;">
          \${img}
          <div style="min-width:0;">
            <div style="font-size:12px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">\${esc(p.name)}</div>
            <div style="font-size:11px;color:var(--m-primary);font-weight:800;" class="tabular">\${dzd(p.retail_price)} • متوفر: \${p.total_stock || 0}</div>
          </div>
        </div>
        <button class="btn btn-gold btn-sm" onclick="openVariantPicker(\${p.id})" \${activeVars.length ? '' : 'disabled'}>اختيار مقاس</button>
      </div>
    \`;
  }).join('') || '<div style="text-align:center;font-size:12px;color:var(--m-muted);padding:10px;">لا توجد نتائج مطابقة</div>';
}

function renderPosFiltered() {
  const q = S.posQuery.trim().toLowerCase();
  const list = S.products.filter(p => {
    const catOk = S.posCat === 'الكل' || p.category === S.posCat;
    if (!catOk) return false;
    if (!q) return true;
    return (p.name||'').toLowerCase().includes(q) || (p.model_code||'').toLowerCase().includes(q) ||
      (p.variants||[]).some(v => (v.barcode||'').toLowerCase().includes(q) || (v.sku||'').toLowerCase().includes(q));
  });
  const el = document.getElementById('posQuickResults');
  if (el) el.innerHTML = renderPosProductListHtml(list);
}

async function searchAndAddBarcode() {
  const code = S.posQuery.trim();
  if (!code) return;
  try {
    const v = await api('/api/variants/barcode/' + encodeURIComponent(code));
    addVariantToCart(v);
    S.posQuery = '';
    render();
  } catch {
    toast('لم يتم العثور على باركود مطابق — اختر من القائمة', true);
  }
}

function addVariantToCart(v) {
  if ((v.stock_quantity || 0) <= 0) {
    toast('المقاس غير متوفر في المخزون', true);
    return;
  }
  const ex = S.cart.find(c => c.variant_id === v.id);
  if (ex) {
    if (ex.qty >= v.stock_quantity) { toast('تم بلوغ الحد الأقصى المتاح', true); return; }
    ex.qty += 1;
  } else {
    S.cart.unshift({
      variant_id: v.id,
      product_name: v.product_name,
      size: v.size,
      color: v.color,
      sku: v.sku,
      unit_price: v.retail_price,
      max_stock: v.stock_quantity,
      qty: 1
    });
  }
  toast('أُضيف ' + v.product_name + ' (' + v.size + ')');
  render();
}

function posQty(idx, delta) {
  const item = S.cart[idx];
  if (!item) return;
  const next = item.qty + delta;
  if (next <= 0) S.cart.splice(idx, 1);
  else if (item.max_stock && next > item.max_stock) { toast('الكمية تتجاوز المتوفر', true); return; }
  else item.qty = next;
  render();
}

async function submitMobileSale(printOnPc) {
  if (!S.cart.length) { toast('السلة فارغة', true); return; }
  if (S.payMethod === 'credit' && !S.posCustomerId) {
    toast('يرجى ربط زبون عند البيع بالآجل', true);
    openCustomerPickerForPos();
    return;
  }
  const subtotal = S.cart.reduce((s, c) => s + c.unit_price * c.qty, 0);
  const total = Math.max(0, subtotal - (Number(S.posDiscount) || 0));
  try {
    const res = await api('/api/sales', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customer_id: S.posCustomerId,
        cashier_id: S.staffUser ? S.staffUser.id : 1,
        items: S.cart.map(c => ({ variant_id: c.variant_id, quantity: c.qty, unit_price: c.unit_price })),
        discount_amount: Number(S.posDiscount) || 0,
        amount_paid: S.payMethod === 'credit' ? 0 : total,
        payment_method: S.payMethod,
        print_receipt: printOnPc
      })
    });
    S.cart = [];
    S.posDiscount = 0;
    toast('تم تسجيل الفاتورة ' + res.sale_number + (printOnPc ? ' وإرسالها للطابعة' : ''));
    await loadAll();
    openReceiptPreviewModal(res.id);
  } catch (err) {
    toast(err.message, true);
  }
}

async function holdCurrentCart() {
  if (!S.cart.length) { toast('السلة فارغة', true); return; }
  try {
    await api('/api/sales/hold', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        label: 'معلقة من الهاتف (' + (S.staffUser ? S.staffUser.full_name : 'موظف') + ')',
        items: S.cart,
        customer_id: S.posCustomerId,
        discount_amount: S.posDiscount
      })
    });
    S.cart = [];
    S.posDiscount = 0;
    toast('تم تعليق الفاتورة ومزامنتها مع الشبكة');
    await loadAll();
  } catch (err) { toast(err.message, true); }
}

/* ==================== 3. STOCK & STUDIO ==================== */
function viewStock() {
  const studioProd = S.products.find(p => p.id === S.studioProductId) || S.products[0];
  const q = S.stockQuery.trim().toLowerCase();
  const list = S.products.filter(p => {
    if (S.stockFilter === 'low' && !(p.variants || []).some(v => v.stock_quantity <= (v.reorder_level || 2))) return false;
    if (!q) return true;
    return (p.name||'').toLowerCase().includes(q) || (p.model_code||'').toLowerCase().includes(q) || (p.category||'').toLowerCase().includes(q);
  });

  const stageImg = S.studioPreviewWhite
    ? (S.studioShowWhite ? S.studioPreviewWhite : S.studioPreviewRaw)
    : (studioProd && studioProd.image_path ? '/media/' + encodeURIComponent(studioProd.image_path) : '');

  return \`
    <section class="card stack">
      <div class="row">
        <strong style="font-size:14px;">استوديو الخلفية البيضاء</strong>
        <span class="mono" style="font-size:11px;color:var(--m-success);">Studio #FFFFFF</span>
      </div>
      <select class="select" onchange="S.studioProductId=Number(this.value);S.studioPreviewWhite='';render()">
        \${S.products.map(p => \`<option value="\${p.id}" \${studioProd && studioProd.id===p.id?'selected':''}>\${esc(p.name)} (\${esc(p.model_code)})</option>\`).join('')}
      </select>
      <div class="stage-white" style="\${!S.studioShowWhite && S.studioPreviewRaw ? 'background:#475569;color:#fff;' : ''}">
        \${stageImg ? \`<img src="\${stageImg}" style="width:150px;height:150px;object-fit:contain;border-radius:10px;" />\` : '<div style="padding:36px;color:#64748b;font-size:12px;">لا توجد صورة مرفقة لهذا الموديل بعد</div>'}
        <div class="row" style="width:100%;font-size:11px;border-top:1px solid #e2e8f0;padding-top:6px;">
          <span>\${studioProd ? esc(studioProd.name) : '—'}</span>
          <span class="mono">800×800 #FFFFFF</span>
        </div>
      </div>
      <div class="grid2">
        <label class="btn btn-gold" style="cursor:pointer;">
          <span>تصوير / اختيار صورة</span>
          <input type="file" accept="image/*" capture="environment" style="display:none;" onchange="handleStudioCapture(this)" />
        </label>
        \${S.studioPreviewWhite ? \`<button class="btn" onclick="uploadStudioPhoto()">حفظ وإرسال للكمبيوتر</button>\` : \`<button class="btn" onclick="openAddProductFromTemplatesModal()">+ سلعة من الدليل</button>\`}
      </div>
      \${S.studioPreviewWhite ? \`
        <button class="btn btn-sm" onclick="S.studioShowWhite=!S.studioShowWhite;render()">\${S.studioShowWhite ? 'معاينة الصورة الخام' : 'معاينة الخلفية البيضاء #FFFFFF'}</button>
      \` : ''}
    </section>

    <section class="stack">
      <div class="row">
        <input class="input" style="flex:1;" placeholder="ابحث في الجرد بالاسم أو الكود..." value="\${esc(S.stockQuery)}" oninput="S.stockQuery=this.value;renderStockList()" />
      </div>
      <div class="hscroll">
        <button class="chip \${S.stockFilter==='all'?'active':''}" onclick="S.stockFilter='all';render()">كل الموديلات (\${S.products.length})</button>
        <button class="chip \${S.stockFilter==='low'?'active':''}" onclick="S.stockFilter='low';render()">نقص وحرج فقط</button>
        <button class="chip \${S.stockFilter==='templates'?'active':''}" onclick="S.stockFilter='templates';render()">دليل الأنواع والصور (\${S.templates.length})</button>
      </div>
      <div id="stockListBox" class="stack">
        \${S.stockFilter === 'templates' ? renderTemplatesCardsHtml() : renderStockCardsHtml(list)}
      </div>
    </section>
  \`;
}

function renderStockCardsHtml(list) {
  return \`<div class="card divider-list">
    \${list.map(p => \`
      <div class="stack">
        <div class="row">
          <div style="display:flex;align-items:center;gap:10px;">
            \${p.image_path ? \`<img src="/media/\${encodeURIComponent(p.image_path)}" class="thumb-white" />\` : ''}
            <div>
              <strong style="font-size:13px;">\${esc(p.name)}</strong>
              <div style="font-size:11px;color:var(--m-muted);">\${esc(p.category)} • <span class="mono">\${esc(p.model_code)}</span> • <b style="color:var(--m-primary);">\${dzd(p.retail_price)}</b></div>
            </div>
          </div>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:6px;">
          \${(p.variants || []).map(v => {
            const cls = v.stock_quantity === 0 ? 'pill-err' : v.stock_quantity <= (v.reorder_level || 2) ? 'pill-warn' : '';
            return \`<div class="pill \${cls}" style="\${!cls?'background:var(--m-surface-high);color:var(--m-text);':''}padding:4px 8px;">
              <span class="mono">\${esc(v.color)} \${esc(v.size)}: <b>\${v.stock_quantity}</b></span>
              <button class="btn btn-sm" style="padding:1px 6px;" onclick="adjStock(\${v.id}, 1)">+</button>
              <button class="btn btn-sm" style="padding:1px 6px;" onclick="adjStock(\${v.id}, -1)">-</button>
            </div>\`;
          }).join('')}
        </div>
      </div>
    \`).join('') || '<div style="text-align:center;font-size:12px;color:var(--m-muted);">لا توجد موديلات مطابقة</div>'}
  </div>\`;
}

function renderTemplatesCardsHtml() {
  return \`<div class="grid2">
    \${S.templates.map(t => \`
      <div class="card-low stack" style="font-size:12px;">
        <div class="stage-white" style="padding:8px;">
          \${t.image_path ? \`<img src="/media/\${encodeURIComponent(t.image_path)}" style="width:72px;height:72px;object-fit:contain;" />\` : '<span style="color:#64748b;">—</span>'}
        </div>
        <strong>\${esc(t.name)}</strong>
        <span style="font-size:10px;color:var(--m-muted);">\${esc(t.category)} • \${esc(t.default_sizes)}</span>
        <button class="btn btn-gold btn-sm" onclick="openNewProductModalWithTemplate(\${t.id})">+ إضافة بهذا النوع</button>
      </div>
    \`).join('')}
  </div>\`;
}

function renderStockList() {
  if (S.stockFilter === 'templates') return;
  const q = S.stockQuery.trim().toLowerCase();
  const list = S.products.filter(p => {
    if (S.stockFilter === 'low' && !(p.variants || []).some(v => v.stock_quantity <= (v.reorder_level || 2))) return false;
    if (!q) return true;
    return (p.name||'').toLowerCase().includes(q) || (p.model_code||'').toLowerCase().includes(q) || (p.category||'').toLowerCase().includes(q);
  });
  const el = document.getElementById('stockListBox');
  if (el) el.innerHTML = renderStockCardsHtml(list);
}

async function adjStock(variantId, delta) {
  try {
    await api('/api/stock/adjust', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ variant_id: variantId, delta, user_id: S.staffUser ? S.staffUser.id : 1 })
    });
    toast(delta > 0 ? 'تمت إضافة ' + delta + ' قطعة للمخزون' : 'تم خصم قطعة من المخزون');
    await loadAll();
  } catch (err) { toast(err.message, true); }
}

/* ==================== 4. 58 WILAYA ORDERS ==================== */
function orderLabel(s) {
  return { new:'جديد', preparing:'قيد التحضير', shipped:'تم الشحن', delivered:'تم التسليم', returned:'مرتجع', canceled:'ملغى' }[s] || s;
}
function viewOrders() {
  const filters = [['all','الكل'],['new','جديد'],['preparing','تحضير'],['shipped','شحن'],['delivered','مسلّم'],['returned','مرتجع']];
  const rows = S.orders.filter(o => S.orderFilter === 'all' || o.status === S.orderFilter);

  return \`
    <div class="row">
      <strong style="font-size:14px;">إدارة طلبيات 58 ولاية</strong>
      <button class="btn btn-gold btn-sm" onclick="openNewOrderModal()">+ طلبية جديدة</button>
    </div>
    <div class="hscroll">
      \${filters.map(([k,l])=>\`<button class="chip \${S.orderFilter===k?'active':''}" onclick="S.orderFilter='\${k}';render()">\${l}</button>\`).join('')}
    </div>
    <div class="stack">
      \${rows.map(o => \`
        <div class="card stack" style="font-size:12px;">
          <div class="row">
            <strong class="mono">\${esc(o.order_number)}</strong>
            <span class="pill \${o.status==='delivered'?'pill-ok':o.status==='returned'||o.status==='canceled'?'pill-err':'pill-warn'}">\${orderLabel(o.status)}</span>
          </div>
          <div>\${esc(o.customer_name)} • \${esc(o.wilaya)} (\${esc(o.commune)})</div>
          <div class="row" style="font-size:11px;color:var(--m-muted);">
            <span>\${esc(o.delivery_company)} (\${o.delivery_type==='desk'?'مكتب':'منزل'})\${o.tracking_code ? ' • ' + esc(o.tracking_code) : ''}</span>
            <strong class="tabular" style="color:var(--m-primary);font-size:13px;">\${dzd(o.total_amount)}</strong>
          </div>
          <div class="grid2">
            <button class="btn btn-gold btn-sm" onclick="S.selectedOrderId=\${o.id};setTab('tracking')">تتبع الطرد</button>
            <button class="btn btn-sm" onclick="openBordereauModal(\${o.id})">بوردورو A5</button>
          </div>
        </div>
      \`).join('') || '<div class="card" style="text-align:center;color:var(--m-muted);font-size:12px;">لا توجد طلبيات في هذه الحالة</div>'}
    </div>
  \`;
}

/* ==================== 5. DEDICATED PARCEL TRACKING PAGE ==================== */
function trackingStepIndex(status, hasTracking) {
  if (status === 'new') return 1;
  if (status === 'preparing') return 2;
  if (status === 'shipped') return hasTracking ? 4 : 3;
  if (status === 'delivered') return 5;
  if (status === 'returned') return 3;
  return 1;
}

function viewTracking() {
  const st = S.orderStats || {};
  const q = S.trackQuery.trim().toLowerCase();
  const parcels = S.orders.filter(o => {
    if (o.status === 'canceled') return false;
    if (S.trackCompanyFilter !== 'all' && (o.delivery_company || '') !== S.trackCompanyFilter) return false;
    if (!q) return true;
    return (o.tracking_code || '').toLowerCase().includes(q)
      || (o.order_number || '').toLowerCase().includes(q)
      || (o.customer_phone || '').toLowerCase().includes(q)
      || (o.customer_name || '').toLowerCase().includes(q)
      || (o.wilaya || '').toLowerCase().includes(q);
  });
  const active = parcels.find(o => o.id === S.selectedOrderId) || parcels[0] || S.orders[0];
  const companies = ['all', ...new Set(S.orders.map(o => o.delivery_company).filter(Boolean))];

  if (!active) {
    return \`<div class="card" style="text-align:center;color:var(--m-muted);font-size:13px;">لا توجد طرود مسجلة بعد — أضف طلبية من تبويب الطلبيات</div>\`;
  }

  const step = trackingStepIndex(active.status, Boolean(active.tracking_code));
  const timeline = [
    { t: 'تسجيل الطلبية وحجز المخزون', loc: 'المرسل: المتجر • ' + esc(active.order_number), time: (active.created_at||'').slice(0,16).replace('T',' ') },
    { t: 'التحضير والتغليف وإصدار A5', loc: 'تجهيز القطع (' + ((active.items||[]).length) + ' أصناف)', time: active.status==='new'?'في الانتظار':'مكتمل' },
    { t: 'الإيداع لدى شركة التوصيل', loc: esc(active.delivery_company || 'Yalidine') + (active.tracking_code ? ' • ' + esc(active.tracking_code) : ' (بانتظار كود التتبع)'), time: step>=3?'تم المسح':'قيد الانتظار' },
    { t: 'خارج للتوصيل للزبون (COD)', loc: esc(active.wilaya) + ' — ' + esc(active.commune) + ' (' + (active.delivery_type==='desk'?'مكتب Stop Desk':'للمنزل') + ')', time: step>=4?'بالمسار':'—' },
    { t: 'تم التسليم وتحصيل المبلغ', loc: 'المبلغ المحصّل: ' + dzd(active.total_amount), time: active.status==='delivered' ? (active.updated_at||'').slice(0,16).replace('T',' ') : 'بانتظار الإقفال' }
  ];

  return \`
    <div style="display:flex;gap:8px;">
      <input class="input" placeholder="ابحث بكود التتبع YAL / ZR أو الهاتف أو الولاية..." value="\${esc(S.trackQuery)}" oninput="S.trackQuery=this.value;render()" />
      <button class="btn btn-gold" onclick="openParcelScanner()">مسح</button>
    </div>

    <div class="grid3" style="font-size:11px;">
      <div class="card-low" style="text-align:center;padding:9px;">
        <div style="color:var(--m-muted);">بالطريق (شحن)</div>
        <strong class="tabular" style="font-size:15px;color:var(--m-info);">\${st.shipped_count || 0} طرود</strong>
      </div>
      <div class="card-low" style="text-align:center;padding:9px;">
        <div style="color:var(--m-muted);">COD عند الموزع</div>
        <strong class="tabular" style="font-size:13px;color:var(--m-primary);">\${dzd(st.shipped_cod_total || 0)}</strong>
      </div>
      <div class="card-low" style="text-align:center;padding:9px;">
        <div style="color:var(--m-muted);">نسبة المرتجع</div>
        <strong class="tabular" style="font-size:15px;color:var(--m-error);">\${st.return_rate || 0}%</strong>
      </div>
    </div>

    <div class="hscroll">
      \${companies.map(c => \`<button class="chip \${S.trackCompanyFilter===c?'active':''}" onclick="S.trackCompanyFilter='\${esc(c)}';render()">\${c==='all'?'كل الشركات':esc(c)}</button>\`).join('')}
    </div>

    <div class="hscroll">
      \${parcels.slice(0, 15).map(o => \`
        <button class="chip mono \${active.id===o.id?'active':''}" onclick="S.selectedOrderId=\${o.id};render()">
          \${esc(o.tracking_code || o.order_number)}
        </button>
      \`).join('')}
    </div>

    <section class="card stack" style="font-size:12px;">
      <div class="row">
        <div>
          <div class="mono" style="font-size:15px;font-weight:900;color:var(--m-primary);">\${esc(active.tracking_code || active.order_number)}</div>
          <div style="font-size:11px;color:var(--m-muted);">\${esc(active.delivery_company)} • \${esc(active.wilaya)} (\${esc(active.commune)})</div>
        </div>
        <span class="pill \${active.status==='delivered'?'pill-ok':active.status==='returned'?'pill-err':'pill-warn'}">\${orderLabel(active.status)}</span>
      </div>

      <div class="card-low grid2" style="font-size:11px;">
        <div><span style="color:var(--m-muted);">الزبون:</span> <strong>\${esc(active.customer_name)}</strong></div>
        <div><span style="color:var(--m-muted);">الهاتف:</span> <strong class="mono">\${esc(active.customer_phone)}</strong></div>
        <div><span style="color:var(--m-muted);">التحصيل COD:</span> <strong class="tabular" style="color:var(--m-primary);">\${dzd(active.total_amount)}</strong></div>
        <div><span style="color:var(--m-muted);">الشحن على:</span> <strong>\${active.shipping_paid_by==='store'?'المتجر':'الزبون (+'+dzd(active.shipping_fee)+')'}</strong></div>
      </div>

      <!-- Update Tracking Code & Courier Inline -->
      <div style="display:flex;gap:6px;">
        <input id="trackCodeInput" class="input mono" style="font-size:12px;" placeholder="أدخل كود التتبع YAL / ZR..." value="\${esc(active.tracking_code || '')}" />
        <select id="trackCompanyInput" class="select" style="max-width:125px;font-size:12px;">
          \${['Yalidine','ZR Express','Maystro','Procolis','توصيل مباشر'].map(c => \`<option value="\${c}" \${active.delivery_company===c?'selected':''}>\${c}</option>\`).join('')}
        </select>
        <button class="btn btn-gold btn-sm" onclick="saveTrackingInfo(\${active.id})">حفظ</button>
      </div>

      <!-- 5-Stage Milestone Timeline -->
      <div class="stack" style="padding-top:4px;">
        \${timeline.map((m, idx) => {
          const n = idx + 1;
          const done = n <= step;
          return \`
            <div style="display:flex;align-items:flex-start;gap:10px;">
              <div class="timeline-dot" style="background:\${done?'var(--m-primary)':'var(--m-surface-highest)'};color:\${done?'var(--m-on-primary)':'var(--m-muted)'};">\${done?'✓':n}</div>
              <div style="flex:1;padding-bottom:8px;\${idx<timeline.length-1?'border-bottom:1px solid var(--m-outline);':''}">
                <div class="row">
                  <strong style="\${done?'':'opacity:0.5;'}">\${m.t}</strong>
                  <span class="mono" style="font-size:10px;color:var(--m-muted);">\${esc(m.time)}</span>
                </div>
                <div style="font-size:11px;color:var(--m-muted);">\${m.loc}</div>
              </div>
            </div>
          \`;
        }).join('')}
      </div>

      <div class="grid2">
        \${active.status === 'new' ? \`<button class="btn btn-gold" onclick="setOrderStatus(\${active.id}, 'preparing')">بدء التحضير</button>\` :
          active.status === 'preparing' ? \`<button class="btn btn-gold" onclick="setOrderStatus(\${active.id}, 'shipped')">تأكيد الشحن</button>\` :
          active.status === 'shipped' ? \`<button class="btn btn-gold" onclick="setOrderStatus(\${active.id}, 'delivered')">تم التسليم (تحصيل)</button>\` :
          \`<button class="btn btn-gold" onclick="openBordereauModal(\${active.id})">عرض بوردورو A5</button>\`}
        <a class="btn" href="tel:\${esc(active.customer_phone)}">اتصال بالزبون</a>
      </div>
      <div class="grid2">
        <button class="btn" onclick="openBordereauModal(\${active.id})">طباعة بوردورو A5</button>
        \${active.status !== 'returned' ? \`<button class="btn btn-err" onclick="setOrderStatus(\${active.id}, 'returned')">تسجيل كمرتجع وإرجاع المخزون</button>\` : \`<button class="btn" onclick="setOrderStatus(\${active.id}, 'preparing')">إعادة إرسال الطرد</button>\`}
      </div>
    </section>
  \`;
}

async function saveTrackingInfo(orderId) {
  const code = document.getElementById('trackCodeInput')?.value || '';
  const comp = document.getElementById('trackCompanyInput')?.value || '';
  try {
    await api('/api/orders/tracking', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ order_id: orderId, tracking_code: code, delivery_company: comp })
    });
    toast('تم حفظ كود التتبع وشركة التوصيل');
    await loadAll();
  } catch (err) { toast(err.message, true); }
}

async function setOrderStatus(orderId, status) {
  try {
    await api('/api/orders/status', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ order_id: orderId, status, user_id: S.staffUser ? S.staffUser.id : 1 })
    });
    toast('تم تحديث حالة الطرد إلى: ' + orderLabel(status));
    await loadAll();
  } catch (err) { toast(err.message, true); }
}

/* ==================== 6. CUSTOMERS, DEBTS & STAFF LINK ==================== */
function viewCustomers() {
  const boot = S.bootstrap || {};
  const q = S.custQuery.trim().toLowerCase();
  const list = S.customers.filter(c => !q || (c.name||'').toLowerCase().includes(q) || (c.phone||'').includes(q));
  const lic = boot.license || {};

  return \`
    <section class="card stack" style="font-size:12px;">
      <div class="row">
        <strong>الربط والتشغيل على شبكة المحل</strong>
        <span class="pill \${lic.isLicensed?'pill-ok':'pill-warn'}">\${lic.isLicensed ? 'PRO مفعلة' : 'تجريبية ' + (lic.trialDaysLeft ?? 7) + 'ي'}</span>
      </div>
      <div class="card-low row">
        <div>
          <div style="font-weight:800;">الحساب الحالي: \${esc(S.staffUser ? S.staffUser.full_name : 'افتراضي (النظام)')}</div>
          <div class="mono" style="font-size:10px;color:var(--m-muted);">\${esc(boot.lan_url || '')} • \${esc(lic.installationId || '')}</div>
        </div>
        <button class="btn btn-gold btn-sm" onclick="openStaffLoginModal()">تبديل الموظف</button>
      </div>
    </section>

    <div style="display:flex;gap:8px;">
      <input class="input" placeholder="ابحث عن عميل بالاسم أو الهاتف..." value="\${esc(S.custQuery)}" oninput="S.custQuery=this.value;render()" />
      <button class="btn btn-gold" onclick="openNewCustomerModal()">+ عميل</button>
    </div>

    <div class="card divider-list">
      \${list.map(c => \`
        <div class="row" style="font-size:12px;">
          <div>
            <strong>\${esc(c.name)}</strong> <span style="font-size:10px;color:var(--m-muted);">(\${c.customer_type==='wholesale'?'جملة':'تجزئة'})</span>
            <div style="font-size:11px;color:var(--m-muted);">\${esc(c.phone || 'بدون هاتف')} • \${c.loyalty_points || 0} نقطة</div>
          </div>
          <div style="text-align:left;">
            <div class="tabular" style="font-weight:800;color:\${(c.total_credit||0)>0?'var(--m-error)':'var(--m-success)'};">
              \${(c.total_credit||0) > 0 ? dzd(c.total_credit) + ' دين' : 'خالص'}
            </div>
            \${(c.total_credit||0) > 0 ? \`<button class="btn btn-gold btn-sm" style="margin-top:4px;" onclick="openDebtPayModal(\${c.id})">تحصيل دفعة</button>\` : ''}
          </div>
        </div>
      \`).join('') || '<div style="text-align:center;color:var(--m-muted);font-size:12px;">لا يوجد عملاء</div>'}
    </div>
  \`;
}

/* ==================== MODALS & STUDIO CAMERA ==================== */
function openModal(html) {
  document.getElementById('modalSheet').innerHTML = html;
  document.getElementById('modalBg').classList.add('open');
}
function closeModal() {
  if (window._scanStream) { window._scanStream.getTracks().forEach(t => t.stop()); window._scanStream = null; }
  document.getElementById('modalBg').classList.remove('open');
}

function openVariantPicker(productId) {
  const p = S.products.find(x => x.id === productId);
  if (!p) return;
  openModal(\`
    <div class="row"><strong>\${esc(p.name)}</strong><button class="btn btn-sm" onclick="closeModal()">إغلاق</button></div>
    <div style="font-size:12px;color:var(--m-muted);">اختر المقاس واللون لإضافته إلى السلة (\${dzd(p.retail_price)}):</div>
    <div class="stack">
      \${(p.variants || []).map(v => \`
        <button class="btn \${v.stock_quantity>0?'btn-gold':''} row" style="width:100%;justify-content:space-between;" \${v.stock_quantity<=0?'disabled':''}
          onclick='addVariantToCart(\${JSON.stringify({id:v.id,product_name:p.name,size:v.size,color:v.color,sku:v.sku,retail_price:p.retail_price,stock_quantity:v.stock_quantity})});closeModal()'>
          <span>\${esc(v.color)} — مقاس <b>\${esc(v.size)}</b></span>
          <span class="mono">متوفر: \${v.stock_quantity}</span>
        </button>
      \`).join('')}
    </div>
  \`);
}

function openCustomerPickerForPos() {
  openModal(\`
    <div class="row"><strong>اختر العميل للفاتورة</strong><button class="btn btn-sm" onclick="closeModal()">إغلاق</button></div>
    <button class="btn" onclick="S.posCustomerId=null;closeModal();render()">بدون عميل (بيع عابر)</button>
    <div class="stack">
      \${S.customers.map(c => \`
        <button class="btn \${S.posCustomerId===c.id?'btn-gold':''} row" style="width:100%;justify-content:space-between;" onclick="S.posCustomerId=\${c.id};closeModal();render()">
          <span>\${esc(c.name)} (\${esc(c.phone || '—')})</span>
          <span class="tabular">\${(c.total_credit||0)>0 ? dzd(c.total_credit) : 'خالص'}</span>
        </button>
      \`).join('')}
    </div>
  \`);
}

function openHeldCartsModal() {
  openModal(\`
    <div class="row"><strong>الفواتير المعلّقة</strong><button class="btn btn-sm" onclick="closeModal()">إغلاق</button></div>
    <div class="stack">
      \${S.heldCarts.map(h => \`
        <div class="card-low row" style="font-size:12px;">
          <div><strong>\${esc(h.label)}</strong><div style="font-size:11px;color:var(--m-muted);">\${(h.items||[]).length} أصناف</div></div>
          <div style="display:flex;gap:6px;">
            <button class="btn btn-gold btn-sm" onclick="restoreHeldCart('\${esc(h.id)}')">استرجاع</button>
            <button class="btn btn-err btn-sm" onclick="deleteHeldCart('\${esc(h.id)}')">حذف</button>
          </div>
        </div>
      \`).join('') || '<div style="color:var(--m-muted);font-size:12px;">لا توجد فواتير معلقة</div>'}
    </div>
  \`);
}
async function restoreHeldCart(id) {
  const found = S.heldCarts.find(x => x.id === id);
  if (!found) return;
  S.cart = found.items || [];
  S.posCustomerId = found.customer_id || null;
  S.posDiscount = found.discount_amount || 0;
  await api('/api/sales/held/' + encodeURIComponent(id), { method: 'DELETE' });
  closeModal();
  toast('تم استرجاع السلة');
  await loadAll();
}
async function deleteHeldCart(id) {
  await api('/api/sales/held/' + encodeURIComponent(id), { method: 'DELETE' });
  await loadAll();
  openHeldCartsModal();
}

async function openReceiptPreviewModal(saleId) {
  const html = await api('/api/sales/' + saleId + '/receipt');
  openModal(\`
    <div class="row"><strong>معاينة الوصل الحراري</strong><button class="btn btn-sm" onclick="closeModal()">إغلاق</button></div>
    <iframe id="printFrame" style="width:100%;height:340px;background:#fff;border-radius:12px;border:1px solid var(--m-outline);" srcdoc="\${esc(html.html)}"></iframe>
    <div class="grid2">
      <button class="btn btn-gold" onclick="document.getElementById('printFrame').contentWindow.print()">طباعة من الهاتف</button>
      <button class="btn" onclick="api('/api/sales/\${saleId}/print',{method:'POST'}).then(()=>toast('أُرسل لطابعة الكاشير PC'))">طباعة على الكاشير PC</button>
    </div>
  \`);
}

async function openBordereauModal(orderId) {
  const html = await api('/api/orders/' + orderId + '/bordereau');
  openModal(\`
    <div class="row"><strong>بوردورو الشحن VIP A5</strong><button class="btn btn-sm" onclick="closeModal()">إغلاق</button></div>
    <iframe id="bordFrame" style="width:100%;height:360px;background:#fff;border-radius:12px;border:1px solid var(--m-outline);" srcdoc="\${esc(html.html)}"></iframe>
    <div class="grid2">
      <button class="btn btn-gold" onclick="document.getElementById('bordFrame').contentWindow.print()">طباعة / PDF</button>
      <button class="btn" onclick="api('/api/orders/\${orderId}/print',{method:'POST'}).then(()=>toast('أُرسل البوردورو لطابعة الكاشير PC'))">طباعة على PC</button>
    </div>
  \`);
}

async function openCameraBarcodeModal() {
  openModal(\`
    <div class="row"><strong>ماسح الباركود بالكاميرا</strong><button class="btn btn-sm" onclick="closeModal()">إغلاق</button></div>
    <video id="scanVideo" autoplay playsinline style="width:100%;height:220px;background:#000;border-radius:14px;object-fit:cover;"></video>
    <div id="scanCamMsg" style="font-size:11px;color:var(--m-muted);text-align:center;">وجّه الكاميرا نحو باركود القطعة...</div>
  \`);
  try {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('الكاميرا عبر المتصفح تتطلب HTTPS أو تفعيل الصلاحية — استخدم البحث اليدوي');
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
    window._scanStream = stream;
    const vid = document.getElementById('scanVideo');
    if (vid) vid.srcObject = stream;
    if ('BarcodeDetector' in window) {
      const det = new window.BarcodeDetector({ formats: ['ean_13','code_128','qr_code','ean_8'] });
      const tick = async () => {
        if (!window._scanStream || !vid) return;
        try {
          const codes = await det.detect(vid);
          if (codes && codes.length) {
            const val = codes[0].rawValue;
            closeModal();
            S.posQuery = val;
            await searchAndAddBarcode();
            return;
          }
        } catch {}
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    } else {
      document.getElementById('scanCamMsg').textContent = 'المتصفح لا يدعم BarcodeDetector التلقائي — أدخل الرمز في حقل البحث بالأسفل';
    }
  } catch (err) {
    const msg = document.getElementById('scanCamMsg');
    if (msg) msg.textContent = err.message;
  }
}

function openParcelScanner() {
  openModal(\`
    <div class="row"><strong>مسح كود تتبع البوليصة</strong><button class="btn btn-sm" onclick="closeModal()">إغلاق</button></div>
    <input id="quickTrackSearch" class="input mono" placeholder="اكتب أو الصق كود التتبع..." oninput="S.trackQuery=this.value" />
    <button class="btn btn-gold" onclick="closeModal();render()">تطبيق البحث</button>
  \`);
}

function applyMobileWhiteStudio(srcCanvas) {
  const w = srcCanvas.width, h = srcCanvas.height;
  const ctx = srcCanvas.getContext('2d', { willReadFrequently: true });
  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;
  const refR = d[0], refG = d[1], refB = d[2];
  const visited = new Uint8Array(w * h);
  const bg = new Uint8Array(w * h);
  const q = [];
  const check = (x, y) => {
    if (x < 0 || x >= w || y < 0 || y >= h) return;
    const p = y * w + x;
    if (visited[p]) return;
    const i = p * 4;
    const dist = Math.hypot((d[i] - refR) * 0.55, (d[i + 1] - refG) * 0.77, (d[i + 2] - refB) * 0.33);
    if (dist <= 36) { visited[p] = 1; bg[p] = 1; q.push(p); }
  };
  for (let x = 0; x < w; x++) { check(x, 0); check(x, h - 1); }
  for (let y = 0; y < h; y++) { check(0, y); check(w - 1, y); }
  for (let idx = 0; idx < q.length; idx++) {
    const p = q[idx], x = p % w, y = (p - x) / w;
    check(x + 1, y); check(x - 1, y); check(x, y + 1); check(x, y - 1);
  }
  for (let p = 0; p < w * h; p++) {
    if (bg[p]) { const i = p * 4; d[i] = 255; d[i + 1] = 255; d[i + 2] = 255; d[i + 3] = 255; }
  }
  ctx.putImageData(imgData, 0, 0);
  const out = document.createElement('canvas');
  out.width = 800; out.height = 800;
  const octx = out.getContext('2d');
  octx.fillStyle = '#FFFFFF';
  octx.fillRect(0, 0, 800, 800);
  const pad = 64, sc = Math.min((800 - pad * 2) / w, (800 - pad * 2) / h);
  const dw = Math.round(w * sc), dh = Math.round(h * sc);
  octx.drawImage(srcCanvas, (800 - dw) / 2, (800 - dh) / 2, dw, dh);
  return out.toDataURL('image/jpeg', 0.88);
}

function handleStudioCapture(input) {
  const file = input.files && input.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    const img = new Image();
    img.onload = () => {
      const max = 680;
      const scale = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * scale);
      c.height = Math.round(img.height * scale);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      S.studioPreviewRaw = c.toDataURL('image/jpeg', 0.88);
      S.studioPreviewWhite = applyMobileWhiteStudio(c);
      S.studioShowWhite = true;
      render();
      toast('تم تبييض الخلفية #FFFFFF — راجع المعاينة واضغط حفظ');
    };
    img.src = reader.result;
  };
  reader.readAsDataURL(file);
}

async function uploadStudioPhoto() {
  if (!S.studioProductId) return;
  const payload = S.studioShowWhite ? S.studioPreviewWhite : S.studioPreviewRaw;
  await api('/api/products/image', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ product_id: S.studioProductId, data_url: payload })
  });
  S.studioPreviewRaw = '';
  S.studioPreviewWhite = '';
  toast('تم حفظ الصورة المبيّضة على الكمبيوتر :4040');
  await loadAll();
}

function openAddProductFromTemplatesModal() {
  if (S.templates.length) openNewProductModalWithTemplate(S.templates[0].id);
}

function openNewProductModalWithTemplate(tplId) {
  const t = S.templates.find(x => x.id === tplId) || S.templates[0];
  openModal(\`
    <div class="row"><strong>إضافة سلعة جديدة (مع صورة النوع)</strong><button class="btn btn-sm" onclick="closeModal()">إغلاق</button></div>
    <div class="stage-white" style="padding:8px;">
      \${t && t.image_path ? \`<img src="/media/\${encodeURIComponent(t.image_path)}" style="width:68px;height:68px;object-fit:contain;" />\` : ''}
      <span style="font-size:11px;font-weight:700;">\${t ? esc(t.name) : ''}</span>
    </div>
    <input id="npCode" class="input mono" placeholder="كود الموديل" value="ELG-\${101 + S.products.length}" />
    <input id="npName" class="input" placeholder="اسم السلعة" value="\${t ? esc(t.name) : ''}" />
    <div class="grid2">
      <input id="npRetail" type="number" class="input" placeholder="سعر البيع" value="\${t ? t.default_retail : 3500}" />
      <input id="npStock" type="number" class="input" placeholder="الكمية لكل مقاس" value="4" />
    </div>
    <input id="npSizes" class="input mono" placeholder="المقاسات" value="\${t ? esc(t.default_sizes) : 'S,M,L,XL'}" />
    <input id="npColors" class="input" placeholder="الألوان" value="\${t ? esc(t.default_colors) : 'أسود,أبيض'}" />
    <button class="btn btn-gold" onclick="submitNewProductFromPhone(\${t ? t.id : 0})">حفظ الموديل في قاعدة البيانات</button>
  \`);
}

async function submitNewProductFromPhone(tplId) {
  const t = S.templates.find(x => x.id === tplId);
  try {
    await api('/api/products', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model_code: document.getElementById('npCode').value.trim(),
        name: document.getElementById('npName').value.trim(),
        category: t ? t.category : 'قمصان',
        gender: t ? t.gender : 'رجالي',
        retail_price: Number(document.getElementById('npRetail').value) || 0,
        wholesale_price: t ? t.default_wholesale : 0,
        cost_price: t ? t.default_cost : 0,
        image_path: t ? t.image_path : null,
        sizes: document.getElementById('npSizes').value.split(',').map(s=>s.trim()).filter(Boolean),
        colors: document.getElementById('npColors').value.split(',').map(c=>({ name: c.trim(), hex: '#1e293b' })),
        default_stock: Number(document.getElementById('npStock').value) || 0
      })
    });
    closeModal();
    toast('تم إضافة الموديل بصورته إلى المخزون');
    await loadAll();
  } catch (err) { toast(err.message, true); }
}

function openNewOrderModal() {
  const variants = [];
  S.products.forEach(p => (p.variants || []).forEach(v => {
    if (v.stock_quantity > 0) variants.push({ id: v.id, label: p.name + ' (' + v.color + '/' + v.size + ') — ' + p.retail_price + ' دج', price: p.retail_price });
  }));
  openModal(\`
    <div class="row"><strong>إنشاء طلبية 58 ولاية</strong><button class="btn btn-sm" onclick="closeModal()">إغلاق</button></div>
    <input id="noName" class="input" placeholder="اسم الزبون الكامل" />
    <input id="noPhone" class="input mono" placeholder="رقم الهاتف 05/06/07..." />
    <div class="grid2">
      <select id="noWilaya" class="select">\${WILAYAS.map(w => \`<option value="\${w}" \${w.startsWith('16')?'selected':''}>\${w}</option>\`).join('')}</select>
      <input id="noCommune" class="input" placeholder="البلدية" value="الجزائر الوسطى" />
    </div>
    <div class="grid2">
      <select id="noCompany" class="select"><option>Yalidine</option><option>ZR Express</option><option>Maystro</option><option>توصيل مباشر</option></select>
      <select id="noType" class="select"><option value="home">توصيل للمنزل</option><option value="desk">مكتب Stop Desk</option></select>
    </div>
    <select id="noVariant" class="select">\${variants.map(v => \`<option value="\${v.id}" data-price="\${v.price}">\${esc(v.label)}</option>\`).join('')}</select>
    <div class="grid2">
      <input id="noQty" type="number" min="1" class="input" value="1" placeholder="الكمية" />
      <input id="noShip" type="number" min="0" class="input" value="600" placeholder="سعر التوصيل" />
    </div>
    <button class="btn btn-gold" onclick="submitNewOrderFromPhone()">حفظ الطلبية وحجز المخزون</button>
  \`);
}

async function submitNewOrderFromPhone() {
  const varSel = document.getElementById('noVariant');
  const varId = Number(varSel.value);
  const price = Number(varSel.selectedOptions[0]?.dataset.price || 0);
  try {
    const res = await api('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customer_name: document.getElementById('noName').value.trim(),
        customer_phone: document.getElementById('noPhone').value.trim(),
        wilaya: document.getElementById('noWilaya').value,
        commune: document.getElementById('noCommune').value.trim(),
        delivery_company: document.getElementById('noCompany').value,
        delivery_type: document.getElementById('noType').value,
        shipping_fee: Number(document.getElementById('noShip').value) || 0,
        items: [{ variant_id: varId, quantity: Number(document.getElementById('noQty').value) || 1, unit_price: price }]
      })
    });
    closeModal();
    toast('تم إنشاء الطلبية ' + res.order_number);
    S.selectedOrderId = res.id;
    await loadAll();
    setTab('tracking');
  } catch (err) { toast(err.message, true); }
}

function openNewCustomerModal() {
  openModal(\`
    <div class="row"><strong>إضافة عميل جديد</strong><button class="btn btn-sm" onclick="closeModal()">إغلاق</button></div>
    <input id="ncName" class="input" placeholder="الاسم الكامل / اسم المحل" />
    <input id="ncPhone" class="input mono" placeholder="رقم الهاتف" />
    <input id="ncAddr" class="input" placeholder="العنوان / الولاية" />
    <select id="ncType" class="select"><option value="retail">تجزئة</option><option value="wholesale">جملة</option></select>
    <button class="btn btn-gold" onclick="submitNewCustomerFromPhone()">حفظ العميل</button>
  \`);
}
async function submitNewCustomerFromPhone() {
  try {
    await api('/api/customers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: document.getElementById('ncName').value.trim(),
        phone: document.getElementById('ncPhone').value.trim(),
        address: document.getElementById('ncAddr').value.trim(),
        customer_type: document.getElementById('ncType').value
      })
    });
    closeModal();
    toast('تمت إضافة العميل بنجاح');
    await loadAll();
  } catch (err) { toast(err.message, true); }
}

function openDebtPayModal(custId) {
  const c = S.customers.find(x => x.id === custId);
  if (!c) return;
  openModal(\`
    <div class="row"><strong>تحصيل دين من \${esc(c.name)}</strong><button class="btn btn-sm" onclick="closeModal()">إغلاق</button></div>
    <div style="font-size:12px;color:var(--m-muted);">الدين المتبقي: <b style="color:var(--m-error);">\${dzd(c.total_credit)}</b></div>
    <input id="dpAmt" type="number" min="1" class="input" value="\${c.total_credit}" />
    <select id="dpMethod" class="select"><option value="cash">نقداً</option><option value="cib">CIB</option><option value="edahabia">الذهبية</option></select>
    <button class="btn btn-gold" onclick="submitDebtPay(\${c.id})">تأكيد التحصيل</button>
  \`);
}
async function submitDebtPay(custId) {
  try {
    await api('/api/customers/pay', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customer_id: custId,
        amount: Number(document.getElementById('dpAmt').value) || 0,
        method: document.getElementById('dpMethod').value,
        user_id: S.staffUser ? S.staffUser.id : 1
      })
    });
    closeModal();
    toast('تم تسجيل الدفعة وتحديث رصيد العميل');
    await loadAll();
  } catch (err) { toast(err.message, true); }
}

function openStaffLoginModal() {
  const profiles = (S.bootstrap && S.bootstrap.profiles) || [];
  openModal(\`
    <div class="row"><strong>تسجيل دخول موظف / كاشير</strong><button class="btn btn-sm" onclick="closeModal()">إغلاق</button></div>
    <select id="stUser" class="select">\${profiles.map(p => \`<option value="\${esc(p.username)}">\${esc(p.full_name)} (@\${esc(p.username)})</option>\`).join('')}</select>
    <input id="stPass" type="password" class="input" placeholder="كلمة المرور..." />
    <button class="btn btn-gold" onclick="submitStaffLogin()">دخول وتحديد الصلاحية</button>
  \`);
}
async function submitStaffLogin() {
  try {
    const res = await api('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: document.getElementById('stUser').value, password: document.getElementById('stPass').value })
    });
    S.staffUser = res.user;
    localStorage.setItem('elg_mob_user', JSON.stringify(res.user));
    closeModal();
    toast('مرحباً بك ' + res.user.full_name);
    await loadAll();
  } catch (err) { toast(err.message, true); }
}

function openQrPairingModal() {
  const url = (S.bootstrap && S.bootstrap.lan_url) || location.origin;
  openModal(\`
    <div class="row"><strong>رابط الاتصال على شبكة المحل Wi-Fi</strong><button class="btn btn-sm" onclick="closeModal()">إغلاق</button></div>
    <div class="card-low mono" style="text-align:center;font-size:14px;font-weight:800;color:var(--m-primary);" dir="ltr">\${esc(url)}</div>
    <div style="font-size:12px;color:var(--m-muted);line-height:1.6;">
      لتثبيت التطبيق على الشاشة الرئيسية:<br/>
      • <b>Android (Chrome):</b> القائمة ← إضافة إلى الشاشة الرئيسية / تثبيت التطبيق.<br/>
      • <b>iPhone (Safari):</b> زر المشاركة ← إضافة إلى الصفحة الرئيسية.
    </div>
    <button class="btn btn-gold" onclick="navigator.clipboard&&navigator.clipboard.writeText('\${esc(url)}');toast('تم نسخ رابط التطبيق');closeModal()">نسخ الرابط</button>
  \`);
}

applyTheme();
setTab(S.tab);
const es = new EventSource('/api/events');
es.onopen = () => { document.getElementById('sseBadge').className = 'pill pill-ok mono'; };
es.onerror = () => { document.getElementById('sseBadge').className = 'pill pill-err mono'; };
es.onmessage = () => loadAll();
loadAll();
</script>
</body>
</html>`;
