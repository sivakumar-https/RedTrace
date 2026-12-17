const { app, BrowserWindow, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const { fork } = require('child_process');
const http = require('http');

const PORT = 3456;
let mainWindow = null;
let serverProc = null;

function resolveAsset(relPath) {
  const packagedPath = path.join(process.resourcesPath, 'app.asar', relPath);
  if (fs.existsSync(packagedPath)) return packagedPath;
  return path.join(__dirname, '..', relPath);
}

function loadEnvFile(filePath) {
  const loaded = {};
  if (!fs.existsSync(filePath)) return loaded;
  const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq <= 0) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    loaded[key] = val;
  }
  return loaded;
}

function waitForServer(url, retries = 40) {
  return new Promise((resolve, reject) => {
    let attempts = 0;
    const check = () => {
      attempts += 1;
      const req = http.get(url, (res) => {
        res.resume();
        resolve();
      });
      req.on('error', () => {
        if (attempts >= retries) {
          reject(new Error('Timed out waiting for local RedTrace server.'));
        } else {
          setTimeout(check, 200);
        }
      });
    };
    check();
  });
}

async function startLocalServer() {
  const userEnv = loadEnvFile(path.join(app.getPath('userData'), '.env'));
  const localEnv = loadEnvFile(path.join(__dirname, '..', '.env'));
  const serverEntry = path.join(__dirname, 'app-server.mjs');
  const distDir = fs.existsSync(path.join(__dirname, 'dist'))
    ? path.join(__dirname, 'dist')
    : path.join(__dirname, '..', 'dist');

  serverProc = fork(serverEntry, [], {
    cwd: path.dirname(distDir),
    env: {
      ...process.env,
      ...localEnv,
      ...userEnv,
      NODE_ENV: 'production',
      PORT: String(PORT),
      REDTRACE_DIST_DIR: distDir,
    },
    stdio: 'pipe',
  });

  serverProc.stderr?.on('data', (chunk) => {
    console.error('[server]', chunk.toString());
  });

  await waitForServer(`http://127.0.0.1:${PORT}`);
}

function createWindow() {
  const iconPath = fs.existsSync(path.join(__dirname, 'icon.png'))
    ? path.join(__dirname, 'icon.png')
    : resolveAsset('public/pwa-512x512.png');

  mainWindow = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 1024,
    minHeight: 680,
    title: 'RedTrace',
    backgroundColor: '#0B0F17',
    icon: iconPath,
    autoHideMenuBar: true,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
    },
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (
      url.startsWith('https://accounts.google.com') ||
      url.includes('firebaseapp.com/__/auth')
    ) {
      return { action: 'allow' };
    }
    if (url.startsWith('http://') || url.startsWith('https://')) {
      void shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  void mainWindow.loadURL(`http://127.0.0.1:${PORT}`);

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(async () => {
  try {
    await startLocalServer();
    createWindow();
  } catch (err) {
    console.error('Failed to launch RedTrace desktop:', err);
    app.quit();
  }
});

app.on('window-all-closed', () => {
  if (serverProc && !serverProc.killed) {
    serverProc.kill();
  }
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('before-quit', () => {
  if (serverProc && !serverProc.killed) {
    serverProc.kill();
  }
});
