/** Frases escritas por regras sobre o dia: combustíveis, albufeiras, ar, incêndios e a página Hoje. Só ordena, conta e subtrai. */
import { prepEm } from "@/lib/lugares";
import "server-only";

import type { Achado } from "@/components/Analise";

import { boletimHaUmAno } from "./albufeiras";
import type { DadosAlbufeiras } from "./albufeirasTipos";
import type { DadosCombustiveis } from "./combustiveis";
import { paginas } from "./dados";
import { numero } from "./formato";
import type { DiaHoje, PacoteHoje } from "./hoje";
import { dadosLua } from "./meteorologia";
import { dataLonga } from "./periodos";
import { nomeRede, POLUENTES, type DadosAr } from "./qualidadeArTipos";
import { recorde } from "./recordes";
import { DISTRITOS } from "./territorio";

const semAno = (d: string) => dataLonga(d).replace(/ de \d{4}$/, "");
const lista = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} e ${xs[xs.length - 1]}`);
const horas = (min: number) => `${Math.floor(min / 60)} h ${String(Math.round(min % 60)).padStart(2, "0")} min`;

/* ---------- combustíveis ---------- */

/** «INTERMARCHÉ» → «Intermarché»; as siglas curtas ficam como estão. */
const marca = (m: string) => (m.length > 4 && m === m.toUpperCase() ? m.toLowerCase().replace(/(^|[\s-])\p{L}/gu, (c) => c.toUpperCase()) : m);

export function analiseCombustiveis(d: DadosCombustiveis): Achado[] {
  const r: Achado[] = [];
  const e3 = (v: number) => `${numero(v, 3)} €`;
  const limite = new Date(Date.parse(d.atualizado) - 30 * 86_400_000).toISOString().slice(0, 10);
  const de = (k: string) => d.postos.filter((p) => p.p[k] && p.p[k][1].slice(0, 10) >= limite).sort((a, b) => a.p[k][0] - b.p[k][0]);
  const g = de("gasoleo");
  if (g.length < 500) return r;
  const v = g.map((p) => p.p.gasoleo[0]);
  const meio = v[Math.floor(v.length / 2)];
  const [a, b] = [v[Math.floor(v.length * 0.1)], v[Math.floor(v.length * 0.9)]];
  r.push({ destaque: `${numero((b - a) * 100, 0)} cêntimos`, texto: `Oito em cada dez postos vendem o gasóleo simples entre ${e3(a)} e **${e3(b)}**. Num depósito de 50 litros, a diferença entre os dois é de ${numero((b - a) * 50, 2)} €.` });
  // Por distrito: em metade dos postos o preço é igual ou inferior a…
  const porD = DISTRITOS.flatMap((x) => { const p = g.filter((q) => q.c.slice(0, 2) === x.codigo).map((q) => q.p.gasoleo[0]); return p.length >= 30 ? [{ nome: x.nome, m: p[Math.floor(p.length / 2)], n: p.length }] : []; }).sort((x, y) => x.m - y.m);
  if (porD.length > 8) {
    const [p, u] = [porD[0], porD[porD.length - 1]];
    r.push({ destaque: p.nome, texto: `Distrito com o gasóleo mais barato: metade dos postos tem um preço até **${e3(p.m)}**. No distrito com o preço mais alto, ${u.nome}, metade dos postos tem um preço até ${e3(u.m)}.` });
  }
  const marcas = new Map<string, number[]>();
  for (const p of g) if (p.m) marcas.set(p.m, [...(marcas.get(p.m) ?? []), p.p.gasoleo[0]]);
  const grandes = [...marcas].filter(([, x]) => x.length >= 40).map(([m, x]) => ({ m, n: x.length, abaixo: x.filter((y) => y < meio).length / x.length })).sort((x, y) => y.abaixo - x.abaixo);
  if (grandes.length > 3) r.push({ destaque: `${numero(grandes[0].abaixo * 100, 0)} %`, texto: `Entre as marcas com 40 postos ou mais, **${marca(grandes[0].m)}** é a que tem maior percentagem de postos abaixo do preço mediano do país (${e3(meio)}): ${numero(grandes[0].abaixo * 100, 0)} % dos seus ${numero(grandes[0].n, 0)}.` });
  const g95 = de("gasolina95");
  if (g95.length > 500) {
    const m95 = g95[Math.floor(g95.length / 2)].p.gasolina95[0];
    const cara = m95 > meio;
    r.push({ destaque: `${numero(Math.abs(m95 - meio) * 100, 1)} cêntimos`, texto: `Metade dos postos vende a gasolina 95 até ${e3(m95)} por litro, **${numero(Math.abs(m95 - meio) * 100, 1)} cêntimos ${cara ? "mais" : "menos"}** do que o gasóleo simples (${e3(meio)}).` });
  }
  return r;
}

/* ---------- albufeiras ---------- */

export function analiseAlbufeiras(d: DadosAlbufeiras): Achado[] {
  const r: Achado[] = [];
  const u = d.boletins[d.boletins.length - 1];
  const mes = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"][Number(u.data.slice(5, 7)) - 1];
  const nome = new Map(d.bacias.map((b) => [b.id, b.nome]));
  const bs = Object.entries(u.bacias).flatMap(([id, b]) => (b.atual === null ? [] : [{ nome: nome.get(id) ?? id, id, a: b.atual, m: b.media, dif: b.atual - b.media }])).sort((x, y) => y.dif - x.dif);
  const antes = boletimHaUmAno(d, u);
  if (antes) r.push({ destaque: `${numero(u.percentagem, 0)} %`, texto: `No boletim de ${semAno(u.data)}, as albufeiras do continente estavam a **${numero(u.percentagem, 0)} %** da capacidade. Há um ano, a ${semAno(antes.data)}, estavam a ${numero(antes.percentagem, 0)} %.` });
  if (bs.length > 5) {
    const [mais, menos] = [bs[0], bs[bs.length - 1]];
    r.push({ destaque: mais.nome, texto: `Bacia com maior diferença acima da média de ${mes}: **${numero(mais.a, 0)} %**, quando a média é ${numero(mais.m, 0)} %.` });
    if (menos.dif < 0) r.push({ destaque: menos.nome, texto: `Bacia com maior diferença abaixo da média de ${mes}: **${numero(menos.a, 0)} %**, quando a média é ${numero(menos.m, 0)} %.` });
    const cheias = [...bs].sort((x, y) => y.a - x.a);
    r.push({ destaque: `${numero(cheias[0].a, 0)} %`, texto: `A bacia com mais água é a do **${cheias[0].nome}**, com ${numero(cheias[0].a, 0)} % da capacidade; a que tem menos é a do **${cheias[cheias.length - 1].nome}**, com ${numero(cheias[cheias.length - 1].a, 0)} %.` });
    if (menos.dif >= 0) r.push({ destaque: "Todas", texto: `Nenhuma das ${bs.length} bacias com dados está abaixo da média de ${mes}. A mais próxima da média é **${menos.nome}**, com ${numero(menos.a, 0)} %, para uma média de ${numero(menos.m, 0)} %.` });
  }
  // Semanas seguidas a subir ou a descer
  let k = d.boletins.length - 1;
  const sobe = d.boletins[k].volume_hm3 > (d.boletins[k - 1]?.volume_hm3 ?? 0);
  while (k > 0 && d.boletins[k].volume_hm3 > d.boletins[k - 1].volume_hm3 === sobe) k--;
  const n = d.boletins.length - 1 - k;
  if (n >= 2) r.push({ destaque: `${n} semanas`, texto: `A água armazenada ${sobe ? "sobe" : "desce"} há **${n} boletins seguidos**: ${sobe ? "mais" : "menos"} ${numero(Math.abs(u.volume_hm3 - d.boletins[k].volume_hm3), 0)} hm³ desde ${semAno(d.boletins[k].data)}.` });
  return r;
}

/* ---------- qualidade do ar ---------- */

export function analiseAr(d: DadosAr): Achado[] {
  const r: Achado[] = [];
  const hora = (iso: string) => `${Number(new Intl.DateTimeFormat("pt-PT", { timeZone: "Europe/Lisbon", hour: "numeric", hourCycle: "h23" }).format(new Date(iso)).replace(/\D/g, ""))}\u00a0h`;
  for (const p of POLUENTES) {
    // O valor mais alto de cada estação; um só muito acima de todos os outros fica de fora e diz-se qual é
    const topo = Object.entries(d.valores[p.id] ?? {}).flatMap(([id, vs]) => {
      const m = vs.reduce<{ v: number; k: number }>((t, v, k) => (v !== null && v > t.v ? { v, k } : t), { v: -1, k: 0 });
      return m.v < 0 ? [] : [{ id, ...m }];
    }).sort((a, b) => b.v - a.v);
    const n = topo.length;
    if (n < 5) continue;
    const isolado = topo[0].v > 5 * topo[1].v ? topo[0] : null;
    const max = isolado ? topo[1] : topo[0];
    const acima = p.limite ? topo.filter((x) => x.v > p.limite!) : [];
    const e = d.estacoes[max.id];
    const lim = p.limite ? (acima.length ? ` ${acima.length === 1 ? "Uma estação ultrapassou" : `${acima.length} estações ultrapassaram`} o ${p.limiteNome}, de ${p.limite} µg/m³.` : ` Nenhuma das ${n} estações ultrapassou o ${p.limiteNome}, de ${p.limite} µg/m³.`) : "";
    r.push({ destaque: `${numero(max.v, 0)} µg/m³`, texto: `**${p.nome}**${p.nome.includes(p.formula) ? "" : ` (${p.formula})`}: o valor mais alto das últimas 24 horas foi em ${e?.nome ?? max.id}${e ? ` (rede ${nomeRede(e.rede)})` : ""}, às ${hora(d.horas[max.k])}.${lim}${isolado ? ` Não está incluído um valor isolado, por validar, de ${numero(isolado.v, 0)} µg/m³ em ${d.estacoes[isolado.id]?.nome ?? isolado.id}.` : ""}` });
  }
  return r;
}

/* ---------- incêndios ---------- */

export function analiseIncendios(anos: { ano: string; mil_ha: number }[], nPorAno: Map<string, number>, distritos: { nome: string; valores: Record<string, number> }[]): Achado[] {
  const r: Achado[] = [];
  const u = anos[anos.length - 1];
  const ord = [...anos].sort((a, b) => b.mil_ha - a.mil_ha);
  const soma = anos.reduce((t, a) => t + a.mil_ha, 0);
  const tres = ord.slice(0, 3);
  r.push({ destaque: `${numero((tres.reduce((t, a) => t + a.mil_ha, 0) / soma) * 100, 0)} %`, texto: `Três anos, ${lista(tres.map((a) => a.ano).sort())}, somam **${numero((tres.reduce((t, a) => t + a.mil_ha, 0) / soma) * 100, 0)} %** de toda a área ardida desde ${anos[0].ano}.` });
  const maisN = [...nPorAno].sort((a, b) => b[1] - a[1])[0];
  const un = nPorAno.get(u.ano);
  if (maisN && un !== undefined) r.push({ destaque: `${numero(un, 1)} mil`, texto: `Número de incêndios de ${u.ano}. O ano com mais foi ${maisN[0]}, com **${numero(maisN[1], 1)} mil**, mas o ano com mais área ardida foi ${ord[0].ano}: ${numero(ord[0].mil_ha, 0)} mil hectares, com ${numero(nPorAno.get(ord[0].ano) ?? 0, 1)} mil incêndios.` });
  const total = distritos.map((d) => ({ nome: d.nome, v: Object.values(d.valores).reduce((t, x) => t + x, 0), pior: Object.entries(d.valores).sort((a, b) => b[1] - a[1])[0] })).sort((a, b) => b.v - a.v);
  const td = total.reduce((t, x) => t + x.v, 0);
  if (total.length > 5 && td) r.push({ destaque: total[0].nome, texto: `Distrito com mais área ardida desde ${anos[0].ano}: **${numero(total[0].v / 1000, 0)} mil hectares**, ${numero((total[0].v / td) * 100, 0)} % do continente. Seguem-se ${total[1].nome} e ${total[2].nome}.` });
  const pior = distritos.flatMap((d) => Object.entries(d.valores).map(([a, v]) => ({ nome: d.nome, a, v }))).sort((a, b) => b.v - a.v)[0];
  if (pior) r.push({ destaque: pior.a, texto: `O pior ano de um só distrito foi **${pior.nome} em ${pior.a}**: ${numero(pior.v / 1000, 0)} mil hectares, ${numero((pior.v / 1000 / (anos.find((x) => x.ano === pior.a)?.mil_ha ?? 1)) * 100, 0)} % da área ardida no continente nesse ano.` });
  const doU = distritos.map((d) => ({ nome: d.nome, v: d.valores[u.ano] ?? 0 })).sort((a, b) => b.v - a.v);
  const su = doU.reduce((t, x) => t + x.v, 0);
  if (su) r.push({ destaque: `${numero(((doU[0].v + doU[1].v + doU[2].v) / su) * 100, 0)} %`, texto: `Em ${u.ano}, três distritos concentraram **${numero(((doU[0].v + doU[1].v + doU[2].v) / su) * 100, 0)} % da área ardida**: ${lista(doU.slice(0, 3).map((x) => x.nome))}.` });
  return r;
}

/* ---------- a página Hoje ---------- */

/** O tamanho do dia em Lisboa, comparado com os dias à volta. */
function duracaoDoDia(d: Pick<DiaHoje, "sol" | "data">): Achado | null {
  if (!d.sol) return null;
  const min = (x: { nasce: string; poe: string }) => (Date.parse(x.poe) - Date.parse(x.nasce)) / 60_000;
  const m = min(d.sol);
  const ano = Number(d.data.slice(0, 4));
  const [mes, dia] = [Number(d.data.slice(5, 7)), Number(d.data.slice(8))];
  const outro = dadosLua()?.dias.find((x) => x.data > d.data && x.sol_nasce && x.sol_poe);
  const amanha = outro ? min({ nasce: outro.sol_nasce!, poe: outro.sol_poe! }) - m : 0;
  const extremo = mes === 12 && dia >= 20 && dia <= 23 ? "curtos" : mes === 6 && dia >= 19 && dia <= 22 ? "longos" : null;
  if (extremo) return { destaque: horas(m), texto: `Duração do dia em Lisboa. São os dias **mais ${extremo} de ${ano}**.` };
  const dif = Math.round(amanha);
  return { destaque: horas(m), texto: `Tempo com o Sol **acima do horizonte em Lisboa**.${dif ? ` Amanhã, ${dif > 0 ? "mais" : "menos"} ${Math.abs(dif)} ${Math.abs(dif) === 1 ? "minuto" : "minutos"}.` : ""}` };
}

export function analiseHoje(d: Omit<DiaHoje, "frases">, p: Pick<PacoteHoje, "combustiveis" | "albufeiras">): Achado[] {
  const r: Achado[] = [];
  const s = duracaoDoDia(d);
  if (s) r.push(s);
  // Os valores novos de hoje que há mais tempo não eram tão altos ou tão baixos
  const novos = new Set(d.publicadas.filter((x) => x.tipo === "novo").map((x) => x.slug));
  if (novos.size) {
    const rec = paginas().filter((x) => novos.has(x.slug)).flatMap((x) => recorde(x) ?? []).sort((a, b) => Number(b.total) - Number(a.total) || b.anos - a.anos);
    for (const x of rec.slice(0, 2)) r.push({ destaque: x.destaque, texto: x.texto });
  }
  if (d.tempo.length > 10) {
    const q = d.tempo.reduce((a, b) => (b.max > a.max ? b : a)), f = d.tempo.reduce((a, b) => (b.min < a.min ? b : a));
    const chuva = d.tempo.filter((c) => (c.prob ?? 0) >= 50).length;
    r.push({ destaque: `${Math.round(f.min)}° a ${Math.round(q.max)}°`.replace(/-/g, "−"), texto: `O IPMA prevê, para as capitais de distrito, temperaturas entre os ${String(Math.round(f.min)).replace("-", "−")} °C de mínima ${prepEm(f.nome)} **${f.nome}** e os ${Math.round(q.max)} °C de máxima ${prepEm(q.nome)} **${q.nome}**. ${chuva === 0 ? "A chuva não é provável em nenhuma." : chuva === d.tempo.length ? "A chuva é provável em todas." : `Em ${chuva} das ${d.tempo.length}, a chuva é provável.`}` });
  }
  if (d.avisos.length) {
    const areas = new Set(d.avisos.flatMap((a) => a.areas));
    r.push({ destaque: `${areas.size} ${areas.size === 1 ? "área" : "áreas"}`, texto: `Há avisos do IPMA para **${areas.size === 1 ? [...areas][0] : `${areas.size} áreas do país`}**, por ${lista([...new Set(d.avisos.map((a) => a.tipo.toLowerCase()))])}. O nível mais alto é o ${d.avisos[0].nivel}.` });
  }
  const g = p.combustiveis?.tipos.find((t) => t.id === "gasoleo");
  if (g) r.push({ destaque: `${numero(g.min, 3)} €`, texto: `Gasóleo simples mais barato do continente, em **${lista([...new Set(g.baratos.filter((x) => x.preco === g.min).map((x) => x.concelho))].sort((x, y) => x.localeCompare(y, "pt")))}**. O preço mais alto é de ${numero(g.max, 3)} €: ${numero((g.max - g.min) * 50, 0)} € de diferença num depósito de 50 litros.` });
  const a = p.albufeiras;
  if (a) r.push({ destaque: `${a.acimaDaMedia} de ${a.bacias}`, texto: `**${a.acimaDaMedia} das ${a.bacias} bacias** têm mais água nas albufeiras do que a média deste mês desde 1990. No total estão a ${numero(a.percentagem, 0)} %${a.haUmAno !== null ? `; há um ano estavam a ${numero(a.haUmAno, 0)} %` : ""}.` });
  return r;
}
