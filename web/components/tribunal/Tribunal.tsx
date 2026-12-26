"use client";

/**
 * O que o Tribunal de Contas foi ver: uma parede com um tijolo por relatório, empilhados por ano e pintados pelo tema; o mapa dos
 * concelhos que aparecem nos títulos; e a lista, com procura. Os três partilham os filtros. Os relatórios pedem-se depois de a página abrir.
 */
import { useEffect, useMemo, useState } from "react";

import { MapaValores } from "@/components/graficos/MapaValores";
import { Info, Ler } from "@/components/Info";
import { Seletor } from "@/components/Seletor";
import { TituloSeccao } from "@/components/TituloSeccao";
import { COMUM_TC, GRUPOS_TC, type LinhaTC, SECCOES_TC, type TemaTC, TEMAS_TC } from "@/lib/tribunalContasTipos";
import { useLargura } from "@/lib/useLargura";

import "@/components/graficos/graficos.css";

const semAcentos = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase(), ORDEM = new Map(TEMAS_TC.map((t, i) => [t.id, i])), COR = new Map(TEMAS_TC.map((t) => [t.id, t.cor])), NOME = new Map(TEMAS_TC.map((t) => [t.id, t.nome]));
const cabeca = (l: LinhaTC) => `${{ a: "Auditoria", e: "Verificação externa de contas", i: "Verificação interna de contas", r: "Apuramento de responsabilidades", o: "Execução do orçamento" }[l[1]]} n.º ${l[2] || "?"}`;
const data = (l: LinhaTC) => (l[3] ? l[3].split("-").reverse().join("/") : String(l[0]));

