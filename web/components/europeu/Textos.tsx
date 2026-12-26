"use client";

/**
 * As votações, uma a uma: escolhe-se um texto e a sala inteira vota, com os portugueses em destaque. Procura-se no título e no texto oficial de cada
 * proposta (lib/procuraEuropeia.ts), sem assuntos escolhidos à partida; com uma procura, os resultados vêm antes da sala. Os textos mais recentes
 * chegam com a página; a lista completa (/dados/parlamento/europeu-textos.json) e as votações de cada ponto (europeu-pontos.json) só se pedem
 * quando fazem falta.
 */
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";

import { Info, Ler } from "@/components/Info";
import { Seletor } from "@/components/Seletor";
import { TituloSeccao } from "@/components/TituloSeccao";
import { chaveTexto, type DadosEuropeu, type Eurodeputado, maioria, NOME_GRUPO, NOME_TIPO, num, ORDEM_GRUPOS, PARTIDOS_PE, PASSOS, type PontoVotado, SENTIDO, type TextoVotado, urlAta, urlDoc } from "@/lib/europeu";
import { dataCurta, dataLonga } from "@/lib/periodos";
import { type Achados, type Excerto, excertos, procurarNosTextos, procurarNosTitulos } from "@/lib/procuraEuropeia";
import { salaDaVotacao } from "@/lib/salaEuropeia";

import { Simbolo } from "./pecas";

const VOTOS = ["F", "A", "C"] as const, PAGINA = 8, DIA = process.env.NEXT_PUBLIC_DIA ?? "";
type Filtro = "todos" | "lei" | "divididos" | "renhidas" | "censura";
const doPartido = (pos: string, sigla: string, meps: Eurodeputado[]) => maioria(meps.flatMap((m, i) => (m.partido === sigla ? [pos[i]] : [])));
const dividiu = (t: TextoVotado, meps: Eurodeputado[]) => new Set(PARTIDOS_PE.map((p) => doPartido(t[8], p.sigla, meps)).filter(Boolean)).size > 1;
const mesmo = (a: TextoVotado, b: TextoVotado) => a[0] === b[0] && a[1] === b[1] && a[4] === b[4] && a[5] === b[5];
const resultado = (t: TextoVotado) => (t[10] === "T" || t[10] === "P" ? (t[7] ? "Aprovado" : "Rejeitado") : t[7] ? PASSOS[t[10]].sim : PASSOS[t[10]].nao);
const nomePasso = (t: TextoVotado) => (t[10] === "T" ? null : t[10] === "P" && /^Ordem do dia/.test(t[1]) ? "Pedido para mudar a ordem do dia" : t[10] === "P" ? `${PASSOS.P.nome}${t[11] ? ` (${t[11]})` : ""}` : `${PASSOS[t[10]].nome}${/^\d/.test(t[11]) ? ` (${t[11]} votação)` : ""}`);
/** Quem propôs, com os grupos pelo nome: «The Left, Verts/ALE, ESN» → «A Esquerda, Verdes, Soberanistas». */
const quemPropos = (t: string) => (t === "comissão" ? "comissão parlamentar" : (t.match(/The Left|Verts\/ALE|S&D|PfE|ECR|Renew|PPE|EPP|ESN|NI|[^\s,;]+/g) ?? []).map((x) => NOME_GRUPO[(x === "EPP" ? "PPE" : x) as keyof typeof NOME_GRUPO]?.curto ?? (x === "Members" || x === "MEPs" ? "deputados" : x === "comissão" ? "comissão parlamentar" : x)).filter((x, i, a) => x !== "e" && a.indexOf(x) === i).join(", "));
/** Os votos de um partido numa votação: quantos a favor, contra e em abstenção, e a pintura do círculo quando se dividiu. */
const contar = (pos: string, sigla: string, meps: Eurodeputado[]) => { const n = { F: 0, C: 0, A: 0 }; meps.forEach((m, i) => { const v = pos[i]; if (m.partido === sigla && (v === "F" || v === "C" || v === "A")) n[v]++; }); return n; };
const COR_VOTO = { F: "var(--voto-favor)", C: "var(--voto-contra)", A: "var(--voto-abstencao)" } as const;
/** Só com esta parte à parte a página pode ser estática e ler o que vem no endereço (?votacoes=pescas). */
function Endereco({ aoMudar }: { aoMudar: (q: string) => void }) { const v = useSearchParams().get("votacoes"); useEffect(() => { if (v) aoMudar(v); }, [v, aoMudar]); return null; }

