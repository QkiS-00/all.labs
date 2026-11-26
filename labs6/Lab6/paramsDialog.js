const { dialog } = require('electron');
const { openDialog } = require('./dialogs');

const MAX_N = 1000;

const MARKUP = `<!DOCTYPE html>
<html lang="uk">
<head>
  <meta charset="UTF-8">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'">
  <title>Параметри</title>
</head>
<body>
  <div class="row">
    <label for="n">Кількість чисел n:</label>
    <input id="n" type="text" value="20" data-enter="ok" autofocus>
  </div>
  <div class="row">
    <label for="min">Мінімум Min:</label>
    <input id="min" type="text" value="-10" data-enter="ok">
  </div>
  <div class="row">
    <label for="max">Максимум Max:</label>
    <input id="max" type="text" value="10" data-enter="ok">
  </div>
  <div class="buttons">
    <button data-action="ok" data-collect="n min max" data-require="n min max">Виконати</button>
    <button data-action="cancel">Відміна</button>
  </div>
</body>
</html>`;

const CSS = `
  body { font-family: sans-serif; margin: 16px; font-size: 14px; }
  .row { display: flex; align-items: center; justify-content: space-between; margin-bottom: 10px; }
  label { margin-right: 10px; }
  input { width: 120px; padding: 4px; }
  .buttons { text-align: right; margin-top: 18px; }
  button { min-width: 90px; margin-left: 6px; padding: 4px 10px; }
`;

function parseNumber(text) {
  const normalized = String(text).trim().replace(',', '.');
  if (normalized === '') return NaN;
  return Number(normalized);
}

function parseParams(values) {
  const n = parseNumber(values.n);
  const min = parseNumber(values.min);
  const max = parseNumber(values.max);
  if (!Number.isInteger(n) || n < 1 || n > MAX_N) {
    return { error: 'Кількість чисел n має бути цілим числом від 1 до ' + MAX_N + '.' };
  }
  if (!Number.isFinite(min) || !Number.isFinite(max)) {
    return { error: 'Min та Max мають бути числами.' };
  }
  if (min > max) {
    return { error: 'Мінімум не може бути більшим за максимум.' };
  }
  return { n, min, max };
}

function show(parent, onResult) {
  openDialog({
    parent,
    title: 'Параметри завдання',
    width: 360,
    height: 230,
    markup: MARKUP,
    css: CSS,
    actions: {
      ok: (values, win) => {
        const params = parseParams(values);
        if (params.error) {
          dialog.showMessageBox(parent, { type: 'warning', title: 'Некоректні дані', message: params.error });
          return;
        }
        win.close();
        onResult(params);
      },
      cancel: (values, win) => {
        win.close();
      }
    }
  });
}

module.exports = { show, parseParams };