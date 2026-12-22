"use client";

/**
 * Os donos dos media. Em cima, um título e quem está por trás: faixas umas sobre as outras, cada bloco com a largura da parte do capital
 * que tem no de cima. Depois, um quadrado por título, que muda de sítio conforme se arruma por dono, por meio, por distrito ou por grupo.
 * No fim, o mapa dos distritos e as contas das empresas. A lista completa pede-se depois de a página abrir.
 */
import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";

import { Info } from "@/components/Info";
import { MapaZoom } from "@/components/MapaZoom";
import { Seletor } from "@/components/Seletor";
import { TituloSeccao } from "@/components/TituloSeccao";
import { FORMAS_DISTRITOS, REGIOES_MAPA, VISTA_PAIS } from "@/lib/mapaDistritos";
import { type Bloco, type ContasM, type DadosMedia, type EntidadeM, faixas, type Meio, MEIOS, type NaturezaM, NATUREZAS, topoDe } from "@/lib/mediaTipos";
import { useLargura } from "@/lib/useLargura";

import "@/components/graficos/graficos.css";

const n0 = (v: number) => v.toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: 0 });
const pc = (v: number | null) => (v === null ? "" : `${v.toLocaleString("pt-PT", { maximumFractionDigits: v < 10 && v % 1 ? 1 : 0 })} %`);
const semAcentos = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const COR = new Map(NATUREZAS.map((n) => [n.id, n.cor])), NOMEK = new Map(NATUREZAS.map((n) => [n.id, n.nome]));
const nat = (d: DadosMedia, m: Meio): NaturezaM => (m[2] === -1 ? "pessoa" : m[2] === -2 ? "semficha" : d.entidades[m[2]].k);
const nomeDono = (E: EntidadeM[], i: number) => (i === -1 ? "Pessoa singular" : i === -2 ? "Dono sem ficha no portal" : E[i].n);
const nomeMeio = (m: Meio) => m[0] ?? "Título com o nome do dono";
const titulos = (n: number) => `${n0(n)} ${n === 1 ? "título" : "títulos"}`;

export interface Inicial { titulo: string; meio: number; dono: number; nome: string; natureza: NaturezaM; blocos: Bloco[]; irmaos: [string, number][] }

