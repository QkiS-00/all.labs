const { spawn } = require('child_process');
const path = require('path');
const channel = require('../common/channel');

const MAX_N = 1000;

const PROGRAMS = {
  object2: { name: 'Object2', channel: 'lab6-object2', dir: 'Object2' },
  object3: { name: 'Object3', channel: 'lab6-object3', dir: 'Object3' }
};

class Peer {
  constructor(name, stream) {
    this.name = name;
    this.stream = stream;
    this.pending = new Map();
    this.nextId = 1;
    this.alive = true;
    stream.onMessage((message) => this.onMessage(message));
    stream.onClose(() => this.onClose());
  }

  request(message, timeoutMs = 10000) {
    return new Promise((resolve, reject) => {
      if (!this.alive) {
        reject(new Error('Програма ' + this.name + ' не відповідає'));
        return;
      }
      const id = this.nextId++;
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error('Час очікування відповіді від ' + this.name + ' вичерпано'));
      }, timeoutMs);
      this.pending.set(id, { resolve, reject, timer });
      this.stream.send({ ...message, id });
    });
  }

  onMessage(message) {
    const entry = this.pending.get(message.id);
    if (!entry) return;
    clearTimeout(entry.timer);
    this.pending.delete(message.id);
    if (message.ok) entry.resolve(message);
    else entry.reject(new Error(message.error || 'Помилка в програмі ' + this.name));
  }

  onClose() {
    this.alive = false;
    for (const entry of this.pending.values()) {
      clearTimeout(entry.timer);
      entry.reject(new Error('З’єднання з ' + this.name + ' розірвано'));
    }
    this.pending.clear();
  }

  close() {
    this.stream.close();
  }
}

class Manager {
  constructor({ rootDir, getLayout, onStatus }) {
    this.rootDir = rootDir;
    this.getLayout = getLayout;
    this.onStatus = onStatus || (() => {});
    this.peers = new Map();   
    this.children = new Map();  
  }

  status(text) {
    this.onStatus(text);
  }

  async execute(params) {
    const { n, min, max } = params;
    if (!Number.isInteger(n) || n < 1 || n > MAX_N ||
        !Number.isFinite(min) || !Number.isFinite(max) || min > max) {
      throw new Error('Некоректні параметри завдання');
    }

    this.status('Пошук програм Object2 та Object3…');
    const object2 = await this.ensure(PROGRAMS.object2);
    const object3 = await this.ensure(PROGRAMS.object3);

    const layout = this.getLayout();
    await object2.request({ type: 'place', ...layout.object2 });
    await object3.request({ type: 'place', ...layout.object3 });
    this.status('Вікна програм розташовано на екрані');

    this.status('Object2: передаю параметри n = ' + n + ', Min = ' + min + ', Max = ' + max);
    const generated = await object2.request({ type: 'generate', n, min, max });
    this.status('Object2: створив вектор із ' + generated.count +
      ' чисел, показав їх і записав у буфер обміну');

    this.status('Object3: надсилаю команду побудувати графік');
    const plotted = await object3.request({ type: 'plot', count: generated.count, checksum: generated.checksum });
    this.status('Object3: зчитав ' + plotted.count + ' чисел з буфера обміну й побудував графік');
    return { count: plotted.count };
  }

  async ensure(spec) {
    const existing = this.peers.get(spec.name);
    if (existing && existing.alive) {
      this.status(spec.name + ' уже запущена — використовую її');
      return existing;
    }

    let stream = null;
    try {
      stream = await channel.connect(spec.channel);
      this.status(spec.name + ' уже була запущена — підключаюсь');
    } catch (error) {
      this.status('Запускаю програму ' + spec.name + '…');
      this.spawnProgram(spec);
      stream = await channel.connectWithRetry(spec.channel, 60, 200);
      this.status(spec.name + ' запущено');
    }

    const peer = new Peer(spec.name, stream);
    await peer.request({ type: 'ping' }, 5000);
    this.peers.set(spec.name, peer);
    return peer;
  }

  spawnProgram(spec) {
    const args = [path.join(this.rootDir, spec.dir)];
    if (process.platform === 'linux') args.unshift('--ozone-platform=x11');
    const child = spawn(process.execPath, args, {
      stdio: 'ignore',
      env: process.env
    });
    child.on('exit', () => this.children.delete(spec.name));
    child.on('error', () => this.children.delete(spec.name));
    this.children.set(spec.name, child);
  }

  async shutdown() {
    for (const peer of this.peers.values()) {
      try {
        await peer.request({ type: 'quit' }, 1500);
      } catch (error) { }
      peer.close();
    }
    this.peers.clear();
    await new Promise((resolve) => setTimeout(resolve, 300));
    for (const child of this.children.values()) {
      if (!child.killed) child.kill();
    }
    this.children.clear();
  }
}

module.exports = { Manager, PROGRAMS };