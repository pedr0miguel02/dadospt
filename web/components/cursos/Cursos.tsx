"use client";

/**
 * Os cursos superiores. Um só desenho com cinco leituras: cada ponto é um curso, sempre na sua nota de entrada; por áreas, os pontos
 * arrumam-se em enxame; nas outras leituras, sobem até ao valor do que aconteceu depois. Os anos andam e os pontos com eles. Carregar
 * num ponto (ou procurar) abre a ficha do curso e a comparação com o mesmo curso noutras escolas.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { Distribuicao, type Vista } from "@/components/graficos/Distribuicao";
import { Info, Ler } from "@/components/Info";
import { Seletor } from "@/components/Seletor";
import { TituloSeccao } from "@/components/TituloSeccao";
import { enderecoAtual, guardarEndereco } from "@/lib/endereco";
import { chaveNome, type Curso, type Escola, idEscola, type LinhaProcura, NOME_GRAU, nomeEscola, type PontoCurso } from "@/lib/cursosTipos";
import { caixa, type Grupo } from "@/lib/distribuicao";
import { useLargura } from "@/lib/useLargura";

import { Ficha } from "./Ficha";
import { ListaEscolha } from "@/components/ListaEscolha";

const n1 = (v: number) => v.toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: 1, maximumFractionDigits: 1 });
const n0 = (v: number) => v.toLocaleString("pt-PT", { maximumFractionDigits: 0, useGrouping: "always" });
type Leitura = "area" | "ficou" | "tempo" | "desemprego" | "mulheres";
const LEITURAS: { valor: Leitura; rotulo: string; eixo: string; frase: string }[] = [
  { valor: "area", rotulo: "Por área", eixo: "", frase: "Cada ponto é um curso, na sua nota média de entrada." },
  { valor: "ficou", rotulo: "Continuam no curso", eixo: "Continuam no mesmo curso um ano depois", frase: "Quanto mais acima, maior a percentagem de alunos que continuam no curso um ano depois de entrarem." },
  { valor: "tempo", rotulo: "Concluem no tempo previsto", eixo: "Concluem no tempo previsto", frase: "Quanto mais acima, maior a percentagem de alunos que concluem o curso no número de anos previsto." },
  { valor: "desemprego", rotulo: "Desemprego registado", eixo: "Diplomados recentes inscritos no centro de emprego", frase: "Quanto mais acima, maior a percentagem de diplomados recentes inscritos nos centros de emprego." },
  { valor: "mulheres", rotulo: "Mulheres", eixo: "Mulheres entre os alunos", frase: "Quanto mais acima, maior a percentagem de mulheres entre os alunos." },
];
const DE = 9.4, ATE = 20;
const degrau = (nota: number) => (nota >= 18 ? 5 : nota >= 16 ? 4 : nota >= 14 ? 3 : nota >= 12 ? 2 : 1);

export function Cursos({ pontos, anos, areas, distritos, escolas, nomes, inicial, letivo, frases }: {
  pontos: PontoCurso[]; anos: number[]; areas: string[]; distritos: string[]; escolas: Record<string, Escola>; nomes: string[]; inicial: Curso; letivo: string; frases: React.ReactNode;
}) {
  const [k, setK] = useState(anos.length - 1);
  const [anda, setAnda] = useState(false);
  const [leitura, setLeitura] = useState<Leitura>("area");
  const [vista, setVista] = useState<"pontos" | Vista>("pontos");
  const [area, setArea] = useState(-1);
  const [distrito, setDistrito] = useState(-1);
  const [tipo, setTipo] = useState("todas");
  const [curso, setCurso] = useState<Curso>(inicial);
  const [nome, setNome] = useState(inicial.nome);
  const ficha = useRef<HTMLDivElement>(null);
  const guardadas = useRef(new Map<string, Curso[]>());

  const abrir = useCallback(async (id: string, descer = true) => {
    const e = idEscola(id);
    let l = guardadas.current.get(e);
    if (!l) {
      try { l = (await (await fetch(`/dados/cursos/${e}.json`)).json()) as Curso[]; } catch { return; }
      guardadas.current.set(e, l);
    }
    const c = l.find((x) => x.id === id);
    if (!c) return;
    setCurso(c); setNome(c.nome);
    const u = enderecoAtual(); u.searchParams.set("curso", id); guardarEndereco(u);
    if (descer) requestAnimationFrame(() => ficha.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }, []);
  useEffect(() => { const c = new URLSearchParams(location.search).get("curso"); if (c && c !== inicial.id) void abrir(c); }, [abrir, inicial.id]);
  useEffect(() => {
    if (!anda) return;
    const t = window.setTimeout(() => { if (k >= anos.length - 1) setAnda(false); else setK(k + 1); }, 1100);
    return () => window.clearTimeout(t);
  }, [anda, k, anos.length]);

  const conta = (p: PontoCurso) => (area < 0 || p.area === area) && (distrito < 0 || p.distrito === distrito) && (tipo === "todas" || (tipo === "pub") === (escolas[p.escola][2] === 1));
  const comNota = pontos.filter((p) => p.notas[k] !== null && conta(p) && (leitura === "area" || p[leitura] !== null));
  const altas = comNota.filter((p) => p.notas[k]! >= 16).length;
  const L = LEITURAS.find((x) => x.valor === leitura)!;
  // As áreas pela nota do curso do meio, da mais alta à mais baixa
  const porArea = useMemo((): Grupo[] => (vista === "pontos" ? [] : areas.map((nome, i) => ({ id: String(i), nome, itens: comNota.filter((p) => p.area === i).map((p) => ({ id: p.id, nome: `${p.nome}, ${nomeEscola(escolas[p.escola])}`, v: p.notas[k]! })) })).filter((g) => g.itens.length).sort((a, b) => caixa(b.itens)!.med - caixa(a.itens)!.med)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [vista, areas, k, area, distrito, tipo, escolas, pontos]);

  return (
    <div className="csu">
      <section aria-labelledby="csu-mapa">
        <TituloSeccao id="csu-mapa">Todos os cursos, pela nota de entrada, em {anos[k]}<Info sobre="as notas"><Ler>Cada ponto é um curso e cada linha uma área de estudo. Quanto mais à direita, mais alta a nota de entrada. Os pontos sobrepostos são cursos com notas próximas. Toque num ponto para ver o curso.</Ler>É a média das notas de candidatura (0 a 20) dos alunos colocados no curso pelo regime geral do concurso nacional de acesso. Os cursos sem colocados nesse concurso, como muitos do ensino privado, não têm nota. As outras medidas são as da última edição da base de dados, qualquer que seja o ano escolhido.</Info></TituloSeccao>
        <div className="csu-comandos" data-sem-imagem>
          <Seletor legenda="Ver" valor={leitura} onMudar={(v) => setLeitura(v as Leitura)} opcoes={LEITURAS.map(({ valor, rotulo }) => ({ valor, rotulo }))} />
          {leitura === "area" && <Seletor legenda="Desenho" valor={vista} onMudar={(v) => setVista(v as typeof vista)} opcoes={[{ valor: "pontos", rotulo: "Pontos" }, { valor: "caixas", rotulo: "Caixas" }, { valor: "violinos", rotulo: "Violinos" }]} />}
          <Seletor legenda="Escolas" valor={tipo} onMudar={setTipo} opcoes={[{ valor: "todas", rotulo: "Todas" }, { valor: "pub", rotulo: "Públicas" }, { valor: "pri", rotulo: "Privadas" }]} />
          <label>Área <ListaEscolha rotulo="Área" valor={String(area)} onEscolher={(v) => setArea(Number(v))} opcoes={[{ valor: "-1", rotulo: "Todas" }, ...areas.map((a, i) => ({ valor: String(i), rotulo: a }))]} /></label>
          <label>Distrito <ListaEscolha rotulo="Distrito" valor={String(distrito)} onEscolher={(v) => setDistrito(Number(v))} opcoes={[{ valor: "-1", rotulo: "Todos" }, ...distritos.map((a, i) => ({ valor: String(i), rotulo: a }))]} /></label>
        </div>
        <p className="csu-frase" aria-live="polite">{leitura === "area" && vista !== "pontos" ? "Cada linha é uma área, com as notas médias de entrada de todos os seus cursos. O ponto amarelo é o curso da ficha." : L.frase} {comNota.length ? <><b>{n0(altas)}</b> dos <b>{n0(comNota.length)}</b> cursos apresentados têm média de 16 ou mais.</> : "Nenhum curso com estes filtros tem nota de entrada neste ano."}</p>
        {leitura === "area" && vista !== "pontos" ? (
          <Distribuicao key={vista} grupos={porArea} vista={vista} formatar={n1} comUnidade={(v) => `${n1(v)} valores`} itens="cursos" umItem="curso" rotulo={`Notas de entrada dos cursos de cada área, em ${anos[k]}`} destaque={curso.id} aoEscolher={abrir} limites={[9.5, 20]} />
        ) : <Desenho pontos={pontos} k={k} leitura={leitura} eixo={L.eixo} conta={conta} areas={areas} escolas={escolas} escolhido={curso.id} aoEscolher={abrir} area={area} aoArea={(a) => setArea(a === area ? -1 : a)} />}
        <div className="csu-anos" data-sem-imagem>
          <button type="button" className="csu-tocar" aria-label={anda ? "Parar" : "Ver a evolução"} onClick={() => { if (!anda && k === anos.length - 1) setK(0); setAnda(!anda); }}>
            <svg viewBox="0 0 24 24" aria-hidden="true">{anda ? <path d="M7 5h4v14H7zM13 5h4v14h-4z" /> : <path d="M8 5.5v13l11-6.5z" />}</svg>
          </button>
          <div role="radiogroup" aria-label="Ano de entrada">{anos.map((a, i) => <button key={a} type="button" role="radio" aria-label={String(a)} aria-checked={i === k} onClick={() => { setAnda(false); setK(i); }}><span>{a}</span></button>)}</div>
        </div>
      </section>

      <div className="csu-ficha-caixa" ref={ficha}>
        <Procura aoEscolher={abrir} />
        <Ficha curso={curso} escola={escolas[idEscola(curso.id)]} anos={anos} distrito={distritos[curso.distrito]} area={areas[curso.area]} letivo={letivo} pares={pontos.filter((p) => p.area === curso.area)} aoEscolher={abrir} />
      </div>

      <MesmoCurso pontos={pontos} nome={nome} nomes={nomes} aoNome={setNome} escolas={escolas} distritos={distritos} k={anos.length - 1} ano={anos[anos.length - 1]} escolhido={curso.id} aoEscolher={abrir} />
      {frases}
    </div>
  );
}

function Desenho({ pontos, k, leitura, eixo, conta, areas, escolas, escolhido, aoEscolher, area, aoArea }: {
  pontos: PontoCurso[]; k: number; leitura: Leitura; eixo: string; conta: (p: PontoCurso) => boolean; areas: string[]; escolas: Record<string, Escola>; escolhido: string; aoEscolher: (id: string) => void; area: number; aoArea: (a: number) => void;
}) {
  const [caixa, W] = useLargura<HTMLDivElement>(1160);
  const estreito = W < 700, esq = leitura === "area" ? (estreito ? 0 : 250) : (estreito ? 30 : 46), r = estreito ? 2.1 : 3.9, passo = r * 2 + (estreito ? 0.5 : 0.7);
  const x = (nota: number) => esq + 6 + ((nota - DE) / (ATE - DE)) * (W - esq - 14);
  const ordem = useMemo(() => {
    const m = areas.map((_, i) => { const l = pontos.filter((p) => p.area === i && p.notas[p.notas.length - 1] !== null); return { i, n: l.length }; }).filter((a) => a.n > 0);
    return m.sort((a, b) => b.n - a.n).map((a) => a.i);
  }, [pontos, areas]);
  const { lugares, alto, linhas } = useMemo(() => {
    const lug = new Map<string, [number, number]>();
    if (leitura !== "area") {
      const H = estreito ? 340 : 520;
      for (const p of pontos) { const n = p.notas[k], v = p[leitura]; if (n !== null && v !== null) lug.set(p.id, [x(n), 14 + (1 - v / (leitura === "desemprego" ? 20 : 100)) * (H - 28)]); }
      return { lugares: lug, alto: H, linhas: [] as { i: number; y: number; h: number }[] };
    }
    let y = 0;
    const lin: { i: number; y: number; h: number }[] = [], cab = estreito ? 17 : 0;
    for (const i of ordem) {
      const pilhas = new Map<number, PontoCurso[]>();
      for (const p of pontos) if (p.area === i && p.notas[k] !== null) { const c = Math.round(x(p.notas[k]!) / passo); const l = pilhas.get(c); if (l) l.push(p); else pilhas.set(c, [p]); }
      const max = Math.max(1, ...[...pilhas.values()].map((l) => l.length)), h = Math.max(estreito ? 18 : 27, max * passo + 10), meio = y + cab + h / 2;
      for (const [c, l] of pilhas) l.forEach((p, j) => lug.set(p.id, [c * passo, meio + (j - (l.length - 1) / 2) * passo]));
      lin.push({ i, y, h: h + cab }); y += h + cab;
    }
    return { lugares: lug, alto: y, linhas: lin };
    // x depende só da largura e da leitura
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pontos, k, leitura, W, ordem]);
  const base = alto + 26, marcas = [10, 12, 14, 16, 18, 20], sobe = leitura === "desemprego" ? [0, 5, 10, 15, 20] : [0, 20, 40, 60, 80, 100];
  return (
    <div ref={caixa} className="csu-desenho" data-leitura={leitura}>
      <svg data-denso width={W} height={base} viewBox={`0 0 ${W} ${base}`} role="group" aria-label="Cursos por nota de entrada">
        {linhas.map((l, j) => (
          <g key={l.i} className="csu-linha" data-escolhida={area === l.i || undefined} style={{ transform: `translateY(${l.y}px)` }} onClick={() => aoArea(l.i)} role="button" aria-label={`Só ${areas[l.i]}`}>
            <rect width={W} height={l.h} className={j % 2 ? "par" : undefined} />
          </g>
        ))}
        {marcas.map((m) => <g key={m} className="csu-marca"><line x1={x(m)} x2={x(m)} y1={0} y2={alto} /><text x={x(m)} y={alto + 18} textAnchor="middle">{m}</text></g>)}
        {linhas.map((l) => <text key={l.i} className="csu-area" data-escolhida={area === l.i || undefined} x={estreito ? 4 : 10} style={{ transform: `translateY(${l.y + (estreito ? 13 : l.h / 2 + 5)}px)` }}>{areas[l.i]}</text>)}
        {leitura !== "area" && sobe.map((v) => { const y = 14 + (1 - v / sobe[sobe.length - 1]) * (alto - 28); return <g key={v} className="csu-marca h"><line x1={esq} x2={W} y1={y} y2={y} /><text x={esq - 6} y={y + 4} textAnchor="end">{v}{estreito ? "" : " %"}</text></g>; })}
        {pontos.map((p) => {
          const l = lugares.get(p.id), n = p.notas[k];
          const on = l && conta(p), v = leitura === "area" ? null : p[leitura];
          return (
            <circle key={p.id} r={p.id === escolhido ? r * 1.9 : r} className={`csu-ponto g${n === null ? 1 : degrau(n)}`} data-fora={!on || undefined} data-escolhido={p.id === escolhido || undefined}
              style={{ transform: l ? `translate(${l[0].toFixed(1)}px, ${l[1].toFixed(1)}px)` : `translate(${esq}px, ${alto}px)`, opacity: l ? undefined : 0, pointerEvents: l ? undefined : "none" }}
              data-dica={l ? `${p.nome}\n${nomeEscola(escolas[p.escola])}\nNota média de entrada: ${n1(n!)}${v !== null ? `\n${eixo}: ${n1(v)} %` : ""}` : undefined} onClick={() => aoEscolher(p.id)} />
          );
        })}
      </svg>
      <p className="csu-eixo" aria-hidden="true">{eixo && <span className="cima">{eixo}</span>}<span>Nota média de entrada</span></p>
    </div>
  );
}

/** Procurar entre todos os cursos, incluindo mestrados e técnicos superiores profissionais (a lista só se pede ao escrever). */
function Procura({ aoEscolher }: { aoEscolher: (id: string) => void }) {
  const [t, setT] = useState("");
  const [lista, setLista] = useState<{ l: LinhaProcura; c: string }[] | null>(null);
  const [aberta, setAberta] = useState(false);
  const pedir = () => { if (!lista) fetch("/dados/cursos/procura.json").then((r) => r.json()).then((l: LinhaProcura[]) => setLista(l.map((x) => ({ l: x, c: chaveNome(`${x[1]} ${x[2]}`) })))).catch(() => {}); };
  const partes = chaveNome(t).split(" ").filter(Boolean);
  const achados = lista && partes.length && t.trim().length > 1 ? lista.filter((x) => partes.every((p) => x.c.includes(p))) : [];
  const comeca = (x: { l: LinhaProcura }) => (chaveNome(x.l[1]).startsWith(partes[0] ?? "") ? 0 : 1);
  const vistos = [...achados].sort((a, b) => comeca(a) - comeca(b) || "LIMT".indexOf(a.l[3]) - "LIMT".indexOf(b.l[3])).slice(0, 40);
  return (
    <div className="csu-procura" data-sem-imagem onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setAberta(false); }}>
      <label htmlFor="csu-q">Procurar um curso</label>
      <input id="csu-q" type="search" autoComplete="off" placeholder="Nome do curso ou da escola" value={t} onFocus={() => { pedir(); setAberta(true); }} onChange={(e) => { setT(e.target.value); setAberta(true); }} />
      {aberta && t.trim().length > 1 && (
        <ul>
          {vistos.map(({ l }) => <li key={l[0]}><button type="button" onClick={() => { setAberta(false); setT(""); aoEscolher(l[0]); }}><b>{l[1]}</b><span>{l[2]}</span><small>{NOME_GRAU[l[3]]}</small></button></li>)}
          {lista && !vistos.length && <li className="nada">Nenhum curso com estas palavras.</li>}
          {achados.length > 40 && <li className="nada">Há mais {n0(achados.length - 40)}. Escreva também o nome da escola.</li>}
        </ul>
      )}
    </div>
  );
}

