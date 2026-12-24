/** Contas de desenho partilhadas pelos gráficos: mapas de árvore, nuvens de pontos e partes de cem. Sem ficheiros: serve no navegador. */

export interface Retangulo<T> { x: number; y: number; l: number; a: number; item: T }

/**
 * Mapa de árvore («squarified», Bruls, Huizing e van Wijk): cada item ocupa uma área proporcional ao valor, em retângulos
 * o mais quadrados possível. Os itens entram do maior para o menor.
 */
export function mapaArvore<T extends { valor: number }>(itens: T[], largura: number, altura: number): Retangulo<T>[] {
  const ordem = itens.filter((i) => i.valor > 0).sort((a, b) => b.valor - a.valor);
  const total = ordem.reduce((t, i) => t + i.valor, 0);
  if (!total) return [];
  const escala = (largura * altura) / total;
  const fora: Retangulo<T>[] = [];
  let [x, y, l, a] = [0, 0, largura, altura];
  let k = 0;
  const pior = (areas: number[], lado: number) => {
    const s = areas.reduce((t, v) => t + v, 0);
    return Math.max((lado * lado * Math.max(...areas)) / (s * s), (s * s) / (lado * lado * Math.min(...areas)));
  };
  while (k < ordem.length) {
    const lado = Math.min(l, a);
    const fila: T[] = [ordem[k]];
    let areas = [ordem[k].valor * escala];
    k++;
    while (k < ordem.length) {
      const mais = [...areas, ordem[k].valor * escala];
      if (pior(mais, lado) > pior(areas, lado)) break;
      areas = mais; fila.push(ordem[k]); k++;
    }
    const soma = areas.reduce((t, v) => t + v, 0);
    const grosso = soma / lado;
    let p = 0;
    fila.forEach((item, i) => {
      const comp = areas[i] / grosso;
      fora.push(l >= a ? { x, y: y + p, l: grosso, a: comp, item } : { x: x + p, y, l: comp, a: grosso, item });
      p += comp;
    });
    if (l >= a) { x += grosso; l -= grosso; } else { y += grosso; a -= grosso; }
  }
  return fora;
}

/**
 * Nuvem de pontos numa linha («beeswarm»): cada círculo fica no seu x e afasta-se na vertical só o preciso para não tapar os
 * outros. Devolve o y de cada um (0 é o meio), pela ordem em que entraram. Os maiores colocam-se primeiro.
 */
export function enxame(pontos: { x: number; r: number }[], folga = 1): number[] {
  const y = new Array<number>(pontos.length).fill(0);
  const ordem = pontos.map((_, i) => i).sort((a, b) => pontos[b].r - pontos[a].r || pontos[a].x - pontos[b].x);
  const postos: number[] = [];
  for (const i of ordem) {
    const { x, r } = pontos[i];
    const perto = postos.filter((j) => Math.abs(pontos[j].x - x) < pontos[j].r + r + folga);
    const bate = (v: number) => perto.some((j) => (pontos[j].x - x) ** 2 + (y[j] - v) ** 2 < (pontos[j].r + r + folga) ** 2 - 1e-6);
    // As alturas possíveis são as que encostam a um dos vizinhos; fica a mais perto do meio
    const candidatos = [0, ...perto.flatMap((j) => {
      const d = Math.sqrt(Math.max((pontos[j].r + r + folga) ** 2 - (pontos[j].x - x) ** 2, 0));
      return [y[j] + d, y[j] - d];
    })].sort((a, b) => Math.abs(a) - Math.abs(b));
    y[i] = candidatos.find((v) => !bate(v)) ?? 0;
    postos.push(i);
  }
  return y;
}

/** Reparte 100 pelas partes de um todo, em números inteiros que somam 100 (os maiores restos arredondam para cima). */
export function cemPartes(valores: number[]): number[] {
  const total = valores.reduce((t, v) => t + Math.max(v, 0), 0);
  if (!total) return valores.map(() => 0);
  const exatas = valores.map((v) => (Math.max(v, 0) / total) * 100);
  const fora = exatas.map(Math.floor);
  const falta = 100 - fora.reduce((t, v) => t + v, 0);
  exatas.map((v, i) => [v - Math.floor(v), i] as const).sort((a, b) => b[0] - a[0]).slice(0, falta).forEach(([, i]) => { fora[i]++; });
  return fora;
}

/** As marcas de um eixo que começa no zero: passos redondos (1, 2, 2,5 ou 5 vezes uma potência de dez), no máximo cinco. A última é o topo. */
export function marcasEixo(max: number): number[] {
  if (max <= 0) return [1];
  const p = 10 ** Math.floor(Math.log10(max));
  const passo = [0.1, 0.2, 0.25, 0.5, 1, 2, 2.5].map((m) => m * p).find((q) => max / q <= 4.6) ?? p * 2.5;
  return Array.from({ length: Math.ceil(max / passo - 1e-9) }, (_, i) => Math.round((i + 1) * passo * 1e6) / 1e6);
}

/** O centro de massa do maior contorno de um desenho (só com pontos absolutos M/L). */
export function centro(d: string): [number, number] {
  let melhor: [number, number, number] = [0, 0, 0];
  for (const parte of d.split("M").filter(Boolean)) {
    const v = (parte.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);
    let a = 0, x = 0, y = 0;
    for (let i = 0; i + 1 < v.length; i += 2) {
      const [x1, y1, x2, y2] = [v[i], v[i + 1], v[(i + 2) % v.length], v[(i + 3) % v.length]];
      const c = x1 * y2 - x2 * y1;
      a += c; x += (x1 + x2) * c; y += (y1 + y2) * c;
    }
    if (Math.abs(a) > Math.abs(melhor[2])) melhor = [x / (3 * a), y / (3 * a), a];
  }
  return [melhor[0], melhor[1]];
}
