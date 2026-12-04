/**
 * Node 里没有 DOM：够 Preact 建节点、改属性、挂事件的最小假 DOM，用来渲染真组件。
 * 只认 createElementNS / createTextNode / insertBefore / remove / setAttribute / addEventListener 这几样
 */
export class FakeNode {
  parentNode: FakeNode | null = null;
  readonly childNodes: FakeNode[] = [];
  readonly attrs = new Map<string, string>();
  readonly listeners = new Map<string, (e: object) => unknown>();
  readonly style: Record<string, string> = {};
  data = '';
  readonly nodeType: number;
  readonly localName: string | undefined;
  readonly namespaceURI: string | null;
  readonly ownerDocument: FakeDocument;

  constructor(nodeType: number, localName: string | undefined, namespaceURI: string | null, ownerDocument: FakeDocument) {
    this.nodeType = nodeType;
    this.localName = localName;
    this.namespaceURI = namespaceURI;
    this.ownerDocument = ownerDocument;
  }

  get firstChild(): FakeNode | null {
    return this.childNodes[0] ?? null;
  }

  get nextSibling(): FakeNode | null {
    const siblings = this.parentNode?.childNodes ?? [];
    return siblings[siblings.indexOf(this) + 1] ?? null;
  }

  get textContent(): string {
    return this.nodeType === 3 ? this.data : this.childNodes.map(c => c.textContent).join('');
  }

  insertBefore(node: FakeNode, ref: FakeNode | null): FakeNode {
    node.remove();
    const at = ref ? this.childNodes.indexOf(ref) : -1;
    if (at < 0) this.childNodes.push(node);
    else this.childNodes.splice(at, 0, node);
    node.parentNode = this;
    return node;
  }

  remove(): void {
    if (!this.parentNode) return;
    const siblings = this.parentNode.childNodes;
    siblings.splice(siblings.indexOf(this), 1);
    this.parentNode = null;
  }

  setAttribute(name: string, value: unknown): void {
    this.attrs.set(name, String(value));
  }

  removeAttribute(name: string): void {
    this.attrs.delete(name);
  }

  getAttribute(name: string): string | null {
    return this.attrs.get(name) ?? null;
  }

  addEventListener(type: string, fn: (e: object) => unknown): void {
    this.listeners.set(type, fn);
  }

  removeEventListener(type: string, fn: (e: object) => unknown): void {
    if (this.listeners.get(type) === fn) this.listeners.delete(type);
  }
}

export interface FakeDocument {
  createElementNS(ns: string | null, tag: string): FakeNode;
  createTextNode(text: unknown): FakeNode;
}

/** 渲染的根节点；Preact 从根节点的 ownerDocument 建子节点，不用全局 document */
export function fakeRoot(): FakeNode & HTMLElement {
  const doc: FakeDocument = {
    createElementNS: (ns, tag) => new FakeNode(1, tag, ns, doc),
    createTextNode: text => Object.assign(new FakeNode(3, undefined, null, doc), { data: String(text) }),
  };
  return new FakeNode(1, 'div', 'http://www.w3.org/1999/xhtml', doc) as unknown as FakeNode & HTMLElement;
}

/** 深度优先找所有满足条件的元素 */
export function findAll(root: FakeNode, match: (n: FakeNode) => boolean): FakeNode[] {
  const out: FakeNode[] = [];
  for (const child of root.childNodes) {
    if (child.nodeType === 1 && match(child)) out.push(child);
    out.push(...findAll(child, match));
  }
  return out;
}

/** 照浏览器派发一次事件：Preact 挂的监听要以元素为 this 调用 */
export function fire(node: FakeNode, type: string, init: object = {}): void {
  const listener = node.listeners.get(type);
  if (!listener) throw new Error(`${node.localName} 上没有 ${type} 监听`);
  listener.call(node, { type, ...init });
}
