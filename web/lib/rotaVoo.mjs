/**
 * De onde vem e para onde vai um avião, a partir do número do voo (web/api/avioes.mjs). Os aviões não o emitem: o ficheiro de rotas
 * (pipeline/pipeline/rotas_voos.py) diz que viagens o mesmo voo fez nas últimas semanas. Uma rota só se mostra quando combina com o que o
 * avião está a fazer: tem de estar no caminho entre os dois aeroportos e virado para o de chegada. Na dúvida, não se mostra nada.
 *
 * @typedef {{ aeroportos: Record<string, [string, string, string, number, number]>, rotas: Record<string, string> }} Rotas
 */
const G = Math.PI / 180;
/** Quanto o caminho pelo avião pode ser mais comprido do que o caminho direto: 12 % e mais 60 km, para as voltas à chegada. */
const FOLGA = 1.12, SOBRA = 60;
/** A menos disto de um dos aeroportos, o rumo não diz nada: conta se o avião sobe ou desce. */
const PERTO = 90, DESVIO = 55;

/** Quilómetros pelo caminho mais curto. @param {number} o @param {number} a @param {number} l @param {number} b */
export const distancia = (o, a, l, b) => 12742 * Math.asin(Math.min(1, Math.sqrt(Math.sin(((b - a) * G) / 2) ** 2 + Math.cos(a * G) * Math.cos(b * G) * Math.sin(((l - o) * G) / 2) ** 2)));
/** O rumo inicial de um ponto para outro, em graus. @param {number} o @param {number} a @param {number} l @param {number} b */
export const rumoPara = (o, a, l, b) => (Math.atan2(Math.sin((l - o) * G) * Math.cos(b * G), Math.cos(a * G) * Math.sin(b * G) - Math.sin(a * G) * Math.cos(b * G) * Math.cos((l - o) * G)) / G + 360) % 360;

/** «TAP0123» → «TAP123»: as três letras da companhia e o número sem os zeros da frente. @param {string} voo @returns {string | null} */
export function normalizar(voo) {
  const m = /^([A-Z]{3})(\d[A-Z0-9]{0,4})$/.exec(voo.trim());
  if (!m) return null;
  const n = m[2].replace(/^0+/, "");
  return m[1] + (/^\d/.test(n) ? n : `0${n}`);
}

/** Se um avião neste sítio, com este rumo e a subir ou a descer assim, pode estar a fazer esta viagem.
 * @param {Rotas} r @param {string} de @param {string} para @param {{ lon: number, lat: number, rumo: number | null, sobe: number | null }} a */
export function combina(r, de, para, a) {
  const A = r.aeroportos[de], B = r.aeroportos[para];
  if (!A || !B) return false;
  const total = distancia(A[3], A[4], B[3], B[4]), feito = distancia(A[3], A[4], a.lon, a.lat), falta = distancia(a.lon, a.lat, B[3], B[4]);
  if (feito + falta > total * FOLGA + SOBRA) return false;
  if (falta < PERTO && falta <= feito) return !(a.sobe !== null && a.sobe > 600);
  if (feito < PERTO) return !(a.sobe !== null && a.sobe < -600);
  return a.rumo === null || Math.abs(((rumoPara(a.lon, a.lat, B[3], B[4]) - a.rumo + 540) % 360) - 180) <= DESVIO;
}

/** @param {Rotas} r @param {string} voo @param {{ lon: number, lat: number, rumo: number | null, sobe: number | null }} a @returns {[string, string] | null} */
export function rotaDoVoo(r, voo, a) {
  const v = normalizar(voo), l = (v && r.rotas[v]) || "";
  /** @type {[string, string][]} */
  const servem = [];
  for (let i = 0; i < l.length; i += 8) {
    const de = l.slice(i, i + 4), para = l.slice(i + 4, i + 8);
    if (combina(r, de, para, a)) servem.push([de, para]);
  }
  // Se o voo costuma fazer duas rotas e as duas serviam, não se sabe qual é
  return servem.length === 1 ? servem[0] : null;
}