const vezesTexto = (n: number) => `${num(n)} ${n === 1 ? "vez" : "vezes"}`;
/** As frases do texto oficial onde está o que se procurou: pedem-se ao abrir. */
function OndeAparece({ doc, marcas }: { doc: string; marcas: string[][] }) {
  const [frases, setFrases] = useState<Excerto[] | null | "falhou">(null);
  useEffect(() => { let vivo = true; excertos(doc, marcas).then((x) => vivo && setFrases(x), () => vivo && setFrases("falhou")); return () => { vivo = false; }; }, [doc, marcas]);
  return <div className="eur-excertos">{frases === null ? <p>A carregar o texto…</p> : frases === "falhou" ? <p>Não foi possível abrir o texto aqui.</p> : <ul>{frases.map((f, i) => <li key={i}>{f.antes}<mark>{f.marca}</mark>{f.depois}</li>)}</ul>}{urlDoc(doc) && <p><a href={urlDoc(doc)!}>Ler o texto completo no Parlamento Europeu</a></p>}</div>;
}

export function Textos({ iniciais, total, nominais, meps, grupos }: { iniciais: TextoVotado[]; /** Quantas entradas tem a lista completa. */ total: number; nominais: number; meps: Eurodeputado[]; grupos: DadosEuropeu["grupos"] }) {
  const [todos, setTodos] = useState<TextoVotado[] | null>(null), [sel, setSel] = useState<TextoVotado>(iniciais.find((t) => t[10] === "T") ?? iniciais[0]), [q, setQ] = useState(""), [filtro, setFiltro] = useState<Filtro>("todos"), [mostrar, setMostrar] = useState(PAGINA), [falhou, setFalhou] = useState(false), pedido = useRef(false), topo = useRef<HTMLDivElement>(null);
  const [pontos, setPontos] = useState<Record<string, PontoVotado[]> | null>(null), [aberto, setAberto] = useState<string | null>(null), pediuPontos = useRef(false);
  const pedir = useCallback(() => { if (pedido.current) return; pedido.current = true; setFalhou(false); void fetch(`/dados/parlamento/europeu-textos.json?v=${DIA}`).then((r) => (r.ok ? r.json() : Promise.reject())).then(setTodos).catch(() => { pedido.current = false; setFalhou(true); }); }, []);
  const pedirPontos = () => { if (pediuPontos.current) return; pediuPontos.current = true; void fetch(`/dados/parlamento/europeu-pontos.json?v=${DIA}`).then((r) => (r.ok ? r.json() : Promise.reject())).then(setPontos).catch(() => { pediuPontos.current = false; setAberto(null); }); };
  useEffect(() => { const t = setTimeout(pedir, 2500); return () => clearTimeout(t); }, [pedir]);
  const procurar = useCallback((t: string) => { setQ(t.slice(0, 60)); setMostrar(PAGINA); pedir(); }, [pedir]);
  const aProcurar = q.trim() !== "" || filtro !== "todos", procura = q.trim();
  // O texto das propostas procura-se um instante depois de se parar de escrever; os títulos, logo
  const [noTexto, setNoTexto] = useState<{ q: string; achados: Achados | null } | null>(null), [frases, setFrases] = useState<string | null>(null);
  useEffect(() => { if (procura.length < 2) return; let vivo = true; const t = setTimeout(() => procurarNosTextos(procura).then((achados) => vivo && setNoTexto({ q: procura, achados }), () => vivo && setNoTexto({ q: procura, achados: null })), 220); return () => { vivo = false; clearTimeout(t); }; }, [procura]);
  const pronto = procura.length < 2 || noTexto?.q === procura, achados = pronto && procura.length >= 2 ? noTexto!.achados : null;
  const filtrados = useMemo(() => (todos ?? iniciais).filter((t) => filtro === "todos" || (filtro === "lei" ? t[3] === "lei" : filtro === "censura" ? t[3] === "censura" : filtro === "renhidas" ? Math.abs(t[4] - t[5]) <= 40 : dividiu(t, meps))), [todos, iniciais, filtro, meps]);
  const { lista, noTitulo } = useMemo(() => {
    if (!procura) return { lista: filtrados, noTitulo: 0 };
    const titulos = procurarNosTitulos(procura, filtrados), nos = filtrados.filter((t) => titulos.has(t)), vezes = (t: TextoVotado) => (t[2] ? achados?.docs.get(t[2]) ?? 0 : 0);
    return { lista: [...nos, ...filtrados.filter((t) => !titulos.has(t) && vezes(t)).sort((a, b) => vezes(b) - vezes(a))], noTitulo: nos.length };
  }, [filtrados, procura, achados]);
  const sala = useMemo(() => salaDaVotacao(grupos, sel[9], sel[8], meps), [grupos, sel, meps]), soma = sel[4] + sel[5] + sel[6];
  const deles = (v: "F" | "A" | "C") => PARTIDOS_PE.map((p) => ({ p, n: meps.filter((m, i) => m.partido === p.sigla && sel[8][i] === v).length })).filter((x) => x.n), faltaram = [...sel[8]].filter((x, i) => x === "-" && !meps[i].ate).length;
  const escolher = (t: TextoVotado) => { setSel(t); topo.current?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" }); }, doc = sel[2] ? urlDoc(sel[2]) : null, passo = nomePasso(sel), chave = chaveTexto(sel[1], sel[2]), partidos = PARTIDOS_PE.filter((p) => meps.some((m) => m.partido === p.sigla));
  const resultados = (
    <div className="eur-resultados" data-sem-imagem="">
      {!aProcurar ? <p className="eur-quantas">Todas as {num(nominais)} votações nominais desde julho de 2024, em {num(total)} entradas. Escolha uma para ver as votações desse texto.</p> : <div className="eur-quantas" role="status">
        {todos && pronto && lista.length > 0 && <p><b>{num(lista.length)} {lista.length === 1 ? "resultado" : "resultados"}</b>{procura && `: ${[noTitulo && `${num(noTitulo)} com as palavras no título`, lista.length > noTitulo && `${num(lista.length - noTitulo)} só no texto da proposta`].filter(Boolean).join(" e ")}`}</p>}
        {(!todos || !pronto) && !falhou && <p>A pesquisar nos títulos e nos textos…</p>}
        {achados?.nome && <p>Nos textos oficiais, «{achados.nome.corrente}» pode estar escrito «{achados.nome.oficial}»: a pesquisa inclui os dois termos.</p>}
        {achados?.soltas && lista.length > noTitulo && <p>Nenhuma proposta tem esta expressão exata. As seguintes contêm todas as palavras, em partes diferentes do texto.</p>}
        {pronto && procura.length >= 2 && !achados && <p>A pesquisa foi feita apenas nos títulos: não foi possível carregar o índice dos textos.</p>}
      </div>}
      <ol className="eur-lista">
        {lista.slice(0, mostrar).map((t, i) => { const id = `${t[0]}${t[1]}${t[4]}-${t[5]}`, n = t[2] ? achados?.docs.get(t[2]) : undefined; return <li key={id} data-inicio={(procura && i > 0 && i === noTitulo) || undefined}><button type="button" aria-pressed={mesmo(t, sel)} onClick={() => escolher(t)}>
          <time dateTime={t[0]}>{dataLonga(t[0])}</time><strong>{t[1]}{t[10] !== "T" && <small>{nomePasso(t)}: {resultado(t).toLowerCase()}</small>}</strong>
          <span className="eur-mini" aria-label={`${t[4]} a favor, ${t[5]} contra, ${t[6]} abstenções`}><b data-ok={t[7] || undefined}>{t[4]}–{t[5]}</b><i>{VOTOS.map((v) => { const x = t[v === "F" ? 4 : v === "C" ? 5 : 6]; return x ? <u key={v} data-v={v} style={{ width: `${(100 * x) / (t[4] + t[5] + t[6])}%` }} /> : null; })}</i></span>
        </button>{n && achados ? <div className="eur-onde"><p>{achados.exata ? `Aparece ${vezesTexto(n)} no texto da proposta` : achados.soltas ? "Tem estas palavras no texto da proposta" : "Aparece no texto da proposta"}</p><button type="button" aria-expanded={frases === id} onClick={() => setFrases(frases === id ? null : id)}>{frases === id ? "Fechar" : "Ver onde"}</button>{frases === id && <OndeAparece doc={t[2]!} marcas={achados.marcas} />}</div> : null}</li>; })}
      </ol>
      {falhou && !todos && <p className="eur-aviso">Não foi possível carregar a lista completa. <button type="button" onClick={pedir}>Tentar novamente</button></p>}
      {!lista.length && !falhou && todos && pronto && <p className="eur-aviso">Nenhuma votação com estas palavras, nem no título nem no texto da proposta. Os textos oficiais podem usar outro termo: experimente pesquisar só uma palavra.</p>}
      {(lista.length > mostrar || !todos) && lista.length > 0 && <button type="button" className="botao-secundario eur-mais" onClick={() => { pedir(); setMostrar((m) => m + 16); }}>Mostrar mais</button>}
    </div>
  );
  return (
    <section className="eur-textos" aria-labelledby="eur-votos">
      <Suspense fallback={null}><Endereco aoMudar={procurar} /></Suspense>
      <TituloSeccao id="eur-votos" fonte="Parlamento Europeu (dados abertos)">Votações dos eurodeputados portugueses<Info sobre="estas votações"><Ler>Cada ponto é um eurodeputado: verde se votou a favor, vermelho se votou contra e cinzento se se absteve ou não votou. Os pontos maiores são os portugueses. Na lista, a barra é o resultado de cada votação. Escolha um texto para o ver no hemiciclo.</Ler>A lista inclui todas as votações nominais, em que fica registado o voto de cada eurodeputado. As votações de braço no ar não têm esse registo. Cada entrada é um texto (uma lei, uma resolução, um acordo) no dia da votação, ou uma fase do processo, como a abertura de negociações, a rejeição ou a urgência. As alterações e os pontos isolados estão dentro de cada texto. A pesquisa abrange o título e o texto oficial em português de cada proposta, tal como foi apresentada ao plenário, sem os pareceres das outras comissões; os primeiros resultados têm as palavras no título, do mais recente para o mais antigo; seguem-se os textos em que as palavras aparecem mais vezes.  Uma lei europeia precisa também do acordo do Conselho, onde estão representados os governos; uma resolução é uma posição política, sem força de lei.</Info></TituloSeccao>
      <div className="eur-procura" data-sem-imagem="" id="eur-procurar">
        <input type="search" value={q} onFocus={pedir} onChange={(e) => procurar(e.target.value)} placeholder="Procurar no título e no texto" aria-label="Procurar uma votação" />
        <Seletor legenda="Mostrar" valor={filtro} onMudar={(v) => { setFiltro(v as Filtro); setMostrar(PAGINA); pedir(); }} opcoes={[{ valor: "todos", rotulo: "Todas" }, { valor: "lei", rotulo: "Leis" }, { valor: "divididos", rotulo: "Partidos divididos", curto: "Divididos" }, { valor: "renhidas", rotulo: "Renhidas" }, { valor: "censura", rotulo: "Censura à Comissão", curto: "Censura" }]} />
      </div>
      {aProcurar && resultados}
      <div className="eur-voto" ref={topo}>
        <div className="eur-voto-sala">
          <svg viewBox="0 0 1000 510" role="img" aria-label={`${sel[4]} votos a favor, ${sel[5]} contra e ${sel[6]} abstenções`}>
            {sala.map((s, i) => <circle key={i} data-v={s.v} data-pt={s.m !== undefined || undefined} cx={s.x.toFixed(1)} cy={s.y.toFixed(1)} r={(s.r * (s.m === undefined ? 0.84 : 1.3)).toFixed(1)} style={{ "--i": Math.round(s.x / 12) } as React.CSSProperties} data-dica={s.m === undefined ? NOME_GRUPO[s.g].nome : `${meps[s.m].nome}, ${meps[s.m].partido}\n${SENTIDO[s.v!].nome}`} />)}
          </svg>
          <p className="eur-conta" data-ok={sel[7] || undefined}><b>{sel[4]}</b><span>–</span><b>{sel[5]}</b><small>{resultado(sel)}{sel[6] ? `, com ${sel[6]} ${sel[6] === 1 ? "abstenção" : "abstenções"}` : ""}</small></p>
        </div>
        <div className="eur-voto-texto" aria-live="polite">
          <p className="eur-voto-data">{passo ?? NOME_TIPO[sel[3]]}, {dataLonga(sel[0])}</p>
          <h3>{sel[1]}</h3>
          {sel[10] !== "T" && !/^Ordem do dia/.test(sel[1]) && <p className="eur-passo">{PASSOS[sel[10]].explica}{sel[12] && !sel[7] && sel[4] > sel[5] ? " Esta votação exigia a maioria de todos os deputados que compõem o Parlamento, cerca de 360 votos a favor." : ""}</p>}
          <ul>{VOTOS.map((v) => { const d = deles(v); return d.length ? <li key={v} data-v={v}><span>{SENTIDO[v].nome}</span><div>{d.map((x) => <span key={x.p.sigla} className="eur-votou" data-dica={`${x.p.nome}: ${meps.filter((m, i) => m.partido === x.p.sigla && sel[8][i] === v).map((m) => m.nome).join(", ")}`}><Simbolo partido={x.p.sigla} altura={20} />{x.n > 1 && <b>{x.n}</b>}</span>)}</div></li> : null; })}</ul>
          <p className="eur-voto-notas">{faltaram ? `${faltaram === 1 ? "Um português não votou" : `${faltaram} portugueses não votaram`}. ` : ""}<span data-sem-imagem=""><a href={urlAta(sel[0])}>Ata das votações do dia (PDF)</a>{doc && <>, <a href={doc}>texto votado</a></>}</span></p>
          <div className="eur-grupos" role="img" aria-label="Como votou cada grupo">{ORDEM_GRUPOS.map((g) => { const c = sel[9][grupos.indexOf(g)], n = c[0] + c[1] + c[2]; return n ? <div key={g} data-dica={`${NOME_GRUPO[g].nome}\n${c[0]} a favor, ${c[1]} contra, ${c[2]} ${c[2] === 1 ? "abstenção" : "abstenções"}`}><span>{NOME_GRUPO[g].curto}</span><i>{(["F", "A", "C"] as const).map((v) => { const x = c["FCA".indexOf(v)]; return x ? <u key={v} data-v={v} style={{ width: `${(100 * x) / n}%` }} /> : null; })}</i></div> : null; })}</div>
          {sel[13] > 1 && <button type="button" className="eur-abrir-pontos" data-sem-imagem="" aria-expanded={aberto === chave} onClick={() => { pedirPontos(); setAberto(aberto === chave ? null : chave); }}>{aberto === chave ? "Fechar as votações deste texto" : `Ver as ${num(sel[13])} votações deste texto`}</button>}
        </div>
      </div>
      {aberto === chave && (
        <div className="eur-pontos" data-sem-imagem="">
          {!pontos ? <p className="eur-aviso">A carregar…</p> : <table>
            <caption><span data-v="F"><i />A favor</span><span data-v="C"><i data-v="C" />Contra</span><span data-v="A"><i data-v="A" />Abstenção</span><span>Um círculo com duas cores indica que os eurodeputados do partido votaram de forma diferente.</span></caption>
            <thead><tr><th scope="col">Objeto da votação</th><th scope="col">Resultado</th>{partidos.map((p) => <th key={p.sigla} scope="col" aria-label={p.nome}><Simbolo partido={p.sigla} altura={13} /></th>)}</tr></thead>
            <tbody>{(pontos[chave] ?? []).map((x, i, todas) => (
              <tr key={i}>
                <th scope="row">{x[1] || "Texto inteiro"}<small>{[todas[0][0] !== todas.at(-1)![0] && dataCurta(x[0]), x[2] && `Proposta: ${quemPropos(x[2])}`].filter(Boolean).join(". ")}</small></th>
                <td data-ok={x[6] || undefined}>{x[3]}–{x[4]}<small>{x[6] ? "passou" : "rejeitado"}</small></td>
                {partidos.map((p) => { const n = contar(x[7], p.sigla, meps), vs = VOTOS.filter((v) => n[v]), soma = n.F + n.C + n.A; let g = 0; return <td key={p.sigla}>{soma ? <i data-v={vs.length === 1 ? vs[0] : "D"} style={vs.length > 1 ? { background: `conic-gradient(${vs.map((v) => { const de = g; g += (100 * n[v]) / soma; return `${COR_VOTO[v]} ${de}% ${g}%`; }).join(",")})` } : undefined} data-dica={`${p.nome}\n${vs.map((v) => `${n[v]} ${SENTIDO[v].nome.toLowerCase()}`).join(", ")}`}><span className="sr-only">{vs.map((v) => `${n[v]} ${SENTIDO[v].nome.toLowerCase()}`).join(", ")}</span></i> : <span aria-label="Não votou">–</span>}</td>; })}
              </tr>))}</tbody>
          </table>}
        </div>
      )}
      {!aProcurar && resultados}
      <p className="sr-only">Votaram {soma} eurodeputados.</p>
    </section>
  );
}
