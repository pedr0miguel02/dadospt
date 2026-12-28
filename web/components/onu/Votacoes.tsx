"use client";

/**
 * Todas as votações da ONU: procura-se nos títulos, escolhe-se uma e o mundo pinta-se com o voto de cada país. As mais recentes vêm com a página;
 * a lista completa (/dados/onu/lista.json) e os votos país a país da Assembleia Geral (letras.txt) pedem-se quando a secção se aproxima do ecrã.
 */
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";

import { BandeiraPais } from "@/components/BandeiraPais";
import { Info, Ler } from "@/components/Info";
import { Seletor } from "@/components/Seletor";
import { TituloSeccao } from "@/components/TituloSeccao";
import { ANTIGOS, type Letra, type ListaVotos, type MapaMundoONU, nomeNoAno, quemVotava } from "@/lib/onuVotosTipos";
import { chaveVoto, ligacoesOnu, procurarVotacoes, type Votacao, votacoes } from "@/lib/procuraOnu";
import { dataCurta, dataLonga } from "@/lib/periodos";

import { MundoPolar } from "./MundoPolar";
import { ListaEscolha } from "@/components/ListaEscolha";

const DIA = process.env.NEXT_PUBLIC_DIA ?? "", PAGINA = 8, num = (v: number) => v.toLocaleString("pt-PT", { useGrouping: "always" });
const COR: Record<string, string | undefined> = { Y: "#1764f2", A: "#9dc1fb", N: "#f2593d", X: "#8793a8" };
const NOME: Record<string, string> = { Y: "A favor", N: "Contra", A: "Abstenção", X: "Não votou", S: "Sem votação" }, VOTOU: Record<string, string> = { Y: "votou a favor", N: "votou contra", A: "absteve‑se", X: "não votou" };
const SEM_BANDEIRA = new Set(["SU", "YU", "CS", "DD", "YD"]);
type Voto = "todos" | "Y" | "A" | "N"; type Orgao = "todos" | "AG" | "CS";

/** O voto de cada país: na Assembleia Geral vem das letras; no Conselho, de quem estava à mesa. */
function votosDe(v: Votacao, paises: string[], letras: string | undefined): [string, Letra][] | null {
  if (v.orgao === "AG") return letras ? paises.map((c, i) => [c, letras[i] as Letra]) : null;
  if (v.r === "S") return []; const de = (t: string, l: Letra): [string, Letra][] => (t ? t.split(" ").map((c) => [c, l]) : []), ditos = [...de(v.contra, "N"), ...de(v.abst, "A"), ...de(v.fora, "X")], sabe = new Set(ditos.map((x) => x[0]));
  return [...ditos, ...de(v.mesa, "Y").filter(([c]) => !sabe.has(c))];
}
/** O que aconteceu, numa frase. */
function desfecho(v: Votacao, ano: number): string {
  if (v.r === "S") return "Aprovada sem votação."; if (v.r === "V") return `Rejeitada: ${v.contra.split(" ").map((c) => nomeNoAno(c, ano)).join(" e ")} ${v.contra.includes(" ") ? "vetaram" : "vetou"}${v.contra.includes(" ") || v.mesa ? "" : "."}`.replace(/([^.])$/, "$1.");
  if (v.r === "F") return "Rejeitada: sem os votos a favor necessários."; if (v.r === "U") return "Aprovada por unanimidade."; return v.orgao === "AG" ? `Aprovada com ${v.s} votos a favor.` : `Aprovada com ${v.s} dos ${v.mesa.split(" ").length} votos.`;
}