export function Media({ total, inicial, sugestoes, contas, nomesContas, ano, frases }: { total: number; inicial: Inicial; sugestoes: [string, number][]; contas: ContasM[]; nomesContas: string[]; ano: number; frases: React.ReactNode }) {
  const [d, setD] = useState<DadosMedia | null>(null), [quem, setQuem] = useState<{ titulo: string | null; e: number; meio: number } | null>(null);
  const cima = useRef<HTMLElement>(null);
  useEffect(() => { fetch("/dados/media.json").then((r) => r.json()).then(setD).catch(() => {}); }, []);
  const abrir = (titulo: string | null, e: number, meio = -1, subir = false) => { setQuem({ titulo, e, meio }); if (subir) cima.current?.scrollIntoView({ behavior: "smooth", block: "start" }); };
  const ver = useMemo<Inicial>(() => {
    if (!d || !quem) return inicial;
    const E = d.entidades, i = quem.e;
    return { titulo: quem.titulo ?? "", meio: quem.meio, dono: i, nome: nomeDono(E, i), natureza: i === -1 ? "pessoa" : i === -2 ? "semficha" : E[i].k, blocos: i >= 0 ? faixas(E, i) : [], irmaos: i >= 0 ? d.meios.filter((m) => m[2] === i && m[0]).map((m) => [m[0]!, m[1]]) : [] };
  }, [d, quem, inicial]);
  // De que outras empresas esta tem uma parte
  const tem = useMemo(() => (d && ver.dono >= 0 ? d.entidades.flatMap((e, i) => { const p = e.d.find(([q]) => q === ver.dono); return p ? [[i, p[1]] as [number, number | null]] : []; }).sort((a, b) => (b[1] ?? 0) - (a[1] ?? 0)) : []), [d, ver.dono]);
  return (
    <div className="mdi">
      <section aria-labelledby="mdi-dono" ref={cima}>
        <TituloSeccao id="mdi-dono">{ver.titulo ? `Quem está por trás: ${ver.titulo}` : ver.nome}<Info sobre="as faixas">Cada bloco é um dono e a largura é a parte do capital que tem no de cima. Por baixo dos donos vêm os donos deles, até às pessoas ou até onde o portal chega. Os nomes de pessoas não se mostram. As percentagens são as que cada empresa declarou à ERC.</Info></TituloSeccao>
        <Procura d={d} aoEscolher={abrir} sugestoes={sugestoes} atual={ver.titulo} />
        <Faixas v={ver} aoAbrir={d ? (e) => abrir(null, e) : undefined} />
        <div className="mdi-ligados">
          {(ver.irmaos.length > 1 || (ver.irmaos.length === 1 && !ver.titulo)) && <div><h3>{ver.irmaos.length === 1 ? "O único título desta entidade" : `Os ${ver.irmaos.length} títulos desta entidade`}</h3><ul>{ver.irmaos.slice(0, 30).map(([n, t]) => <li key={n + t}><i style={{ background: MEIOS[t].cor }} data-dica={MEIOS[t].nome} />{semAcentos(n).replace(/\W/g, "") === semAcentos(ver.nome).replace(/\W/g, "") ? ["Registo de imprensa", "Registo online", "Operador de rádio", "Operador de televisão", "Outro registo"][t] : n}</li>)}{ver.irmaos.length > 30 && <li className="resto">e mais {ver.irmaos.length - 30}</li>}</ul></div>}
          {tem.length > 0 && <div data-sem-imagem><h3>Também tem parte de</h3><ul>{tem.slice(0, 18).map(([i, p]) => <li key={i}><button type="button" onClick={() => abrir(null, i)}>{d!.entidades[i].n}{p !== null && <b>{pc(p)}</b>}</button></li>)}{tem.length > 18 && <li className="resto">e mais {tem.length - 18}</li>}</ul></div>}
        </div>
      </section>
      <Quadrados d={d} total={total} aoGrupo={(e) => abrir(null, e, -1, true)} aoAbrir={(m) => abrir(nomeMeio(m), m[2], m[1], true)} />
      <Distritos d={d} aoAbrir={(m) => abrir(nomeMeio(m), m[2], m[1], true)} />
      {contas.length > 4 && <Contas contas={contas} nomes={nomesContas} ano={ano} aoAbrir={d ? (e) => abrir(null, e, -1, true) : undefined} />}
      {frases}
    </div>
  );
}

function Procura({ d, aoEscolher, sugestoes, atual }: { d: DadosMedia | null; aoEscolher: (titulo: string | null, e: number, meio?: number) => void; sugestoes: [string, number][]; atual: string }) {
  const [t, setT] = useState(""), q = useDeferredValue(semAcentos(t.trim())), [k, setK] = useState(0);
  const lista = useMemo(() => {
    if (!d || q.length < 2) return [];
    const p = q.split(/\s+/), nota = (n: string) => { const s = semAcentos(n); return p.every((x) => s.includes(x)) ? (s === q ? 0 : s.startsWith(q) ? 1 : s.includes(` ${q}`) ? 2 : 3) : 9; };
    const a = d.meios.flatMap((m) => { const x = m[0] ? nota(m[0]) : 9; return x < 9 ? [{ n: m[0]!, sub: `${MEIOS[m[1]].nome}, de ${m[2] < 0 ? nomeDono(d.entidades, m[2]).toLowerCase() : d.entidades[m[2]].n}`, titulo: m[0]!, e: m[2], meio: m[1], x }] : []; });
    const b = d.entidades.flatMap((e, i) => { const x = nota(e.n); return x < 9 ? [{ n: e.n, sub: NOMEK.get(e.k)!, titulo: null, e: i, meio: -1, x: x + 0.5 }] : []; });
    return [...a, ...b].sort((x, y) => x.x - y.x || x.n.length - y.n.length).slice(0, 8);
  }, [d, q]);
  const ir = (r: (typeof lista)[number]) => { aoEscolher(r.titulo, r.e, r.meio); setT(""); setK(0); };
  return (
    <div className="mdi-procura" data-sem-imagem>
      <div className="mdi-caixa">
        <input type="search" role="combobox" aria-expanded={lista.length > 0} aria-controls="mdi-res" aria-label="Procurar um jornal, rádio, canal, sítio ou empresa" placeholder="Um jornal, uma rádio, um canal ou uma empresa" value={t} onChange={(e) => { setT(e.target.value); setK(0); }}
          onKeyDown={(e) => { if (!lista.length) return; if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); setK((k + (e.key === "ArrowDown" ? 1 : lista.length - 1)) % lista.length); } else if (e.key === "Enter") { e.preventDefault(); ir(lista[k]); } else if (e.key === "Escape") setT(""); }} />
        {q.length >= 2 && d && <ul id="mdi-res" role="listbox">{lista.length ? lista.map((r, i) => <li key={r.n + r.e + i} role="option" aria-selected={i === k} onPointerEnter={() => setK(i)} onClick={() => ir(r)}><b>{r.n}</b><small>{r.sub}</small></li>) : <li className="nada">Nada com esse nome no portal.</li>}</ul>}
      </div>
      <ul className="mdi-sugestoes">{sugestoes.map(([s, i]) => <li key={s}><button type="button" disabled={!d} aria-pressed={atual === s} onClick={() => d && aoEscolher(s, d.meios[i][2], d.meios[i][1])}>{s}</button></li>)}</ul>
    </div>
  );
}

