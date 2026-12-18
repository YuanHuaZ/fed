const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('focusAPI', {
  isElectron: true,
  getInitialState: () => ipcRenderer.invoke('focus:get-initial'),
  saveData: (data) => ipcRenderer.invoke('focus:save-data', data),
  action: (action, payload = {}) => ipcRenderer.invoke('focus:action', { action, payload }),
  minimizeToBar: () => ipcRenderer.send('focus:minimize-to-bar'),
  showMain: (tab) => ipcRenderer.send('focus:show-main', tab),
  quitApp: () => ipcRenderer.send('focus:quit'),

  // Floating bar actions
  openQuickNoteWindow: (open) => ipcRenderer.send('focus:toggle-quick-note-size', open),
  parkNote: (note) => ipcRenderer.invoke('focus:park-note', note),

  // Cooling overlay actions
  overlayAction: (type, payload = {}) => ipcRenderer.send('focus:overlay-action', { type, payload }),

  // Subscriptions
  onStateUpdate: (cb) => {
    const handler = (_ev, data) => cb(data);
    ipcRenderer.on('focus:state-update', handler);
    return () => ipcRenderer.removeListener('focus:state-update', handler);
  },
  onEvent: (cb) => {
    const handler = (_ev, ev) => cb(ev);
    ipcRenderer.on('focus:event', handler);
    return () => ipcRenderer.removeListener('focus:event', handler);
  },
  onOverlayShow: (cb) => {
    const handler = (_ev, info) => cb(info);
    ipcRenderer.on('focus:overlay-show', handler);
    return () => ipcRenderer.removeListener('focus:overlay-show', handler);
  },
  onSwitchTab: (cb) => {
    const handler = (_ev, tab) => cb(tab);
    ipcRenderer.on('focus:switch-tab', handler);
    return () => ipcRenderer.removeListener('focus:switch-tab', handler);
  }
});
