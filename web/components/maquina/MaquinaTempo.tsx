"use client";

/**
 * A máquina do tempo. Um só ano comanda a página: a fita, a população por idades, quem governava, as frases e os gráficos pequenos.
 * O ano e o de comparação ficam no endereço (?ano=1986&com=2025), para se partilhar.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { Info, Ler } from "@/components/Info";
import { CampoEscolha } from "@/components/filtros/Filtros";
import Link from "@/components/Ligacao";
import { Relevo3D } from "@/components/graficos/Relevo3D";
import { Rosto } from "@/components/Rosto";
import { enderecoAtual, guardarEndereco } from "@/lib/endereco";
import { numero } from "@/lib/formato";
import type { DadosMaquina } from "@/lib/maquinaTipos";

import "@/components/filtros/filtros.css";
import { Fita, MARCOS } from "./Fita";
import { Piramide } from "./Piramide";
import { Quadros, ateAo, valorEm } from "./Quadros";

const ESCUDO = 200.482;
/** O tom de cada época: papel antigo, terra, verde, azul. [ano, forte claro, fundo claro, suave claro, forte escuro, fundo escuro, suave escuro] */
const TONS: [number, ...string[]][] = [
  [1960, "#8a4b16", "#ecd9b2", "#d3a56b", "#f0ab5a", "#33260f", "#80572a"],
  [1978, "#a1441f", "#f0dcc4", "#dfa283", "#f39a72", "#361f14", "#864a30"],
  [1994, "#2f6b3c", "#dbe7cd", "#98bd90", "#8fce8b", "#17291a", "#3f6b43"],
  [2008, "#0f6a78", "#cde5e6", "#86bcc2", "#6fcbd6", "#0f2a30", "#2d656e"],
  [2025, "#1764f2", "#dce8fe", "#8db6fa", "#7fb0ff", "#16294a", "#3f5f9f"],
];
function tom(ano: number): React.CSSProperties {
  const i = Math.max(0, TONS.findLastIndex((t) => t[0] <= ano)), a = TONS[i], b = TONS[Math.min(i + 1, TONS.length - 1)];
  const t = a === b ? 0 : (ano - a[0]) / (b[0] - a[0]);
  const c = (h: string, k: number) => parseInt(h.slice(1 + k * 2, 3 + k * 2), 16);
  const cor = (q: number) => `rgb(${[0, 1, 2].map((k) => Math.round(c(a[q] as string, k) + (c(b[q] as string, k) - c(a[q] as string, k)) * t)).join(" ")})`;
  return { "--mq-fc": cor(1), "--mq-bc": cor(2), "--mq-sc": cor(3), "--mq-fe": cor(4), "--mq-be": cor(5), "--mq-se": cor(6) } as React.CSSProperties;
}
const NB = " ";
const diaMes = (iso: string) => `${Number(iso.slice(8, 10))} ${["jan.", "fev.", "mar.", "abr.", "mai.", "jun.", "jul.", "ago.", "set.", "out.", "nov.", "dez."][Number(iso.slice(5, 7)) - 1]}`;

function Digitos({ ano }: { ano: number }) {
  return (
    <span className="mq-digitos" aria-hidden="true">
      {String(ano).split("").map((c, i) => <span key={i}><span style={{ transform: `translateY(${-Number(c) * 10}%)` }}>{"0123456789".split("").map((d) => <i key={d}>{d}</i>)}</span></span>)}
    </span>
  );
}

