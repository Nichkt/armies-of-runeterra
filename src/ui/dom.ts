type Child = Node | string | number | null | undefined | false;
type Attrs = Record<string, string | number | boolean | EventListener | undefined | null> & { class?: string };

/** Tiny hyperscript helper. `on*` attributes become event listeners. */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Attrs = {}, ...children: (Child | Child[])[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v as EventListener);
    else if (k === 'class') el.className = String(v);
    else if (v === true) el.setAttribute(k, '');
    else el.setAttribute(k, String(v));
  }
  append(el, children);
  return el;
}

function append(el: Element, children: (Child | Child[])[]): void {
  for (const c of children) {
    if (Array.isArray(c)) append(el, c);
    else if (c === null || c === undefined || c === false) continue;
    else el.append(c instanceof Node ? c : String(c));
  }
}

export function clear(el: Element): void {
  while (el.firstChild) el.removeChild(el.firstChild);
}

export function button(label: string, onClick: () => void, cls = '', extra: Attrs = {}): HTMLButtonElement {
  return h('button', { class: `btn ${cls}`.trim(), type: 'button', onclick: () => onClick(), ...extra }, label);
}

/** Modal overlay; returns a close function. */
export function modal(content: HTMLElement, opts: { dismissable?: boolean; cls?: string } = {}): () => void {
  const overlay = h('div', { class: `overlay ${opts.cls ?? ''}`.trim() }, h('div', { class: 'modal' }, content));
  const close = () => overlay.remove();
  if (opts.dismissable) {
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) close();
    });
  }
  document.body.append(overlay);
  return close;
}

export function toast(msg: string, ms = 2200): void {
  let host = document.getElementById('toasts');
  if (!host) {
    host = h('div', { id: 'toasts' });
    document.body.append(host);
  }
  const t = h('div', { class: 'toast' }, msg);
  host.append(t);
  setTimeout(() => t.remove(), ms);
}
