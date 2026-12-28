"use client";

/**
 * Lista de escolas do Continente. Cada ponto é uma escola: na horizontal, o que seria de esperar (a média do país para alunos com um perfil
 * semelhante, calculada pela DGEEC); na vertical, o que aconteceu. Por cima da diagonal, a escola ficou acima do esperado. O concelho
 * escolhido acende as suas escolas no desenho, no mapa e na lista.
 */
import { useEffect, useMemo, useState } from "react";

import { MapaValores } from "@/components/graficos/MapaValores";
import { Info, Ler } from "@/components/Info";
import { Seletor } from "@/components/Seletor";
import { TituloSeccao } from "@/components/TituloSeccao";
import { enderecoAtual, guardarEndereco } from "@/lib/endereco";
import { corDiferenca, type Conclusao, type DadosEscolas, type Escola, NIVEIS_ESCOLA, type NivelEscola, type PontoEscola } from "@/lib/escolasTipos";
import { deLugar } from "@/lib/lugares";
import { useLargura } from "@/lib/useLargura";

import "@/components/graficos/graficos.css";
import { ListaEscolha } from "@/components/ListaEscolha";

const n1 = (v: number) => v.toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: 1, maximumFractionDigits: 1 });
const n0 = (v: number) => v.toLocaleString("pt-PT", { maximumFractionDigits: 0, useGrouping: "always" });
const dif = (c: Conclusao | undefined) => (c && c[1] !== null && c[2] !== null ? c[1] - c[2] : null);
const sinal = (v: number) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${n1(Math.abs(v))}`;
/** A diferença em palavras: «7,2 pontos acima do esperado». */
const palavras = (v: number) => (Math.abs(v) < 0.05 ? "igual ao esperado" : `${n1(Math.abs(v))} pontos ${v > 0 ? "acima" : "abaixo"} do esperado`);

export function Escolas({ inicial, anos, anosAlunos, pais, concelhos, nomes, primeiras, frases }: {
  inicial: PontoEscola[]; anos: DadosEscolas["anos"]; anosAlunos: string[]; pais: DadosEscolas["pais"]; concelhos: DadosEscolas["concelhos"]; nomes: [string, string][]; primeiras: Escola[]; frases: React.ReactNode;
}) {
  const [nivel, setNivel] = useState<NivelEscola>("sc");
  const [todos, setTodos] = useState<Partial<Record<NivelEscola, PontoEscola[]>>>({ sc: inicial });
  const [ano, setAno] = useState(anos.sc.length - 1);
  const [concelho, setConcelho] = useState(primeiras[0].c);
  const [lista, setLista] = useState<Escola[]>(primeiras);
  const k = Math.min(ano, anos[nivel].length - 1), info = NIVEIS_ESCOLA.find((n) => n.id === nivel)!, nomeC = useMemo(() => new Map(nomes), [nomes]);

  useEffect(() => { const c = new URLSearchParams(location.search).get("concelho"); if (c && nomeC.has(c)) setConcelho(c); }, [nomeC]);
  useEffect(() => { if (!todos[nivel]) fetch(`/dados/escolas/${nivel}.json`).then((r) => r.json()).then((l: PontoEscola[]) => setTodos((t) => ({ ...t, [nivel]: l }))).catch(() => {}); }, [nivel, todos]);
  useEffect(() => {
    if (concelho === primeiras[0].c) { setLista(primeiras); return; }
    let vivo = true;
    fetch(`/dados/escolas/${concelho}.json`).then((r) => r.json()).then((l: Escola[]) => { if (vivo) setLista(l); }).catch(() => {});
    return () => { vivo = false; };
  }, [concelho, primeiras]);
  const escolher = (c: string) => { if (!nomeC.has(c)) return; setConcelho(c); const u = enderecoAtual(); u.searchParams.set("concelho", c); guardarEndereco(u); };

  const pontos = (todos[nivel] ?? []).filter((p) => dif(p[3][k]) !== null), acima = pontos.filter((p) => dif(p[3][k])! >= 0).length;
  const comandos = (
    <div className="esc-comandos" data-sem-imagem>
      <Seletor legenda="Ensino" valor={nivel} onMudar={(v) => setNivel(v as NivelEscola)} opcoes={NIVEIS_ESCOLA.map((n) => ({ valor: n.id, rotulo: n.curto }))} />
      <Seletor legenda="Ano letivo" valor={String(k)} onMudar={(v) => setAno(Number(v))} opcoes={anos[nivel].map((a, i) => ({ valor: String(i), rotulo: a }))} />
    </div>
  );
  return (
    <div className="esc">
      {comandos}
      <div className="esc-cima">
        <section aria-labelledby="esc-nuvem">
          <TituloSeccao id="esc-nuvem">{info.curto}: conclusão esperada e conclusão real, em {anos[nivel][k]}<Info sobre="o esperado"><Ler>Cada ponto é uma escola. Quanto mais à direita, maior a percentagem esperada de alunos a concluir no tempo previsto; quanto mais acima, maior a percentagem que concluiu. Lista de escolas acima da linha, a azul, tiveram um resultado superior ao esperado; as de baixo, a castanho, um resultado inferior.</Ler>O valor esperado é a percentagem de alunos do país que concluíram {info.frase} em {info.anos}, considerando apenas os que tinham, à entrada, um perfil semelhante ao dos alunos da escola: idade, ação social escolar, escolaridade da mãe e escola pública ou privada. O cálculo é da Direção-Geral de Estatísticas da Educação e Ciência, que não publica os valores das escolas com poucos alunos.</Info></TituloSeccao>
          <p className="esc-frase" aria-live="polite">Cada ponto é uma escola{nivel === "sc" ? " com cursos científico-humanísticos" : nivel === "sp" ? " com cursos profissionais" : ""}. Acima da linha, mais alunos concluíram {info.frase} em {info.anos} do que seria de esperar. {pontos.length > 0 && <><b>{n0(acima)}</b> das <b>{n0(pontos.length)}</b> escolas tiveram um resultado igual ou superior ao esperado.</>}</p>
          <Nuvem pontos={pontos} k={k} concelho={concelho} nomeC={nomeC} aoEscolher={escolher} media={pais[nivel].cte[k]?.[1]} />
        </section>
        <section aria-labelledby="esc-mapa">
          <TituloSeccao id="esc-mapa" ler={<>A cor é a diferença entre a percentagem de alunos que concluíram no tempo previsto e a esperada: azul para valores acima do esperado e castanho para valores abaixo. Quanto mais escura a cor, maior a diferença. Escolha um concelho para ver o valor.</>}>Conclusão d{info.frase} em cada concelho</TituloSeccao>
          <p className="esc-frase">{(() => { const c = concelhos[concelho]?.[nivel]?.[k], d = dif(c); return c && c[1] !== null ? <>Em <b>{nomeC.get(concelho)}</b>, {n1(c[1])} % concluíram em {info.anos}{d !== null && <>, {palavras(d)}</>}.</> : <>A fonte não publica o valor {deLugar(nomeC.get(concelho) ?? "")} neste nível de ensino.</>; })()}</p>
          <MapaValores continente rotulo={`${info.nome}: diferença para o esperado em cada concelho`} escolhido={concelho} aoEscolher={escolher} cor={corDiferenca}
            valores={Object.fromEntries(Object.entries(concelhos).map(([c, v]) => [c, dif(v[nivel]?.[k])]))}
            dica={(c, v) => { const x = concelhos[c]?.[nivel]?.[k]; return v === null || !x ? "Sem valor publicado" : `Concluíram em ${info.anos}: ${n1(x[1]!)} %\nEsperado: ${n1(x[2]!)} %`; }}
            legenda={<p className="mpv-escala"><span>abaixo do esperado</span><i style={{ background: `linear-gradient(90deg, ${[-14, -7, -0.1].map(corDiferenca).join(", ")}, ${[0.1, 7, 14].map(corDiferenca).join(", ")})` }} /><span>acima</span></p>} />
        </section>
      </div>
      <Lista lista={lista} nivel={nivel} aoNivel={setNivel} anos={anos} anosAlunos={anosAlunos} k={k} nomes={nomes} concelho={concelho} aoEscolher={escolher} nome={nomeC.get(concelho) ?? ""} />
      <Partida pais={pais} />
      {frases}
    </div>
  );
}

function Nuvem({ pontos, k, concelho, nomeC, aoEscolher, media }: { pontos: PontoEscola[]; k: number; concelho: string; nomeC: Map<string, string>; aoEscolher: (c: string) => void; media?: number }) {
  const [caixa, W] = useLargura<HTMLDivElement>(660);
  const estreito = W < 520, A = estreito ? 340 : 470, E = 40, B = 24, r = pontos.length > 1400 ? 2.6 : estreito ? 2.8 : 3.8;
  const esp = pontos.map((p) => p[3][k][2]!), lo = Math.floor(Math.min(60, ...esp) / 10) * 10, x = (v: number) => E + ((v - lo) / (100 - lo)) * (W - E - 8);
  const baixo = Math.max(0, Math.floor(Math.min(50, ...pontos.map((p) => p[3][k][1]!)) / 10) * 10), y = (v: number) => 10 + (1 - (v - baixo) / (100 - baixo)) * (A - 18);
  const tx = Array.from({ length: Math.round((100 - lo) / 10) + 1 }, (_, i) => lo + i * 10), ty = Array.from({ length: Math.round((100 - baixo) / 10) + 1 }, (_, i) => baixo + i * 10).filter((v) => v % 20 === 0 || 100 - baixo <= 60);
  const ord = [...pontos].sort((a, b) => Number(a[2] === concelho) - Number(b[2] === concelho));
  return (
    <div ref={caixa} className="esc-nuvem">
      <svg data-denso width={W} height={A + B} viewBox={`0 0 ${W} ${A + B}`} role="group" aria-label="Lista de escolas: o esperado e o que aconteceu">
        <path d={`M${x(lo)} ${y(Math.max(lo, baixo))}L${x(100)} ${y(100)}L${x(lo)} ${y(100)}Z`} className="acima" />
        {ty.map((v) => <g key={v}><line x1={E} x2={W} y1={y(v)} y2={y(v)} className="gr" /><text x={E - 7} y={y(v) + 4} textAnchor="end">{v}</text></g>)}
        {tx.map((v) => <text key={v} x={Math.min(x(v), W - 12)} y={A + 16} textAnchor="middle">{v}</text>)}
        <line x1={x(Math.max(lo, baixo))} y1={y(Math.max(lo, baixo))} x2={x(100)} y2={y(100)} className="diag" />
        {ord.map((p) => {
          const c = p[3][k], d = dif(c)!, meu = p[2] === concelho;
          return <circle key={p[0]} r={meu ? r * 1.7 : r} style={{ transform: `translate(${x(c[2]!).toFixed(1)}px, ${y(c[1]!).toFixed(1)}px)`, fill: corDiferenca(d) }} className={meu ? "meu" : undefined}
            data-dica={`${p[1]}\n${nomeC.get(p[2])}\nConcluíram no tempo previsto: ${n1(c[1]!)} %\nEsperado: ${n1(c[2]!)} %`} onClick={() => aoEscolher(p[2])} />;
        })}
        {media !== undefined && <g className="media"><line x1={E} x2={W} y1={y(media)} y2={y(media)} /><text x={E + 6} y={y(media) - 6}>{W < 520 ? "Média" : "Média do Continente"}: {n1(media)} %</text></g>}
      </svg>
      <p className="esc-eixos" aria-hidden="true"><span>↑ Concluíram no tempo previsto, em %</span><span>Esperado, em %</span></p>
    </div>
  );
}

type Ordem = "nome" | "dif" | "alunos";
function Lista({ lista, nivel, aoNivel, anos, anosAlunos, k, nomes, concelho, aoEscolher, nome }: { lista: Escola[]; nivel: NivelEscola; aoNivel: (n: NivelEscola) => void; anos: DadosEscolas["anos"]; anosAlunos: string[]; k: number; nomes: [string, string][]; concelho: string; aoEscolher: (c: string) => void; nome: string }) {
  const [ordem, setOrdem] = useState<Ordem>("nome");
  const [tudo, setTudo] = useState(false);
  const info = NIVEIS_ESCOLA.find((n) => n.id === nivel)!;
  const l = lista.filter((e) => e.n[nivel]), alunos = (e: Escola) => { const a = e.n[nivel]?.alunos; return a?.[a.length - 1] ?? null; };
  const ord = [...l].sort((a, b) => (ordem === "nome" ? a.nome.localeCompare(b.nome, "pt") : ordem === "alunos" ? (alunos(b) ?? -1) - (alunos(a) ?? -1) : (dif(b.n[nivel]?.cte?.[k]) ?? -999) - (dif(a.n[nivel]?.cte?.[k]) ?? -999)));
  const vistas = tudo ? ord : ord.slice(0, 20), x = (v: number) => `${Math.max(0, ((v - 40) / 60) * 100)}%`;
  return (
    <section aria-labelledby="esc-lista">
      <TituloSeccao id="esc-lista" ler={<>Cada linha é uma escola. O círculo é a percentagem de alunos que concluíram no tempo previsto e o traço é a percentagem esperada: um círculo à direita do traço indica um resultado superior ao esperado. Os quadrados mostram a mesma comparação em cada ano, a azul acima do esperado e a castanho abaixo.</>}>Lista de escolas {deLugar(nome)}: {info.curto.toLowerCase()}</TituloSeccao>
      <div className="esc-comandos" data-sem-imagem>
        <label>Concelho <ListaEscolha rotulo="Concelho" valor={concelho} onEscolher={(c) => { aoEscolher(c); setTudo(false); }} opcoes={nomes.map(([valor, rotulo]) => ({ valor, rotulo }))} /></label>
        <Seletor legenda="Ensino" valor={nivel} onMudar={(v) => aoNivel(v as NivelEscola)} opcoes={NIVEIS_ESCOLA.map((n) => ({ valor: n.id, rotulo: n.curto }))} />
        <Seletor legenda="Ordenar" valor={ordem} onMudar={(v) => setOrdem(v as Ordem)} opcoes={[{ valor: "nome", rotulo: "Nome" }, { valor: "dif", rotulo: "Face ao esperado" }, { valor: "alunos", rotulo: "Alunos" }]} />
      </div>
      {!l.length && <p className="esc-frase">Nenhuma escola deste concelho tem alunos neste nível de ensino.</p>}
      {l.length > 0 && (
        <div className="esc-tabela">
          <div className="cab" aria-hidden="true"><span>Escola</span><span>Alunos, {anosAlunos[0]} a {anosAlunos[anosAlunos.length - 1]}</span><span className="regua"><i>40 %</i><i>60</i><i>80</i><i>100</i></span><span>Em cada ano, face ao esperado</span></div>
          <ul>
            {vistas.map((e) => {
              const v = e.n[nivel]!, c = v.cte?.[k], d = dif(c), a = v.alunos ?? [], max = Math.max(...a.map((q) => q ?? 0), 1);
              return (
                <li key={e.id}>
                  <b>{e.nome}</b>
                  <span className="esc-alunos" data-dica={`Alunos\n${a.map((q, i) => `${anosAlunos[i]}: ${q === null ? "s/d" : n0(q)}`).join("\n")}`}>{a.map((q, i) => <i key={i} style={{ height: `${((q ?? 0) / max) * 100}%` }} />)}<em>{alunos(e) === null ? "s/d" : n0(alunos(e)!)}</em></span>
                  {c && c[1] !== null ? (
                    <span className="esc-halter" data-dica={`${anos[nivel][k]}, ${n0(c[0] ?? 0)} alunos\nConcluíram no tempo previsto: ${n1(c[1])} %${c[2] !== null ? `\nEsperado: ${n1(c[2])} %` : ""}`}>
                      {c[2] !== null && <><i className="fio" style={{ left: x(Math.min(c[1], c[2])), right: `calc(100% - ${x(Math.max(c[1], c[2]))})`, background: corDiferenca(d! > 0 ? 12 : -12) }} /><i className="esp" style={{ left: x(c[2]) }} /></>}
                      <i className="obs" style={{ left: x(c[1]), background: d === null ? "var(--tinta)" : corDiferenca(d > 0 ? 14 : -14) }} /><em>{n1(c[1])} %</em>
                    </span>
                  ) : <span className="esc-sem">Poucos alunos: a fonte não publica</span>}
                  <span className="esc-anos">{(v.cte ?? []).map((q, i) => { const z = dif(q); return <i key={i} style={{ background: z === null ? "var(--superficie-2)" : corDiferenca(z) }} data-dica={`${anos[nivel][i]}\n${z === null ? "Sem valor publicado" : palavras(z)}`}>{z === null ? "" : sinal(z)}</i>; })}</span>
                </li>
              );
            })}
          </ul>
          {ord.length > 20 && <button type="button" className="esc-mais" data-sem-imagem onClick={() => setTudo(!tudo)}>{tudo ? "Mostrar só 20" : `Mostrar as ${n0(ord.length)} escolas`}</button>}
          <p className="esc-legenda"><span><i className="obs" />Concluíram no tempo previsto</span><span><i className="esp" />O esperado para alunos com um perfil semelhante</span></p>
        </div>
      )}
    </section>
  );
}

/** Com e sem ação social escolar, portugueses e estrangeiros: a distância em cada nível de ensino. */
function Partida({ pais }: { pais: DadosEscolas["pais"] }) {
  const [par, setPar] = useState<"ase" | "nac">("ase");
  const [a, b, na, nb] = par === "ase" ? (["ase", "sem_ase", "Com ação social escolar", "Sem ação social escolar"] as const) : (["fora", "pt", "Estrangeiros", "Portugueses"] as const);
  const l = NIVEIS_ESCOLA.filter((n) => pais[n.id][a] && pais[n.id][b]);
  const x = (v: number) => ((v - 50) / 50) * 100;
  return (
    <section aria-labelledby="esc-partida">
      <TituloSeccao id="esc-partida" ler={<>Cada linha tem dois círculos: o castanho é o grupo com resultados mais baixos e o azul é o outro grupo. A diferença está indicada à direita, em pontos percentuais.</>}>{par === "ase" ? "Conclusão dos alunos com e sem ação social escolar" : "Conclusão dos alunos estrangeiros e portugueses"}</TituloSeccao>
      <div className="esc-comandos" data-sem-imagem><Seletor legenda="Comparar" valor={par} onMudar={(v) => setPar(v as "ase" | "nac")} opcoes={[{ valor: "ase", rotulo: "Ação social escolar" }, { valor: "nac", rotulo: "Nacionalidade" }]} /></div>
      <p className="esc-legenda"><span><i className="obs" style={{ background: "#b4581f" }} />{na}</span><span><i className="obs" style={{ background: "#2442b8" }} />{nb}</span></p>
      <div className="esc-partida">
        {l.map((n) => {
          const p = pais[n.id][a]!, q = pais[n.id][b]!;
          return (
            <div key={n.id}>
              <h3>{n.nome}</h3>
              {p.anos.map((ano, i) => { const [u, v] = [p.v[i][1], q.v[i][1]]; return u === null || v === null ? null : (
                <div key={ano} className="linha" data-dica={`${n.nome}, ${ano}\n${na}: ${n1(u)} %\n${nb}: ${n1(v)} %`}>
                  <span>{ano}</span>
                  <i className="pista"><i className="fio" style={{ left: `${x(Math.min(u, v))}%`, right: `${100 - x(Math.max(u, v))}%` }} /><i className="um" style={{ left: `${x(u)}%` }} /><i className="dois" style={{ left: `${x(v)}%` }} /></i>
                  <b>{n1(Math.abs(v - u))} p.p.</b>
                </div>
              ); })}
            </div>
          );
        })}
      </div>
    </section>
  );
}
