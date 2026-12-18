const {
  app,
  BrowserWindow,
  Tray,
  Menu,
  ipcMain,
  screen,
  powerMonitor,
  nativeImage,
  shell
} = require('electron');
const path = require('path');
const fs = require('fs');
const { spawn, execFileSync } = require('child_process');

const ROOT_DIR = path.join(__dirname, '..');
const DATA_FILE = path.join(app.getPath('userData'), 'focus-data.json');
const WATCHER_CS = path.join(ROOT_DIR, 'native', 'WinWatcher.cs');
const WATCHER_EXE = path.join(ROOT_DIR, 'native', 'WinWatcher.exe');

const DEFAULT_BLACKLIST = [
  'bilibili',
  '哔哩哔哩',
  'b站',
  'tieba',
  '贴吧',
  'qq',
  'wechat',
  'weixin',
  '微信',
  'douyin',
  '抖音'
];

const MODE_META = {
  m3: { label: '3分钟热身', minutes: 3 },
  m5: { label: '5分钟耐力', minutes: 5 },
  m8: { label: '8分钟进阶', minutes: 8 },
  m15: { label: '15分钟稳态', minutes: 15 },
  m25: { label: '25分钟心流', minutes: 25 },
  flow: { label: '正计时心流', minutes: 0 },
  zoneout: { label: '发呆模式', minutes: 0 }
};

function todayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function loadPersistedData() {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
      if (parsed && typeof parsed === 'object') {
        if (!parsed.settings) parsed.settings = {};
        if (!Array.isArray(parsed.settings.blacklist) || parsed.settings.blacklist.length === 0) {
          parsed.settings.blacklist = DEFAULT_BLACKLIST.slice();
        }
        if (!Array.isArray(parsed.tasks)) parsed.tasks = [];
        if (!Array.isArray(parsed.parking)) parsed.parking = [];
        if (!parsed.days) parsed.days = {};
        if (!Array.isArray(parsed.relapsePoints)) parsed.relapsePoints = [];
        return parsed;
      }
    }
  } catch (err) {
    console.error('Failed to load focus-data.json:', err.message);
  }
  return {
    settings: {
      theme: 'ink',
      guardMode: 'cooling',
      blacklist: DEFAULT_BLACKLIST.slice(),
      idleCheckEnabled: true,
      idleThresholdSeconds: 45,
      floatingBarEnabled: true,
      dailyGoal: 60,
      volume: 0.35
    },
    tasks: [],
    parking: [],
    days: {},
    relapsePoints: []
  };
}

let persistedData = loadPersistedData();

function savePersistedData(nextData) {
  persistedData = nextData;
  try {
    fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
    fs.writeFileSync(DATA_FILE, JSON.stringify(persistedData, null, 2), 'utf8');
  } catch (err) {
    console.error('Failed to save focus-data.json:', err.message);
  }
}

function ensureDay(key = todayKey()) {
  if (!persistedData.days || typeof persistedData.days !== 'object') persistedData.days = {};
  if (!persistedData.days[key]) {
    persistedData.days[key] = { minutes: 0, sessions: 0, resisted: 0, blocked: 0 };
  }
  return persistedData.days[key];
}

let runtimeState = {
  running: false,
  mode: 'm5',
  lastFocusMode: 'm5',
  modeLabel: '5分钟耐力',
  task: '',
  totalSeconds: 300,
  remainingSeconds: 300,
  elapsedSeconds: 0,
  streak: 0,
  sessionBlocked: 0,
  sessionResisted: 0,
  guardMode: persistedData.settings.guardMode || 'cooling',
  blacklist: persistedData.settings.blacklist || DEFAULT_BLACKLIST.slice(),
  idleCheckEnabled: persistedData.settings.idleCheckEnabled !== false,
  idleThresholdSeconds: persistedData.settings.idleThresholdSeconds || 45,
  floatingBarEnabled: persistedData.settings.floatingBarEnabled !== false,
  allowUntilTs: 0,
  completedFlashUntil: 0,
  strictFlashUntil: 0,
  matchedLabel: '',
  lastCompletedMins: 0,
  isIdleWarn: false,
  guardConnected: false
};

let mainWin = null;
let floatingWin = null;
let overlayWin = null;
let tray = null;
let isQuitting = false;
let lastTickMs = Date.now();
let watcherProc = null;
let safeHwnd = '0';
let distractionHwnd = '0';
let overlayActive = false;
let lastStrictEventTs = 0;
let idleAlertSent = false;