function Faixas({ v, aoAbrir }: { v: Inicial; aoAbrir?: (e: number) => void }) {
  const [caixa, W] = useLargura<HTMLDivElement>(1180), estreito = W < 640, alto = estreito ? 66 : 74, folga = 3;
  const niveis = Math.max(-1, ...v.blocos.map((b) => b.nivel)) + 1, ordem = NATUREZAS.filter((n) => (n.id === v.natureza ? true : v.blocos.some((b) => b.k === n.id && b.e !== -3)));
  const bloco = (b: Bloco) => {
    const w = b.w * W, largo = w > 56, pode = b.e >= 0 && aoAbrir;
    const dica = b.e === -3 ? `${pc(b.pct)} do capital\nSem dono indicado no portal` : `${b.nome}\n${b.pct === null ? "Percentagem por indicar" : `${pc(b.pct)} do capital`}${b.partes && b.partes.length > 1 ? `, a maior parte com ${pc(Math.max(...b.partes))}` : ""}${b.volta ? "\nJá aparece acima: as duas empresas têm partes uma da outra" : ""}`;
    const soma = b.partes?.reduce((s, x) => s + x, 0) || 1;
    return (
      <div key={b.chave} className={`mdi-bloco k-${b.e === -3 ? "resto" : b.k}${b.volta ? " volta" : ""}`} style={{ padding: w > 90 ? undefined : largo ? "0 7px" : 0, "--n": b.nivel, left: `${b.x * 100}%`, width: `calc(${b.w * 100}% - ${w > 8 ? folga : 1}px)`, top: (b.nivel + 1) * (alto + folga), height: alto, "--c": COR.get(b.k), animationDelay: `${(b.nivel + 1) * 90}ms` } as React.CSSProperties} data-dica={dica} data-sem-corte onClick={pode ? () => aoAbrir(b.e) : undefined} role={pode ? "button" : undefined} tabIndex={pode ? 0 : undefined} onKeyDown={pode ? (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); aoAbrir(b.e); } } : undefined}>
        {b.partes && b.partes.length > 1 && w > 30 && <span className="mdi-partes" aria-hidden="true">{b.partes.map((p, i) => <i key={i} style={{ flexGrow: p / soma }} />)}</span>}
        {largo && <><b>{pc(b.pct)}</b>{w > 74 && <span>{b.nome}</span>}</>}
      </div>
    );
  };
  return (
    <div className="mdi-faixas" ref={caixa}>
      <div className="mdi-palco" style={{ height: (niveis + 1) * (alto + folga) }} key={v.dono}>
        <div className={`mdi-bloco raiz k-${v.natureza}`} style={{ left: 0, width: "100%", top: 0, height: alto, "--c": COR.get(v.natureza) } as React.CSSProperties}><b>{v.nome}</b><span>{v.titulo && semAcentos(v.nome) !== semAcentos(v.titulo) ? `${v.meio === 2 || v.meio === 3 ? "Emite" : "Publica"} ${v.titulo}` : NOMEK.get(v.natureza)}</span></div>
        {v.blocos.map(bloco)}
      </div>
      {!v.blocos.length && <p className="mdi-fim">{v.dono === -1 ? "O título está registado em nome de uma pessoa, sem empresa. O portal identifica-a; aqui não se mostram nomes de particulares." : v.natureza === "empresa" ? "O portal não diz quem tem o capital desta empresa." : v.natureza === "semficha" ? "O portal não tem a ficha do dono deste título." : "Não é uma sociedade: não tem capital nem donos."}</p>}
      <ul className="mdi-legenda">{ordem.map((n) => <li key={n.id}><i className={`mdi-cor k-${n.id}`} style={{ "--c": n.cor } as React.CSSProperties} />{n.nome}</li>)}</ul>
    </div>
  );
}

