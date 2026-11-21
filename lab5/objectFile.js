const HEADER = '# Lab5: множина об’єктів графічного редактора\n# формат рядка: тип x1 y1 x2 y2\n';
const MAX_LINES = 10000;
const MAX_ABS = 1e6;
const TYPE_PATTERN = /^[a-z][a-z0-9_-]{0,31}$/;

function serialize(objects) {
  const lines = objects.map((o) => [o.type, o.x1, o.y1, o.x2, o.y2].join(' '));
  return HEADER + lines.join('\n') + (lines.length > 0 ? '\n' : '');
}

function parse(text) {
  const objects = [];
  let skipped = 0;
  for (const raw of String(text).split(/\r?\n/).slice(0, MAX_LINES)) {
    const line = raw.trim();
    if (line === '' || line.startsWith('#')) continue;

    const parts = line.split(/\s+/);
    if (parts.length !== 5 || !TYPE_PATTERN.test(parts[0])) {
      skipped++;
      continue;
    }
    const numbers = parts.slice(1).map(Number);
    if (!numbers.every((n) => Number.isFinite(n) && Math.abs(n) <= MAX_ABS)) {
      skipped++;
      continue;
    }
    objects.push({ type: parts[0], x1: numbers[0], y1: numbers[1], x2: numbers[2], y2: numbers[3] });
  }
  return { objects, skipped };
}

module.exports = { serialize, parse, TYPE_PATTERN };