function broadcastState() {
  const payload = {
    state: Object.assign({}, runtimeState, {
      completedFlashActive: Date.now() < runtimeState.completedFlashUntil,
      strictFlashActive: Date.now() < runtimeState.strictFlashUntil
    }),
    data: persistedData
  };
  if (mainWin && !mainWin.isDestroyed()) {
    mainWin.webContents.send('focus:state-update', payload);
  }
  if (floatingWin && !floatingWin.isDestroyed()) {
    floatingWin.webContents.send('focus:state-update', payload);
  }
}

function broadcastEvent(ev) {
  if (mainWin && !mainWin.isDestroyed()) {
    mainWin.webContents.send('focus:event', ev);
  }
  if (floatingWin && !floatingWin.isDestroyed()) {
    floatingWin.webContents.send('focus:event', ev);
  }
}

function completeSession(secWorked) {
  const mins = Math.max(1, Math.round(secWorked / 60));
  const day = ensureDay();
  day.minutes += mins;
  day.sessions += 1;
  runtimeState.streak += 1;
  runtimeState.lastCompletedMins = mins;
  runtimeState.completedFlashUntil = Date.now() + 4500;
  savePersistedData(persistedData);
  broadcastState();
  broadcastEvent({
    type: 'session_completed',
    mins,
    resisted: runtimeState.sessionResisted,
    task: runtimeState.task
  });
}

function applyAction(action, payload = {}) {
  if (action === 'start') {
    if (runtimeState.mode === 'zoneout') {
      runtimeState.mode = runtimeState.lastFocusMode || 'm5';
      runtimeState.modeLabel = MODE_META[runtimeState.mode].label;
    }
    runtimeState.running = true;
    lastTickMs = Date.now();
  } else if (action === 'pause') {
    runtimeState.running = false;
  } else if (action === 'toggle_start') {
    if (runtimeState.mode === 'zoneout') {
      runtimeState.mode = runtimeState.lastFocusMode || 'm5';
      runtimeState.modeLabel = MODE_META[runtimeState.mode].label;
      runtimeState.running = true;
      lastTickMs = Date.now();
    } else {
      runtimeState.running = !runtimeState.running;
      if (runtimeState.running) lastTickMs = Date.now();
    }
  } else if (action === 'select_mode') {
    const mode = payload.mode;
    if (!MODE_META[mode]) return;
    if (mode === 'zoneout') {
      runtimeState.running = false;
      runtimeState.mode = 'zoneout';
      runtimeState.modeLabel = MODE_META.zoneout.label;
    } else {
      runtimeState.running = false;
      runtimeState.mode = mode;
      runtimeState.lastFocusMode = mode;
      runtimeState.modeLabel = MODE_META[mode].label;
      runtimeState.totalSeconds = MODE_META[mode].minutes * 60;
      runtimeState.remainingSeconds = runtimeState.totalSeconds;
      runtimeState.elapsedSeconds = 0;
      runtimeState.sessionBlocked = 0;
      runtimeState.sessionResisted = 0;
    }
  } else if (action === 'cycle_mode') {
    const order = ['m3', 'm5', 'm8', 'm15', 'm25'];
    const idx = order.indexOf(runtimeState.mode);
    const nextMode = idx === -1 ? 'm5' : order[(idx + 1) % order.length];
    applyAction('select_mode', { mode: nextMode });
    return;
  } else if (action === 'adjust_minutes') {
    if (runtimeState.running || runtimeState.mode === 'flow' || runtimeState.mode === 'zoneout') return;
    const delta = Number(payload.delta || 0);
    const nextMins = Math.max(1, Math.min(90, Math.round(runtimeState.totalSeconds / 60) + delta));
    runtimeState.totalSeconds = nextMins * 60;
    runtimeState.remainingSeconds = runtimeState.totalSeconds;
    runtimeState.elapsedSeconds = 0;
  } else if (action === 'reset') {
    runtimeState.running = false;
    runtimeState.remainingSeconds = runtimeState.totalSeconds;
    runtimeState.elapsedSeconds = 0;
    runtimeState.sessionBlocked = 0;
    runtimeState.sessionResisted = 0;
  } else if (action === 'finish_early') {
    if (runtimeState.elapsedSeconds < 10) return;
    const worked = runtimeState.elapsedSeconds;
    runtimeState.running = false;
    runtimeState.remainingSeconds = runtimeState.totalSeconds;
    runtimeState.elapsedSeconds = 0;
    completeSession(worked);
    return;
  } else if (action === 'relapse') {
    const mins = Math.max(0.5, Number((runtimeState.elapsedSeconds / 60).toFixed(1)));
    if (!Array.isArray(persistedData.relapsePoints)) persistedData.relapsePoints = [];
    persistedData.relapsePoints.push(mins);
    if (persistedData.relapsePoints.length > 30) persistedData.relapsePoints.shift();
    runtimeState.streak = 0;
    savePersistedData(persistedData);
  } else if (action === 'set_task') {
    runtimeState.task = String(payload.task || '');
  } else if (action === 'leave_zoneout') {
    const resume = Boolean(payload.resume);
    const urgeResisted = Boolean(payload.urgeResisted);
    if (urgeResisted) {
      runtimeState.sessionResisted += 1;
      runtimeState.streak += 1;
      ensureDay().resisted += 1;
      savePersistedData(persistedData);
    }
    runtimeState.mode = runtimeState.lastFocusMode || 'm5';
    runtimeState.modeLabel = MODE_META[runtimeState.mode].label;
    if (resume) {
      runtimeState.running = true;
      lastTickMs = Date.now();
    }
  }
  broadcastState();
}

