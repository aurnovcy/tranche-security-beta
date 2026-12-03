// A minimal DOM, just enough to run the browser scripts in Node and catch runtime errors.
// It is not a browser: it does no layout, CSS, or CSP enforcement.

export class Node {}
export class Text extends Node {
  constructor(t) { super(); this.data = String(t); }
  get textContent() { return this.data; }
}
export class Element extends Node {
  constructor(tag) {
    super();
    this.tag = tag;
    this.children = [];
    this.attrs = {};
    this.listeners = {};
    this.style = { cssText: "" };
    this.className = "";
    this.hidden = false;
    this.dataset = {};
    this.files = [];
    this._value = undefined;
    this.disabled = false;
  }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  getAttribute(k) { return this.attrs[k] ?? null; }
  // Like a browser: anything that is not a Node becomes text, so null shows up as the word "null".
  append(...kids) { for (const k of kids) this.children.push(k instanceof Node ? k : new Text(String(k))); }
  replaceChildren(...kids) { this.children = []; this.append(...kids); }
  addEventListener(type, fn) { (this.listeners[type] ??= []).push(fn); }
  fire(type) { return Promise.all((this.listeners[type] ?? []).map((f) => f({ preventDefault() {}, target: this }))); }
  get textContent() { return this.children.map((c) => c.textContent).join(""); }
  set textContent(v) { this.children = [new Text(v)]; }
  get value() {
    if (this._value !== undefined) return this._value;
    if (this.tag === "select") return this.children.find((c) => c.tag === "option")?.attrs.value ?? "";
    return this.attrs.value ?? "";
  }
  set value(v) { this._value = String(v); }
  get elements() {
    const out = {};
    walk(this, (n) => { if (n.attrs?.name) out[n.attrs.name] = n; });
    return out;
  }
}

export function walk(node, fn) {
  fn(node);
  for (const c of node.children ?? []) walk(c, fn);
}
export const findAll = (root, pred) => { const out = []; walk(root, (n) => { if (n instanceof Element && pred(n)) out.push(n); }); return out; };
export const textOf = (n) => n.textContent;
export const byText = (root, tag, text) => findAll(root, (n) => n.tag === tag && n.textContent.trim() === text)[0];

export function installDom(rootId = "app") {
  const root = new Element("main");
  globalThis.window = globalThis;
  globalThis.Node = Node;
  globalThis.document = {
    body: new Element("body"),
    createElement: (t) => new Element(t),
    createElementNS: (_ns, t) => new Element(t),
    createTextNode: (t) => new Text(t),
    getElementById: (id) => (id === rootId ? root : null),
  };
  globalThis.print = () => {};
  return root;
}

export async function until(fn, ms = 4000) {
  const start = Date.now();
  for (;;) {
    let ok = false;
    try { ok = fn(); } catch { /* keep waiting */ }
    if (ok) return;
    if (Date.now() - start > ms) throw new Error("Timed out waiting for the page to update.");
    await new Promise((r) => setTimeout(r, 10));
  }
}
