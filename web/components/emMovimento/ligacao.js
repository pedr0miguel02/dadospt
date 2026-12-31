// A ligação ao programa que corre à parte (motor.js) e às funções do site que entregam as posições, os horários e os avisos.
export const BASE = "/em-movimento/";
let indice = null;
/** Em que pastas estão os ficheiros do mapa, em que bloco está cada mosaico e as redes de metro e de comboio (web/scripts/mapa-base.mjs). */
export async function abreIndice() {
  if (!indice) {
    const r = await fetch(`${BASE}indice.json`);
    if (!r.ok) throw new Error(`índice: ${r.status}`);
    const d = await r.json();
    indice = { ...d, blocos: new Map(Object.entries(d.blocos).flatMap(([nome, L]) => L.map((chave) => [chave, nome]))) };
  }
  return indice;
}
export async function json(u) {
  const r = await fetch(u);
  if (!r.ok) throw new Error(`${u}: ${r.status}`);
  return r.json();
}

/** Abre o motor. `pede({ f, … })` devolve uma promessa com a resposta. */
export function motor(programas) {
  const w = new Worker(`${BASE}gerado/${programas}/motor.js`),
    espera = new Map();
  let n = 0;
  w.onmessage = ({ data: d }) => {
    const p = espera.get(d.id);
    espera.delete(d.id);
    if (p) d.erro ? p[1](new Error(d.erro)) : p[0](d.r);
  };
  w.onerror = (e) => {
    console.error("motor:", e.message);
    for (const p of espera.values()) p[1](new Error("motor"));
    espera.clear();
  };
  return {
    pede: (o) =>
      new Promise((k, x) => {
        espera.set(++n, [k, x]);
        w.postMessage({ id: n, ...o });
      }),
    fecha: () => {
      w.terminate();
      for (const p of espera.values()) p[1](new Error("fechado"));
      espera.clear();
    },
  };
}

/** As posições de uma zona, com a hora do servidor e há quanto tempo a resposta estava guardada na rede. */
export async function posicoes(zona) {
  const r = await fetch(`/fonte/veiculos/${zona}.json`, { cache: "no-cache" });
  if (!r.ok) throw new Error(`posições: ${r.status}`);
  const d = await r.json();
  return { ...d, guardada: Number(r.headers.get("age")) || 0 };
}
