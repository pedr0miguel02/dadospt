/** Contas do mapa do espaço aéreo: a projeção de Mercator, que conserva os rumos, e a leitura do ficheiro do mapa. */
export type Ponto = [number, number];
export interface FicheiroMapa { terra: [string, number, number[][]][]; regioes: Record<"lisboa" | "santaMaria", Ponto[]>; relevo: [number, number[]][] }
/** O que se desenha, em graus de longitude: x é a longitude e y a latitude de Mercator, a crescer para sul. */
export interface Mapa { paises: { iso: string; forma: Path2D }[]; regioes: Record<"lisboa" | "santaMaria", { forma: Path2D; pontos: Ponto[] }>; relevo: [number, number[]][] }

const G = 180 / Math.PI;
export const paraY = (lat: number) => -Math.log(Math.tan(Math.PI / 4 + lat / G / 2)) * G;
export const paraLat = (y: number) => (2 * Math.atan(Math.exp(-y / G)) - Math.PI / 2) * G;

export function dentro(p: Ponto[], x: number, y: number): boolean {
  let d = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > y !== p[j][1] > y && x < ((p[j][0] - p[i][0]) * (y - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) d = !d;
  return d;
}

export function abrir(f: FicheiroMapa): Mapa {
  const paises = f.terra.map(([iso, escala, aneis]) => {
    const forma = new Path2D();
    for (const a of aneis) {
      let x = 0, y = 0;
      for (let i = 0; i < a.length; i += 2) {
        x += a[i]; y += a[i + 1];
        if (i) forma.lineTo(x / escala, paraY(y / escala)); else forma.moveTo(x / escala, paraY(y / escala));
      }
      forma.closePath();
    }
    return { iso, forma };
  });
  const regiao = (pontos: Ponto[]) => {
    const forma = new Path2D();
    pontos.forEach(([x, y], i) => (i ? forma.lineTo(x, paraY(y)) : forma.moveTo(x, paraY(y))));
    forma.closePath();
    return { forma, pontos };
  };
  return { paises, regioes: { lisboa: regiao(f.regioes.lisboa), santaMaria: regiao(f.regioes.santaMaria) }, relevo: f.relevo };
}

/** Quanto um avião anda em `s` segundos a `nos` milhas náuticas por hora, com o rumo em graus. */
export function avancar(lon: number, lat: number, rumo: number, nos: number, s: number): Ponto {
  const milhas = (nos * s) / 3600, r = rumo / G;
  return [lon + (milhas * Math.sin(r)) / (60 * Math.cos(lat / G)), lat + (milhas * Math.cos(r)) / 60];
}