type Arrumar = "dono" | "meio" | "grupo" | "distrito";
interface Grupo { id: string; nome: string; l: number[]; e?: number }
function Quadrados({ d, total, aoAbrir, aoGrupo }: { d: DadosMedia | null; total: number; aoAbrir: (m: Meio) => void; aoGrupo: (e: number) => void }) {
  const [modo, setModo] = useState<Arrumar>("dono"), [foco, setFoco] = useState<string | null>(null), [caixa, W] = useLargura<HTMLDivElement>(1180), [sel, setSel] = useState<number | null>(null);
  const estreito = W < 640, passo = estreito ? 8 : W < 1000 ? 10 : 12, lado = passo - (estreito ? 1.5 : 2);
  const grupos = useMemo<Grupo[]>(() => {
    if (!d) return [];
    const m = new Map<string, Grupo>(), mete = (id: string, nome: string, i: number, e?: number) => { const g = m.get(id); if (g) g.l.push(i); else m.set(id, { id, nome, l: [i], e }); };
    d.meios.forEach((x, i) => {
      if (modo === "dono") { const k = nat(d, x), z = NATUREZAS.find((q) => q.id === k)!; mete(k, z.curto ?? z.nome, i); }
      else if (modo === "meio") mete(String(x[1]), MEIOS[x[1]].nome, i);
      else if (modo === "distrito") mete(String(x[3]), x[3] < 0 ? "Sem distrito" : d.distritos[x[3]], i);
      else { const t = x[2] < 0 ? x[2] : topoDe(d.entidades, x[2]); mete(String(t), nomeDono(d.entidades, t), i, t); }
    });
    let l = [...m.values()].sort((a, b) => b.l.length - a.l.length);
    if (modo === "grupo") { const g = l.filter((x) => (x.e ?? -1) >= 0); l = [...g.slice(0, estreito ? 16 : 30), { id: "resto", nome: "Todos os outros", l: [...g.slice(estreito ? 16 : 30), ...l.filter((x) => (x.e ?? -1) < 0)].flatMap((x) => x.l) }]; }
    // Dentro de cada grupo, os quadrados da mesma cor ficam juntos
    const cor = (i: number) => (modo === "meio" ? NATUREZAS.findIndex((n) => n.id === nat(d, d.meios[i])) : d.meios[i][1]);
    for (const g of l) g.l.sort((a, b) => cor(a) - cor(b) || a - b);
    return l;
  }, [d, modo, estreito]);
  const { pos, rotulos, H } = useMemo(() => {
    const pos = new Map<number, [number, number]>(), rotulos: { g: Grupo; x: number; y: number; w: number }[] = [], cols = Math.floor(W / passo), topo = estreito ? 34 : 38; let base = modo === "dono" || modo === "meio" ? (estreito ? 14 : 20) : modo === "distrito" ? (estreito ? 9 : 11) : 5;
    const minimos = (nome: string) => Math.min(W, modo === "grupo" ? (estreito ? 150 : 168) : modo === "distrito" ? (estreito ? 104 : 132) : nome.length * (estreito ? 6.9 : 7.4) + 4), entre = estreito ? 14 : 26;
    // Poucos grupos: a altura que os põe todos lado a lado, se houver
    if (!estreito && grupos.length < 8) for (let b = 16; b <= 46; b++) if (grupos.reduce((s, g) => s + Math.max(Math.ceil(g.l.length / b) * passo, minimos(g.nome)) + entre, -entre) <= W) { base = b; break; }
    let x = 0, y = 0, altoFila = 0;
    for (const g of grupos) {
      const c = Math.min(cols, Math.max(1, Math.ceil(g.l.length / base))), h = Math.ceil(g.l.length / c), minimo = minimos(g.nome), w = Math.max(c * passo, minimo);
      if (x > 0 && x + w > W + 1) { x = 0; y += altoFila; altoFila = 0; }
      g.l.forEach((i, n) => pos.set(i, [x + Math.floor(n / h) * passo, y + topo + (n % h) * passo]));
      rotulos.push({ g, x, y, w });
      x += w + entre; altoFila = Math.max(altoFila, topo + h * passo + (estreito ? 18 : 24));
    }
    return { pos, rotulos, H: y + altoFila };
  }, [grupos, W, passo, modo, estreito]);
  const m = sel !== null && d ? d.meios[sel] : null, cores = modo === "meio" ? NATUREZAS.filter((n) => d?.meios.some((x) => nat(d, x) === n.id)).map((n) => ({ id: n.id as string, nome: n.nome, cor: n.cor })) : MEIOS.map((x, i) => ({ id: String(i), nome: x.nome, cor: x.cor as string }));
  const corDe = (x: Meio) => (modo === "meio" ? nat(d!, x) : String(x[1])), corPor = new Map(cores.map((c) => [c.id, c.cor]));
  return (
    <section aria-labelledby="mdi-quadrados">
      <TituloSeccao id="mdi-quadrados">{n0(total)} títulos, um a um{modo === "grupo" && <Info sobre="os grupos">Um título conta para o grupo da empresa que o publica. Sobe-se de dono em dono enquanto houver uma entidade com mais de metade do capital; quando deixa de haver, é essa que dá o nome ao grupo.</Info>}</TituloSeccao>
      <div className="mdi-comandos"><div data-sem-imagem><Seletor legenda="Arrumar por" valor={modo} onMudar={(v) => { setModo(v as Arrumar); setFoco(null); }} opcoes={[{ valor: "dono", rotulo: "Tipo de dono" }, { valor: "meio", rotulo: "Meio" }, { valor: "grupo", rotulo: "Grupo" }, { valor: "distrito", rotulo: "Distrito" }]} /></div>
        <ul className="mdi-legenda botoes">{cores.map((c) => <li key={c.id}><button type="button" aria-pressed={foco === c.id} className={foco && foco !== c.id ? "fora" : undefined} onClick={() => setFoco(foco === c.id ? null : c.id)}><i style={{ background: c.cor }} />{c.nome}</button></li>)}</ul></div>
      <div ref={caixa} className="mdi-quadros" style={{ minHeight: d ? undefined : 420 }}>
        {d && (
          <svg data-denso width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Um quadrado por título">
            {rotulos.map(({ g, x, y, w }) => {
              const max = Math.floor(w / (estreito ? 6.6 : 7.1)), nome = g.nome.length > max ? `${g.nome.slice(0, max - 1).trimEnd()}…` : g.nome;
              return <g key={`${modo}-${g.id}`} className={`mdi-rotulo${(g.e ?? -1) >= 0 ? " abre" : ""}`} data-dica={`${g.nome}\n${titulos(g.l.length)}`} onClick={(g.e ?? -1) >= 0 ? () => aoGrupo(g.e!) : undefined}><text x={x} y={y + 14}>{nome}</text><text x={x} y={y + 30} className="n">{n0(g.l.length)}</text></g>;
            })}
            {d.meios.map((x, i) => {
              const p = pos.get(i);
              return p && <rect key={i} width={lado} height={lado} rx={estreito ? 1.5 : 2} className={foco && corDe(x) !== foco ? "fora" : sel === i ? "sel" : undefined} style={{ transform: `translate(${p[0]}px, ${p[1]}px)`, fill: corPor.get(corDe(x)), transitionDelay: `${(i % 60) * 5}ms` }} data-dica={`${nomeMeio(x)}\n${MEIOS[x[1]].nome}${x[3] >= 0 ? `, ${d.distritos[x[3]]}` : ""}\n${nomeDono(d.entidades, x[2])}`} onClick={() => setSel(i)} />;
            })}
          </svg>
        )}
      </div>
      {m && d && <p className="mdi-escolhido" data-sem-imagem aria-live="polite"><b>{nomeMeio(m)}</b> {MEIOS[m[1]].nome.toLowerCase()}{m[3] >= 0 && `, ${d.distritos[m[3]]}`}. Dono: {nomeDono(d.entidades, m[2])}. <button type="button" onClick={() => aoAbrir(m)}>Ver quem está por trás</button></p>}
    </section>
  );
}

