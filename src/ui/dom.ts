export const $ = <T extends HTMLElement = HTMLElement>(sel: string): T =>
  document.querySelector(sel) as T;

export function el(tag: string, cls?: string, html?: string): HTMLElement {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html !== undefined) e.innerHTML = html;
  return e;
}

export function fmt(n: number): string {
  return Math.floor(n).toLocaleString('en-US');
}

export function show(sel: string) { $(sel).classList.remove('hidden'); }
export function hide(sel: string) { $(sel).classList.add('hidden'); }

/** count of blocking overlays currently open (map, planet ops, dialog) */
export const UIState = { blocking: 0 };