/** Frases sobre o ano, cada uma com o valor desse ano e o do ano de comparação. Só aparecem as que têm dados nos dois. */
const FRASES: { id: string; ate?: boolean; f: (a: string, b: string, x: number, y: number) => [string, string, string] }[] = [
  { id: "pt.saude.mortalidade-infantil", f: (a, b) => ["Em cada mil bebés, morriam ", a, ` antes de fazer um ano. {B}, morrem ${b}.`] },
  { id: "pt.populacao.esperanca-vida", f: (a, b) => ["Quem nascia podia esperar viver ", a, `. {B}, ${b}.`] },
  { id: "pt.educacao.analfabetismo", ate: true, f: (a, b) => ["No censo de {X}, ", a, ` das pessoas com 10 ou mais anos não sabiam ler nem escrever. No de {Y}, ${b}.`] },
  { id: "pt.populacao.natalidade-taxa", f: (a, b) => ["Por cada mil habitantes nasciam ", a, ` crianças. {B}, ${b}.`] },
  { id: "pt.populacao.idade-mae-primeiro-filho", f: (a, b) => ["As mulheres tinham o primeiro filho aos ", a, `. {B}, aos ${b}.`] },
  { id: "pt.populacao.divorcio-casamentos", f: (a, b) => ["Por cada cem casamentos havia ", a, ` divórcios. {B}, ${b}.`] },
  { id: "pt.populacao.fora-casamento", f: (a, b) => ["Dos bebés, ", a, ` nasciam fora do casamento. {B}, ${b}.`] },
  { id: "pt.populacao.casamentos-catolicos", f: (a, b) => ["Dos casamentos, ", a, ` eram pela Igreja. {B}, ${b}.`] },
  { id: "pt.saude.medicos-inscritos", f: (a, b) => ["Havia ", a, ` médicos por cada cem mil pessoas. {B}, ${b}.`] },
  { id: "pt.transportes.autoestradas", f: (a, b) => ["O país tinha ", a, ` de autoestrada. {B}, ${b}.`] },
  { id: "pt.transportes.automoveis", f: (a, b) => ["Havia ", a, ` automóveis por cada mil habitantes. {B}, ${b}.`] },
  { id: "IT.CEL.SETS.P2", f: (a, b) => ["Por cada cem pessoas havia ", a, ` telemóveis. {B}, ${b}.`] },
  { id: "IT.MLT.MAIN.P2", f: (a, b) => ["Por cada cem pessoas havia ", a, ` telefones fixos. {B}, ${b}.`] },
  { id: "IT.NET.USER.ZS", f: (a, b) => ["Usavam a internet ", a, ` das pessoas. {B}, ${b}.`] },
  { id: "pt.educacao.superior-25-34", f: (a, b) => ["Dos jovens adultos, ", a, ` tinham um curso superior. {B}, ${b}.`] },
  { id: "pt.educacao.abandono-precoce", f: (a, b) => ["Deixavam a escola cedo ", a, ` dos jovens. {B}, ${b}.`] },
  { id: "pt.cultura.espetadores-cinema", f: (a, b) => ["Venderam-se ", a, ` de bilhetes de cinema. {B}, ${b}.`] },
  { id: "SG.GEN.PARL.ZS", f: (a, b) => ["Dos deputados, ", a, ` eram mulheres. {B}, ${b}.`] },
  { id: "EG.ELC.FOSL.ZS", f: (a, b) => ["O petróleo, o gás e o carvão davam ", a, ` da eletricidade. {B}, ${b}.`] },
  { id: "pt.agricultura.pescadores", f: (a, b) => ["Havia ", a, ` pescadores matriculados. {B}, ${b}.`] },
  { id: "pt.emprego.horas-trabalhadas", f: (a, b) => ["Trabalhava-se ", a, ` por semana. {B}, ${b}.`] },
];