function Detalhe({ v, mapa, votos }: { v: Votacao; mapa: MapaMundoONU; votos: [string, Letra][] | null }) {
  const ano = +v.dia.slice(0, 4), [aberta, setAberta] = useState<Letra | null>(null), l = ligacoesOnu(v);
  // No mapa, um país que já não existe pinta-se no lugar do que hoje ocupa a maior parte dele
  const noMapa = useMemo(() => { const m = new Map<string, Letra>(); for (const [c, x] of votos ?? []) if (c !== "DD" && c !== "YD") m.set(ANTIGOS[c]?.[0] ?? c, x); return m; }, [votos]);
  const pintar = useCallback((iso: string) => { const x = noMapa.get(quemVotava(iso, ano)), nome = `<b>${nomeNoAno(quemVotava(iso, ano), ano)}</b>`; return x && x !== "-" ? { cor: COR[x], dica: `${nome} ${VOTOU[x]}` } : { estado: "fora", dica: `${nome} ${v.orgao === "CS" ? (v.mesa ? "não estava no Conselho" : "sem informação") : "não era membro"}` }; }, [noMapa, ano, v]);
  const grupos = (["Y", "A", "N", "X"] as const).map((x) => ({ x, quem: (votos ?? []).filter((y) => y[1] === x).map((y) => y[0]).sort((a, b) => nomeNoAno(a, ano).localeCompare(nomeNoAno(b, ano), "pt")) })), conta = { Y: v.s, A: v.a, N: v.n, X: grupos[3].quem.length } as Record<string, number | null>;
  const curta = aberta ?? (grupos[2].quem.length ? "N" : grupos[1].quem.length ? "A" : null), lista = grupos.find((g) => g.x === curta)?.quem ?? [];
  return (
    <section className="ov-detalhe" aria-labelledby="votacao">
      <p className="ov-quando">{v.orgao === "AG" ? "Assembleia Geral" : "Conselho de Segurança"}, {dataLonga(v.dia)}</p>
      <TituloSeccao id="votacao" ler={v.r === "S" ? undefined : "O mapa mostra o mundo visto do Polo Norte, com a cor do voto de cada país: azul a favor, azul‑claro abstenção, vermelho contra. Os países a cinzento não votaram ou não participavam na votação. Toque num dos números para ver a lista de países."}>{v.pt}</TituloSeccao>
      <p className="ov-desfecho">{desfecho(v, ano)} {v.pt_ === "-" ? (v.orgao === "AG" ? "Portugal ainda não era membro." : v.mesa ? "Portugal não estava no Conselho." : "") : v.pt_ === "S" ? "" : <strong>Portugal {VOTOU[v.pt_]}.</strong>}</p>
      {v.r !== "S" && <>
        <div className="ov-mapa"><MundoPolar mapa={mapa} pintar={pintar} escolhido={v.pt_ === "-" ? null : "PT"} inicio={-28} rotulo="O mundo visto do Polo Norte, com o voto de cada país" /></div>
        <div className="ov-contas">{grupos.map(({ x, quem }) => { const n = conta[x]; return n ? <button key={x} type="button" aria-pressed={curta === x} onClick={() => setAberta(x)} disabled={!quem.length}><b>{n}</b><span data-voto={x}>{x === "A" && n > 1 ? "Abstenções" : x === "X" && n > 1 ? "Não votaram" : NOME[x]}</span></button> : null; })}</div>
        {lista.length > 0 && <ul className="ov-quem">{lista.map((c) => <li key={c} data-pt={c === "PT" ? "" : undefined}>{!SEM_BANDEIRA.has(c) && <BandeiraPais pais={c} largura={20} redonda />}{nomeNoAno(c, ano)}</li>)}</ul>}
        {v.orgao === "CS" && !v.mesa && <p className="ov-nota">A fonte indica apenas os países que vetaram e os que se abstiveram.</p>}
      </>}
      <p className="ov-oficial" data-sem-imagem=""><span lang="en">{v.en}</span><br />{v.codigo}{l.texto && <>, <a href={l.texto}>documento</a></>}{l.registo && <>, <a href={l.registo}>registo da votação</a></>}</p>
      <p className="org-fonte sr-only">Fonte: Nações Unidas, {v.orgao === "AG" ? "Biblioteca Dag Hammarskjöld" : "Peace and Security Data Hub"}</p>
    </section>
  );
}