function Distritos({ d, aoAbrir }: { d: DadosMedia | null; aoAbrir: (m: Meio) => void }) {
  const [meio, setMeio] = useState("-1"), [dis, setDis] = useState<number | null>(null), [n, setN] = useState(14);
  const formas = [...FORMAS_DISTRITOS.map((f) => ({ ...f, n: f.nome })), ...REGIOES_MAPA.map((f) => ({ ...f, n: f.nomeCurto }))], t = Number(meio);
  const contas = useMemo(() => { const c = new Map<string, number>(); if (d) for (const m of d.meios) if (m[3] >= 0 && (t < 0 || m[1] === t)) { const k = d.distritos[m[3]]; c.set(k, (c.get(k) ?? 0) + 1); } return c; }, [d, t]);
  // Lisboa e Porto ficam longe dos outros: as classes são fixas, para a cor não se gastar toda em duas manchas
  const limites = t < 0 ? [30, 50, 80, 200] : t === 0 ? [12, 25, 40, 100] : t === 1 ? [10, 20, 35, 80] : t === 2 ? [8, 12, 16, 22] : [1, 2, 3, 6], classe = (v: number) => 1 + limites.filter((l) => v >= l).length;
  const k = dis ?? (d ? d.distritos.indexOf("Coimbra") : null), l = useMemo(() => (d && k !== null ? d.meios.filter((m) => m[3] === k && (t < 0 || m[1] === t)).sort((a, b) => a[1] - b[1] || nomeMeio(a).localeCompare(nomeMeio(b), "pt")) : []), [d, k, t]);
  return (
    <section aria-labelledby="mdi-distritos">
      <TituloSeccao id="mdi-distritos">{`${t < 0 ? "Títulos" : MEIOS[t].nome} em cada distrito`}<Info sobre="o distrito">É o da sede indicada no registo, não o de onde se lê, ouve ou vê. Os títulos nacionais contam quase todos em Lisboa e no Porto.</Info></TituloSeccao>
      <div className="mdi-comandos" data-sem-imagem><Seletor legenda="Mostrar" valor={meio} onMudar={(v) => { setMeio(v); setN(14); }} opcoes={[{ valor: "-1", rotulo: "Todos" }, { valor: "0", rotulo: "Imprensa" }, { valor: "1", rotulo: "Online" }, { valor: "2", rotulo: "Rádio" }]} /></div>
      <div className="mdi-terra">
        <div className="mdi-mapa">
          <MapaZoom vista={VISTA_PAIS} max={6} role="group" aria-label="Títulos por distrito">
            {REGIOES_MAPA.map((r) => <rect key={r.codigo} className="mapa-caixa" x={r.caixa[0]} y={r.caixa[1]} width={r.caixa[2]} height={r.caixa[3]} rx={6} aria-hidden="true" />)}
            {formas.map((f) => { const v = contas.get(f.n) ?? 0; return <path key={f.codigo} d={f.d} fillRule="evenodd" className={`mpv-area mapa-${classe(v)}`} data-dica={`${f.n}\n${titulos(v)}`} onClick={() => { if (d) { setDis(d.distritos.indexOf(f.n)); setN(14); } }} />; })}
            {d && k !== null && formas.filter((f) => f.n === d.distritos[k]).map((f) => <path key={f.codigo} d={f.d} fillRule="evenodd" className="mpv-eleito" />)}
          </MapaZoom>
          <ul className="mdi-classes">{["", ...limites].map((_, i) => <li key={i}><i className={`mapa-${i + 1}`} />{i === 0 ? `Menos de ${limites[0]}` : i === 4 ? `${limites[3]} ou mais` : `${limites[i - 1]} a ${limites[i] - 1}`}</li>)}</ul>
        </div>
        <div className="mdi-lista">
          {d && k !== null && <><h3>{d.distritos[k]}<span>{titulos(l.length)}</span></h3>
            <ol key={`${k}-${t}`}>{l.slice(0, n).map((m, i) => <li key={i}><i style={{ background: MEIOS[m[1]].cor }} data-dica={MEIOS[m[1]].nome} /><button type="button" onClick={() => aoAbrir(m)}>{nomeMeio(m)}</button><small>{nomeDono(d.entidades, m[2])}</small></li>)}</ol>
            {l.length > n && <button type="button" className="mdi-mais" onClick={() => setN(n + 28)} data-sem-imagem>Mostrar mais</button>}</>}
        </div>
      </div>
    </section>
  );
}

