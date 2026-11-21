import { MyEditor } from './editor.js';
import { Toolbar } from './toolbar.js';
import { ShapeRegistry } from './registry.js';
import { registerAllShapes } from './shapeTypes.js';

const registry = new ShapeRegistry();
registerAllShapes(registry);

const myEditor = MyEditor.getInstance(document.getElementById('canvas'), registry);

class EditorPage {
  constructor(shapes) {
    this.editor = MyEditor.getInstance();
    this.toolbar = new Toolbar(
      document.getElementById('toolbar'),
      shapes,
      (type) => window.editorApi.selectShape(type)
    );

    window.editorApi.onSetShape((type) => this.onNotify(type));
    window.editorApi.onSelectObject((index) => this.onSelectObject(index));
    window.editorApi.onDeleteObject((index) => this.onDeleteObject(index));
    window.editorApi.onLoadObjects((list) => this.onLoadObjects(list));

    this.editor.addListener((list) => window.editorApi.updateObjects(list));

    window.editorApi.registerShapes(shapes.describe());
  }

  onNotify(type) {
    this.editor.onNotify(type);
    this.toolbar.onNotify(type);
  }

  onSelectObject(index) {
    this.editor.select(index);
  }

  onDeleteObject(index) {
    this.editor.removeAt(index);
  }

  onLoadObjects(list) {
    this.editor.load(list);
  }
}

new EditorPage(registry);