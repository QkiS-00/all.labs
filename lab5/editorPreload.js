const { contextBridge, ipcRenderer } = require('electron');

function plainObjects(list) {
  return Array.from(list, (o) => ({
    type: String(o.type),
    x1: Number(o.x1), y1: Number(o.y1), x2: Number(o.x2), y2: Number(o.y2)
  }));
}

contextBridge.exposeInMainWorld('editorApi', {
  onSetShape: (callback) => {
    ipcRenderer.on('set-shape', (_event, type) => callback(String(type)));
  },
  selectShape: (type) => {
    ipcRenderer.send('toolbar:select', String(type));
  },
  registerShapes: (list) => {
    const plain = Array.from(list, (item) => ({ id: String(item.id), label: String(item.label) }));
    ipcRenderer.send('shapes:register', plain);
  },
  updateObjects: (list) => {
    ipcRenderer.send('objects:update', plainObjects(list));
  },
  onSelectObject: (callback) => {
    ipcRenderer.on('object:select', (_event, index) => callback(Number(index)));
  },
  onDeleteObject: (callback) => {
    ipcRenderer.on('object:delete', (_event, index) => callback(Number(index)));
  },
  onLoadObjects: (callback) => {
    ipcRenderer.on('objects:load', (_event, list) => callback(plainObjects(list)));
  }
});