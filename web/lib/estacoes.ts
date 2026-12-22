/** Leituras das medições das estações do IPMA: a última hora completa e o que se mostra dela. Serve no servidor e no navegador. */
import type { DadosObservacoes } from "./observacoesTipos";

/** A última hora com temperatura em pelo menos seis de cada dez estações, e as estações com valor nessa hora. */
export function horaCompleta(o: DadosObservacoes): { h: number; ids: string[] } | null {
  const t = o.valores.temperatura, todas = Object.keys(t);
  for (let h = o.horas.length - 1; h >= 0; h--) {
    const ids = todas.filter((i) => typeof t[i]?.[h] === "number");
    if (ids.length >= todas.length * 0.6) return { h, ids };
  }
  return null;
}

export interface MedidoAgora { hora: string; estacoes: number; quente: { nome: string; valor: number }; fria: { nome: string; valor: number } }

/** Os extremos da temperatura na última hora completa. */
export function medidoAgora(o: DadosObservacoes | null): MedidoAgora | null {
  const c = o && horaCompleta(o);
  if (!o || !c || !c.ids.length) return null;
  const t = o.valores.temperatura, v = (id: string) => t[id][c.h]!;
  const quente = c.ids.reduce((a, b) => (v(b) > v(a) ? b : a)), fria = c.ids.reduce((a, b) => (v(b) < v(a) ? b : a));
  const ponta = (id: string) => ({ nome: o.estacoes[id]?.nome ?? id, valor: v(id) });
  return { hora: o.horas[c.h], estacoes: c.ids.length, quente: ponta(quente), fria: ponta(fria) };
}

export interface EstacoesMapa { hora: string; lista: { nome: string; lat: number; lon: number; ar: number | null; vento: number | null; chuva: number | null }[] }

/** A última hora completa, para pôr por cima do mapa. */
export function estacoesDoMapa(o: DadosObservacoes | null): EstacoesMapa | null {
  const c = o && horaCompleta(o);
  if (!o || !c) return null;
  const v = (g: "temperatura" | "vento" | "chuva", i: string) => o.valores[g][i]?.[c.h] ?? null;
  return { hora: o.horas[c.h], lista: Object.entries(o.estacoes).map(([i, e]) => ({ nome: e.nome, lat: e.lat, lon: e.lon, ar: v("temperatura", i), vento: v("vento", i), chuva: v("chuva", i) })) };
}
