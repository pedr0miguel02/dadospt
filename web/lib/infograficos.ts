/**
 * Os números dos infográficos, lidos na compilação a partir das mesmas séries das páginas dos
 * indicadores: quando entram valores novos, os infográficos mudam sozinhos (os números, os
 * desenhos e as frases, escritas por regras). Sem estimativas: só valores publicados pelas fontes
 * e contas simples sobre eles (somas de grupos de idade, a inflação acumulada como no simulador).
 */
import "server-only";

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import { europeuDe, lerSerie, paginaPorSlug, piramide, type Ficheiro } from "./dados";
import { dadosInflacao } from "./simuladores";
import type { Frequencia } from "./tipos";

export interface Ponto { p: string; v: number }

function pontos(id: string): Ponto[] {
  const f = lerSerie(id);
  return (f?.observacoes ?? []).filter((o) => o.valor !== null).map((o) => ({ p: o.periodo, v: o.valor as number }));
}
function ficheiro(slug: string): Ficheiro | null {
  return paginaPorSlug(slug)?.ficheiro ?? null;
}
const fonteDe = (slug: string) => ficheiro(slug)?.fonte.entidade ?? "";
const freqDe = (slug: string): Frequencia => (ficheiro(slug)?.frequencia ?? "anual") as Frequencia;

/** Arredonda percentagens para inteiros que somam 100 (maiores restos), para os 100 desenhos. */
export function cem(partes: number[]): number[] {
  const total = partes.reduce((a, b) => a + b, 0);
  const exatos = partes.map((x) => (x / total) * 100);
  const base = exatos.map(Math.floor);
  let falta = 100 - base.reduce((a, b) => a + b, 0);
  const ordem = exatos.map((x, i) => [x - Math.floor(x), i] as const).sort((a, b) => b[0] - a[0]);
  for (const [, i] of ordem) { if (falta-- <= 0) break; base[i]++; }
  return base;
}

export interface Idades { ano: string; partes: [number, number, number]; cem: [number, number, number] }
export function idades(): { anos: Idades[]; fonte: string } | null {
  const pir = piramide();
  if (!pir) return null;
  const somar = (k: number, de: number, ate: number) => pir.homens[k].slice(de, ate).reduce((a, b) => a + b, 0) + pir.mulheres[k].slice(de, ate).reduce((a, b) => a + b, 0);
  const anos = pir.anos.map((ano, k) => {
    const partes: [number, number, number] = [somar(k, 0, 3), somar(k, 3, 13), somar(k, 13, 18)];
    return { ano, partes, cem: cem(partes) as [number, number, number] };
  });
  return { anos, fonte: lerSerie("pt.populacao.idades.h.11")?.fonte.entidade ?? "INE" };
}

export function desemprego() {
  const t = pontos("pt.emprego.desemprego.taxa").at(-1);
  const j = pontos("pt.emprego.desemprego-jovem").at(-1);
  if (!t) return null;
  return { total: t, jovens: j ?? null, fonte: fonteDe("desemprego"), freq: freqDe("desemprego") };
}

export function precos(anos = 10) {
  const d = dadosInflacao();
  if (!d || d.anos.length < 2) return null;
  const ultimo = d.anos[d.anos.length - 1].ano;
  const base = Math.max(d.anos[0].ano, ultimo - anos);
  // Como no simulador do poder de compra: multiplica-se por (1 + inflação média) de cada ano seguinte ao de partida
  const passos: { ano: number; taxa: number; valor: number }[] = [];
  let valor = 100;
  for (const a of d.anos.filter((x) => x.ano > base && x.ano <= ultimo)) {
    valor *= 1 + a.media / 100;
    passos.push({ ano: a.ano, taxa: a.media, valor });
  }
  return { base, ultimo, final: valor, passos, fonte: "INE" };
}

export function casas(trimestres = 20) {
  const pts = pontos("pt.habitacao.precos.homologa");
  if (!pts.length) return null;
  return { pontos: pts.slice(-trimestres), fonte: fonteDe("preco-das-casas") };
}