export function Tribunal({ primeiras, anos, nomes, frases }: { primeiras: LinhaTC[]; anos: number[]; nomes: [string, string][]; frases: React.ReactNode }) {
  const [todas, setTodas] = useState<LinhaTC[]>(primeiras), [pronto, setPronto] = useState(false), [grupo, setGrupo] = useState("auditorias"), [tema, setTema] = useState<TemaTC | "">(""), [ano, setAno] = useState<number | null>(null), [concelho, setConcelho] = useState(""), [texto, setTexto] = useState(""), [n, setN] = useState(12);
  useEffect(() => { fetch("/dados/tribunal-contas.json").then((r) => r.json()).then((l: LinhaTC[]) => { setTodas(l); setPronto(true); }).catch(() => {}); }, []);
  const g = GRUPOS_TC.find((x) => x.id === grupo)!, nomeC = useMemo(() => new Map(nomes), [nomes]), doGrupo = useMemo(() => todas.filter((l) => g.especies.includes(l[1])), [todas, g]);
  const q = semAcentos(texto.trim()).split(/\s+/).filter(Boolean), achou = (l: LinhaTC) => q.every((p) => semAcentos(l[5]).includes(p));
  const contas = useMemo(() => { const m = new Map<TemaTC, number>(); for (const l of doGrupo) m.set(l[7], (m.get(l[7]) ?? 0) + 1); return m; }, [doGrupo]);
  // O mapa conta todas as espécies de relatório: há concelhos que só aparecem nas verificações de contas
  const porConcelho = useMemo(() => { const m: Record<string, number> = {}; for (const [k] of nomes) m[k] = 0; for (const l of todas) if (l[8]) m[l[8]] = (m[l[8]] ?? 0) + 1; return m; }, [todas, nomes]);
  const lista = (concelho ? todas.filter((l) => l[8] === concelho) : doGrupo.filter((l) => (!tema || l[7] === tema) && (!ano || l[0] === ano))).filter((l) => !q.length || achou(l));
  const limpar = () => { setTema(""); setAno(null); setConcelho(""); setTexto(""); setN(12); };
  const titulo = concelho ? `Relatórios sobre ${nomeC.get(concelho)}` : `${g.nome === "Tudo" ? "Todos os relatórios" : g.nome}${tema ? `: ${NOME.get(tema)!.toLowerCase()}` : ""}${ano ? `, ${ano}` : ""}`;
  return (
    <div className="tct">
      <section aria-labelledby="tct-parede">
        <TituloSeccao id="tct-parede">Relatórios por ano e assunto<Info sobre="os temas"><Ler>Cada tijolo é um relatório, cada coluna é um ano e a cor é o assunto. Quanto mais alta a coluna, mais relatórios nesse ano. Toque num tijolo para o abrir.</Ler>O tema é atribuído pelo Lusómetro a partir das palavras do título, com regras fixas, e não pelo Tribunal. Um relatório com mais de um tema é incluído no primeiro que for identificado. Os restantes ficam em «outros».</Info></TituloSeccao>
        <div className="tct-comandos" data-sem-imagem><Seletor legenda="Mostrar" valor={grupo} onMudar={(v) => { setGrupo(v); setConcelho(""); setN(12); }} opcoes={GRUPOS_TC.map((x) => ({ valor: x.id, rotulo: x.nome }))} /></div>
        <Parede linhas={doGrupo} anos={anos} pronto={pronto} tema={tema} ano={ano} aoAno={(a) => { setAno(a === ano ? null : a); setConcelho(""); setN(12); }} />
        <ul className="tct-temas">
          {TEMAS_TC.filter((t) => contas.get(t.id)).map((t) => <li key={t.id}><button type="button" aria-pressed={tema === t.id} className={tema && tema !== t.id ? "fora" : undefined} onClick={() => { setTema(tema === t.id ? "" : t.id); setConcelho(""); setN(12); }}><i style={{ background: t.cor }} />{t.nome}{pronto && <b>{contas.get(t.id)}</b>}</button></li>)}
        </ul>
      </section>
      <div className="tct-baixo">
        <section aria-labelledby="tct-lista">
          <TituloSeccao id="tct-lista">{titulo}</TituloSeccao>
          <div className="tct-comandos" data-sem-imagem>
            <label className="tct-procura"><span className="sr-only">Procurar nos títulos</span><input type="search" placeholder="Procurar nos títulos: hospital, metro, PRR…" value={texto} onChange={(e) => { setTexto(e.target.value); setN(12); }} /></label>
            {(tema || ano || concelho || texto) && <button type="button" className="tct-limpar" onClick={limpar}>Limpar filtros</button>}
          </div>
          {pronto && <p className="tct-conta" aria-live="polite">{lista.length === 0 ? "Nenhum relatório com estes filtros." : `${lista.length.toLocaleString("pt-PT", { useGrouping: "always" })} ${lista.length === 1 ? "relatório" : "relatórios"}, do mais recente para o mais antigo.`}</p>}
          <ol className="tct-lista">
            {lista.slice(0, n).map((l) => <li key={l[6]}><i style={{ background: COR.get(l[7]) }} data-dica={NOME.get(l[7])} /><div><a href={l[6].startsWith("http") ? l[6] : COMUM_TC + l[6]} rel="noopener">{l[5]}</a><small>{cabeca(l)}, {SECCOES_TC[l[4]]}, {data(l)}</small></div></li>)}
          </ol>
          {lista.length > n && <button type="button" className="tct-mais" onClick={() => setN(n + 24)} data-sem-imagem>Mostrar mais</button>}
        </section>
        <section aria-labelledby="tct-mapa" className="tct-lado">
          <TituloSeccao id="tct-mapa" ler={<>Quanto mais escuro o concelho, mais relatórios têm o nome da câmara no título. Toque num concelho para ver a lista.</>}>Relatórios por concelho</TituloSeccao>
          <p className="tct-frase">{concelho ? <><b>{nomeC.get(concelho)}</b>: {porConcelho[concelho]} {porConcelho[concelho] === 1 ? "relatório" : "relatórios"} desde {anos[0]}.</> : <>Número de relatórios, de todos os tipos, com o nome da câmara no título. Escolha um concelho para ver a lista.</>}</p>
          <MapaValores valores={Object.fromEntries(Object.entries(porConcelho).map(([k, v]) => [k, v || null]))} rotulo="Relatórios do Tribunal de Contas com cada município no título" escolhido={concelho || null} aoEscolher={(k) => { if (porConcelho[k]) { setConcelho(k === concelho ? "" : k); setTexto(""); setN(12); } }} dica={(_, v) => (v ? `${v} ${v === 1 ? "relatório" : "relatórios"}` : "Nenhum relatório no título")}
            legenda={pronto && <p className="mpv-escala"><span>1</span><i style={{ background: "linear-gradient(90deg, var(--mapa-1), var(--mapa-3), var(--mapa-5))" }} /><span>{Math.max(...Object.values(porConcelho))} relatórios</span></p>} />
        </section>
      </div>
      {frases}
    </div>
  );
}

