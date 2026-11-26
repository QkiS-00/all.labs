const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('graphApi', {
  onData: (callback) => {
    ipcRenderer.on('data', (_event, data) => {
      const values = Array.isArray(data && data.values) ? data.values.map(Number) : [];
      callback(values.filter((v) => Number.isFinite(v)));
    });
  }
});