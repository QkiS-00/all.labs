const net = require('net');
const os = require('os');
const path = require('path');
const fs = require('fs');

const MAX_BUFFER = 4 * 1024 * 1024;

function socketPath(name) {
  if (!/^[a-z0-9-]+$/.test(name)) {
    throw new Error('Некоректне ім’я каналу: ' + name);
  }
  if (process.platform === 'win32') {
    return '\\\\.\\pipe\\' + name;
  }
  return path.join(os.tmpdir(), name + '.sock');
}

class MessageStream {
  constructor(socket) {
    this.socket = socket;
    this.buffer = '';
    this.messageListeners = [];
    this.closeListeners = [];
    socket.setEncoding('utf8');
    socket.on('data', (chunk) => this.onData(chunk));
    socket.on('close', () => {
      for (const callback of this.closeListeners) callback();
    });
    socket.on('error', () => {});
  }

  onMessage(callback) {
    this.messageListeners.push(callback);
  }

  onClose(callback) {
    this.closeListeners.push(callback);
  }

  send(message) {
    if (!this.socket.destroyed && this.socket.writable) {
      this.socket.write(JSON.stringify(message) + '\n');
    }
  }

  close() {
    this.socket.end();
  }

  onData(chunk) {
    this.buffer += chunk;
    if (this.buffer.length > MAX_BUFFER) {
      this.socket.destroy();
      return;
    }
    let index;
    while ((index = this.buffer.indexOf('\n')) >= 0) {
      const line = this.buffer.slice(0, index);
      this.buffer = this.buffer.slice(index + 1);
      if (line.trim() === '') continue;
      let message;
      try {
        message = JSON.parse(line);
      } catch (error) {
        continue;
      }
      if (message && typeof message === 'object' && !Array.isArray(message)) {
        for (const callback of this.messageListeners) callback(message);
      }
    }
  }
}

function connect(name) {
  return new Promise((resolve, reject) => {
    const socket = net.connect(socketPath(name));
    socket.once('connect', () => resolve(new MessageStream(socket)));
    socket.once('error', reject);
  });
}

async function connectWithRetry(name, attempts, delayMs) {
  let lastError = null;
  for (let i = 0; i < attempts; i++) {
    try {
      return await connect(name);
    } catch (error) {
      lastError = error;
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
  throw lastError || new Error('Не вдалося підключитися до ' + name);
}

function tryListen(server, name) {
  return new Promise((resolve, reject) => {
    const onError = (error) => reject(error);
    server.once('error', onError);
    server.listen(socketPath(name), () => {
      server.off('error', onError);
      resolve();
    });
  });
}

async function listen(name, onConnection) {
  const server = net.createServer((socket) => onConnection(new MessageStream(socket)));
  try {
    await tryListen(server, name);
  } catch (error) {
    if (error.code !== 'EADDRINUSE') throw error;
    let alive = false;
    try {
      (await connect(name)).close();
      alive = true;
    } catch (connectError) {
      alive = false;
    }
    if (alive) throw new Error('already-running');
    if (process.platform !== 'win32') {
      try { fs.unlinkSync(socketPath(name)); } catch (unlinkError) { /* файл уже видалено */ }
    }
    await tryListen(server, name);
  }
  if (process.platform !== 'win32') {
    try { fs.chmodSync(socketPath(name), 0o600); } catch (chmodError) { /* не критично */ }
  }
  return server;
}

function serve(name, handlers) {
  return listen(name, (stream) => {
    stream.onMessage(async (message) => {
      const handler = typeof message.type === 'string' && Object.hasOwn(handlers, message.type)
        ? handlers[message.type]
        : null;
      if (!handler) {
        stream.send({ id: message.id, ok: false, error: 'Невідома команда: ' + String(message.type) });
        return;
      }
      try {
        const result = (await handler(message)) || {};
        stream.send({ ...result, id: message.id, ok: true });
      } catch (error) {
        stream.send({ id: message.id, ok: false, error: String(error.message || error) });
      }
    });
  });
}

function stopServer(server, name) {
  if (server) server.close();
  if (process.platform !== 'win32') {
    try { fs.unlinkSync(socketPath(name)); } catch (error) { /* вже видалено */ }
  }
}

module.exports = { socketPath, connect, connectWithRetry, listen, serve, stopServer, MessageStream };