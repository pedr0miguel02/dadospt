/**
 * Escala de cor do mapa dos distritos: até cinco classes, do azul mais claro (valores mais
 * baixos) ao mais escuro (mais altos). Os limites entre classes são números redondos (100 000,
 * 250 000, 500 000…), escolhidos perto dos quintis para cada classe ter vários distritos; quando
 * há valores negativos e positivos, o zero é um dos limites. As cores do site estão em
 * globals.css (--mapa-1 a --mapa-5, com passos próprios no modo escuro); a imagem para partilhar
 * usa sempre as do modo claro.
 */
import { numero } from "./formato";

export const AZUIS_MAPA = ["#dce8fe", "#a9c8fb", "#5c98f8", "#1764f2", "#0b2f8a"];

export interface ClasseMapa {
  /** 0 (mais clara) a 4 (mais escura). */
  indice: number;
  /** «Menos de 150 000», «150 000 a 250 000», «750 000 ou mais». */
  rotulo: string;
}

const MANTISSAS = [1, 1.5, 2, 2.5, 3, 4, 5, 7.5, 10];

/** O número redondo mais próximo (em escala logarítmica): 166 000 → 150 000; 453 000 → 500 000. */
export function redondo(v: number): number {
  if (v === 0) return 0;
  const a = Math.abs(v);
  const e = Math.floor(Math.log10(a));
  const base = 10 ** e;
  let melhor = base;
  for (const m of MANTISSAS) {
    if (Math.abs(Math.log10(m * base) - Math.log10(a)) < Math.abs(Math.log10(melhor) - Math.log10(a))) melhor = m * base;
  }
  return Math.sign(v) * Number(melhor.toPrecision(3));
}

function casasDe(v: number): number {
  const t = String(Math.abs(v));
  return t.includes(".") ? t.split(".")[1].length : 0;
}

/** Passo redondo (1, 2, 2,5 ou 5 vezes uma potência de 10) não menor do que x. */
function passoRedondo(x: number): number {
  const base = 10 ** Math.floor(Math.log10(x));
  for (const m of [1, 2, 2.5, 5, 10]) if (m * base >= x * 0.999) return m * base;
  return 10 * base;
}

/** O passo redondo seguinte, mais pequeno (5 → 2,5 → 2 → 1 → 0,5 …). */
function passoMenor(p: number): number {
  const base = 10 ** Math.floor(Math.log10(p) + 1e-9);
  const m = Math.round((p / base) * 10) / 10;
  if (m >= 5) return 2.5 * base;
  if (m >= 2.5) return 2 * base;
  if (m >= 2) return base;
  return 0.5 * base;
}

export function classesMapa(valores: { codigo: string; valor: number }[], n = 5): { porCodigo: Map<string, number>; classes: ClasseMapa[] } {
  const ordem = valores.map((v) => v.valor).sort((a, b) => a - b);
  const N = ordem.length;
  // Os quintis (pontos a meio entre dois valores vizinhos)
  const quintis: number[] = [];
  for (let k = 1; k < n; k++) {
    const i = Math.round((k * N) / n);
    if (i <= 0 || i >= N) continue;
    quintis.push((ordem[i - 1] + ordem[i]) / 2);
  }
  const comZero = ordem[0] < 0 && ordem[N - 1] > 0;
  // Só ficam limites com valores dos dois lados e sem classes vazias
  const filtrar = (candidatos: Set<number>) => {
    const r: number[] = [];
    for (const b of [...candidatos].sort((a, b) => a - b)) {
      const anterior = r.length ? r[r.length - 1] : -Infinity;
      const antes = ordem.filter((v) => v >= anterior && v < b).length;
      const depois = ordem.filter((v) => v >= b).length;
      if (antes > 0 && depois > 0) r.push(b);
    }
    return r;
  };
  // Limites candidatos: os quintis arredondados e, se o mapa tem valores dos dois lados, o zero
  const candidatos = new Set(quintis.map(redondo));
  if (comZero) candidatos.add(0);
  let limites = filtrar(candidatos);
  // Valores muito juntos (ex.: ganhos entre 1 000 e 2 500 €) dão o mesmo número redondo a vários
  // quintis: arredonda-se então a um passo redondo à medida da diferença entre eles (1 100, 1 200…).
  if (limites.length < n - 1 && N >= n + 2 && quintis.length > 1 && quintis[quintis.length - 1] > quintis[0]) {
    let passo = passoRedondo((quintis[quintis.length - 1] - quintis[0]) / (n - 1));
    for (let t = 0; t < 8 && limites.length < n - 1; t++) {
      const c = new Set(quintis.map((q) => Number((Math.round(q / passo) * passo).toPrecision(6))));
      if (comZero) c.add(0);
      const l = filtrar(c);
      if (l.length > limites.length) limites = l;
      passo = passoMenor(passo);
    }
  }
  // Com o zero, pode haver um limite a mais: sai o que está mais perto do zero
  while (limites.length > n - 1) {
    const fora = limites.filter((b) => b !== 0).sort((a, b) => Math.abs(a) - Math.abs(b))[0];
    limites.splice(limites.indexOf(fora), 1);
  }
  const nClasses = limites.length + 1;
  // As cores espalham-se pela escala toda, mesmo com menos de cinco classes
  const cor = (k: number) => (nClasses === 1 ? 2 : Math.round((k * (AZUIS_MAPA.length - 1)) / (nClasses - 1)));
  const fmt = (v: number) => numero(v, casasDe(v));
  const classes: ClasseMapa[] = [];
  for (let k = 0; k < nClasses; k++) {
    const rotulo = nClasses === 1 ? "Todos os valores"
      : k === 0 ? `Menos de ${fmt(limites[0])}`
      : k === nClasses - 1 ? `${fmt(limites[k - 1])} ou mais`
      : `${fmt(limites[k - 1])} a ${fmt(limites[k])}`;
    classes.push({ indice: cor(k), rotulo });
  }
  const porCodigo = new Map<string, number>();
  for (const v of valores) {
    const k = limites.filter((b) => v.valor >= b).length;
    porCodigo.set(v.codigo, cor(k));
  }
  return { porCodigo, classes };
}