function Parede({ linhas, anos, pronto, tema, ano, aoAno }: { linhas: LinhaTC[]; anos: number[]; pronto: boolean; tema: TemaTC | ""; ano: number | null; aoAno: (a: number) => void }) {
  const [caixa, W] = useLargura<HTMLDivElement>(1100), estreito = W < 640, passo = W / anos.length, folga = estreito ? 2 : 5;
  const por = useMemo(() => { const m = new Map<number, LinhaTC[]>(anos.map((a) => [a, []])); for (const l of linhas) m.get(l[0])?.push(l); for (const l of m.values()) l.sort((a, b) => ORDEM.get(a[7])! - ORDEM.get(b[7])!); return m; }, [linhas, anos]);
  const max = Math.max(1, ...[...por.values()].map((l) => l.length)), A = estreito ? 300 : 380, fila = Math.max(1, Math.min(estreito ? 2 : 4, Math.ceil(max / 34))), larg = (passo - folga) / fila, alto = Math.min(estreito ? 13 : 17, A / Math.ceil(max / fila)), H = Math.ceil(max / fila) * alto + 6;
  return (
    <div ref={caixa} className="tct-parede" style={{ minHeight: pronto ? undefined : A }}>
      {pronto && (
        <svg data-denso width={W} height={H + 24} viewBox={`0 0 ${W} ${H + 24}`} role="group" aria-label="Relatórios por ano e por tema">
          {anos.map((a, i) => {
            const l = por.get(a)!, x0 = i * passo + folga / 2, fora = ano !== null && ano !== a;
            return (
              <g key={a} className={fora ? "fora" : undefined}>
                <rect className="alvo" x={i * passo} y={0} width={passo} height={H + 24} onClick={() => aoAno(a)} data-dica={`${a}: ${l.length} ${l.length === 1 ? "relatório" : "relatórios"}`} />
                {l.map((r, k) => <rect key={r[6]} x={(x0 + (k % fila) * larg).toFixed(1)} y={(H - (Math.floor(k / fila) + 1) * alto).toFixed(1)} width={(larg - 1).toFixed(1)} height={(alto - 1).toFixed(1)} rx={1.2} style={{ fill: COR.get(r[7]) }} className={tema && tema !== r[7] ? "apagado" : undefined} data-dica={`${NOME.get(r[7])}\n${r[5].length > 130 ? `${r[5].slice(0, 130)}…` : r[5]}\n${data(r)}`} onClick={() => aoAno(a)} />)}
                {(!estreito || (anos.length - 1 - i) % 4 === 0) && <text x={estreito && i === anos.length - 1 ? W : i * passo + passo / 2} y={H + 17} textAnchor={estreito && i === anos.length - 1 ? "end" : "middle"} className={ano === a ? "eleito" : undefined}>{estreito || passo < 38 ? `'${String(a).slice(2)}` : a}</text>}
              </g>
            );
          })}
        </svg>
      )}
    </div>
  );
}