/** O que a página traz no endereço (?q= e ?voto=): da procura do site, ou de uma ligação partilhada. */
function Endereco({ aoMudar }: { aoMudar: (q: string, voto: string) => void }) { const p = useSearchParams(), q = p.get("q") ?? "", v = p.get("voto") ?? ""; useEffect(() => { if (q || v) aoMudar(q, v); }, [q, v, aoMudar]); return null; }

export function Votacoes({ iniciais, letrasIniciais, paises, mapa, total, anos, fonte }: { iniciais: Votacao[]; letrasIniciais: Record<number, string>; paises: string[]; mapa: MapaMundoONU; total: number; anos: [number, number]; fonte: React.ReactNode }) {
  const [todas, setTodas] = useState<Votacao[] | null>(null), [letras, setLetras] = useState<string[] | null>(null), [falhou, setFalhou] = useState(false), [q, setQ] = useState(""), [orgao, setOrgao] = useState<Orgao>("todos"), [voto, setVoto] = useState<Voto>("todos"), [ano, setAno] = useState("todos"), [mostrar, setMostrar] = useState(PAGINA), [sel, setSel] = useState<Votacao | null>(iniciais[0]), [largo, setLargo] = useState(true), pedido = useRef(false), seccao = useRef<HTMLElement>(null), escrito = useRef(""), pedida = useRef("");
  const pedir = useCallback(() => {
    if (pedido.current) return; pedido.current = true; setFalhou(false); const certo = (r: Response) => (r.ok ? r : Promise.reject(new Error(String(r.status))));
    Promise.all([fetch(`/dados/onu/lista.json?v=${DIA}`).then(certo).then((r) => r.json() as Promise<ListaVotos>), fetch(`/dados/onu/letras.txt?v=${DIA}`).then(certo).then((r) => r.text())]).then(([l, t]) => { setTodas(votacoes(l)); setLetras(t.split("\n").slice(1)); }).catch(() => { pedido.current = false; setFalhou(true); });
  }, []);
  // São dois megabytes: só quando a secção está perto
  useEffect(() => { const s = seccao.current; if (!s) return; const io = new IntersectionObserver(([x]) => { if (x.isIntersecting) { io.disconnect(); pedir(); } }, { rootMargin: "700px 0px" }); io.observe(s); return () => io.disconnect(); }, [pedir]);
  // No telemóvel a votação abre dentro da lista, por baixo do seu título
  useEffect(() => { const m = window.matchMedia("(min-width: 1000px)"), f = () => { setLargo(m.matches); if (!m.matches) setSel((s) => (s === iniciais[0] ? null : s)); }; f(); m.addEventListener("change", f); return () => m.removeEventListener("change", f); }, [iniciais]);
  // Do endereço: a procura e a votação. O que foi esta secção a escrever lá não conta
  const doEndereco = useCallback((nq: string, voto: string) => { if (`${nq}|${voto}` === escrito.current) return; pedir(); setQ(nq.slice(0, 80)); pedida.current = voto; setSel((x) => (voto && x && chaveVoto(x) !== voto ? null : x)); }, [pedir]);
  useEffect(() => { if (!todas || !pedida.current) return; const v = todas.find((x) => chaveVoto(x) === pedida.current); pedida.current = ""; if (!v) return; setSel(v);
    // No telemóvel a votação abre na lista: mostra‑se a do ano dela, até lá chegar
    if (!window.matchMedia("(min-width: 1000px)").matches) { const a = v.dia.slice(0, 4); setQ(""); setAno(a); setOrgao(v.orgao); setVoto("todos"); setMostrar(Math.max(PAGINA, todas.filter((x) => x.orgao === v.orgao && x.dia.startsWith(a)).indexOf(v) + 2)); }
  }, [todas, q]);
  // Do gráfico dos raios: as votações da Assembleia Geral do ano escolhido
  useEffect(() => { const f = (e: Event) => { pedir(); setQ(""); setVoto("todos"); setOrgao("AG"); setAno(String((e as CustomEvent<number>).detail)); setMostrar(PAGINA); }; window.addEventListener("onu:ano", f); return () => window.removeEventListener("onu:ano", f); }, [pedir]);
  const guardar = (nq: string, v: Votacao | null) => { const p = new URLSearchParams(), t = nq.trim(), c = v ? chaveVoto(v) : ""; if (t) p.set("q", t); if (c) p.set("voto", c); escrito.current = `${t}|${c}`; const s = p.toString(); window.history.replaceState(window.history.state, "", `${window.location.pathname}${s ? `?${s}#votacoes` : ""}`); };
  const base = todas ?? iniciais, comFiltro = orgao !== "todos" || voto !== "todos" || ano !== "todos", procura = q.trim();
  const achadas = useMemo(() => (procura ? procurarVotacoes(procura, base) : base), [procura, base]);
  const lista = useMemo(() => achadas.filter((v) => (orgao === "todos" || v.orgao === orgao) && (voto === "todos" || v.pt_ === voto) && (ano === "todos" || v.dia.startsWith(ano))), [achadas, orgao, voto, ano]);
  const soma = useMemo(() => { const s = { Y: 0, A: 0, N: 0 }; for (const v of lista) if (v.pt_ in s) s[v.pt_ as keyof typeof s]++; return s; }, [lista]), votou = soma.Y + soma.A + soma.N;
  const muda = <T,>(f: (x: T) => void) => (x: T) => { f(x); setMostrar(PAGINA); }, ordem = useMemo(() => Array.from({ length: anos[1] - anos[0] + 1 }, (_, i) => String(anos[1] - i)), [anos]);
  const escolher = (v: Votacao) => { const n = !largo && sel && chaveVoto(sel) === chaveVoto(v) ? null : v; setSel(n); guardar(q, n); };
  // Com uma procura nova, no ecrã largo mostra-se logo a primeira
  useEffect(() => { if (!largo || !todas || !(procura || comFiltro) || !lista.length) return; setSel((s) => (s && lista.includes(s) ? s : lista[0])); }, [largo, todas, procura, comFiltro, lista]);
  const detalhe = sel && <Detalhe key={chaveVoto(sel)} v={sel} mapa={mapa} votos={votosDe(sel, paises, sel.orgao === "AG" ? letras?.[sel.i] ?? letrasIniciais[sel.i] : undefined)} />;
  return (
    <section className="ov-seccao" id="votacoes" aria-labelledby="ov-titulo" ref={seccao}>
      <Suspense fallback={null}><Endereco aoMudar={doEndereco} /></Suspense>
      <h2 className="titulo-seccao" id="ov-titulo">Todas as votações<Info sobre="esta lista"><Ler>Escolha uma votação na lista. O mapa é o mundo visto do Polo Norte: azul para quem votou a favor, azul‑claro para quem se absteve, coral para quem votou contra e cinzento para quem não votou ou não participava na votação. Cada número abre a lista dos países com esse sentido de voto.</Ler>A lista da Assembleia Geral inclui todas as resoluções adotadas por votação registada desde 1946. As adotadas por consenso, que são a maioria, não têm votos registados. A do Conselho de Segurança inclui todas as resoluções e os projetos rejeitados: todos os vetos desde 1946 e, desde 1992, também os que não obtiveram os votos necessários. Os títulos em português são do Lusómetro e resumem o título oficial, em inglês, que está em cada votação.</Info></h2>
    <div className="ov-corpo">
      <div className="ov-procura" role="search" data-sem-imagem="">
        <label><span className="sr-only">Procurar nas votações da ONU</span><svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.6" cy="8.6" r="5.6" /><path d="M13 13l4.4 4.4" /></svg><input type="search" value={q} placeholder="Assunto ou país" autoComplete="off" spellCheck={false} enterKeyHint="search" onChange={(e) => { setQ(e.target.value.slice(0, 80)); setMostrar(PAGINA); guardar(e.target.value, largo ? null : sel); }} /></label>
        <div className="ov-filtros">
          <Seletor legenda="Onde" valor={orgao} onMudar={muda((v: string) => setOrgao(v as Orgao))} opcoes={[{ valor: "todos", rotulo: "Tudo" }, { valor: "AG", rotulo: "Assembleia Geral", curto: "Assembleia" }, { valor: "CS", rotulo: "Conselho de Segurança", curto: "Conselho" }]} />
          <Seletor legenda="Voto de Portugal" valor={voto} onMudar={muda((v: string) => setVoto(v as Voto))} opcoes={[{ valor: "todos", rotulo: "Todos" }, { valor: "Y", rotulo: "A favor" }, { valor: "A", rotulo: "Abstenção" }, { valor: "N", rotulo: "Contra" }]} />
          <label className="ov-ano"><span className="sr-only">Ano</span><ListaEscolha rotulo="Ano" valor={ano} onEscolher={(v) => muda(setAno)(v)} opcoes={[{ valor: "todos", rotulo: "Todos os anos" }, ...ordem.map((a) => ({ valor: String(a), rotulo: String(a) }))]} /></label>
        </div>
      </div>
      <div className="ov-lista">
        <div className="ov-quantas" role="status">
          {procura || comFiltro ? (!todas && !falhou ? <p>A pesquisar…</p> : <p><b>{num(lista.length)}</b> {lista.length === 1 ? "votação" : "votações"}</p>) : <p><b>{num(total)}</b> votações, da mais recente para a mais antiga</p>}
          {(procura || comFiltro) && todas && votou > 1 && voto === "todos" && <div className="ov-soma"><i aria-hidden="true">{(["Y", "A", "N"] as const).map((x) => (soma[x] ? <u key={x} data-voto={x} style={{ flexGrow: soma[x] }} /> : null))}</i><p>Portugal: {num(soma.Y)} a favor, {num(soma.A)} {soma.A === 1 ? "abstenção" : "abstenções"} e {num(soma.N)} contra</p></div>}
        </div>
        <ol>{lista.slice(0, mostrar).map((v) => { const k = chaveVoto(v), aqui = !!sel && chaveVoto(sel) === k; return (
          <li key={k} data-aqui={aqui ? "" : undefined}>
            <button type="button" aria-pressed={largo ? aqui : undefined} aria-expanded={largo ? undefined : aqui} onClick={() => escolher(v)}>
              <time dateTime={v.dia}>{dataCurta(v.dia)}, {v.orgao === "AG" ? "Assembleia Geral" : "Conselho de Segurança"}</time><strong>{v.pt}</strong>
              <span className="ov-pt" data-voto={v.pt_ === "-" ? undefined : v.pt_}>{v.pt_ === "-" ? (v.r === "V" ? "Vetada" : v.r === "F" ? "Rejeitada" : v.r === "S" ? "Sem votação" : v.r === "U" ? "Unanimidade" : v.s !== null ? `${v.s}–${v.n}` : "") : <><BandeiraPais pais="PT" largura={18} redonda />{NOME[v.pt_]}</>}</span>
            </button>
            {!largo && aqui && detalhe}
          </li>); })}</ol>
        {!lista.length && todas && comFiltro && achadas.length > 0 && <p className="ov-aviso">{achadas.length === 1 ? "Há uma votação com estas palavras" : `Há ${num(achadas.length)} votações com estas palavras`}, mas nenhuma com os filtros escolhidos. <button type="button" onClick={() => { setOrgao("todos"); setVoto("todos"); setAno("todos"); setMostrar(PAGINA); }}>Pesquisar em todas</button></p>}
        {!lista.length && todas && !(comFiltro && achadas.length > 0) && <p className="ov-aviso">Nenhuma votação com estas palavras. Experimente pesquisar só uma palavra ou o nome em inglês.</p>}
        {falhou && <p className="ov-aviso">Não foi possível carregar a lista completa. <button type="button" onClick={pedir}>Tentar novamente</button></p>}
        {(lista.length > mostrar || !todas) && lista.length > 0 && !falhou && <button type="button" className="botao-secundario ov-mais" onClick={() => setMostrar(mostrar + 30)}>Ver mais</button>}
      </div>
      <div className="ov-lado" aria-live="polite">{largo && detalhe}</div>
    </div>
      <p className="org-fonte">{fonte}</p>
    </section>
  );
}
