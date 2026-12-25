import electron from 'electron';
import path from 'path';
import { pathToFileURL } from 'url';
import { electronApp, is, optimizer } from '@electron-toolkit/utils';
import { closeDatabase, getSetting, initDatabase } from './db/database';
import { initMediaStorage, resolveMediaFile } from './services/media.service';
import { registerIpcHandlers } from './ipc/registerHandlers';
import { startLanServer, stopLanServer } from './server/lanServer';
import { stopCloudflareTunnel } from './services/tunnel.service';

electron.protocol.registerSchemesAsPrivileged([
  {
    scheme: 'elgolea-media',
    privileges: { standard: true, secure: true, supportFetchAPI: true, bypassCSP: true, corsEnabled: true }
  }
]);

let mainWindow: electron.BrowserWindow | null = null;

function createWindow(): void {
  mainWindow = new electron.BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 1024,
    minHeight: 680,
    show: false,
    autoHideMenuBar: true,
    title: 'EL GOLEA FASHION',
    backgroundColor: '#060A14',
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.js'),
      sandbox: false,
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  mainWindow.on('ready-to-show', () => {
    mainWindow?.maximize();
    mainWindow?.show();
  });

  if (is.dev && process.env.ELECTRON_RENDERER_URL) {
    mainWindow.loadURL(process.env.ELECTRON_RENDERER_URL);
  } else {
    mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'));
  }
}

electron.app.whenReady().then(() => {
  electronApp.setAppUserModelId('com.elgolea.fashion.v2');
  electron.app.on('browser-window-created', (_, win) => optimizer.watchWindowShortcuts(win));

  electron.protocol.handle('elgolea-media', async (request) => {
    try {
      const url = new URL(request.url);
      const file = decodeURIComponent(url.pathname.replace(/^\/+/, ''));
      const fullPath = resolveMediaFile(file);
      if (!fullPath) return new Response(null, { status: 404 });
      const res = await electron.net.fetch(pathToFileURL(fullPath).toString());
      const headers = new Headers(res.headers);
      headers.set('Access-Control-Allow-Origin', '*');
      return new Response(res.body, { status: res.status, headers });
    } catch {
      return new Response(null, { status: 400 });
    }
  });

  const userData = electron.app.getPath('userData');
  initMediaStorage(userData, electron.app.getAppPath());
  initDatabase(userData);
  const port = Number(getSetting('lan_port')) || 4040;
  startLanServer(port, () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('data:updated');
    }
  });

  registerIpcHandlers(() => mainWindow);
  createWindow();

  electron.app.on('activate', () => {
    if (electron.BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

electron.app.on('window-all-closed', () => {
  stopCloudflareTunnel();
  stopLanServer();
  closeDatabase();
  if (process.platform !== 'darwin') electron.app.quit();
});
