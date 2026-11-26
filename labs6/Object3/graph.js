export class GraphView {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.values = [];
    window.addEventListener('resize', () => this.onResize());
    this.onResize();
  }

  setData(values) {
    this.values = values;
    this.repaint();
  }

  onResize() {
    this.canvas.width = this.canvas.clientWidth;
    this.canvas.height = this.canvas.clientHeight;
    this.repaint();
  }

  niceTicks(min, max, target) {
    const span = max - min;
    const rawStep = span / Math.max(1, target);
    const magnitude = Math.pow(10, Math.floor(Math.log10(rawStep)));
    const normalized = rawStep / magnitude;
    let step = 10;
    if (normalized <= 1) step = 1;
    else if (normalized <= 2) step = 2;
    else if (normalized <= 5) step = 5;
    step *= magnitude;

    const ticks = [];
    const first = Math.ceil(min / step) * step;
    for (let v = first; v <= max + step * 1e-9; v += step) {
      ticks.push(Math.abs(v) < step * 1e-9 ? 0 : v);
    }
    return { ticks, step };
  }

  formatNumber(value, step) {
    const decimals = step >= 1 ? 0 : Math.min(6, Math.ceil(-Math.log10(step)));
    return value.toFixed(decimals);
  }

  repaint() {
    const ctx = this.ctx;
    const width = this.canvas.width;
    const height = this.canvas.height;
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);

    if (this.values.length === 0) {
      ctx.fillStyle = '#666';
      ctx.font = '15px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Очікування команди від Lab6…', width / 2, height / 2);
      return;
    }

    const n = this.values.length;
    const left = 64, right = 24, top = 24, bottom = 46;
    const plotW = Math.max(10, width - left - right);
    const plotH = Math.max(10, height - top - bottom);

    const xMin = 0;
    const xMax = Math.max(n - 1, 1);
    let yMin = Math.min(...this.values);
    let yMax = Math.max(...this.values);
    if (yMin === yMax) { yMin -= 1; yMax += 1; }
    const pad = (yMax - yMin) * 0.06;
    yMin -= pad;
    yMax += pad;

    const sx = (x) => left + ((x - xMin) / (xMax - xMin)) * plotW;
    const sy = (y) => top + plotH - ((y - yMin) / (yMax - yMin)) * plotH;

    const xt = this.niceTicks(xMin, xMax, Math.max(2, Math.floor(plotW / 70)));
    const yt = this.niceTicks(yMin, yMax, Math.max(2, Math.floor(plotH / 45)));

    // Сітка
    ctx.lineWidth = 1;
    ctx.strokeStyle = '#e6e8ec';
    ctx.beginPath();
    for (const x of xt.ticks) { ctx.moveTo(sx(x), top); ctx.lineTo(sx(x), top + plotH); }
    for (const y of yt.ticks) { ctx.moveTo(left, sy(y)); ctx.lineTo(left + plotW, sy(y)); }
    ctx.stroke();

    const axisY = sy(Math.min(Math.max(0, yMin), yMax));
    const axisX = sx(xMin);
    ctx.strokeStyle = '#222';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(left, axisY); ctx.lineTo(left + plotW, axisY);
    ctx.moveTo(axisX, top); ctx.lineTo(axisX, top + plotH);
    ctx.stroke();

    ctx.fillStyle = '#222';
    ctx.font = '12px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (const x of xt.ticks) {
      ctx.beginPath(); ctx.moveTo(sx(x), axisY - 3); ctx.lineTo(sx(x), axisY + 3); ctx.stroke();
      ctx.fillText(this.formatNumber(x, xt.step), sx(x), Math.min(axisY + 6, top + plotH + 4));
    }
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (const y of yt.ticks) {
      ctx.beginPath(); ctx.moveTo(axisX - 3, sy(y)); ctx.lineTo(axisX + 3, sy(y)); ctx.stroke();
      ctx.fillText(this.formatNumber(y, yt.step), axisX - 7, sy(y));
    }

    ctx.textAlign = 'right';
    ctx.textBaseline = 'bottom';
    ctx.font = 'italic 13px sans-serif';
    ctx.fillText('x (індекс)', left + plotW, height - 6);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('y', axisX + 8, 4);

    ctx.strokeStyle = '#1f5fd1';
    ctx.lineWidth = 2;
    ctx.beginPath();
    this.values.forEach((value, i) => {
      if (i === 0) ctx.moveTo(sx(i), sy(value));
      else ctx.lineTo(sx(i), sy(value));
    });
    ctx.stroke();

    if (n <= 80) {
      ctx.fillStyle = '#1f5fd1';
      this.values.forEach((value, i) => {
        ctx.beginPath();
        ctx.arc(sx(i), sy(value), 2.8, 0, Math.PI * 2);
        ctx.fill();
      });
    }
  }
}