function Contas({ contas, nomes, ano, aoAbrir }: { contas: ContasM[]; nomes: string[]; ano: number; aoAbrir?: (e: number) => void }) {
  const [caixa, W] = useLargura<HTMLDivElement>(1180), [todas, setTodas] = useState(false), estreito = W < 640, l = contas.slice(0, todas ? 30 : 14);
  const M = (v: number) => (Math.abs(v) >= 1e6 ? `${(v / 1e6).toLocaleString("pt-PT", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} M€` : `${n0(v / 1e3)} mil €`), max = Math.max(...l.map((c) => c.r)), pior = Math.max(...l.map((c) => Math.abs(c.l)));
  return (
    <section aria-labelledby="mdi-contas">
      <TituloSeccao id="mdi-contas">{`O que as empresas receberam e o que sobrou, em ${ano}`}<Info sobre="as contas">São as contas entregues à ERC pelas sociedades anónimas de comunicação social e pelas empresas com quatro ou mais títulos. Os rendimentos incluem tudo o que a empresa recebeu, e não só o que veio dos títulos. As que pediram confidencialidade, ou ainda não as entregaram, não aparecem. Os operadores de televisão por cabo ficam de fora.</Info></TituloSeccao>
      <div ref={caixa} className="mdi-contas">
        <p className="cab" aria-hidden="true"><span /><span>Rendimentos</span><span>Resultado do ano</span></p>
        <ol>{l.map((c, i) => (
          <li key={c.e}>
            {aoAbrir ? <button type="button" onClick={() => aoAbrir(c.e)}>{nomes[i]}</button> : <span className="nome">{nomes[i]}</span>}
            <div className="r" data-dica={`${nomes[i]}\nRendimentos: ${M(c.r)}${c.r0 ? `\nEm ${ano - 1}: ${M(c.r0)}` : ""}`}><i style={{ width: `${(c.r / max) * (estreito ? 72 : 82)}%` }} />{c.r0 && <u style={{ left: `${(c.r0 / max) * (estreito ? 72 : 82)}%` }} />}<b>{M(c.r)}</b></div>
            <div className={`s ${c.l < 0 ? "menos" : "mais"}`} data-dica={`${nomes[i]}\n${c.l < 0 ? "Prejuízo" : "Lucro"}: ${M(Math.abs(c.l))}${c.l0 !== null ? `\nEm ${ano - 1}: ${c.l0 < 0 ? "prejuízo" : "lucro"} de ${M(Math.abs(c.l0))}` : ""}`}><i style={{ width: `${(Math.abs(c.l) / pior) * 50}%` }} /><b>{c.l < 0 ? "−" : "+"}{M(Math.abs(c.l))}</b></div>
          </li>
        ))}</ol>
        {l.some((c) => c.r0) && <p className="mdi-risca"><u />Rendimentos em {ano - 1}</p>}
        {contas.length > 14 && <button type="button" className="mdi-mais" onClick={() => setTodas(!todas)} data-sem-imagem>{todas ? "Mostrar menos" : "Mostrar mais empresas"}</button>}
      </div>
    </section>
  );
}