function addParkingNote(noteText) {
  const txt = String(noteText || '').trim();
  if (!txt) return;
  const now = new Date();
  const time = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  if (!Array.isArray(persistedData.parking)) persistedData.parking = [];
  persistedData.parking.unshift({
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    text: txt,
    time
  });
  savePersistedData(persistedData);
  broadcastState();
  broadcastEvent({ type: 'park_note', note: txt });
}

function matchBlacklist(procName, winTitle) {
  const pLower = String(procName || '').toLowerCase();
  const tLower = String(winTitle || '').toLowerCase();
  const combined = `${pLower} ${tLower}`;

  for (const rawKw of runtimeState.blacklist || []) {
    const kw = String(rawKw || '').trim().toLowerCase();
    if (!kw) continue;
    if (kw === 'qq') {
      if (pLower === 'qq' || pLower === 'tim' || /(^|\W)qq(\W|$)|腾讯qq/i.test(winTitle)) {
        return String(rawKw);
      }
    } else if (combined.includes(kw)) {
      return String(rawKw);
    }
  }
  return null;
}

function sendWatcherCmd(cmd) {
  if (watcherProc && watcherProc.stdin && !watcherProc.stdin.destroyed) {
    try {
      watcherProc.stdin.write(cmd + '\n');
    } catch (_) {}
  }
}

function ensureWatcherCompiled() {
  if (fs.existsSync(WATCHER_EXE)) return true;
  if (!fs.existsSync(WATCHER_CS)) return false;
  const csc = 'C:\\Windows\\Microsoft.NET\\Framework64\\v4.0.30319\\csc.exe';
  if (!fs.existsSync(csc)) return false;
  try {
    execFileSync(csc, ['/nologo', '/optimize', `/out:${WATCHER_EXE}`, WATCHER_CS], { windowsHide: true });
    return fs.existsSync(WATCHER_EXE);
  } catch (err) {
    console.error('Failed to compile WinWatcher.exe:', err.message);
    return false;
  }
}

function startWinWatcher() {
  if (process.platform !== 'win32') return;
  if (!ensureWatcherCompiled()) return;

  watcherProc = spawn(WATCHER_EXE, [], {
    stdio: ['pipe', 'pipe', 'ignore'],
    windowsHide: true
  });
  runtimeState.guardConnected = true;

  let buf = '';
  watcherProc.stdout.on('data', (chunk) => {
    buf += chunk.toString('utf8');
    let nl;
    while ((nl = buf.indexOf('\n')) !== -1) {
      const line = buf.slice(0, nl).trim();
      buf = buf.slice(nl + 1);
      if (!line) continue;
      try {
        handleForegroundChange(JSON.parse(line));
      } catch (_) {}
    }
  });

  watcherProc.on('exit', () => {
    runtimeState.guardConnected = false;
    watcherProc = null;
    broadcastState();
  });
}

