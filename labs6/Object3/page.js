// page.js — точка входу сторінки Object3.
import { GraphView } from './graph.js';

const graph = new GraphView(document.getElementById('canvas'));
window.graphApi.onData((values) => graph.setData(values));