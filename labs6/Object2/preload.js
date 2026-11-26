const { ipcRenderer } = require('electron');

function render(data) {
  const summary = document.getElementById('summary');
  const body = document.getElementById('body');
  if (!summary || !body || !data || !Array.isArray(data.values)) return;

  const columns = Number.isInteger(data.columns) && data.columns > 0 ? data.columns : 5;
  const values = data.values.map(Number).filter((v) => Number.isFinite(v));

  summary.textContent = 'Вектор із ' + values.length + ' чисел';
  body.replaceChildren();
  for (let i = 0; i < values.length; i += columns) {
    const row = document.createElement('tr');
    for (let j = i; j < Math.min(i + columns, values.length); j++) {
      const cell = document.createElement('td');
      cell.textContent = values[j].toFixed(4);
      row.appendChild(cell);
    }
    body.appendChild(row);
  }
}

ipcRenderer.on('numbers', (_event, data) => render(data));