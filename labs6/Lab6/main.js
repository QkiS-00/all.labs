const { app, BrowserWindow, Menu, dialog, screen } = require('electron');
const path = require('path');
const fs = require('fs');
const { Manager } = require('./manager');
const paramsDialog = require('./paramsDialog');

class Lab6App {
  constructor() {
    this.win = null;
    this.manager = null;
    this.busy = false;
    this.closing = false;
  }

  start() {
    app.whenReady().then(() => this.createWindow());
    app.on('window-all-closed', () => app.quit());
    app.on('before-quit', (event) => this.onBeforeQuit(event));
  }

  createWindow() {
    const preload = path.join(__dirname, 'mainPreload.js');
    if (!fs.existsSync(preload)) {
      throw new Error('Не знайдено файл mainPreload.js поруч з main.js: ' + preload);
    }

    const layout = this.computeLayout();
    this.win = new BrowserWindow({
      ...layout.lab6,
      title: 'Lab6',
      webPreferences: {
        preload,
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true
      }
    });
    this.win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    this.win.webContents.on('will-navigate', (event) => event.preventDefault());

    this.manager = new Manager({
      rootDir: path.join(__dirname, '..'),
      getLayout: () => this.computeLayout(),
      onStatus: (text) => this.log(text)
    });

    this.createMenu();
    this.win.loadFile(path.join(__dirname, 'index.html'));
  }

  computeLayout() {
    const area = screen.getPrimaryDisplay().workArea;
    const margin = 10;
    const width1 = Math.floor(area.width * 0.26);
    const width2 = Math.floor(area.width * 0.30);
    const width3 = area.width - width1 - width2 - margin * 4;
    const height = Math.min(area.height - margin * 2, Math.max(420, Math.floor(area.height * 0.7)));
    const y = area.y + margin;
    return {
      lab6: { x: area.x + margin, y, width: width1, height },
      object2: { x: area.x + margin * 2 + width1, y, width: width2, height },
      object3: { x: area.x + margin * 3 + width1 + width2, y, width: width3, height }
    };
  }

  createMenu() {
    Menu.setApplicationMenu(Menu.buildFromTemplate([
      {
        label: 'Робота',
        submenu: [
          { label: 'Виконати…', accelerator: 'CmdOrCtrl+R', click: () => this.onRun() },
          { type: 'separator' },
          { label: 'Вийти', role: 'quit' }
        ]
      },
      {
        label: 'Довідка',
        submenu: [{ label: 'Про програму', click: () => this.onAbout() }]
      }
    ]));
  }

  log(text) {
    if (this.win && !this.win.isDestroyed()) {
      this.win.webContents.send('log', text);
    }
  }

  onAbout() {
    dialog.showMessageBox(this.win, {
      type: 'info',
      title: 'Про програму',
      message: 'Lab6 — менеджер програм Object2 та Object3',
      detail: 'Об’єкти керуються повідомленнями. Вибір: Робота → Виконати…'
    });
  }

  onRun() {
    if (this.busy) {
      this.log('Попереднє виконання ще триває');
      return;
    }
    paramsDialog.show(this.win, (params) => this.onParams(params));
  }

  async onParams(params) {
    this.busy = true;
    this.log('Параметри: n = ' + params.n + ', Min = ' + params.min + ', Max = ' + params.max);
    try {
      await this.manager.execute(params);
      this.log('Роботу завершено. Можна виконати ще раз.');
    } catch (error) {
      this.log('Помилка: ' + error.message);
      dialog.showMessageBox(this.win, {
        type: 'error',
        title: 'Не вдалося виконати роботу',
        message: String(error.message || error)
      });
    } finally {
      this.busy = false;
    }
  }

  onBeforeQuit(event) {
    if (this.closing || !this.manager) return;
    event.preventDefault();
    this.closing = true;
    this.manager.shutdown().finally(() => app.quit());
  }
}

new Lab6App().start();