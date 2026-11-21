const N = 124;


const CREATE_TOKEN = Symbol('MyEditor.create');

export class MyEditor {
  static #meyers = (() => {
    let instance = null;
    return (canvas, registry) => {
      if (instance === null) {
        if (!canvas || !registry) {
          throw new Error('Перший виклик getInstance() потребує полотно й реєстр типів');
        }
        instance = new MyEditor(CREATE_TOKEN, canvas, registry);
      }
      return instance;
    };
  })();

  static getInstance(canvas, registry) {
    return MyEditor.#meyers(canvas, registry);
  }

  constructor(token, canvas, registry) {
    if (token !== CREATE_TOKEN) {
      throw new TypeError('MyEditor створюється лише через MyEditor.getInstance()');
    }
    this.canvas = canvas;
    this.registry = registry;
    this.ctx = canvas.getContext('2d');

    this.pcshape = null;
    this.count = 0;
    this.allocate();

    this.currentType = registry.firstId();
    this.rubber = null;
    this.selected = -1;     
    this.listeners = [];    
    canvas.addEventListener('mousedown', (e) => this.onMouseDown(e));
    window.addEventListener('mousemove', (e) => this.onMouseMove(e));
    window.addEventListener('mouseup', (e) => this.onMouseUp(e));
    window.addEventListener('resize', () => this.onResize());
    window.addEventListener('beforeunload', () => this.onUnload());

    this.onResize();
  }

  allocate() {
    this.pcshape = new Array(N).fill(null);
    this.count = 0;
  }

  release() {
    this.pcshape = null;
    this.count = 0;
  }

  addListener(callback) {
    this.listeners.push(callback);
  }

  notifyChange() {
    for (const callback of this.listeners) {
      callback(this.describeObjects());
    }
  }

  describeObjects() {
    const list = [];
    for (let i = 0; i < this.count; i++) {
      list.push(this.pcshape[i].describe());
    }
    return list;
  }

  select(index) {
    this.selected = Number.isInteger(index) && index >= 0 && index < this.count ? index : -1;
    this.repaint();
  }

  removeAt(index) {
    if (!this.pcshape || !Number.isInteger(index) || index < 0 || index >= this.count) return;
    for (let i = index; i < this.count - 1; i++) {
      this.pcshape[i] = this.pcshape[i + 1];
    }
    this.pcshape[this.count - 1] = null;
    this.count--;
    this.selected = -1;
    this.repaint();
    this.notifyChange();
  }

  load(list) {
    if (!this.pcshape) return;
    this.allocate();
    this.selected = -1;
    for (const item of list) {
      if (this.count >= N) break;
      if (!this.registry.has(item.type)) continue;
      const shape = this.registry.create(item.type);
      shape.set(item.x1, item.y1, item.x2, item.y2);
      this.pcshape[this.count++] = shape;
    }
    this.repaint();
    this.notifyChange();
  }

  onNotify(type) {
    if (this.registry.has(type)) this.currentType = type;
  }

  pos(e) {
    const r = this.canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  onMouseDown(e) {
    if (e.button !== 0 || !this.pcshape) return;
    const p = this.pos(e);
    this.rubber = this.registry.create(this.currentType);
    this.rubber.set(p.x, p.y, p.x, p.y);
    this.repaint();
  }

  onMouseMove(e) {
    if (!this.rubber) return;
    const p = this.pos(e);
    this.rubber.set(this.rubber.x1, this.rubber.y1, p.x, p.y);
    this.repaint();
  }

  onMouseUp(e) {
    if (!this.rubber) return;
    const p = this.pos(e);
    this.rubber.set(this.rubber.x1, this.rubber.y1, p.x, p.y);
    if (this.pcshape && this.count < N) {
      this.pcshape[this.count++] = this.rubber;
      this.notifyChange();
    }
    this.rubber = null;
    this.repaint();
  }

  onResize() {
    this.canvas.width = this.canvas.clientWidth;
    this.canvas.height = this.canvas.clientHeight;
    this.repaint();
  }

  onUnload() {
    this.release();
  }

  repaint() {
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    if (!this.pcshape) return;
    for (let i = 0; i < this.count; i++) {
      this.pcshape[i].show(this.ctx);
    }
    if (this.selected >= 0 && this.selected < this.count) {
      this.pcshape[this.selected].showSelection(this.ctx);
    }
    if (this.rubber) {
      this.rubber.showRubber(this.ctx);
    }
  }
}