export function divida() {
  const pts = pontos("pt.financas.divida-pib");
  if (pts.length < 8) return null;
  const max = pts.reduce((a, b) => (b.v > a.v ? b : a));
  return { pontos: pts, max, ultimo: pts[pts.length - 1], fonte: fonteDe("divida-publica") };
}

export function renovaveis(meses = 24) {
  const pts = pontos("pt.energia.eletricidade-renovavel");
  if (!pts.length) return null;
  const ult12 = pts.slice(-12);
  return {
    pontos: pts.slice(-meses),
    ultimo: pts[pts.length - 1],
    max12: ult12.reduce((a, b) => (b.v > a.v ? b : a)),
    min12: ult12.reduce((a, b) => (b.v < a.v ? b : a)),
    fonte: fonteDe("eletricidade-renovavel"),
  };
}

export function esperancaVida() {
  const pts = pontos("pt.populacao.esperanca-vida");
  if (!pts.length) return null;
  const ult = pts[pts.length - 1];
  // Um valor por década e o mais recente
  const marcos = pts.filter((x) => Number(x.p) % 10 === 0 && Number(x.p) < Number(ult.p) - 3);
  return { marcos: [...marcos, ult], fonte: fonteDe("esperanca-de-vida") };
}

const UE27 = new Set(["BE", "BG", "CZ", "DK", "DE", "EE", "IE", "EL", "ES", "FR", "HR", "IT", "CY", "LV", "LT", "LU", "HU", "MT", "NL", "AT", "PL", "PT", "RO", "SI", "SK", "FI", "SE"]);

