const { app, BrowserWindow, clipboard } = require('electron');
const path = require('path');
const fs = require('fs');
const channel = require('../common/channel');
const { checksum } = require('../common/checksum');

const CHANNEL_NAME = 'lab6-object3';
const MAX_VALUES = 10000;

class Object3App {
  constructor() {
    this.win = null;
    this.server = null;
    this.values = [];     
    this.closing = false;
  }

  async start() {
    await app.whenReady();
    try {
      this.server = await channel.serve(CHANNEL_NAME, this.handlers());
    } catch (error) {
      if (error.message === 'already-running') {   
        app.quit();
        return;
      }
      throw error;
    }
    this.createWindow();
    app.on('window-all-closed', () => app.quit());
    app.on('before-quit', () => this.onBeforeQuit());
  }

  handlers() {
    return {
      ping: () => ({ program: 'Object3' }),
      plot: (message) => this.onPlot(message),
      place: (message) => this.onPlace(message),
      info: () => this.onInfo(),
      quit: () => this.onQuit()
    };
  }

  createWindow() {
    const preload = path.join(__dirname, 'preload.js');
    if (!fs.existsSync(preload)) {
      throw new Error('Не знайдено файл preload.js поруч з main.js: ' + preload);
    }
    this.win = new BrowserWindow({
      width: 720,
      height: 480,
      title: 'Object3 — графік',
      webPreferences: {
        preload,
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true
      }
    });
    this.win.setMenu(null);
    this.win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    this.win.webContents.on('will-navigate', (event) => event.preventDefault());
    this.win.on('page-title-updated', (event) => event.preventDefault());
    this.win.loadFile(path.join(__dirname, 'index.html'));
  }

  parseClipboard(text) {
    const values = [];
    for (const raw of String(text).split(/\r?\n/)) {
      const line = raw.trim();
      if (line === '') continue;
      const value = Number(line.replace(',', '.'));
      if (!Number.isFinite(value)) {
        throw new Error('Буфер обміну містить не числові дані: «' + line.slice(0, 30) + '»');
      }
      values.push(value);
      if (values.length > MAX_VALUES) {
        throw new Error('Забагато чисел у буфері обміну (максимум ' + MAX_VALUES + ')');
      }
    }
    if (values.length === 0) {
      throw new Error('Буфер обміну не містить числових даних');
    }
    return values;
  }

  async onPlot(message) {
    const text = await clipboard.readText();

    if (typeof message.checksum === 'string' && checksum(text) !== message.checksum) {
      throw new Error('Дані в буфері обміну не збігаються з даними, які записала програма Object2: ' +
        'вміст буфера обміну змінила інша програма або система не дозволила Object2 його записати.');
    }
    const values = this.parseClipboard(text);
    this.values = values;
    this.win.webContents.send('data', { values });
    return { count: values.length };
  }

  onPlace(message) {
    const { x, y, width, height } = message;
    const ok = [x, y, width, height].every((v) => Number.isInteger(v) && v >= 0 && v <= 20000);
    if (!ok || width < 200 || height < 150) {
      throw new Error('Некоректні розміри вікна');
    }
    this.win.setBounds({ x, y, width, height });
    this.win.show();
    return {};
  }

  onInfo() {
    return {
      count: this.values.length,
      first: this.values.slice(0, 3),
      bounds: this.win ? this.win.getBounds() : null,
      pid: process.pid
    };
  }

  onQuit() {
    setTimeout(() => app.quit(), 100);
    return {};
  }

  onBeforeQuit() {
    if (this.closing) return;
    this.closing = true;
    channel.stopServer(this.server, CHANNEL_NAME);
  }
}

new Object3App().start();