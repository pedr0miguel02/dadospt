"use client";

/**
 * Os concursos que ainda recebem propostas: um calendário com o dia em que acaba o prazo de cada um e a lista, com filtros. Os
 * filtros ficam no endereço. Um concurso cujo prazo já passou, no relógio de quem lê, sai da lista.
 */
import { useEffect, useMemo, useState } from "react";

import { CampoCaixa, CampoEscolha, CampoProcura, PainelFiltros, type Escolhido } from "@/components/filtros/Filtros";
import { limparTexto, procurador, useFiltros } from "@/components/filtros/useFiltros";
import { diasAte, hojeLisboa, TIPOS, tipoDe, type Concurso } from "@/lib/concursosTipos";
import { euros } from "@/lib/euros";
import { DIVISOES } from "@/lib/lupaTipos";

import "@/components/graficos/graficos.css";
import { Linha } from "./Linha";

/** Para o calendário aparecer logo: [prazo, tipo, quantos] */
export type DiaTipo = [string, string, number];
const INICIO = { q: "", ordem: "prazo", tipo: "", regiao: "", area: "", preco: "", prazo: "", dia: "", urgente: "", alterado: "", criterio: "", longos: "" };
const PRECOS: [string, string, number, number][] = [["75", "Até 75 mil €", 0, 75e3], ["250", "75 a 250 mil €", 75e3, 250e3], ["1000", "250 mil € a 1 M€", 250e3, 1e6], ["5000", "1 a 5 M€", 1e6, 5e6], ["mais", "Mais de 5 M€", 5e6, Infinity], ["sem", "Sem preço base", -1, -1]];
const ORDENS = [{ valor: "prazo", rotulo: "Prazo mais próximo" }, { valor: "recentes", rotulo: "Anúncio mais recente" }, { valor: "preco", rotulo: "Maior preço base" }, { valor: "barato", rotulo: "Menor preço base" }];
const n = (x: number) => x.toLocaleString("pt-PT", { useGrouping: "always" });
const mais = (d: string, k: number) => new Date(Date.parse(`${d}T12:00:00Z`) + k * 86_400_000).toISOString().slice(0, 10);
const LONGO = new Intl.DateTimeFormat("pt-PT", { timeZone: "UTC", day: "numeric", month: "long" });
const MES = new Intl.DateTimeFormat("pt-PT", { timeZone: "UTC", month: "long" });
const SEMANA = ["seg", "ter", "qua", "qui", "sex", "sáb", "dom"];

function Calendario({ hoje, dias, escolhido, aoEscolher }: { hoje: string; dias: Map<string, Record<string, number>>; escolhido: string; aoEscolher: (d: string) => void }) {
  const total = (d: string) => Object.values(dias.get(d) ?? {}).reduce((t, v) => t + v, 0);
  const max = Math.max(...[...dias.keys()].filter((d) => diasAte(hoje, d) < 56).map(total), 1);
  const segunda = mais(hoje, -((new Date(`${hoje}T12:00:00Z`).getUTCDay() + 6) % 7));
  const ultimo = [...dias.keys()].filter((d) => diasAte(hoje, d) < 49 && total(d) > 0).sort().at(-1) ?? hoje;
  const semanas = Math.ceil((diasAte(segunda, ultimo) + 1) / 7);
  return (
    <div className="cnc">
      <div className="cnc-topo" aria-hidden="true">{SEMANA.map((s) => <span key={s}>{s}</span>)}</div>
      <ol>
        {Array.from({ length: semanas * 7 }, (_, k) => mais(segunda, k)).map((d) => {
          const q = total(d);
          let a = 0;
          const fatias = TIPOS.flatMap((t) => { const v = dias.get(d)?.[t.chave] ?? 0; if (!v) return []; const de = a; a += (v / q) * 360; return [`var(--cat-${t.cor}) ${de.toFixed(1)}deg ${a.toFixed(1)}deg`]; });
          const primeiro = d.endsWith("-01") || d === segunda;
          return (
            <li key={d} className={d < hoje ? "passou" : undefined}>
              <button type="button" disabled={!q} aria-pressed={escolhido === d} onClick={() => aoEscolher(escolhido === d ? "" : d)}>
                <span className="sr-only">{LONGO.format(new Date(`${d}T12:00:00Z`))}: {n(q)} {q === 1 ? "concurso termina" : "concursos terminam"}</span>
                <small aria-hidden="true">{Number(d.slice(8))}{primeiro && <em> {MES.format(new Date(`${d}T12:00:00Z`)).slice(0, 3)}</em>}</small>
                <span className="cnc-bola" aria-hidden="true">{q > 0 && <i style={{ width: `${Math.max(Math.sqrt(q / max) * 100, 14)}%`, background: `conic-gradient(${fatias.join(",")})` }}><b className={Math.sqrt(q / max) < 0.5 ? "fora" : undefined}>{q}</b></i>}</span>
              </button>
            </li>
          );
        })}
      </ol>
      <ul className="cnc-legenda">{TIPOS.filter((t) => [...dias.values()].some((v) => v[t.chave])).map((t) => <li key={t.chave}><i className={`gc-ponto gc-${t.cor}`} />{t.nome}</li>)}</ul>
    </div>
  );
}

