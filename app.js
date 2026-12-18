(() => {
  const RING_CIRCUMFERENCE = 2 * Math.PI * 104; // ~653.45
  const DEFAULT_BLACKLIST = [
    'bilibili', '哔哩哔哩', 'b站',
    'tieba', '贴吧',
    'qq', 'wechat', 'weixin', '微信',
    'douyin', '抖音'
  ];

  const MODE_META = {
    m3: { label: '3分钟热身', minutes: 3, tag: '3分钟热身 · 零压力起步' },
    m5: { label: '5分钟耐力', minutes: 5, tag: '5分钟耐力 · 零切屏挑战' },
    m8: { label: '8分钟进阶', minutes: 8, tag: '8分钟进阶 · 熬过手痒期' },
    m15: { label: '15分钟稳态', minutes: 15, tag: '15分钟稳态 · 稳定专注' },
    m25: { label: '25分钟心流', minutes: 25, tag: '25分钟心流 · 深度沉浸' },
    flow: { label: '正计时心流', minutes: 0, tag: '正计时 · 看看能稳住多久' },
    zoneout: { label: '发呆模式', minutes: 0, tag: '风景降速 · 主动放空' }
  };

  function todayKey(offsetDays = 0) {
    const d = new Date();
    d.setDate(d.getDate() + offsetDays);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function formatMMSS(totalSec) {
    const sec = Math.max(0, Math.floor(totalSec));
    return `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
  }

  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  const el = {
    guardStatusPill: document.getElementById('guardStatusPill'),
    navBtns: Array.from(document.querySelectorAll('.nav-btn')),
    navParkingDot: document.getElementById('navParkingDot'),
    tabFocus: document.getElementById('tabFocus'),
    tabZoneOut: document.getElementById('tabZoneOut'),
    tabShield: document.getElementById('tabShield'),

    collapseToBarBtn: document.getElementById('collapseToBarBtn'),
    themeToggleBtn: document.getElementById('themeToggleBtn'),
    themeIcon: document.getElementById('themeIcon'),
    fullscreenBtn: document.getElementById('fullscreenBtn'),
    exitAppBtn: document.getElementById('exitAppBtn'),

    presetPills: Array.from(document.querySelectorAll('.preset-pill')),
    anchorInput: document.getElementById('anchorInput'),
    quickParkToggleBtn: document.getElementById('quickParkToggleBtn'),
    inlineParkForm: document.getElementById('inlineParkForm'),
    inlineParkInput: document.getElementById('inlineParkInput'),
    closeInlineParkBtn: document.getElementById('closeInlineParkBtn'),

    progressCircle: document.getElementById('progressCircle'),
    phaseTag: document.getElementById('phaseTag'),
    timeDisplay: document.getElementById('timeDisplay'),
    customMinsRow: document.getElementById('customMinsRow'),
    minus1Btn: document.getElementById('minus1Btn'),
    plus1Btn: document.getElementById('plus1Btn'),
    plus5Btn: document.getElementById('plus5Btn'),
    streakCountText: document.getElementById('streakCountText'),
    sessionResistedText: document.getElementById('sessionResistedText'),
    sessionBlockedText: document.getElementById('sessionBlockedText'),

    startPauseBtn: document.getElementById('startPauseBtn'),
    startPauseIcon: document.getElementById('startPauseIcon'),
    startPauseText: document.getElementById('startPauseText'),
    urgeZoneBtn: document.getElementById('urgeZoneBtn'),
    relapseBtn: document.getElementById('relapseBtn'),
    finishEarlyBtn: document.getElementById('finishEarlyBtn'),
    resetBtn: document.getElementById('resetBtn'),

    // Zone-Out
    sceneChips: Array.from(document.querySelectorAll('#sceneChips .glass-chip')),
    zoneMatchSoundBtn: document.getElementById('zoneMatchSoundBtn'),
    zoneSpeedBtn: document.getElementById('zoneSpeedBtn'),
    zoneFullscreenBtn: document.getElementById('zoneFullscreenBtn'),
    zoneTimerText: document.getElementById('zoneTimerText'),
    zoneCanvasWrap: document.getElementById('zoneCanvasWrap'),
    zoneOutCanvas: document.getElementById('zoneOutCanvas'),
    zoneOverlayHint: document.getElementById('zoneOverlayHint'),
    zoneUrgeBanner: document.getElementById('zoneUrgeBanner'),
    zoneUrgeCountdown: document.getElementById('zoneUrgeCountdown'),
    zoneBackToFocusBtn: document.getElementById('zoneBackToFocusBtn'),
    returnFocusBtn: document.getElementById('returnFocusBtn'),

    // Audio
    volumeSlider: document.getElementById('volumeSlider'),
    soundChips: Array.from(document.querySelectorAll('#soundChips .chip')),

    // Guardrail & Lists
    guardModeSelect: document.getElementById('guardModeSelect'),
    blacklistChips: document.getElementById('blacklistChips'),
    blacklistForm: document.getElementById('blacklistForm'),
    blacklistInput: document.getElementById('blacklistInput'),
    idleCheckToggle: document.getElementById('idleCheckToggle'),
    idleSecondsInput: document.getElementById('idleSecondsInput'),
    floatingBarCheckbox: document.getElementById('floatingBarCheckbox'),

    parkingForm: document.getElementById('parkingForm'),
    parkingInput: document.getElementById('parkingInput'),
    parkingList: document.getElementById('parkingList'),
    parkingCountBadge: document.getElementById('parkingCountBadge'),
    taskForm: document.getElementById('taskForm'),
    taskInput: document.getElementById('taskInput'),
    taskList: document.getElementById('taskList'),
    taskCountBadge: document.getElementById('taskCountBadge'),

    dailyGoalInput: document.getElementById('dailyGoalInput'),
    statMinutes: document.getElementById('statMinutes'),
    statResisted: document.getElementById('statResisted'),
    statBlocked: document.getElementById('statBlocked'),
    statAvgRelapse: document.getElementById('statAvgRelapse'),
    goalFill: document.getElementById('goalFill'),
    historyBars: document.getElementById('historyBars'),

    completeModal: document.getElementById('completeModal'),
    completeSummary: document.getElementById('completeSummary'),
    completeParkingPreview: document.getElementById('completeParkingPreview'),
    completeParkingList: document.getElementById('completeParkingList'),
    completeZoneBtn: document.getElementById('completeZoneBtn'),
    nextRoundBtn: document.getElementById('nextRoundBtn'),
    closeCompleteBtn: document.getElementById('closeCompleteBtn'),
    toastBanner: document.getElementById('toastBanner')
  };

  let appData = {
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

  let activeTab = 'focus'; // focus | zoneout | shield
  let currentMode = 'm5';
  let lastFocusMode = 'm5';
  let totalSeconds = 300;
  let remainingSeconds = 300;
  let elapsedSeconds = 0;
  let running = false;
  let timerHandle = null;
  let activeTaskId = null;
  let sessionBlocked = 0;
  let sessionResisted = 0;
  let streak = 0;

  let zoneEngine = null;
  let zoneSeconds = 0;
  let zoneTimerHandle = null;
  let urgeModeActive = false;
  let urgeCountdown = 30;
  let urgeInterval = null;
  let wasRunningBeforeZone = false;

  const isElectron = Boolean(window.focusAPI && window.focusAPI.isElectron);
  let serverOnline = false;
  let hydratedFromServer = false;
  let toastTimer = null;

  function showToast(msg) {
    el.toastBanner.textContent = msg;
    el.toastBanner.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.toastBanner.classList.add('hidden'), 2800);
  }

  function ensureDay(key = todayKey()) {
    if (!appData.days[key]) {
      appData.days[key] = { minutes: 0, sessions: 0, resisted: 0, blocked: 0 };
    }
    return appData.days[key];
  }

  async function loadData() {
    if (isElectron) {
      try {
        const res = await window.focusAPI.getInitialState();
        if (res && res.data) {
          appData = Object.assign(appData, res.data);
          if (!appData.settings) appData.settings = {};
          if (!Array.isArray(appData.settings.blacklist) || appData.settings.blacklist.length === 0) {
            appData.settings.blacklist = DEFAULT_BLACKLIST.slice();
          }
          if (!Array.isArray(appData.tasks)) appData.tasks = [];
          if (!Array.isArray(appData.parking)) appData.parking = [];
          if (!appData.days) appData.days = {};
          if (!Array.isArray(appData.relapsePoints)) appData.relapsePoints = [];
        }
        serverOnline = true;
        if (res && res.state) applyServerState(res.state, res.data);
        return;
      } catch (_) {}
    }
    try {
      const local = localStorage.getItem('focus_anchor_v2');
      if (local) appData = Object.assign(appData, JSON.parse(local));
    } catch (_) {}
  }

  function saveData() {
    try { localStorage.setItem('focus_anchor_v2', JSON.stringify(appData)); } catch (_) {}
    if (isElectron) {
      window.focusAPI.saveData(appData).catch(() => {});
    }
  }

  async function sendAction(action, payload = {}) {
    if (isElectron) {
      try {
        const json = await window.focusAPI.action(action, payload);
        serverOnline = true;
        if (json && json.state) applyServerState(json.state, json.data);
        return true;
      } catch (_) {}
    }
    return false;
  }

  function setSoundChip(soundMode) {
    el.soundChips.forEach((c) => c.classList.toggle('active', c.dataset.sound === soundMode));
    if (window.focusAudio) window.focusAudio.startAmbient(soundMode);
  }

  function switchTab(tab, opts = {}) {
    activeTab = tab;
    el.navBtns.forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
    el.tabFocus.classList.toggle('hidden', tab !== 'focus');
    el.tabZoneOut.classList.toggle('hidden', tab !== 'zoneout');
    el.tabShield.classList.toggle('hidden', tab !== 'shield');

    if (tab === 'zoneout') {
      startZoneOutVisual(Boolean(opts.isUrge));
      if (!opts.fromServer && serverOnline && currentMode !== 'zoneout') {
        sendAction('select_mode', { mode: 'zoneout' });
      }
    } else {
      stopZoneOutVisual();
      if (!opts.fromServer && currentMode === 'zoneout') {
        leaveZoneOutMode(false, tab);
        return;
      }
    }
    updateDocumentTitle();
  }

  function startZoneOutVisual(isUrge = false) {
    zoneSeconds = 0;
    el.zoneTimerText.textContent = '00:00';
    clearInterval(zoneTimerHandle);
    zoneTimerHandle = setInterval(() => {
      zoneSeconds++;
      el.zoneTimerText.textContent = formatMMSS(zoneSeconds);
      updateDocumentTitle();
    }, 1000);

    if (isUrge) {
      urgeModeActive = true;
      urgeCountdown = 30;
      el.zoneUrgeCountdown.textContent = '30';
      el.zoneUrgeBanner.classList.remove('hidden');
      clearInterval(urgeInterval);
      urgeInterval = setInterval(() => {
        urgeCountdown--;
        el.zoneUrgeCountdown.textContent = String(Math.max(0, urgeCountdown));
        if (urgeCountdown <= 0) {
          clearInterval(urgeInterval);
          urgeInterval = null;
        }
      }, 1000);
    } else {
      urgeModeActive = false;
      el.zoneUrgeBanner.classList.add('hidden');
    }

    if (zoneEngine) {
      zoneEngine.start();
      setTimeout(() => zoneEngine.resize(), 30);
    }
  }

  function stopZoneOutVisual() {
    clearInterval(zoneTimerHandle);
    zoneTimerHandle = null;
    clearInterval(urgeInterval);
    urgeInterval = null;
    if (zoneEngine) zoneEngine.stop();
  }

  function enterZoneOutMode(isUrge = false) {
    wasRunningBeforeZone = running;
    stopLocalTimer();
    currentMode = 'zoneout';
    switchTab('zoneout', { isUrge });
  }

  function leaveZoneOutMode(resumeFocus = false, targetTab = 'focus') {
    const hadUrge = urgeModeActive;
    urgeModeActive = false;
    stopZoneOutVisual();

    const shouldResume = resumeFocus || wasRunningBeforeZone;
    wasRunningBeforeZone = false;

    if (serverOnline) {
      sendAction('leave_zoneout', { resume: shouldResume, urgeResisted: hadUrge });
      if (hadUrge) showToast('冲动退散，成功抵御分心 +1');
    } else {
      if (hadUrge) {
        sessionResisted++;
        streak++;
        ensureDay().resisted++;
        saveData();
        showToast('冲动退散，成功抵御分心 +1');
      }
      currentMode = lastFocusMode;
      if (shouldResume) startLocalTimer();
    }

    activeTab = targetTab;
    el.navBtns.forEach((b) => b.classList.toggle('active', b.dataset.tab === targetTab));
    el.tabFocus.classList.toggle('hidden', targetTab !== 'focus');
    el.tabZoneOut.classList.toggle('hidden', targetTab !== 'zoneout');
    el.tabShield.classList.toggle('hidden', targetTab !== 'shield');
    renderTimer();
    renderStats();
  }

  function applyTheme(theme) {
    appData.settings.theme = theme;
    document.documentElement.setAttribute('data-theme', theme);
    el.themeIcon.textContent = theme === 'paper' ? '☀️' : '🌙';
    saveData();
  }

  function updateDocumentTitle() {
    if (activeTab === 'zoneout' || currentMode === 'zoneout') {
      document.title = `[发呆 ${formatMMSS(zoneSeconds)}] 定心 FocusAnchor`;
      return;
    }
    if (running) {
      const t = currentMode === 'flow' ? formatMMSS(elapsedSeconds) : formatMMSS(remainingSeconds);
      const anchor = el.anchorInput.value.trim();
      document.title = `[${t}] ${anchor || '专注中'} - 定心 FocusAnchor`;
    } else {
      document.title = '定心 FocusAnchor';
    }
  }

  function renderTimer() {
    const displaySec = currentMode === 'flow' ? elapsedSeconds : remainingSeconds;
    el.timeDisplay.textContent = formatMMSS(displaySec);

    let ratio = 1;
    if (currentMode === 'flow') {
      ratio = (elapsedSeconds % 60) / 60 || (elapsedSeconds > 0 ? 1 : 0);
    } else if (totalSeconds > 0) {
      ratio = Math.max(0, Math.min(1, remainingSeconds / totalSeconds));
    }
    el.progressCircle.style.strokeDasharray = RING_CIRCUMFERENCE.toFixed(2);
    el.progressCircle.style.strokeDashoffset = (RING_CIRCUMFERENCE * (1 - ratio)).toFixed(2);

    el.streakCountText.textContent = String(streak);
    el.sessionResistedText.textContent = String(sessionResisted);
    el.sessionBlockedText.textContent = String(sessionBlocked);

    const focusMode = currentMode === 'zoneout' ? lastFocusMode : currentMode;
    el.presetPills.forEach((p) => p.classList.toggle('active', p.dataset.mode === focusMode));
    if (MODE_META[focusMode]) el.phaseTag.textContent = MODE_META[focusMode].tag;

    document.body.classList.toggle('is-running', running);
    el.startPauseIcon.textContent = running ? '⏸' : '▶';
    el.startPauseText.textContent = running ? '暂停' : elapsedSeconds > 0 ? '继续专注' : '开始专注';
    el.finishEarlyBtn.style.display = elapsedSeconds >= 10 ? 'inline-flex' : 'none';
    el.customMinsRow.style.visibility = focusMode === 'flow' || running ? 'hidden' : 'visible';

    updateDocumentTitle();
  }

  function stopLocalTimer() {
    if (timerHandle) {
      clearInterval(timerHandle);
      timerHandle = null;
    }
    running = false;
  }

  function startLocalTimer() {
    if (running) return;
    running = true;
    let lastTickMs = Date.now();
    renderTimer();
    timerHandle = setInterval(() => {
      const now = Date.now();
      const delta = Math.floor((now - lastTickMs) / 1000);
      if (delta <= 0) return;
      lastTickMs += delta * 1000;
      elapsedSeconds += delta;
      if (currentMode !== 'flow') {
        remainingSeconds = Math.max(0, remainingSeconds - delta);
        if (remainingSeconds <= 0) {
          stopLocalTimer();
          const worked = totalSeconds;
          remainingSeconds = totalSeconds;
          elapsedSeconds = 0;
          renderTimer();
          const mins = Math.max(1, Math.round(worked / 60));
          const day = ensureDay();
          day.minutes += mins;
          day.sessions += 1;
          streak += 1;
          saveData();
          renderStats();
          showCompletionModal(mins, el.anchorInput.value.trim(), sessionResisted);
          return;
        }
      }
      renderTimer();
    }, 500);
  }

  function selectFocusMode(mode) {
    stopLocalTimer();
    if (serverOnline) {
      sendAction('select_mode', { mode });
      return;
    }
    currentMode = mode;
    lastFocusMode = mode;
    const meta = MODE_META[mode];
    totalSeconds = meta.minutes * 60;
    remainingSeconds = totalSeconds;
    elapsedSeconds = 0;
    sessionBlocked = 0;
    sessionResisted = 0;
    renderTimer();
  }

  function toggleStartPause() {
    if (activeTab === 'zoneout' || currentMode === 'zoneout') {
      leaveZoneOutMode(true);
      return;
    }
    if (serverOnline) {
      sendAction('toggle_start');
      return;
    }
    if (running) {
      stopLocalTimer();
      renderTimer();
    } else {
      startLocalTimer();
    }
  }

  function adjustMinutes(delta) {
    if (running || currentMode === 'flow' || currentMode === 'zoneout') return;
    if (serverOnline) {
      sendAction('adjust_minutes', { delta });
      return;
    }
    const next = Math.max(1, Math.min(90, Math.round(totalSeconds / 60) + delta));
    totalSeconds = next * 60;
    remainingSeconds = totalSeconds;
    elapsedSeconds = 0;
    renderTimer();
  }

  function showCompletionModal(mins, anchorText, resistedCount) {
    if (window.focusAudio) window.focusAudio.playChime('complete');
    el.completeSummary.textContent = `刚刚稳住了「${anchorText || '本轮专注'}」，连续坚持 ${mins} 分钟（抵御切屏 ${resistedCount} 次）。`;
    if (appData.parking.length > 0) {
      el.completeParkingPreview.classList.remove('hidden');
      el.completeParkingList.innerHTML = appData.parking
        .slice(0, 5)
        .map((p) => `<li>${escapeHtml(p.text)} <small>(${p.time})</small></li>`)
        .join('');
    } else {
      el.completeParkingPreview.classList.add('hidden');
    }
    el.completeModal.classList.remove('hidden');
  }

  function applyServerState(st, serverData) {
    if (!st) return;
    const prevMode = currentMode;
    running = Boolean(st.running);
    currentMode = st.mode || 'm5';
    lastFocusMode = st.lastFocusMode || (currentMode === 'zoneout' ? 'm5' : currentMode);
    totalSeconds = Number(st.totalSeconds || 0);
    remainingSeconds = Number(st.remainingSeconds || 0);
    elapsedSeconds = Number(st.elapsedSeconds || 0);
    streak = Number(st.streak || 0);
    sessionBlocked = Number(st.sessionBlocked || 0);
    sessionResisted = Number(st.sessionResisted || 0);

    if (typeof st.guardConnected === 'boolean') {
      if (st.guardConnected) {
        el.guardStatusPill.textContent = '🛡️ 桌面守卫在线';
        el.guardStatusPill.classList.add('online');
        el.guardStatusPill.classList.remove('offline');
      } else {
        el.guardStatusPill.textContent = '桌面应用模式';
        el.guardStatusPill.classList.add('offline');
        el.guardStatusPill.classList.remove('online');
      }
    }

    if (typeof st.floatingBarEnabled === 'boolean') {
      appData.settings.floatingBarEnabled = st.floatingBarEnabled;
      el.floatingBarCheckbox.checked = st.floatingBarEnabled;
    }

    if (!hydratedFromServer) {
      hydratedFromServer = true;
      if (st.task && !el.anchorInput.value) el.anchorInput.value = st.task;
    }

    if (currentMode === 'zoneout' && prevMode !== 'zoneout' && activeTab !== 'zoneout') {
      switchTab('zoneout', { fromServer: true });
    } else if (currentMode !== 'zoneout' && prevMode === 'zoneout' && activeTab === 'zoneout') {
      switchTab('focus', { fromServer: true });
    }

    if (serverData && typeof serverData === 'object') {
      const parkingChanged = JSON.stringify(appData.parking) !== JSON.stringify(serverData.parking || []);
      const statsChanged =
        JSON.stringify(appData.days) !== JSON.stringify(serverData.days || {}) ||
        JSON.stringify(appData.relapsePoints) !== JSON.stringify(serverData.relapsePoints || []);
      if (parkingChanged) {
        appData.parking = serverData.parking || [];
        renderParking();
      }
      if (statsChanged) {
        appData.days = serverData.days || {};
        appData.relapsePoints = serverData.relapsePoints || [];
        renderStats();
      }
    }
    renderTimer();
  }

  function renderBlacklist() {
    el.blacklistChips.innerHTML = appData.settings.blacklist
      .map((kw, idx) => `<span class="bl-chip">${escapeHtml(kw)}<button type="button" data-idx="${idx}" title="移除">×</button></span>`)
      .join('');
    el.blacklistChips.querySelectorAll('button').forEach((btn) => {
      btn.addEventListener('click', () => {
        appData.settings.blacklist.splice(Number(btn.dataset.idx), 1);
        saveData();
        renderBlacklist();
      });
    });
  }

  function renderParking() {
    const count = appData.parking.length;
    el.parkingCountBadge.textContent = String(count);
    el.navParkingDot.textContent = String(count);
    el.navParkingDot.classList.toggle('hidden', count === 0);

    if (count === 0) {
      el.parkingList.innerHTML = '<li class="empty-hint">暂无杂念。想到要回微信/查B站时先丢进来</li>';
      return;
    }
    el.parkingList.innerHTML = appData.parking
      .map((item) => `
        <li class="list-item" data-id="${item.id}">
          <div class="list-item-main">
            <span class="list-item-text" title="${escapeHtml(item.text)}">${escapeHtml(item.text)}</span>
            <span class="item-time">${escapeHtml(item.time)}</span>
          </div>
          <div class="item-actions">
            <button class="mini-btn" data-act="to-task" title="转为小步任务">↗</button>
            <button class="mini-btn" data-act="del" title="删掉">✕</button>
          </div>
        </li>`)
      .join('');

    el.parkingList.querySelectorAll('.mini-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.closest('.list-item').dataset.id;
        const idx = appData.parking.findIndex((p) => p.id === id);
        if (idx === -1) return;
        if (btn.dataset.act === 'to-task') {
          appData.tasks.unshift({ id: uid(), text: appData.parking[idx].text, done: false });
          appData.parking.splice(idx, 1);
          renderTasks();
          showToast('已转入今日小步清单');
        } else {
          appData.parking.splice(idx, 1);
        }
        saveData();
        renderParking();
      });
    });
  }

  function renderTasks() {
    const pending = appData.tasks.filter((t) => !t.done).length;
    el.taskCountBadge.textContent = String(pending);
    if (appData.tasks.length === 0) {
      el.taskList.innerHTML = '<li class="empty-hint">把大任务拆成 5~15 分钟的小步，点一下即可设为锚点</li>';
      return;
    }
    el.taskList.innerHTML = appData.tasks
      .map((t) => `
        <li class="list-item ${t.done ? 'is-done' : ''} ${t.id === activeTaskId ? 'is-active-task' : ''}" data-id="${t.id}">
          <div class="list-item-main" data-act="select">
            <input type="checkbox" ${t.done ? 'checked' : ''} data-act="toggle" />
            <span class="list-item-text" title="${escapeHtml(t.text)}">${escapeHtml(t.text)}</span>
          </div>
          <div class="item-actions">
            <button class="mini-btn" data-act="del" title="删除">✕</button>
          </div>
        </li>`)
      .join('');

    el.taskList.querySelectorAll('.list-item').forEach((row) => {
      const id = row.dataset.id;
      row.querySelector('[data-act="toggle"]').addEventListener('click', (e) => {
        e.stopPropagation();
        const task = appData.tasks.find((t) => t.id === id);
        if (task) {
          task.done = !task.done;
          saveData();
          renderTasks();
        }
      });
      row.querySelector('[data-act="select"]').addEventListener('click', () => {
        const task = appData.tasks.find((t) => t.id === id);
        if (task) {
          activeTaskId = task.id;
          el.anchorInput.value = task.text;
          if (serverOnline) sendAction('set_task', { task: task.text });
          renderTasks();
          switchTab('focus');
          showToast(`已锁定锚点：${task.text}`);
        }
      });
      row.querySelector('[data-act="del"]').addEventListener('click', () => {
        appData.tasks = appData.tasks.filter((t) => t.id !== id);
        if (activeTaskId === id) activeTaskId = null;
        saveData();
        renderTasks();
      });
    });
  }

  function renderStats() {
    const day = ensureDay();
    el.statMinutes.textContent = String(day.minutes);
    el.statResisted.textContent = String(day.resisted);
    el.statBlocked.textContent = String(day.blocked);
    el.statAvgRelapse.textContent = appData.relapsePoints.length > 0
      ? (appData.relapsePoints.reduce((a, b) => a + b, 0) / appData.relapsePoints.length).toFixed(1)
      : '-';

    const goal = Math.max(10, Number(appData.settings.dailyGoal || 60));
    el.dailyGoalInput.value = String(goal);
    el.goalFill.style.width = `${Math.min(100, Math.round((day.minutes / goal) * 100))}%`;

    const days7 = [];
    for (let i = -6; i <= 0; i++) {
      const key = todayKey(i);
      days7.push({
        label: i === 0 ? '今天' : key.slice(5),
        mins: (appData.days[key] && appData.days[key].minutes) || 0,
        isToday: i === 0
      });
    }
    const maxMins = Math.max(goal, ...days7.map((d) => d.mins), 10);
    el.historyBars.innerHTML = days7
      .map((d) => `
        <div class="day-col ${d.isToday ? 'is-today' : ''}" title="${d.label}: ${d.mins} 分钟">
          <div class="day-bar-track"><div class="day-bar-fill" style="height:${Math.max(8, Math.round((d.mins / maxMins) * 100))}%"></div></div>
          <span class="day-label">${d.label}</span>
        </div>`)
      .join('');
  }

  function addParkingItem(rawText) {
    const txt = String(rawText || '').trim();
    if (!txt) return;
    const now = new Date();
    const time = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    appData.parking.unshift({ id: uid(), text: txt, time });
    saveData();
    renderParking();
    showToast('已记入杂念箱，继续手头的事吧');
  }

  function handleAppEvent(ev) {
    if (!ev) return;
    if (ev.type === 'session_completed') {
      showCompletionModal(ev.mins || 1, ev.task || el.anchorInput.value.trim(), ev.resisted || 0);
    } else if (ev.type === 'resisted') {
      showToast(`成功抵御切屏【${ev.detail || '分心窗口'}】，连击 +1`);
    } else if (ev.type === 'passed') {
      showToast(`已放行【${ev.detail || '窗口'}】30秒`);
    } else if (ev.type === 'idle_alert') {
      if (window.focusAudio) window.focusAudio.playChime('nudge');
      showToast('键鼠静默提醒：注意别顺手抓手机哦');
    } else if (ev.type === 'park_note') {
      showToast('杂念已同步到暂存箱');
    }
  }

  function bindEvents() {
    el.navBtns.forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });

    el.presetPills.forEach((pill) => {
      pill.addEventListener('click', () => selectFocusMode(pill.dataset.mode));
    });

    el.anchorInput.addEventListener('input', () => {
      if (serverOnline) sendAction('set_task', { task: el.anchorInput.value.trim() });
    });

    el.quickParkToggleBtn.addEventListener('click', () => {
      el.inlineParkForm.classList.toggle('hidden');
      if (!el.inlineParkForm.classList.contains('hidden')) el.inlineParkInput.focus();
    });

    el.closeInlineParkBtn.addEventListener('click', () => {
      el.inlineParkForm.classList.add('hidden');
    });

    el.inlineParkForm.addEventListener('submit', (e) => {
      e.preventDefault();
      addParkingItem(el.inlineParkInput.value);
      el.inlineParkInput.value = '';
      el.inlineParkForm.classList.add('hidden');
    });

    el.startPauseBtn.addEventListener('click', toggleStartPause);
    el.urgeZoneBtn.addEventListener('click', () => enterZoneOutMode(true));
    el.zoneBackToFocusBtn.addEventListener('click', () => leaveZoneOutMode(true));
    el.returnFocusBtn.addEventListener('click', () => leaveZoneOutMode(false));

    el.relapseBtn.addEventListener('click', () => {
      const mins = Math.max(0.5, Number((elapsedSeconds / 60).toFixed(1)));
      if (serverOnline) {
        sendAction('relapse');
      } else {
        appData.relapsePoints.push(mins);
        if (appData.relapsePoints.length > 30) appData.relapsePoints.shift();
        streak = 0;
        saveData();
        renderTimer();
        renderStats();
      }
      showToast(`已记录第 ${mins} 分钟破功，把手机放远继续下一段`);
    });

    el.finishEarlyBtn.addEventListener('click', () => {
      if (elapsedSeconds < 10) return;
      if (serverOnline) {
        sendAction('finish_early');
        return;
      }
      const worked = elapsedSeconds;
      stopLocalTimer();
      elapsedSeconds = 0;
      remainingSeconds = totalSeconds;
      renderTimer();
      const mins = Math.max(1, Math.round(worked / 60));
      ensureDay().minutes += mins;
      ensureDay().sessions += 1;
      streak++;
      saveData();
      renderStats();
      showCompletionModal(mins, el.anchorInput.value.trim(), sessionResisted);
    });

    el.resetBtn.addEventListener('click', () => {
      if (serverOnline) {
        sendAction('reset');
        return;
      }
      stopLocalTimer();
      remainingSeconds = totalSeconds;
      elapsedSeconds = 0;
      sessionBlocked = 0;
      sessionResisted = 0;
      renderTimer();
    });

    el.minus1Btn.addEventListener('click', () => adjustMinutes(-1));
    el.plus1Btn.addEventListener('click', () => adjustMinutes(1));
    el.plus5Btn.addEventListener('click', () => adjustMinutes(5));

    // Zone-out controls
    el.sceneChips.forEach((chip) => {
      chip.addEventListener('click', () => {
        el.sceneChips.forEach((c) => c.classList.remove('active'));
        chip.classList.add('active');
        if (zoneEngine) zoneEngine.setScene(chip.dataset.scene);
      });
    });

    el.zoneMatchSoundBtn.addEventListener('click', () => {
      if (!zoneEngine) return;
      const rec = zoneEngine.getRecommendedSound(zoneEngine.scene);
      setSoundChip(rec);
      showToast('已匹配当前风景的环境白噪音');
    });

    el.zoneSpeedBtn.addEventListener('click', () => {
      if (!zoneEngine) return;
      if (zoneEngine.speed < 0.8) {
        zoneEngine.setSpeed(1.0);
        el.zoneSpeedBtn.textContent = '舒缓';
      } else {
        zoneEngine.setSpeed(0.55);
        el.zoneSpeedBtn.textContent = '极慢';
      }
    });

    el.zoneFullscreenBtn.addEventListener('click', () => {
      if (!document.fullscreenElement) el.zoneCanvasWrap.requestFullscreen().catch(() => {});
      else document.exitFullscreen().catch(() => {});
    });

    document.addEventListener('fullscreenchange', () => {
      setTimeout(() => { if (zoneEngine && activeTab === 'zoneout') zoneEngine.resize(); }, 60);
    });

    // Topbar
    el.collapseToBarBtn.addEventListener('click', () => {
      if (isElectron) {
        window.focusAPI.minimizeToBar();
      }
    });

    el.themeToggleBtn.addEventListener('click', () => {
      applyTheme(appData.settings.theme === 'ink' ? 'paper' : 'ink');
    });

    el.fullscreenBtn.addEventListener('click', () => {
      if (!document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => {});
      else document.exitFullscreen().catch(() => {});
    });

    el.exitAppBtn.addEventListener('click', () => {
      if (isElectron) {
        window.focusAPI.quitApp();
      } else {
        window.close();
      }
    });

    // Sound dock
    el.volumeSlider.addEventListener('input', () => {
      const vol = Number(el.volumeSlider.value) / 100;
      appData.settings.volume = vol;
      if (window.focusAudio) window.focusAudio.setVolume(vol);
      saveData();
    });

    el.soundChips.forEach((chip) => {
      chip.addEventListener('click', () => setSoundChip(chip.dataset.sound));
    });

    // Guardrail settings
    el.guardModeSelect.addEventListener('change', () => {
      appData.settings.guardMode = el.guardModeSelect.value;
      saveData();
    });

    el.blacklistForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const kw = el.blacklistInput.value.trim();
      if (!kw) return;
      if (!appData.settings.blacklist.includes(kw)) {
        appData.settings.blacklist.push(kw);
        saveData();
        renderBlacklist();
      }
      el.blacklistInput.value = '';
    });

    el.idleCheckToggle.addEventListener('change', () => {
      appData.settings.idleCheckEnabled = el.idleCheckToggle.checked;
      saveData();
    });

    el.idleSecondsInput.addEventListener('change', () => {
      const v = Math.max(15, Math.min(300, Number(el.idleSecondsInput.value) || 45));
      appData.settings.idleThresholdSeconds = v;
      el.idleSecondsInput.value = String(v);
      saveData();
    });

    el.floatingBarCheckbox.addEventListener('change', () => {
      appData.settings.floatingBarEnabled = el.floatingBarCheckbox.checked;
      saveData();
      showToast(el.floatingBarCheckbox.checked ? '已开启顶置悬浮条' : '已隐藏顶置条（点窗口 × 时仍会自动切出）');
    });

    el.parkingForm.addEventListener('submit', (e) => {
      e.preventDefault();
      addParkingItem(el.parkingInput.value);
      el.parkingInput.value = '';
    });

    el.taskForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const txt = el.taskInput.value.trim();
      if (!txt) return;
      appData.tasks.unshift({ id: uid(), text: txt, done: false });
      el.taskInput.value = '';
      saveData();
      renderTasks();
    });

    el.dailyGoalInput.addEventListener('change', () => {
      appData.settings.dailyGoal = Math.max(10, Math.min(600, Number(el.dailyGoalInput.value) || 60));
      saveData();
      renderStats();
    });

    el.completeZoneBtn.addEventListener('click', () => {
      el.completeModal.classList.add('hidden');
      enterZoneOutMode(false);
    });
    el.nextRoundBtn.addEventListener('click', () => {
      el.completeModal.classList.add('hidden');
      toggleStartPause();
    });
    el.closeCompleteBtn.addEventListener('click', () => el.completeModal.classList.add('hidden'));

    document.addEventListener('keydown', (e) => {
      const tag = document.activeElement ? document.activeElement.tagName : '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.code === 'Space') {
        e.preventDefault();
        toggleStartPause();
      } else if (e.key === 'z' || e.key === 'Z') {
        e.preventDefault();
        if (activeTab === 'zoneout') leaveZoneOutMode(false);
        else enterZoneOutMode(false);
      } else if (e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        if (activeTab !== 'focus') switchTab('focus');
        el.inlineParkForm.classList.remove('hidden');
        el.inlineParkInput.focus();
      } else if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        el.fullscreenBtn.click();
      }
    });
  }

  async function init() {
    await loadData();
    applyTheme(appData.settings.theme || 'ink');

    el.guardModeSelect.value = appData.settings.guardMode || 'cooling';
    el.idleCheckToggle.checked = appData.settings.idleCheckEnabled !== false;
    el.idleSecondsInput.value = String(appData.settings.idleThresholdSeconds || 45);
    el.floatingBarCheckbox.checked = appData.settings.floatingBarEnabled !== false;
    el.volumeSlider.value = String(Math.round((appData.settings.volume || 0.35) * 100));
    if (window.focusAudio) window.focusAudio.setVolume(appData.settings.volume || 0.35);

    zoneEngine = new window.ZoneOutEngine(el.zoneOutCanvas, el.zoneOverlayHint);
    window.addEventListener('resize', () => {
      if (zoneEngine && activeTab === 'zoneout') zoneEngine.resize();
    });

    renderBlacklist();
    renderParking();
    renderTasks();
    renderStats();
    bindEvents();

    if (isElectron) {
      window.focusAPI.onStateUpdate((payload) => {
        if (payload && payload.state) applyServerState(payload.state, payload.data);
      });
      window.focusAPI.onEvent(handleAppEvent);
      window.focusAPI.onSwitchTab((tab) => {
        if (tab) switchTab(tab, { fromServer: true });
      });
    } else {
      el.guardStatusPill.textContent = '独立预览模式';
      el.guardStatusPill.classList.add('offline');
      selectFocusMode('m5');
    }
  }

  init();
})();