function handleForegroundChange(info) {
  const { hwnd, pid, proc, title } = info;
  if (!hwnd) return;

  // Never self-trigger on our own Electron app windows
  if (Number(pid) === process.pid) {
    return;
  }

  const matched = matchBlacklist(proc, title);
  if (!matched) {
    safeHwnd = String(hwnd);
    return;
  }

  if (!runtimeState.running || runtimeState.mode === 'zoneout' || Date.now() < runtimeState.allowUntilTs) {
    return;
  }

  if (runtimeState.guardMode === 'log_only') {
    if (Date.now() - lastStrictEventTs >= 8000) {
      lastStrictEventTs = Date.now();
      runtimeState.sessionBlocked += 1;
      ensureDay().blocked += 1;
      savePersistedData(persistedData);
      broadcastState();
    }
    return;
  }

  if (runtimeState.guardMode === 'strict') {
    runtimeState.matchedLabel = matched;
    runtimeState.strictFlashUntil = Date.now() + 3000;
    if (Date.now() - lastStrictEventTs >= 2000) {
      lastStrictEventTs = Date.now();
      runtimeState.sessionBlocked += 1;
      ensureDay().blocked += 1;
      savePersistedData(persistedData);
    }
    sendWatcherCmd(`RESTORE ${hwnd} ${safeHwnd}`);
    broadcastState();
    return;
  }

  // Default: 5-second cooling overlay
  if (!overlayActive) {
    overlayActive = true;
    distractionHwnd = String(hwnd);
    runtimeState.matchedLabel = matched;
    runtimeState.sessionBlocked += 1;
    ensureDay().blocked += 1;
    savePersistedData(persistedData);
    broadcastState();

    if (overlayWin && !overlayWin.isDestroyed()) {
      overlayWin.webContents.send('focus:overlay-show', {
        matched,
        task: runtimeState.task || runtimeState.modeLabel,
        remainingSeconds: runtimeState.remainingSeconds,
        elapsedSeconds: runtimeState.elapsedSeconds,
        mode: runtimeState.mode
      });
      overlayWin.setAlwaysOnTop(true, 'screen-saver');
      overlayWin.show();
      overlayWin.focus();
    }
  }
}

function createTrayIcon() {
  // 16x16 clean RGBA tray icon (soft glowing blue ring)
  const size = 16;
  const buf = Buffer.alloc(size * size * 4);
  const cx = 7.5;
  const cy = 7.5;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dist = Math.hypot(x - cx, y - cy);
      const idx = (y * size + x) * 4;
      if (dist <= 7.2 && dist >= 3.2) {
        buf[idx] = 91;      // R
        buf[idx + 1] = 164; // G
        buf[idx + 2] = 255; // B
        buf[idx + 3] = 255; // A
      } else if (dist < 2.4) {
        buf[idx] = 69;
        buf[idx + 1] = 196;
        buf[idx + 2] = 134;
        buf[idx + 3] = 255;
      } else {
        buf[idx + 3] = 0;
      }
    }
  }
  return nativeImage.createFromBuffer(buf, { width: size, height: size });
}

function showMainWindow(targetTab = null) {
  if (!mainWin || mainWin.isDestroyed()) {
    createMainWindow();
  }
  if (mainWin.isMinimized()) mainWin.restore();
  mainWin.show();
  mainWin.focus();
  if (targetTab) {
    mainWin.webContents.send('focus:switch-tab', targetTab);
  }
}

function syncFloatingVisibility() {
  if (!floatingWin || floatingWin.isDestroyed()) return;
  if (runtimeState.floatingBarEnabled) {
    if (!floatingWin.isVisible()) floatingWin.showInactive();
  } else {
    if (floatingWin.isVisible()) floatingWin.hide();
  }
}

function createMainWindow() {
  const wa = screen.getPrimaryDisplay().workArea;
  const w = Math.min(1260, Math.max(980, wa.width - 120));
  const h = Math.min(820, Math.max(680, wa.height - 90));

  mainWin = new BrowserWindow({
    width: w,
    height: h,
    minWidth: 820,
    minHeight: 590,
    x: wa.x + Math.floor((wa.width - w) / 2),
    y: wa.y + Math.floor((wa.height - h) / 2),
    title: '定心 FocusAnchor',
    backgroundColor: '#0c1016',
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  mainWin.loadFile(path.join(ROOT_DIR, 'index.html'));
  mainWin.once('ready-to-show', () => {
    mainWin.show();
  });

  // Clicking X hides main window to background & ensures floating capsule is shown
  mainWin.on('close', (e) => {
    if (!isQuitting) {
      e.preventDefault();
      mainWin.hide();
      if (!runtimeState.floatingBarEnabled) {
        runtimeState.floatingBarEnabled = true;
        persistedData.settings.floatingBarEnabled = true;
        savePersistedData(persistedData);
      }
      syncFloatingVisibility();
      broadcastState();
    }
  });

  mainWin.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });
}

