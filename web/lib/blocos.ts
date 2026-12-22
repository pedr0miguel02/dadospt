/** Blocos proporcionais (treemap) com a disposição «squarified» de Bruls, Huizing e van Wijk: blocos o mais quadrados possível. */
export interface Retangulo { x: number; y: number; w: number; h: number }

export function dispor(valores: number[], r: Retangulo): Retangulo[] {
  const total = valores.reduce((s, v) => s + v, 0);
  if (total <= 0) return valores.map(() => ({ x: r.x, y: r.y, w: 0, h: 0 }));
  const area = valores.map((v) => (v / total) * r.w * r.h);
  const res: Retangulo[] = [];
  let livre = { ...r };
  let i = 0;
  const pior = (linha: number[], lado: number) => {
    const s = linha.reduce((a, b) => a + b, 0);
    const max = Math.max(...linha), min = Math.max(Math.min(...linha), 1e-9);
    return Math.max((lado * lado * max) / (s * s), (s * s) / (lado * lado * min));
  };
  while (i < area.length) {
    const lado = Math.min(livre.w, livre.h);
    const linha = [area[i]];
    let j = i + 1;
    while (j < area.length && pior([...linha, area[j]], lado) <= pior(linha, lado)) linha.push(area[j++]);
    const s = linha.reduce((a, b) => a + b, 0);
    if (livre.w >= livre.h) {
      const w = s / Math.max(livre.h, 1e-9);
      let y = livre.y;
      for (const a of linha) { const h = w > 0 ? a / w : 0; res.push({ x: livre.x, y, w, h }); y += h; }
      livre = { x: livre.x + w, y: livre.y, w: Math.max(livre.w - w, 0), h: livre.h };
    } else {
      const h = s / Math.max(livre.w, 1e-9);
      let x = livre.x;
      for (const a of linha) { const w = h > 0 ? a / h : 0; res.push({ x, y: livre.y, w, h }); x += w; }
      livre = { x: livre.x, y: livre.y + h, w: livre.w, h: Math.max(livre.h - h, 0) };
    }
    i = j;
  }
  return res;
}