/** Portugal entre os países da UE, em alguns indicadores com comparação europeia. */
export function europa() {
  const escolhidos = [
    { slug: "pib-per-capita", curto: "PIB por habitante" },
    { slug: "salario-minimo", curto: "Salário mínimo" },
    { slug: "desemprego", curto: "Desemprego" },
    { slug: "inflacao", curto: "Inflação" },
    { slug: "divida-publica", curto: "Dívida pública" },
    { slug: "risco-de-pobreza", curto: "Risco de pobreza" },
    { slug: "esperanca-de-vida", curto: "Esperança de vida" },
  ];
  return escolhidos
    .map((e) => {
      const ind = europeuDe(e.slug);
      if (!ind) return null;
      // Só os Estados-membros: as médias da UE e da Zona Euro ficam de fora
      const paises = ind.paises.filter((p) => UE27.has(p.codigo));
      const pt = paises.find((p) => p.codigo === "PT");
      if (!pt || paises.length < 10) return null;
      // Posição: 1.º = o valor mais alto
      const ordem = [...paises].sort((a, b) => b.valor - a.valor);
      return {
        ...e,
        nome: ind.nome,
        unidade: ind.unidade,
        casas: ind.casas,
        periodo: ind.periodo,
        freq: ind.freq,
        fonte: ind.fonte,
        paises,
        pt: pt.valor,
        posicao: ordem.findIndex((p) => p.codigo === "PT") + 1,
        de: paises.length,
        referencia: ind.referencia,
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);
}

/* --- Os infográficos novos ------------------------------------------------------------------------ */

function pontosId(id: string): Ponto[] {
  return pontos(id);
}
function pontosSlug(slug: string): Ponto[] {
  const f = ficheiro(slug);
  return (f?.observacoes ?? []).filter((o) => o.valor !== null).map((o) => ({ p: o.periodo, v: o.valor as number }));
}
const anoDe = (p: string) => Number(p.slice(0, 4));

/** Filhos por mulher: o primeiro ano, um por década e o mais recente. */
export function fecundidade() {
  const pts = pontosSlug("fecundidade");
  if (pts.length < 5) return null;
  const ult = pts[pts.length - 1];
  const marcos = pts.filter((x, k) => k === 0 || (anoDe(x.p) % 10 === 0 && anoDe(x.p) < anoDe(ult.p) - 2));
  return { marcos: [...marcos, ult], fonte: fonteDe("fecundidade") };
}

/** Nascimentos e óbitos dos últimos doze meses com os dois valores publicados. */
export function nascerMorrer() {
  const n = new Map(pontosSlug("nascimentos").map((x) => [x.p, x.v]));
  const o = pontosSlug("obitos");
  if (freqDe("nascimentos") !== "mensal" || freqDe("obitos") !== "mensal") return null;
  const meses = o.filter((x) => n.has(x.p)).slice(-12).map((x) => ({ p: x.p, nasc: n.get(x.p) as number, obitos: x.v }));
  if (meses.length < 12) return null;
  return {
    meses,
    nasc: meses.reduce((a, b) => a + b.nasc, 0),
    obitos: meses.reduce((a, b) => a + b.obitos, 0),
    fonte: fonteDe("nascimentos"),
  };
}

/** Imigrantes e emigrantes permanentes, desde a última quebra de série (o método do INE mudou em 2021). */
export function migracoes() {
  const fi = ficheiro("imigrantes");
  const fe = ficheiro("emigrantes");
  if (!fi || !fe) return null;
  const quebra = [...(fi.quebras ?? []), ...(fe.quebras ?? [])].sort().at(-1) ?? "";
  const saidas = new Map(pontosSlug("emigrantes").map((x) => [x.p, x.v]));
  const anos = pontosSlug("imigrantes")
    .filter((x) => saidas.has(x.p) && x.p >= quebra)
    .map((x) => ({ p: x.p, entradas: x.v, saidas: saidas.get(x.p) as number }));
  if (anos.length < 2) return null;
  return { anos, quebra, fonte: fi.fonte.entidade };
}

/** Esperança de vida à nascença das mulheres e dos homens, no primeiro e no último ano com os dois. */
export function vidaPorSexo() {
  const h = new Map(pontosId("pt.populacao.esperanca-vida.sexo.homens").map((x) => [x.p, x.v]));
  const m = pontosId("pt.populacao.esperanca-vida.sexo.mulheres").filter((x) => h.has(x.p));
  if (m.length < 2) return null;
  const par = (x: Ponto) => ({ p: x.p, mulheres: x.v, homens: h.get(x.p) as number });
  return { primeiro: par(m[0]), ultimo: par(m[m.length - 1]), fonte: lerSerie("pt.populacao.esperanca-vida.sexo.mulheres")?.fonte.entidade ?? "Eurostat" };
}

/** Mulheres e homens residentes em cada grupo de idade, no ano mais recente. */
export function sexoPorIdade() {
  const pir = piramide();
  if (!pir) return null;
  const k = pir.anos.length - 1;
  const grupos = pir.grupos.map((rotulo, i) => ({ rotulo, homens: pir.homens[k][i], mulheres: pir.mulheres[k][i] }));
  return {
    ano: pir.anos[k],
    grupos,
    homens: grupos.reduce((a, b) => a + b.homens, 0),
    mulheres: grupos.reduce((a, b) => a + b.mulheres, 0),
    fonte: lerSerie("pt.populacao.idades.h.11")?.fonte.entidade ?? "INE",
  };
}

export function diplomadas() {
  const pts = pontosSlug("mulheres-entre-os-diplomados");
  if (!pts.length) return null;
  return { primeiro: pts[0], ultimo: pts[pts.length - 1], sempreMaisDeMetade: pts.every((x) => x.v > 50), fonte: fonteDe("mulheres-entre-os-diplomados"), freq: freqDe("mulheres-entre-os-diplomados") };
}

export function ganhoPorSexo() {
  const pts = pontosSlug("disparidade-no-ganho-entre-sexos");
  if (pts.length < 2) return null;
  return { pontos: pts, primeiro: pts[0], ultimo: pts[pts.length - 1], fonte: fonteDe("disparidade-no-ganho-entre-sexos") };
}

/** Taxa de analfabetismo das mulheres e dos homens em cada recenseamento. */
export function analfabetismo() {
  const h = new Map(pontosId("pt.educacao.analfabetismo.homens").map((x) => [x.p, x.v]));
  const anos = pontosId("pt.educacao.analfabetismo.mulheres").filter((x) => h.has(x.p)).map((x) => ({ p: x.p, mulheres: x.v, homens: h.get(x.p) as number }));
  if (anos.length < 3) return null;
  return { anos, fonte: fonteDe("analfabetismo") };
}

/** Abandono escolar precoce: o primeiro ano, um por década e o mais recente. */
export function abandono() {
  const pts = pontosSlug("abandono-escolar-precoce");
  if (pts.length < 5) return null;
  const ult = pts[pts.length - 1];
  const marcos = pts.filter((x, k) => k === 0 || (anoDe(x.p) % 10 === 0 && anoDe(x.p) < anoDe(ult.p) - 2));
  return { marcos: [...marcos, ult], fonte: fonteDe("abandono-escolar-precoce") };
}

/** Salário mínimo mensal: o primeiro ano, os anos múltiplos de cinco e o período mais recente. */
export function salarioMinimo() {
  const pts = pontosSlug("salario-minimo");
  if (pts.length < 4) return null;
  const ult = pts[pts.length - 1];
  const vistos = new Set<number>();
  const marcos = pts.filter((x, k) => {
    const a = anoDe(x.p);
    if (vistos.has(a) || a > anoDe(ult.p) - 3) return false;
    if (k === 0 || (a % 5 === 0 && a - anoDe(pts[0].p) >= 3)) { vistos.add(a); return true; }
    return false;
  });
  return { marcos: [...marcos, ult], fonte: fonteDe("salario-minimo"), freq: freqDe("salario-minimo") };
}

/** Risco de pobreza e o limiar de pobreza do mesmo inquérito. */
export function pobreza() {
  const t = pontosSlug("risco-de-pobreza").at(-1);
  if (!t) return null;
  const l = pontosSlug("limiar-de-pobreza").find((x) => x.p === t.p) ?? null;
  return { taxa: t, limiar: l, fonte: fonteDe("risco-de-pobreza") };
}

/** Hóspedes em alojamento turístico, mês a mês, em todos os anos da série. */
export function turismo() {
  const pts = pontosId("pt.economia.hospedes");
  if (pts.length < 24) return null;
  const anos = [...new Set(pts.map((x) => x.p.slice(0, 4)))];
  const grelha = anos.map((a) => ({ ano: a, meses: Array.from({ length: 12 }, (_, m) => pts.find((x) => x.p === `${a}-${String(m + 1).padStart(2, "0")}`)?.v ?? null) }));
  const ult12 = pts.slice(-12);
  return {
    grelha,
    max: pts.reduce((a, b) => (b.v > a.v ? b : a)),
    ultimo: pts[pts.length - 1],
    topo12: ult12.reduce((a, b) => (b.v > a.v ? b : a)),
    fundo12: ult12.reduce((a, b) => (b.v < a.v ? b : a)),
    unidade: lerSerie("pt.economia.hospedes")?.unidade ?? "milhões de hóspedes",
    fonte: lerSerie("pt.economia.hospedes")?.fonte.entidade ?? "INE",
  };
}

/** A população média do último ano em cada concelho (INE, 0012915). */
export function populacaoPorConcelho(): { ano: string; valores: Record<string, number> } | null {
  const f = path.join(process.cwd(), "..", "data", "mapas", "ine.0012915.json");
  if (!existsSync(f)) return null;
  const d = JSON.parse(readFileSync(f, "utf-8")) as { periodos: string[]; valores: Record<string, Record<string, number>> };
  const ano = d.periodos[d.periodos.length - 1];
  return { ano: ano.slice(0, 4), valores: d.valores[ano] };
}