function createFloatingWindow() {
  const wa = screen.getPrimaryDisplay().workArea;
  const w = 486;
  const h = 58;

  floatingWin = new BrowserWindow({
    width: w,
    height: h,
    x: wa.x + wa.width - w - 14,
    y: wa.y + 10,
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: false,
    hasShadow: false,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  floatingWin.setAlwaysOnTop(true, 'floating');
  floatingWin.loadFile(path.join(__dirname, 'floating.html'));
  floatingWin.once('ready-to-show', () => {
    syncFloatingVisibility();
  });
}

function createOverlayWindow() {
  overlayWin = new BrowserWindow({
    width: 516,
    height: 344,
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: false,
    center: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });
  overlayWin.loadFile(path.join(__dirname, 'overlay.html'));
}

function createTray() {
  tray = new Tray(createTrayIcon());
  tray.setToolTip('定心 FocusAnchor');
  const menu = Menu.buildFromTemplate([
    { label: '打开主面板', click: () => showMainWindow() },
    { label: '开始 / 暂停专注', click: () => applyAction('toggle_start') },
    {
      label: '进入风景发呆模式',
      click: () => {
        applyAction('select_mode', { mode: 'zoneout' });
        showMainWindow('zoneout');
      }
    },
    { type: 'separator' },
    {
      label: '显示 / 隐藏顶置悬浮条',
      click: () => {
        runtimeState.floatingBarEnabled = !runtimeState.floatingBarEnabled;
        persistedData.settings.floatingBarEnabled = runtimeState.floatingBarEnabled;
        savePersistedData(persistedData);
        syncFloatingVisibility();
        broadcastState();
      }
    },
    { type: 'separator' },
    {
      label: '彻底退出定心',
      click: () => {
        isQuitting = true;
        app.quit();
      }
    }
  ]);
  tray.setContextMenu(menu);
  tray.on('double-click', () => showMainWindow());
}

function setupIpc() {
  ipcMain.handle('focus:get-initial', () => ({
    state: Object.assign({}, runtimeState, {
      completedFlashActive: Date.now() < runtimeState.completedFlashUntil,
      strictFlashActive: Date.now() < runtimeState.strictFlashUntil
    }),
    data: persistedData
  }));

  ipcMain.handle('focus:save-data', (_ev, nextData) => {
    if (nextData && typeof nextData === 'object') {
      savePersistedData(nextData);
      if (nextData.settings) {
        if (Array.isArray(nextData.settings.blacklist)) runtimeState.blacklist = nextData.settings.blacklist;
        if (nextData.settings.guardMode) runtimeState.guardMode = nextData.settings.guardMode;
        if (typeof nextData.settings.idleCheckEnabled === 'boolean') runtimeState.idleCheckEnabled = nextData.settings.idleCheckEnabled;
        if (typeof nextData.settings.idleThresholdSeconds === 'number') runtimeState.idleThresholdSeconds = nextData.settings.idleThresholdSeconds;
        if (typeof nextData.settings.floatingBarEnabled === 'boolean') {
          runtimeState.floatingBarEnabled = nextData.settings.floatingBarEnabled;
          syncFloatingVisibility();
        }
      }
      broadcastState();
    }
    return { ok: true };
  });

  ipcMain.handle('focus:action', (_ev, { action, payload }) => {
    applyAction(action, payload || {});
    return { state: runtimeState, data: persistedData };
  });

  ipcMain.handle('focus:park-note', (_ev, note) => {
    addParkingNote(note);
    return { ok: true };
  });

  ipcMain.on('focus:minimize-to-bar', () => {
    if (!runtimeState.floatingBarEnabled) {
      runtimeState.floatingBarEnabled = true;
      persistedData.settings.floatingBarEnabled = true;
      savePersistedData(persistedData);
    }
    syncFloatingVisibility();
    if (mainWin && !mainWin.isDestroyed()) mainWin.hide();
    broadcastState();
  });

  ipcMain.on('focus:show-main', (_ev, tab) => {
    showMainWindow(tab || null);
  });

  ipcMain.on('focus:toggle-quick-note-size', (_ev, open) => {
    if (!floatingWin || floatingWin.isDestroyed()) return;
    const [x, y] = floatingWin.getPosition();
    floatingWin.setBounds({ x, y, width: 486, height: open ? 114 : 58 });
  });

  ipcMain.on('focus:overlay-action', (_ev, { type, payload }) => {
    overlayActive = false;
    if (overlayWin && !overlayWin.isDestroyed()) overlayWin.hide();

    if (type === 'resisted') {
      if (payload && payload.note) addParkingNote(payload.note);
      runtimeState.sessionResisted += 1;
      runtimeState.streak += 1;
      ensureDay().resisted += 1;
      savePersistedData(persistedData);
      sendWatcherCmd(`RESTORE ${distractionHwnd} ${safeHwnd}`);
      broadcastState();
      broadcastEvent({ type: 'resisted', detail: runtimeState.matchedLabel });
    } else if (type === 'zoneout') {
      runtimeState.sessionResisted += 1;
      runtimeState.streak += 1;
      ensureDay().resisted += 1;
      savePersistedData(persistedData);
      sendWatcherCmd(`RESTORE ${distractionHwnd} 0`);
      applyAction('select_mode', { mode: 'zoneout' });
      showMainWindow('zoneout');
    } else if (type === 'passed') {
      const sec = Number((payload && payload.allowSeconds) || 30);
      runtimeState.allowUntilTs = Date.now() + sec * 1000;
      sendWatcherCmd(`FOCUS ${distractionHwnd}`);
      broadcastEvent({ type: 'passed', detail: runtimeState.matchedLabel });
    }
  });

  ipcMain.on('focus:quit', () => {
    isQuitting = true;
    app.quit();
  });
}

// Single instance lock
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    showMainWindow();
  });

  app.whenReady().then(() => {
    Menu.setApplicationMenu(null);
    setupIpc();
    createMainWindow();
    createFloatingWindow();
    createOverlayWindow();
    createTray();
    startWinWatcher();

    // Authoritative 500ms tick + idle phone-check loop
    setInterval(() => {
      const now = Date.now();
      let changed = false;

      if (runtimeState.running && runtimeState.mode !== 'zoneout') {
        const delta = Math.floor((now - lastTickMs) / 1000);
        if (delta > 0) {
          lastTickMs += delta * 1000;
          runtimeState.elapsedSeconds += delta;
          changed = true;
          if (runtimeState.mode !== 'flow') {
            runtimeState.remainingSeconds = Math.max(0, runtimeState.remainingSeconds - delta);
            if (runtimeState.remainingSeconds <= 0) {
              const worked = runtimeState.totalSeconds;
              runtimeState.running = false;
              runtimeState.remainingSeconds = runtimeState.totalSeconds;
              runtimeState.elapsedSeconds = 0;
              completeSession(worked);
              return;
            }
          }
        }

        // Idle detection via native Electron powerMonitor
        if (runtimeState.idleCheckEnabled) {
          const idleSec = powerMonitor.getSystemIdleTime();
          if (idleSec >= runtimeState.idleThresholdSeconds) {
            if (!runtimeState.isIdleWarn) {
              runtimeState.isIdleWarn = true;
              changed = true;
            }
            if (!idleAlertSent) {
              idleAlertSent = true;
              broadcastEvent({ type: 'idle_alert', detail: String(idleSec) });
            }
          } else {
            if (runtimeState.isIdleWarn) {
              runtimeState.isIdleWarn = false;
              changed = true;
            }
            idleAlertSent = false;
          }
        } else if (runtimeState.isIdleWarn) {
          runtimeState.isIdleWarn = false;
          idleAlertSent = false;
          changed = true;
        }
      } else {
        lastTickMs = now;
        if (runtimeState.isIdleWarn) {
          runtimeState.isIdleWarn = false;
          changed = true;
        }
        idleAlertSent = false;
      }

      if (changed) broadcastState();
    }, 500);
  });

  app.on('before-quit', () => {
    isQuitting = true;
    sendWatcherCmd('QUIT');
    if (watcherProc) {
      try { watcherProc.kill(); } catch (_) {}
      watcherProc = null;
    }
  });

  app.on('window-all-closed', (e) => {
    if (!isQuitting) e.preventDefault();
  });
}
