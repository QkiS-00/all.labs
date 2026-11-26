const { ipcRenderer } = require('electron');

ipcRenderer.on('log', (_event, text) => {
  const list = document.getElementById('log');
  if (!list) return;
  const item = document.createElement('li');
  const time = new Date().toLocaleTimeString('uk-UA');
  item.textContent = time + '  ' + String(text);
  list.appendChild(item);
  item.scrollIntoView({ block: 'end' });
});