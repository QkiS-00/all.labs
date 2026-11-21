const { ipcRenderer } = require('electron');

let selected = -1;

function updateButton() {
  const button = document.getElementById('delete');
  if (button) button.disabled = selected < 0;
}

function render(data) {
  const head = document.getElementById('head');
  const body = document.getElementById('body');
  if (!head || !body || !data || !Array.isArray(data.columns) || !Array.isArray(data.rows)) return;

  head.replaceChildren();
  for (const column of data.columns) {
    const th = document.createElement('th');
    th.textContent = String(column);
    head.appendChild(th);
  }

  selected = Number.isInteger(data.selected) ? data.selected : -1;
  body.replaceChildren();
  data.rows.forEach((row, index) => {
    const tr = document.createElement('tr');
    tr.dataset.index = String(index);
    if (index === selected) tr.classList.add('selected');
    for (const cell of row) {
      const td = document.createElement('td');
      td.textContent = String(cell);
      tr.appendChild(td);
    }
    body.appendChild(tr);
  });
  updateButton();
}

function selectRow(index) {
  selected = index;
  for (const tr of document.querySelectorAll('#body tr')) {
    tr.classList.toggle('selected', Number(tr.dataset.index) === index);
  }
  updateButton();
  ipcRenderer.send('table:select', index);
}

function deleteSelected() {
  if (selected < 0) return;
  const index = selected;
  selected = -1;
  updateButton();
  ipcRenderer.send('table:delete', index);
}

window.addEventListener('DOMContentLoaded', () => {
  document.getElementById('body').addEventListener('click', (event) => {
    const row = event.target.closest('tr[data-index]');
    if (row) selectRow(Number(row.dataset.index));
  });
  document.getElementById('delete').addEventListener('click', deleteSelected);
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Delete') deleteSelected();
  });
});

ipcRenderer.on('table:rows', (_event, data) => render(data));