type Coluna = "nota" | "ficou" | "tempo" | "desemprego";
const MEDIDA_POR_EXTENSO: Record<Coluna, string> = { nota: "Nota de entrada", ficou: "Continuam no curso um ano depois", tempo: "Concluem no tempo previsto", desemprego: "Desemprego registado" };
/** O mesmo curso em todas as escolas que o têm, com as quatro medidas lado a lado. */
function MesmoCurso({ pontos, nome, nomes, aoNome, escolas, distritos, k, ano, escolhido, aoEscolher }: { pontos: PontoCurso[]; nome: string; nomes: string[]; aoNome: (n: string) => void; escolas: Record<string, Escola>; distritos: string[]; k: number; ano: number; escolhido: string; aoEscolher: (id: string) => void }) {
  const [por, setPor] = useState<Coluna>("nota");
  const chave = chaveNome(nome), iguais = pontos.filter((p) => chaveNome(p.nome) === chave);
  const mostra = iguais.length >= 2 ? nome : (nomes.find((n) => chaveNome(n) === "enfermagem") ?? nomes[0]);
  const cm = chaveNome(mostra), l = pontos.filter((p) => chaveNome(p.nome) === cm);
  const val = (p: PontoCurso, c: Coluna) => (c === "nota" ? p.notas[k] : p[c]);
  const ord = [...l].sort((a, b) => { const [x, y] = [val(a, por), val(b, por)]; return x === null ? 1 : y === null ? -1 : por === "desemprego" ? x - y : y - x; });
  const barra = (p: PontoCurso, c: Coluna, max: number, min = 0) => { const v = val(p, c); return <span className="csu-cel" data-c={c}><span className="sr-only">{MEDIDA_POR_EXTENSO[c]}: </span><i style={{ width: v === null ? 0 : `${Math.max(1.5, ((v - min) / (max - min)) * 100)}%` }} /><b>{v === null ? "s/d" : c === "nota" ? n1(v) : `${n1(v)} %`}</b></span>; };
  return (
    <section aria-labelledby="csu-mesmo">
      <TituloSeccao id="csu-mesmo" ler={<>Cada linha é uma escola que tem este curso. Em cada coluna, a barra mais comprida corresponde ao valor mais alto. Pode ordenar por qualquer coluna.</>}>{mostra}, por escola</TituloSeccao>
      <div className="csu-comandos" data-sem-imagem>
        <label>Curso <ListaEscolha rotulo="Curso" valor={nomes.includes(mostra) ? mostra : ""} onEscolher={aoNome} convite={nomes.includes(mostra) ? undefined : mostra} opcoes={nomes.map((n) => ({ valor: n, rotulo: n }))} /></label>
        <Seletor legenda="Ordenar por" valor={por} onMudar={(v) => setPor(v as Coluna)} opcoes={[{ valor: "nota", rotulo: "Nota" }, { valor: "ficou", rotulo: "Continuam" }, { valor: "tempo", rotulo: "Conclusão no tempo previsto" }, { valor: "desemprego", rotulo: "Desemprego" }]} />
      </div>
      <div className="csu-tabela" role="group" aria-label={`${mostra} em cada escola`}>
        <div className="csu-linha cab" aria-hidden="true"><span>Escola</span><span>Nota de entrada, {ano}</span><span>Continuam no curso um ano depois</span><span>Concluem no tempo previsto</span><span>Desemprego registado</span></div>
        {ord.map((p) => (
          <button type="button" className="csu-linha" key={p.id} aria-pressed={p.id === escolhido} data-escolhida={p.id === escolhido || undefined} onClick={() => aoEscolher(p.id)}>
            <span className="csu-escola"><b>{nomeEscola(escolas[p.escola])}</b><small>{distritos[p.distrito]}{escolas[p.escola][2] ? "" : ", privada"}</small></span>
            {barra(p, "nota", 20, 9)}{barra(p, "ficou", 100)}{barra(p, "tempo", 100)}{barra(p, "desemprego", 15)}
          </button>
        ))}
      </div>
    </section>
  );
}
