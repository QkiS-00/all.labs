const { BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');

const PRELOAD = path.join(__dirname, 'tablePreload.js');

const MARKUP = `<!DOCTYPE html>
<html lang="uk">
<head>
  <meta charset="UTF-8">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'">
  <title>Таблиця</title>
</head>
<body>
  <div class="wrap">
    <table id="grid">
      <thead><tr id="head"></tr></thead>
      <tbody id="body"></tbody>
    </table>
  </div>
  <div class="bar">
    <button id="delete" disabled>Видалити вибраний</button>
  </div>
</body>
</html>`;

const CSS = `
  html, body { margin: 0; height: 100%; font-family: sans-serif; font-size: 13px; }
  body { display: flex; flex-direction: column; }
  .wrap { flex: 1 1 0; min-height: 0; overflow: auto; }
  table { width: 100%; border-collapse: collapse; }
  th, td { padding: 4px 10px; text-align: left; border-bottom: 1px solid #d5d8de; }
  th { position: sticky; top: 0; background: #eceef1; }
  tbody tr { cursor: pointer; }
  tbody tr:hover { background: #eef3fc; }
  tbody tr.selected { background: #cfdcf7; }
  .bar { flex: none; padding: 8px; background: #eceef1; border-top: 1px solid #c4c8cf; text-align: right; }
  button { padding: 4px 12px; }
`;

class TableWindow {
  static byId = new Map(); 

  constructor({ title, columns, parent, width = 460, height = 380 }) {
    this.title = title;
    this.columns = columns.map(String);
    this.parent = parent;
    this.width = width;
    this.height = height;
    this.win = null;
    this.loaded = false;
    this.rows = [];
    this.selected = -1;
    this.listeners = { select: [], delete: [], closed: [] };
  }


  addListener(event, callback) {
    if (!Object.hasOwn(this.listeners, event)) {
      throw new Error('Невідома подія таблиці: ' + event);
    }
    this.listeners[event].push(callback);
    return this;
  }

  removeListener(event, callback) {
    if (!Object.hasOwn(this.listeners, event)) return;
    this.listeners[event] = this.listeners[event].filter((cb) => cb !== callback);
  }

  notify(event, ...args) {
    for (const callback of [...this.listeners[event]]) {
      callback(...args);
    }
  }

  isOpen() {
    return this.win !== null && !this.win.isDestroyed();
  }


  open() {
    if (this.isOpen()) {
      this.win.focus();
      return;
    }
    if (!fs.existsSync(PRELOAD)) {
      throw new Error('Не знайдено файл tablePreload.js поруч з tableWindow.js: ' + PRELOAD);
    }

    const win = new BrowserWindow({
      parent: this.parent,       
      modal: false,              
      width: this.width,
      height: this.height,
      title: this.title,
      minimizable: false,
      maximizable: false,
      webPreferences: {
        preload: PRELOAD,
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true
      }
    });
    win.setMenu(null);
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    win.webContents.on('will-navigate', (event) => event.preventDefault());
    win.on('page-title-updated', (event) => event.preventDefault());

    const id = win.webContents.id;
    this.win = win;
    this.loaded = false;
    TableWindow.byId.set(id, this);

    win.webContents.once('did-finish-load', () => {
      if (win.isDestroyed()) return;
      win.webContents.insertCSS(CSS);
      this.loaded = true;
      this.send();
    });
    win.on('closed', () => {
      TableWindow.byId.delete(id);
      this.win = null;
      this.loaded = false;
      this.notify('closed');
    });

    win.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(MARKUP));
  }

  close() {
    if (this.isOpen()) this.win.close();
  }

  toggle() {
    if (this.isOpen()) this.close();
    else this.open();
  }

  setRows(rows, selectedIndex = -1) {
    this.rows = rows.map((row) => row.map(String));
    this.selected = selectedIndex;
    this.send();
  }

  send() {
    if (this.isOpen() && this.loaded) {
      this.win.webContents.send('table:rows', {
        columns: this.columns,
        rows: this.rows,
        selected: this.selected
      });
    }
  }
}

ipcMain.on('table:select', (event, index) => {
  const table = TableWindow.byId.get(event.sender.id);
  if (table && Number.isInteger(index) && index >= 0) {
    table.selected = index;
    table.notify('select', index);
  }
});

ipcMain.on('table:delete', (event, index) => {
  const table = TableWindow.byId.get(event.sender.id);
  if (table && Number.isInteger(index) && index >= 0) {
    table.selected = -1;
    table.notify('delete', index);
  }
});

module.exports = { TableWindow };