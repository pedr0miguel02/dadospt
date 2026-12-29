// Peças pequenas usadas em todo o mapa. Os nomes levam o prefixo «emv-», para não tocarem no resto do site.
export const $ = (i) => document.getElementById(`emv-${i}`);
const classes = (c) =>
  c
    .split(" ")
    .filter(Boolean)
    .map((k) => `emv-${k}`)
    .join(" ");
/** Um elemento novo: etiqueta, classes e texto. */
export function el(etiqueta, c, texto) {
  const e = document.createElement(etiqueta);
  if (c) e.className = classes(c);
  if (texto != null) e.textContent = texto;
  return e;
}
export function svg(d) {
  const s = document.createElementNS("http://www.w3.org/2000/svg", "svg"),
    p = document.createElementNS("http://www.w3.org/2000/svg", "path");
  s.setAttribute("viewBox", "0 0 24 24");
  s.setAttribute("aria-hidden", "true");
  p.setAttribute("d", d);
  s.append(p);
  return s;
}
export const FECHAR = "M6 6l12 12M18 6L6 18";
export function botaoFechar(rotulo, fn) {
  const b = el("button", "fecha");
  b.type = "button";
  b.setAttribute("aria-label", rotulo);
  b.append(svg(FECHAR));
  b.onclick = fn;
  return b;
}
export const LETRA = '"Google Sans Flex Variable"';
export const lim = (x, a, b) => Math.min(b, Math.max(a, x));
export const semAcentos = (s) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
export const NBSP = "\u00a0";
