const { app, BrowserWindow, Menu, dialog, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');
const { TableWindow } = require('./tableWindow');
const objectFile = require('./objectFile');

const APP_NAME = 'Lab5';
const MAX_SHAPES = 32;
const MAX_OBJECTS = 1000;
const MAX_FILE_SIZE = 1024 * 1024;
const ID_PATTERN = /^[a-z][a-z0-9_-]{0,31}$/;

class EditorApp {
  constructor() {
    this.win = null;
    this.table = null;         
    this.shapes = [];        
    this.current = null;       
    this.shapeItems = [];     
    this.objects = [];        
    this.selectedIndex = -1;  
  }

  start() {
    app.whenReady().then(() => this.createWindow());
    app.on('window-all-closed', () => app.quit());
    app.on('before-quit', () => this.onBeforeQuit());
  }

  createWindow() {
    const preload = path.join(__dirname, 'editorPreload.js');
    if (!fs.existsSync(preload)) {
      throw new Error('Не знайдено файл editorPreload.js поруч з lab5.js: ' + preload);
    }

    this.win = new BrowserWindow({
      width: 900,
      height: 600,
      title: APP_NAME,
      webPreferences: {
        preload,
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true
      }
    });
    this.win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    this.win.webContents.on('will-navigate', (event) => event.preventDefault());

    this.table = new TableWindow({
      title: 'Таблиця об’єктів',
      columns: ['№', 'Тип', 'x1', 'y1', 'x2', 'y2'],
      parent: this.win
    });
    this.table.addListener('select', (index) => this.onTableSelect(index));
    this.table.addListener('delete', (index) => this.onTableDelete(index));
    this.table.addListener('closed', () => this.onTableClosed());

    ipcMain.on('shapes:register', (event, list) => this.onRegisterShapes(event, list));
    ipcMain.on('toolbar:select', (event, id) => this.onToolbarSelect(event, id));
    ipcMain.on('objects:update', (event, list) => this.onObjectsUpdate(event, list));

    Menu.setApplicationMenu(null);
    this.win.loadFile('index.html');
  }

  isFromPage(event) {
    return Boolean(this.win) && !this.win.isDestroyed() && event.sender === this.win.webContents;
  }

  validateShapes(list) {
    if (!Array.isArray(list) || list.length === 0 || list.length > MAX_SHAPES) return null;
    const ids = new Set();
    const result = [];
    for (const item of list) {
      if (!item || typeof item.id !== 'string' || typeof item.label !== 'string') return null;
      if (!ID_PATTERN.test(item.id) || ids.has(item.id)) return null;
      if (item.label.length === 0 || item.label.length > 40) return null;
      ids.add(item.id);
      result.push({ id: item.id, label: item.label });
    }
    return result;
  }

  validateObjects(list) {
    if (!Array.isArray(list) || list.length > MAX_OBJECTS) return null;
    const result = [];
    for (const o of list) {
      if (!o || typeof o.type !== 'string' || !ID_PATTERN.test(o.type)) return null;
      const numbers = [o.x1, o.y1, o.x2, o.y2];
      if (!numbers.every((n) => typeof n === 'number' && Number.isFinite(n))) return null;
      result.push({ type: o.type, x1: o.x1, y1: o.y1, x2: o.x2, y2: o.y2 });
    }
    return result;
  }

  onRegisterShapes(event, list) {
    if (!this.isFromPage(event)) return;
    const shapes = this.validateShapes(list);
    if (!shapes) return;
    this.shapes = shapes;
    this.current = shapes[0].id;
    this.createMenu();
    this.notifyPage();
  }

  createMenu() {
    const template = [
      {
        label: 'Файл',
        submenu: [
          { label: 'Відкрити файл об’єктів…', accelerator: 'CmdOrCtrl+O', click: () => this.onOpenFile() },
          { label: 'Зберегти об’єкти у файл…', accelerator: 'CmdOrCtrl+S', click: () => this.onSaveFile() },
          { type: 'separator' },
          {
            id: 'table',
            label: 'Таблиця об’єктів',
            type: 'checkbox',
            accelerator: 'CmdOrCtrl+T',
            checked: this.table.isOpen(),
            click: (item) => this.onTableToggle(item)
          },
          { type: 'separator' },
          { label: 'Вийти', role: 'quit' }
        ]
      },
      {
        label: 'Об’єкти',
        submenu: this.shapes.map((shape) => ({
          id: shape.id,
          label: shape.label,
          type: 'radio',
          checked: shape.id === this.current,
          click: () => this.onMenuSelect(shape.id)
        }))
      },
      {
        label: 'Довідка',
        submenu: [{ label: 'Про програму', click: () => this.onAbout() }]
      }
    ];

    const menu = Menu.buildFromTemplate(template);
    const objectsMenu = menu.items[1].submenu;
    this.shapeItems = objectsMenu.items;
    objectsMenu.on('menu-will-show', () => this.onInitMenuPopup());
    Menu.setApplicationMenu(menu);
  }

  onMenuSelect(id) {
    this.selectShape(id);
  }

  onToolbarSelect(event, id) {
    if (!this.isFromPage(event)) return;
    this.selectShape(id);
  }

  onAbout() {
    dialog.showMessageBox(this.win, {
      type: 'info',
      title: 'Про програму',
      message: 'Lab5 — графічний редактор об’єктів',
      detail: 'Малюйте об’єкти мишею. Меню «Файл → Таблиця об’єктів» відкриває вікно таблиці.'
    });
  }

  onInitMenuPopup() {
    const item = this.shapeItems.find((i) => i.id === this.current);
    if (item) item.checked = true;
  }

  selectShape(id) {
    if (!this.shapes.some((shape) => shape.id === id)) return;
    this.current = id;
    this.onInitMenuPopup();
    this.notifyPage();
  }

  notifyPage() {
    if (this.win && !this.win.isDestroyed() && this.current) {
      this.win.webContents.send('set-shape', this.current);
    }
  }


  onTableToggle(item) {
    if (item.checked) this.table.open();
    else this.table.close();
    this.refreshTable();
  }

  onTableClosed() {
    const menu = Menu.getApplicationMenu();
    const item = menu ? menu.getMenuItemById('table') : null;
    if (item) item.checked = false;
  }

  onTableSelect(index) {
    if (index >= this.objects.length) return;
    this.selectedIndex = index;
    this.sendToPage('object:select', index);
  }

  onTableDelete(index) {
    if (index >= this.objects.length) return;
    this.selectedIndex = -1;
    this.sendToPage('object:delete', index);
  }

  onObjectsUpdate(event, list) {
    if (!this.isFromPage(event)) return;
    const objects = this.validateObjects(list);
    if (!objects) return;
    this.objects = objects;
    if (this.selectedIndex >= objects.length) this.selectedIndex = -1;
    this.refreshTable();
  }

  labelOf(type) {
    const shape = this.shapes.find((s) => s.id === type);
    return shape ? shape.label : type;
  }

  refreshTable() {
    const rows = this.objects.map((o, i) => [i + 1, this.labelOf(o.type), o.x1, o.y1, o.x2, o.y2]);
    this.table.setRows(rows, this.selectedIndex);
  }

  sendToPage(channel, payload) {
    if (this.win && !this.win.isDestroyed()) {
      this.win.webContents.send(channel, payload);
    }
  }


  async onSaveFile() {
    try {
      const result = await dialog.showSaveDialog(this.win, {
        title: 'Зберегти об’єкти у файл',
        defaultPath: 'objects.txt',
        filters: [{ name: 'Текстові файли', extensions: ['txt'] }]
      });
      if (result.canceled || !result.filePath) return;
      await fs.promises.writeFile(result.filePath, objectFile.serialize(this.objects), 'utf8');
    } catch (error) {
      dialog.showErrorBox('Не вдалося зберегти файл', String(error.message || error));
    }
  }

  async onOpenFile() {
    try {
      const result = await dialog.showOpenDialog(this.win, {
        title: 'Відкрити файл об’єктів',
        filters: [{ name: 'Текстові файли', extensions: ['txt'] }, { name: 'Усі файли', extensions: ['*'] }],
        properties: ['openFile']
      });
      if (result.canceled || result.filePaths.length === 0) return;

      const file = result.filePaths[0];
      const stat = await fs.promises.stat(file);
      if (stat.size > MAX_FILE_SIZE) {
        dialog.showErrorBox('Файл завеликий', 'Максимальний розмір файлу — 1 МБ.');
        return;
      }
      const { objects, skipped } = objectFile.parse(await fs.promises.readFile(file, 'utf8'));
      this.selectedIndex = -1;
      this.sendToPage('objects:load', objects);
      if (skipped > 0) {
        dialog.showMessageBox(this.win, {
          type: 'warning',
          message: 'Деякі рядки файлу пропущено',
          detail: 'Некоректних рядків: ' + skipped
        });
      }
    } catch (error) {
      dialog.showErrorBox('Не вдалося відкрити файл', String(error.message || error));
    }
  }

  onBeforeQuit() {
    if (this.table) this.table.close();
  }
}

new EditorApp().start();