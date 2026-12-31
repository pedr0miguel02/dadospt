/**
 * Onde escrever os nomes à volta de um mapa: no mar ou do lado de Espanha, à altura do lugar e ligados a ele por uma linha, sem taparem o mapa nem
 * se sobreporem. Tudo nas unidades do desenho.
 */
import type { Ponto } from "./contornoBloco";

/** Até onde vai o mapa, de um lado e do outro, a cada altura. */
export interface Silhueta { y0: number; y1: number; x0: number; x1: number; passo: number; linhas: [esquerda: number, direita: number][] }

export function silhueta(contornos: Ponto[][], passo = 2): Silhueta {
  const xs = contornos.flat().map((p) => p[0]), ys = contornos.flat().map((p) => p[1]), y0 = Math.min(...ys), y1 = Math.max(...ys), n = Math.ceil((y1 - y0) / passo) + 1;
  const linhas = Array.from({ length: n }, () => [Infinity, -Infinity] as [number, number]);
  for (const c of contornos) c.forEach(([ax, ay], i) => {
    const [bx, by] = c[(i + 1) % c.length], partes = Math.max(1, Math.ceil(Math.abs(by - ay) / passo) * 2);
    for (let q = 0; q <= partes; q++) { const l = linhas[Math.round((ay + ((by - ay) * q) / partes - y0) / passo)], x = ax + ((bx - ax) * q) / partes; if (l) { l[0] = Math.min(l[0], x); l[1] = Math.max(l[1], x); } }
  });
  return { y0, y1, x0: Math.min(...xs), x1: Math.max(...xs), passo, linhas };
}

export interface Pedido { i: number; x: number; y: number; w: number; h: number }
export interface Nota extends Pedido { lado: "e" | "d"; /** O lado do texto virado para o mapa. */ tx: number; /** O meio do texto. */ ty: number }

/**
 * `quadro`: os limites do desenho, x e y. `folga`: o espaço entre o texto e o mapa. `coluna`: a que distância do mapa se alinham os textos quando há
 * lugar para isso. `ocupado`: um retângulo onde não se pode escrever (os botões do mapa). Os pedidos vêm por ordem de importância: se não couberem todos, ficam de fora os últimos.
 */
export function anotar(s: Silhueta, pedidos: Pedido[], quadro: [number, number, number, number], folga: number, coluna: number, ocupado: [number, number, number, number] = [0, 0, 0, 0]): Nota[] {
  // Por ordem de importância, de cima para baixo e de baixo para cima: fica a arrumação com mais nomes e menos desvios
  const deCima = [...pedidos].sort((a, b) => a.y - b.y), planos = [pedidos, deCima, [...deCima].reverse()].map((p) => arrumar(s, p, pedidos, quadro, folga, coluna, ocupado));
  return planos.reduce((m, p) => (p.notas.length > m.notas.length || (p.notas.length === m.notas.length && p.custo < m.custo - 1) ? p : m)).notas;
}

function arrumar(s: Silhueta, ordem: Pedido[], todos: Pedido[], quadro: [number, number, number, number], folga: number, coluna: number, ocupado: [number, number, number, number]): { notas: Nota[]; custo: number } {
  const [qx0, qx1, qy0, qy1] = quadro, postas: Nota[] = []; let total = 0;
  const borda = (lado: "e" | "d", a: number, b: number) => {
    let v = lado === "e" ? Infinity : -Infinity;
    for (let k = Math.max(0, Math.floor((a - s.y0) / s.passo)); k <= Math.min(s.linhas.length - 1, Math.ceil((b - s.y0) / s.passo)); k++) v = lado === "e" ? Math.min(v, s.linhas[k][0]) : Math.max(v, s.linhas[k][1]);
    return v;
  };
  for (const p of ordem) {
    const perto = borda("e", p.y, p.y), longe = borda("d", p.y, p.y), lados: ("e" | "d")[] = p.x - perto <= longe - p.x ? ["e", "d"] : ["d", "e"];
    let melhor: { n: Nota; custo: number } | null = null;
    lados.forEach((lado, segundo) => {
      for (let d = 0; d < 150; d += 3) for (const sinal of d ? [1, -1] : [1]) {
        const ty = p.y + d * sinal, a = ty - p.h / 2, b = ty + p.h / 2, base = d + segundo * 60;
        if (a < qy0 || b > qy1 || (melhor && base >= melhor.custo)) continue;
        const limite = borda(lado, a - folga / 2, b + folga / 2), tx = lado === "e" ? Math.min(limite - folga, Math.max(s.x0 - coluna, qx0 + p.w)) : Math.max(limite + folga, Math.min(s.x1 + coluna, qx1 - p.w));
        if (lado === "e" ? tx - p.w < qx0 - 0.01 : tx + p.w > qx1 + 0.01) continue;
        const esq = lado === "e" ? tx - p.w : tx;
        if (esq < ocupado[2] && esq + p.w > ocupado[0] && a < ocupado[3] && b > ocupado[1]) continue;
        // Nem os textos se tocam nem as linhas se cruzam: do mesmo lado, a ordem de cima para baixo é a dos lugares
        if (postas.some((o) => o.lado === lado && (Math.abs(o.ty - ty) < (o.h + p.h) / 2 + folga * 0.3 || (o.y - p.y) * (o.ty - ty) < 0))) continue;
        // A linha não deve passar por cima de outro lugar com nome: parecia que era dele
        const custo = base + todos.filter((o) => o.i !== p.i && distancia(o.x, o.y, tx, ty, p.x, p.y) < folga * 0.35).length * 45;
        if (melhor && custo >= melhor.custo) continue;
        melhor = { n: { ...p, lado, tx, ty }, custo };
      }
    });
    if (melhor) { postas.push((melhor as { n: Nota }).n); total += (melhor as { custo: number }).custo; }
  }
  return { notas: postas, custo: total };
}

/** A distância de um ponto a um segmento. */
function distancia(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const [dx, dy] = [bx - ax, by - ay], t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(px - ax - dx * t, py - ay - dy * t);
}
