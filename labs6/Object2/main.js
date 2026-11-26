const { app, BrowserWindow, clipboard } = require('electron');
const path = require('path');
const fs = require('fs');
const channel = require('../common/channel');
const { checksum } = require('../common/checksum');

const CHANNEL_NAME = 'lab6-object2';
const MAX_N = 1000;
const COLUMNS = 5;         

class Object2App {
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
      ping: () => ({ program: 'Object2' }),
      generate: (message) => this.onGenerate(message),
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
      width: 480,
      height: 460,
      title: 'Object2 — вектор чисел',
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

  async onGenerate(message) {
    const { n, min, max } = message;
    if (!Number.isInteger(n) || n < 1 || n > MAX_N) {
      throw new Error('Кількість чисел n має бути цілим числом від 1 до ' + MAX_N);
    }
    if (typeof min !== 'number' || typeof max !== 'number' ||
        !Number.isFinite(min) || !Number.isFinite(max) || min > max) {
      throw new Error('Діапазон чисел задано некоректно (потрібно Min ≤ Max)');
    }

    const values = [];
    for (let i = 0; i < n; i++) {
      const value = min + Math.random() * (max - min);
      values.push(Number(value.toFixed(6)));
    }
    this.values = values;

    const text = values.join('\n');
    await this.writeClipboard(text);

    this.win.webContents.send('numbers', { values, columns: COLUMNS });
    return { count: values.length, checksum: checksum(text) };
  }

  async writeClipboard(text) {
    for (let attempt = 0; attempt < 3; attempt++) {
      if (this.win) this.win.focus();
      await clipboard.writeText(text);
      await new Promise((resolve) => setTimeout(resolve, 80));
      if ((await clipboard.readText()) === text) return;
      await new Promise((resolve) => setTimeout(resolve, 150));
    }
    throw new Error('Не вдалося записати дані в буфер обміну: система не дозволила програмі Object2 ' +
      'змінити його (у сеансі Wayland це можливо для вікна без фокусу). ' +
      'Запустіть програми з параметром --ozone-platform=x11.');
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

new Object2App().start();