export function MaquinaTempo({ dados }: { dados: DadosMaquina }) {
  const { primeiro, ultimo, series } = dados;
  const [ano, setAno] = useState(1986);
  const [com, setCom] = useState(ultimo);
  const [toca, setToca] = useState(false);
  const lido = useRef(false);
  const mudar = useCallback((a: number) => { setToca(false); setAno(a); }, []);
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    const a = Number(p.get("ano")), b = Number(p.get("com"));
    if (a >= primeiro && a <= ultimo) setAno(a);
    if (b >= primeiro && b <= ultimo) setCom(b);
    lido.current = true;
  }, [primeiro, ultimo]);
  useEffect(() => {
    if (!lido.current) return;
    const t = window.setTimeout(() => {
      const u = enderecoAtual();
      if (ano !== 1986) u.searchParams.set("ano", String(ano)); else u.searchParams.delete("ano");
      if (com !== ultimo) u.searchParams.set("com", String(com)); else u.searchParams.delete("com");
      guardarEndereco(u);
    }, 300);
    return () => window.clearTimeout(t);
  }, [ano, com, ultimo]);
  useEffect(() => {
    if (!toca) return;
    const t = window.setInterval(() => setAno((a) => { if (a >= ultimo) { setToca(false); return a; } return a + 1; }), 620);
    return () => window.clearInterval(t);
  }, [toca, ultimo]);
  // Depois de o palco sair do ecrã, uma barra pequena continua a comandar os gráficos
  const palco = useRef<HTMLElement>(null);
  const [longe, setLonge] = useState(false);
  // (menos enquanto o relevo está à vista: tem o seu próprio comando, e a barra tapava-o)
  const relevo = useRef<HTMLDivElement>(null), [noRelevo, setNoRelevo] = useState(false);
  useEffect(() => { const o = new IntersectionObserver(([e]) => setNoRelevo(e.isIntersecting), { rootMargin: "-25% 0px -25% 0px" }); if (relevo.current) o.observe(relevo.current); return () => o.disconnect(); }, []);
  useEffect(() => {
    const o = new IntersectionObserver(([e]) => setLonge(!e.isIntersecting && e.boundingClientRect.top < 0), { threshold: 0 });
    if (palco.current) o.observe(palco.current);
    return () => o.disconnect();
  }, []);
  const pol = dados.politica[ano];
  const pms = useMemo(() => {
    const m = new Map<string, { nome: string; partidos: { sigla: string; cor: string }[] }>();
    for (const g of pol?.governos ?? []) m.set(g.pm, { nome: g.nome, partidos: g.partidos });
    return [...m];
  }, [pol]);
  const comDados = series.filter((s) => valorEm(s, ano) !== null).length;
  // O valor do dinheiro: a inflação média de cada ano, de um ano ao outro
  const vezes = useMemo(() => {
    const [de, ate] = ano < com ? [ano, com] : [com, ano];
    let k = 1;
    for (let a = de + 1; a <= ate; a++) { const i = dados.inflacao[a]; if (i === undefined) return null; k *= 1 + i / 100; }
    return ano <= com ? k : 1 / k;
  }, [ano, com, dados.inflacao]);
  const euros = (v: number) => `${v.toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: 2, maximumFractionDigits: 2 })}${NB}€`;
  const noutro = com === ultimo ? "Hoje" : `Em ${com}`;
  const minimo = series.find((s) => s.id === "pt.emprego.salario-minimo");
  const sm = minimo ? valorEm(minimo, ano) : null;
  const frases = FRASES.flatMap((q) => {
    const s = series.find((x) => x.id === q.id);
    if (!s || ano === com) return [];
    const x = q.ate ? ateAo(s, ano) : valorEm(s, ano) === null ? null : ano, y = ateAo(s, com);
    if (x === null || y === null || x === y) return [];
    const a = valorEm(s, x)!, b = valorEm(s, y)!;
    const esc = (v: number) => `${numero(v, s.c)}${s.s.replace(/ ‰/, "").replace(/^ /, NB)}`;
    const [t1, forte, t2] = q.f(esc(a), esc(b), a, b);
    const troca = (t: string) => t.replace("{B}", y === ultimo || (com === ultimo && y >= ultimo - 2) ? "Hoje" : `Em ${y}`).replace("{X}", String(x)).replace("{Y}", String(y));
    return [{ id: q.id, t1: troca(t1), forte, t2: troca(t2) }];
  });
  const ha = ultimo + 1 - ano;
  const ip = dados.piramides.anos.indexOf(ano);
  const pop = ip < 0 ? 0 : [...dados.piramides.h[ip], ...dados.piramides.m[ip]].reduce((x, y) => x + y, 0);
  const facto = (id: string, antes: string, negativo?: string) => {
    const s = series.find((x) => x.id === id), v = s ? valorEm(s, ano) : null;
    if (!s || v === null) return null;
    return <li>{negativo && v < 0 ? negativo : antes}<b>{numero(negativo ? Math.abs(v) : v, s.c)}{s.s}</b>.</li>;
  };
  return (
    <div className="mq" style={tom(ano)}>
      <section className="mq-palco" aria-labelledby="mq-ano" ref={palco}>
        <div className="mq-cena">
          <div className="mq-esq">
            <h2 id="mq-ano"><span className="sr-only">{ano}</span><Digitos ano={ano} /><Info rotulo="Como se lê este gráfico"><Ler>O gráfico central é a população por idade: homens à esquerda, mulheres à direita, idades mais baixas em baixo. A linha escura é o ano de comparação. Mova a barra para mudar o ano.</Ler></Info></h2>
            <p className="mq-ha">{MARCOS.find((m) => m.ano === ano)?.rotulo ?? (ha === 1 ? "o ano passado" : `há ${ha} anos`)}</p>
            <div className="mq-quem">
              {pol && pms.length ? pms.slice(0, 4).map(([pm, g]) => (
                <div key={pm}><Rosto nome={pm} tamanho={46} /><p><b>{pm}</b><small>primeiro-ministro{g.partidos.length ? `, ${g.partidos.map((p) => p.sigla).join(" e ")}` : ""}</small></p></div>
              )) : <p className="mq-novo">Estado Novo, até ao 25 de Abril de 1974.</p>}
              {pol?.presidentes.filter((p) => !p.startsWith("Junta") || ano === 1974).slice(-2).map((p) => <div key={p}><Rosto nome={p} tamanho={46} /><p><b>{p}</b><small>{p.startsWith("Junta") ? "de abril a maio de 1974" : "Presidente da República"}</small></p></div>)}
            </div>
          </div>
          <Piramide dados={dados.piramides} ano={ano} com={com} />
          <div className="mq-dir">
            {vezes !== null && ano !== com && (
              <div className="mq-dinheiro">
                <p><span>{ano < 2002 ? <>1{NB}000 escudos</> : <>10 euros</>} de {ano}</span> tinham o mesmo poder de compra que</p>
                <p className="mq-grande">{euros((ano < 2002 ? 1000 / ESCUDO : 10) * vezes)}</p><p>{com === ultimo ? "hoje" : `em ${com}`}.</p>
              </div>
            )}
            {sm !== null && <p className="mq-linha">O salário mínimo era de <b>{numero(sm, 0)}{NB}€</b>{ano < 2002 && <> ({Math.round((sm * ESCUDO) / 10) * 10 >= 1000 ? (Math.round((sm * ESCUDO) / 10) * 10).toLocaleString("pt-PT", { useGrouping: "always" }).replace(/\s/g, NB) : Math.round(sm * ESCUDO)}{NB}escudos)</>}.</p>}
            {pol?.eleicoes.slice(0, 3).map((e) => (
              <div key={e.data + e.titulo} className="mq-eleicao">
                <p><Link href={e.href}>{e.titulo}</Link><small>{diaMes(e.data)}</small></p>
                <ul>{e.primeiros.map((c) => <li key={c.nome}><span>{c.nome}</span><i><i style={{ width: `${c.pct}%`, background: c.cor }} /></i><b>{numero(c.pct, 1)}{NB}%</b></li>)}</ul>
              </div>
            ))}
            {(pol?.eleicoes.length ?? 0) < 2 && (
              <ul className="mq-factos">
                {pop > 0 && <li>Residiam no país <b>{(pop / 1e6).toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: 2 })} milhões</b> de pessoas.</li>}
                {dados.inflacao[ano] !== undefined && <li>Preços {dados.inflacao[ano] < 0 ? "desceram" : "subiram"} <b>{numero(Math.abs(dados.inflacao[ano]), 1)}{NB}%</b>.</li>}
                {facto("pt.emprego.desemprego.taxa", "A taxa de desemprego era de ")}
                {facto("NY.GDP.MKTP.KD.ZG", "A economia cresceu ", "A economia encolheu ")}
                {facto("pt.populacao.esperanca-vida", "A esperança de vida era de ")}
              </ul>
            )}
          </div>
        </div>
        <div className="mq-comandos">
          <button type="button" className="mq-tocar" aria-label={toca ? "Parar" : "Ver a evolução"} onClick={() => { if (!toca && ano >= ultimo) setAno(primeiro); setToca(!toca); }}>
            <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">{toca ? <path d="M4 3h3.6v12H4zM10.4 3H14v12h-3.6z" /> : <path d="M4.5 2.6v12.8L15.2 9z" />}</svg>
          </button>
          <div className="fl"><CampoEscolha rotulo="Comparar com" valor={String(com)} aoMudar={(v) => setCom(Number(v))} opcoes={Array.from({ length: ultimo - primeiro + 1 }, (_, i) => ultimo - i).map((a) => ({ valor: String(a), rotulo: a === ultimo ? `${a}, o mais recente` : String(a) }))} /></div>
        </div>
        <Fita dados={dados} ano={ano} com={com} onAno={mudar} />
      </section>
      {frases.length > 0 && (
        <section className="mq-frases" aria-label={`Portugal em ${ano}`}>
          {frases.map((q) => <p key={q.id}>{q.t1}<b>{q.forte}</b>{q.t2}</p>)}
        </section>
      )}
      <div ref={relevo}><Relevo3D p={dados.piramides} /></div>
      <Quadros series={series} ano={ano} com={com} min={primeiro} max={ultimo} onAno={mudar} />
      <div className="mq-barra" data-visivel={(longe && !noRelevo) || undefined} inert={!longe || noRelevo}>
        <b>{ano}</b>
        <input type="range" min={primeiro} max={ultimo} value={ano} aria-label="Ano" onChange={(e) => mudar(Number(e.target.value))} style={{ "--mq-q": `${((ano - primeiro) / (ultimo - primeiro)) * 100}%` } as React.CSSProperties} />
        <span>{com}</span>
      </div>
      <span className="sr-only" aria-live="polite">{noutro} e {ano}</span>
    </div>
  );
}
