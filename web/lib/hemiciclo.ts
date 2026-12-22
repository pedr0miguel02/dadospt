/** Os lugares do hemiciclo (serve o servidor e o navegador). */
export interface Lugar { x: number; y: number; r: number; angulo: number }

/**
 * Os lugares de um hemiciclo com `n` lugares em `linhas` filas concêntricas (cada fila com lugares
 * em proporção do seu raio), ordenados da esquerda para a direita: os grupos, distribuídos por esta
 * ordem, ficam em fatias. Coordenadas num quadro de 1000 × 520.
 */
export function lugaresHemiciclo(n: number, linhas = 8): Lugar[] {
  const R = 480;
  const cx = 500;
  const cy = 500;
  const r0 = 0.36;
  const raios = Array.from({ length: linhas }, (_, i) => r0 + ((1 - r0) * i) / (linhas - 1));
  const soma = raios.reduce((a, b) => a + b, 0);
  const porLinha = raios.map((r) => Math.round((n * r) / soma));
  let dif = n - porLinha.reduce((a, b) => a + b, 0);
  for (let i = linhas - 1; dif !== 0; i = (i - 1 + linhas) % linhas) {
    porLinha[i] += Math.sign(dif);
    dif -= Math.sign(dif);
  }
  const raioLugar = ((1 - r0) * R) / (linhas - 1) * 0.42;
  const pts: Lugar[] = [];
  raios.forEach((rr, i) => {
    const k = porLinha[i];
    for (let j = 0; j < k; j++) {
      const a = Math.PI * (1 - (k === 1 ? 0.5 : j / (k - 1)));
      pts.push({ x: cx + R * rr * Math.cos(a), y: cy - R * rr * Math.sin(a), r: raioLugar, angulo: a });
    }
  });
  return pts.sort((p, q) => q.angulo - p.angulo || Math.hypot(p.x - cx, p.y - cy) - Math.hypot(q.x - cx, q.y - cy));
}