export function Concursos({ hojeServidor, inicial, calendario, total }: { hojeServidor: string; inicial: Concurso[]; calendario: DiaTipo[]; total: number }) {
  const [hoje, setHoje] = useState(hojeServidor);
  const [tudo, setTudo] = useState<Concurso[] | null>(null);
  const [erro, setErro] = useState(false);
  const [quantos, setQuantos] = useState(12);
  const { f, mudar, limpar, ativos } = useFiltros(INICIO);
  useEffect(() => {
    setHoje(hojeLisboa());
    fetch("/dados/contratos/concursos.json").then((r) => (r.ok ? r.json() : Promise.reject())).then(setTudo).catch(() => setErro(true));
  }, []);
  const abertos = useMemo(() => (tudo ?? inicial).filter((c) => c.l >= hoje), [tudo, inicial, hoje]);
  const pesquisa = useMemo(() => new Map(abertos.map((c) => [c.n, limparTexto([c.o, c.e[0], c.e[1], c.n, c.r, ...c.c.flat()].join(" "))])), [abertos]);
  const passa = useMemo(() => {
    const acha = procurador(f.q);
    const p = PRECOS.find((x) => x[0] === f.preco);
    return (c: Concurso, menos?: string) =>
      (menos === "q" || !f.q || acha(pesquisa.get(c.n) ?? "")) && (menos === "tipo" || !f.tipo || c.t === f.tipo) && (menos === "regiao" || !f.regiao || c.r === f.regiao)
      && (menos === "area" || !f.area || c.c.some((x) => x[0].startsWith(f.area))) && (menos === "preco" || !p || (p[0] === "sem" ? c.v === null : c.v !== null && c.v > p[2] && c.v <= p[3]))
      && (menos === "dia" || ((!f.prazo || diasAte(hoje, c.l) <= Number(f.prazo)) && (!f.dia || c.l === f.dia))) && (!f.urgente || !!c.u) && (!f.alterado || !!c.a)
      && (!f.criterio || (c.k.length === 1 && c.k[0][0] === "Preço")) && (!!f.longos || !c.m.startsWith("Instituição"));
  }, [f, pesquisa, hoje]);
  const lista = useMemo(() => {
    const l = abertos.filter((c) => passa(c));
    return f.ordem === "recentes" ? [...l].sort((a, b) => b.p.localeCompare(a.p)) : f.ordem === "preco" ? [...l].sort((a, b) => (b.v ?? -1) - (a.v ?? -1)) : f.ordem === "barato" ? [...l].sort((a, b) => (a.v ?? Infinity) - (b.v ?? Infinity)) : l;
  }, [abertos, passa, f.ordem]);
  const conta = (menos: string, chave: (c: Concurso) => string[]) => { const m = new Map<string, number>(); for (const c of abertos) if (passa(c, menos)) for (const k of new Set(chave(c))) m.set(k, (m.get(k) ?? 0) + 1); return m; };
  const porTipo = conta("tipo", (c) => [c.t]), porRegiao = conta("regiao", (c) => (c.r ? [c.r] : [])), porArea = conta("area", (c) => c.c.map((x) => x[0].slice(0, 2)));
  const porDia = useMemo(() => {
    const m = new Map<string, Record<string, number>>();
    const junta = (d: string, t: string, q: number) => { const x = m.get(d) ?? {}; x[t] = (x[t] ?? 0) + q; m.set(d, x); };
    if (tudo) for (const c of abertos) { if (passa(c, "dia")) junta(c.l, c.t, 1); } else for (const [d, t, q] of calendario) junta(d, t, q);
    return m;
  }, [tudo, abertos, passa, calendario]);
  const ver = (x: Partial<typeof INICIO>) => { mudar(x); setQuantos(12); };
  const regioes = useMemo(() => [...new Set(abertos.flatMap((c) => c.r ?? []))].sort((a, b) => a.localeCompare(b, "pt")), [abertos]);
  const areas = useMemo(() => [...new Set(abertos.flatMap((c) => c.c.map((x) => x[0].slice(0, 2))))].filter((k) => DIVISOES[k]).sort((a, b) => DIVISOES[a].localeCompare(DIVISOES[b], "pt")), [abertos]);
  const nomes: Partial<Record<keyof typeof INICIO, string>> = {
    q: `«${f.q}»`, tipo: tipoDe(f.tipo).nome, regiao: f.regiao, area: DIVISOES[f.area], preco: PRECOS.find((x) => x[0] === f.preco)?.[1], prazo: `Prazo até ${f.prazo} dias`,
    dia: f.dia && `Terminam a ${LONGO.format(new Date(`${f.dia}T12:00:00Z`))}`, urgente: "Urgentes", alterado: "Alterados", criterio: "Critério único: preço", longos: "Com sistemas de aquisição",
  };
  const escolhidos: Escolhido[] = ativos.filter((k) => k !== "ordem").map((k) => ({ chave: k, texto: nomes[k] ?? "", tirar: () => ver({ [k]: "" }) }));
  const soma = lista.reduce((t, c) => t + (c.v ?? 0), 0);
  const pronto = tudo !== null;
  return (
    <div className="cos">
      <div className="cos-lado">
        <Calendario hoje={hoje} dias={porDia} escolhido={f.dia} aoEscolher={(d) => ver({ dia: d, prazo: "" })} />
        <p className="cos-nota">O número indica os concursos cujo prazo termina nesse dia. Escolha um dia para ver apenas esses concursos.</p>
      </div>
      <div className="cos-corpo">
        <PainelFiltros
          rotulo="Filtros dos concursos" escolhidos={escolhidos} aoLimpar={() => { limpar(); setQuantos(12); }}
          procura={<CampoProcura rotulo="Procurar" valor={f.q} exemplo="Objeto do contrato, entidade, NIF, CPV ou n.º do anúncio" aoMudar={(q) => ver({ q })} />}
          conta={pronto ? <><b>{n(lista.length)} {lista.length === 1 ? "concurso" : "concursos"}</b>{soma > 0 && <>, {euros(soma)} de preço base</>}</> : erro ? "Não foi possível carregar todos os concursos; são mostrados os primeiros." : <><b>{n(total)} concursos</b></>}
        >
          <CampoEscolha rotulo="Ordenar por" valor={f.ordem} opcoes={ORDENS} aoMudar={(ordem) => ver({ ordem })} largo />
          <CampoEscolha rotulo="Tipo" valor={f.tipo} opcoes={[{ valor: "", rotulo: "Todos" }, ...TIPOS.filter((t) => porTipo.get(t.chave) || f.tipo === t.chave).map((t) => ({ valor: t.chave, rotulo: t.nome, quantos: porTipo.get(t.chave) ?? 0 }))]} aoMudar={(tipo) => ver({ tipo })} />
          <CampoEscolha rotulo="Preço base" valor={f.preco} opcoes={[{ valor: "", rotulo: "Qualquer" }, ...PRECOS.map((p) => ({ valor: p[0], rotulo: p[1] }))]} aoMudar={(preco) => ver({ preco })} />
          <CampoEscolha rotulo="O que se compra" valor={f.area} opcoes={[{ valor: "", rotulo: "Tudo" }, ...areas.map((k) => ({ valor: k, rotulo: DIVISOES[k], quantos: porArea.get(k) ?? 0 }))]} aoMudar={(area) => ver({ area })} />
          <CampoEscolha rotulo="Região da entidade" valor={f.regiao} opcoes={[{ valor: "", rotulo: "Todas" }, ...regioes.map((k) => ({ valor: k, rotulo: k, quantos: porRegiao.get(k) ?? 0 }))]} aoMudar={(regiao) => ver({ regiao })} />
          <CampoEscolha rotulo="Prazo" valor={f.prazo} opcoes={[{ valor: "", rotulo: "Qualquer" }, { valor: "3", rotulo: "Até 3 dias" }, { valor: "7", rotulo: "Até 7 dias" }, { valor: "15", rotulo: "Até 15 dias" }, { valor: "30", rotulo: "Até 30 dias" }]} aoMudar={(prazo) => ver({ prazo, dia: "" })} />
          <CampoCaixa rotulo="Só urgentes" valor={!!f.urgente} aoMudar={(v) => ver({ urgente: v ? "1" : "" })} />
          <CampoCaixa rotulo="Só alterados" valor={!!f.alterado} aoMudar={(v) => ver({ alterado: v ? "1" : "" })} />
          <CampoCaixa rotulo="Critério único: preço" valor={!!f.criterio} aoMudar={(v) => ver({ criterio: v ? "1" : "" })} />
          <CampoCaixa rotulo="Incluir sistemas de aquisição e de qualificação" valor={!!f.longos} aoMudar={(v) => ver({ longos: v ? "1" : "" })} ajuda="Recebem candidaturas durante anos" />
        </PainelFiltros>
        {lista.length > 0 ? <ol className="co-lista">{lista.slice(0, quantos).map((c, i) => <Linha key={c.n} c={c} hoje={hoje} esconder={i > 6} />)}</ol> : <p className="co-vazio">Nenhum concurso aberto com estes filtros.</p>}
        {lista.length > quantos && <button type="button" className="crc-mais" onClick={() => setQuantos(quantos + 20)} data-sem-imagem="">Ver mais {n(Math.min(20, lista.length - quantos))}</button>}
      </div>
    </div>
  );
}
