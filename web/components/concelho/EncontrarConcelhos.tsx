"use client";

/**
 * Encontrar concelhos: quem usa escolhe 1 a 5 indicadores e, em cada um, se quer os valores mais altos ou os
 * mais baixos; a ferramenta mostra os concelhos que ficam entre os melhores (10 %, 25 %, 33 % ou 50 %) em
 * todos. Não há notas nem pesos: só a posição de cada concelho nos valores publicados pelo INE.
 * A escolha fica na morada (#i=...&f=...), para se poder partilhar.
 */
import Link from "@/components/Ligacao";
import { useEffect, useMemo, useRef, useState } from "react";

import { partesDoValor } from "@/lib/formato";
import { geometria as carregarGeometria, type Geometria } from "@/lib/mapaTerritorio";
import { periodoLongo } from "@/lib/periodos";
import type { Frequencia } from "@/lib/tipos";

import { IconeTema } from "../IconeTema";

interface Concelho { c: string; n: string; s: string; d: string }
interface Indicador {
  id: string; nome: string; tema: string; temaNome: string; href: string; unidade: string; casas: number;
  freq: Frequencia; periodo: string; pol: number; v: (number | null)[];
}
interface Dados { concelhos: Concelho[]; indicadores: Indicador[] }
interface Escolha { id: string; sentido: 1 | -1 }

const MAXIMO = 5;

/** O valor com uma unidade curta (a unidade longa está no cartão de cada indicador). */
function valorCurto(v: number, unidade: string, casas: number): string {
  const p = partesDoValor(v, unidade, casas);
  if (p.sufixo.startsWith("%")) return `${p.numero}\u00a0%`;
  if (p.sufixo.startsWith("‰")) return `${p.numero}\u00a0‰`;
  return p.sufixo && p.sufixo.length <= 10 ? `${p.numero}\u00a0${p.sufixo}` : p.numero;
}
const FRACOES = [10, 25, 33, 50];

/** Exemplos para começar (só combinações de indicadores; o sentido é o de cada indicador). */
const EXEMPLOS: { nome: string; icone: string; ids: string[] }[] = [
  { nome: "Casa e salário", icone: "habitacao", ids: ["pt.habitacao.rendas.novos-contratos", "pt.rendimentos.ganho-medio", "pt.habitacao.vendas-m2"] },
  { nome: "Saúde perto", icone: "saude", ids: ["pt.saude.medicos", "pt.saude.enfermeiros-inscritos", "pt.saude.farmacias"] },
  { nome: "Escola", icone: "educacao", ids: ["pt.educacao.pre-escolar", "pt.educacao.retencao-basico", "pt.educacao.conclusao-secundario"] },
  { nome: "Segurança e ambiente", icone: "energia-e-ambiente", ids: ["ine.0012260", "pt.ambiente.recolha-seletiva", "pt.ambiente.agua-segura"] },
];

function lerMorada(): { escolhas: Escolha[]; fracao: number } | null {
  if (typeof window === "undefined") return null;
  const p = new URLSearchParams(window.location.hash.slice(1));
  const i = p.get("i");
  if (!i) return null;
  const escolhas = i.split(",").map((x) => {
    const [id, s] = x.split("~");
    return { id, sentido: (s === "-" ? -1 : 1) as 1 | -1 };
  }).filter((x) => x.id).slice(0, MAXIMO);
  const f = Number(p.get("f"));
  return { escolhas, fracao: FRACOES.includes(f) ? f : 25 };
}

export function EncontrarConcelhos() {
  const [dados, setDados] = useState<Dados | null>(null);
  const [erro, setErro] = useState(false);
  const [escolhas, setEscolhas] = useState<Escolha[]>([]);
  const [fracao, setFracao] = useState(25);
  const [procura, setProcura] = useState("");
  const [tema, setTema] = useState<string | null>(null);
  const [geo, setGeo] = useState<Geometria | null>(null);
  const [sobre, setSobre] = useState<string | null>(null);
  const lido = useRef(false);

  useEffect(() => {
    fetch("/dados/encontrar.json").then((r) => (r.ok ? r.json() : Promise.reject())).then(setDados).catch(() => setErro(true));
    carregarGeometria("concelho", null, false).then(setGeo).catch(() => {});
  }, []);

  // A escolha vem da morada (ligação partilhada) e volta para lá a cada mudança
  useEffect(() => {
    if (!dados || lido.current) return;
    lido.current = true;
    const m = lerMorada();
    if (m) {
      const ids = new Set(dados.indicadores.map((i) => i.id));
      setEscolhas(m.escolhas.filter((e) => ids.has(e.id)));
      setFracao(m.fracao);
    } else {
      // Sem escolhas na morada, começa com o primeiro exemplo, para o mapa já dizer alguma coisa
      const pol = new Map(dados.indicadores.map((i) => [i.id, i.pol]));
      setEscolhas(EXEMPLOS[0].ids.filter((id) => pol.has(id)).map((id) => ({ id, sentido: (pol.get(id)! < 0 ? -1 : 1) as 1 | -1 })));
    }
  }, [dados]);
  useEffect(() => {
    if (!lido.current) return;
    const h = escolhas.length ? `#i=${escolhas.map((e) => `${e.id}~${e.sentido > 0 ? "+" : "-"}`).join(",")}&f=${fracao}` : "";
    if (h !== window.location.hash) history.replaceState(null, "", `${window.location.pathname}${window.location.search}${h}`);
  }, [escolhas, fracao]);

  const porId = useMemo(() => new Map((dados?.indicadores ?? []).map((i) => [i.id, i])), [dados]);
  const temas = useMemo(() => {
    const m = new Map<string, string>();
    for (const i of dados?.indicadores ?? []) m.set(i.tema, i.temaNome);
    return [...m.entries()].sort((a, b) => a[1].localeCompare(b[1], "pt"));
  }, [dados]);

  const adicionar = (id: string) => {
    const i = porId.get(id);
    if (!i) return;
    setEscolhas((xs) => (xs.some((x) => x.id === id) || xs.length >= MAXIMO ? xs : [...xs, { id, sentido: i.pol < 0 ? -1 : 1 }]));
  };
  const tirar = (id: string) => setEscolhas((xs) => xs.filter((x) => x.id !== id));
  const virar = (id: string, sentido: 1 | -1) => setEscolhas((xs) => xs.map((x) => (x.id === id ? { ...x, sentido } : x)));
  const exemplo = (ids: string[]) => {
    const validos = ids.filter((id) => porId.has(id));
    setEscolhas(validos.map((id) => ({ id, sentido: (porId.get(id)!.pol < 0 ? -1 : 1) as 1 | -1 })));
  };

  // Lugar de cada concelho em cada indicador escolhido, e se fica dentro do corte
  const resultado = useMemo(() => {
    if (!dados || !escolhas.length) return null;
    const n = dados.concelhos.length;
    const criterios = escolhas.map((e) => {
      const ind = porId.get(e.id)!;
      const comValor = ind.v.map((v, k) => [k, v] as const).filter((x): x is readonly [number, number] => x[1] !== null);
      comValor.sort((a, b) => (b[1] - a[1]) * e.sentido);
      const lugar = new Array<number | null>(n).fill(null);
      comValor.forEach(([k, v], j) => {
        lugar[k] = j > 0 && comValor[j - 1][1] === v ? lugar[comValor[j - 1][0]] : j + 1;
      });
      const corte = Math.ceil((comValor.length * fracao) / 100);
      return { e, ind, lugar, de: comValor.length, corte };
    });
    const cumpre = dados.concelhos.map((_, k) => criterios.filter((c) => c.lugar[k] !== null && c.lugar[k]! <= c.corte).length);
    const ordem = (a: number, b: number) => dados.concelhos[a].n.localeCompare(dados.concelhos[b].n, "pt");
    const todos = cumpre.map((x, k) => [x, k] as const).filter(([x]) => x === criterios.length).map(([, k]) => k).sort(ordem);
    const quase = criterios.length > 1
      ? cumpre.map((x, k) => [x, k] as const).filter(([x]) => x === criterios.length - 1).map(([, k]) => k).sort(ordem)
      : [];
    return { criterios, cumpre, todos, quase };
  }, [dados, escolhas, fracao, porId]);

  const indiceConcelho = useMemo(() => new Map((dados?.concelhos ?? []).map((c, k) => [c.c, k])), [dados]);
  const termo = procura.trim().toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "");
  const disponiveis = (dados?.indicadores ?? [])
    .filter((i) => (!tema || i.tema === tema) && (!termo || i.nome.toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "").includes(termo)))
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt"));

  if (erro) return <p className="ec-aviso">Não foi possível carregar os dados. Tente recarregar a página.</p>;
  if (!dados) return <div className="ec-a-carregar" aria-hidden="true" />;

  const m = escolhas.length;
  const ativo = sobre !== null ? indiceConcelho.get(sobre) : undefined;

  const linhaConcelho = (k: number, destaque: boolean) => {
    const c = dados.concelhos[k];
    return (
      <li key={c.c} className={`ec-linha${destaque ? "" : " ec-linha-quase"}`} onPointerEnter={() => setSobre(c.c)} onPointerLeave={() => setSobre(null)}>
        <Link href={`/concelhos/${c.s}`} className="ec-concelho">
          <b>{c.n}</b>
          <small>{c.d}</small>
        </Link>
        <ul className="ec-valores">
          {resultado!.criterios.map((cr) => {
            const v = cr.ind.v[k];
            const l = cr.lugar[k];
            const dentro = l !== null && l <= cr.corte;
            return (
              <li key={cr.e.id} data-fora={!dentro || undefined} title={cr.ind.nome}>
                <span className="ec-valor">{v === null ? "sem valor" : valorCurto(v, cr.ind.unidade, cr.ind.casas)}</span>
                <span className="ec-lugar">{l !== null ? `${l}.º de ${cr.de}` : ""}</span>
              </li>
            );
          })}
        </ul>
      </li>
    );
  };

  return (
    <div className="ec">
      {/* 1. O que conta */}
      <section className="ec-passo" aria-labelledby="ec-1">
        <h2 id="ec-1" className="ec-passo-titulo"><span className="ec-numero" aria-hidden="true">1</span> O que conta para si</h2>
        <p className="ec-passo-texto">Escolha até {MAXIMO} indicadores e, em cada um, se procura os valores mais altos ou os mais baixos.</p>

        {m > 0 && (
          <ol className="ec-escolhas">
            {escolhas.map((e) => {
              const i = porId.get(e.id)!;
              return (
                <li key={e.id} className="ec-escolha">
                  <div className="ec-escolha-topo">
                    <IconeTema tema={i.tema} tamanho={20} />
                    <span className="ec-escolha-nome">{i.nome}</span>
                    <button type="button" className="ec-tirar" onClick={() => tirar(e.id)} aria-label={`Tirar ${i.nome}`}>×</button>
                  </div>
                  <div className="ec-sentido" role="group" aria-label={`Sentido em ${i.nome}`}>
                    <button type="button" aria-pressed={e.sentido === 1} onClick={() => virar(e.id, 1)}>Mais alto ↑</button>
                    <button type="button" aria-pressed={e.sentido === -1} onClick={() => virar(e.id, -1)}>Mais baixo ↓</button>
                  </div>
                  <p className="ec-escolha-nota">
                    {i.unidade ? `${i.unidade.charAt(0).toUpperCase()}${i.unidade.slice(1)}, ` : ""}{periodoLongo(i.periodo, i.freq)}
                  </p>
                </li>
              );
            })}
          </ol>
        )}
          <div className="ec-exemplos">
            <p>{m > 0 ? "Outros exemplos:" : "Para começar, experimente um exemplo:"}</p>
            <ul>
              {EXEMPLOS.map((x) => (
                <li key={x.nome}>
                  <button type="button" className="chip chip-icone" onClick={() => exemplo(x.ids)}>
                    <IconeTema tema={x.icone} tamanho={18} />{x.nome}
                  </button>
                </li>
              ))}
            </ul>
          </div>

        <div className="ec-catalogo">
          <div className="ec-filtros">
            <label className="ec-procura">
              <span className="sr-only">Procurar um indicador</span>
              <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><circle cx="7" cy="7" r="5" fill="none" stroke="currentColor" strokeWidth="1.5" /><path d="M11 11l3.5 3.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>
              <input type="search" value={procura} onChange={(e) => setProcura(e.target.value)} placeholder="Procurar um indicador" />
            </label>
            <div className="ec-temas" role="group" aria-label="Tema">
              <button type="button" className="chip" aria-pressed={tema === null} onClick={() => setTema(null)}>Todos</button>
              {temas.map(([id, nome]) => (
                <button key={id} type="button" className="chip" aria-pressed={tema === id} onClick={() => setTema(tema === id ? null : id)}>{nome}</button>
              ))}
            </div>
          </div>
          <ul className="ec-lista">
            {disponiveis.map((i) => {
              const ja = escolhas.some((e) => e.id === i.id);
              return (
                <li key={i.id}>
                  <button type="button" className="ec-opcao" aria-pressed={ja} disabled={!ja && m >= MAXIMO} onClick={() => (ja ? tirar(i.id) : adicionar(i.id))}>
                    <span className="ec-opcao-mais" aria-hidden="true">{ja ? "✓" : "+"}</span>
                    <span className="ec-opcao-nome">{i.nome}</span>
                    <span className="ec-opcao-tema">{i.temaNome}</span>
                  </button>
                </li>
              );
            })}
            {!disponiveis.length && <li className="ec-vazio">Nenhum indicador com esse nome.</li>}
          </ul>
        </div>
      </section>

      {/* 2. O resultado */}
      <section className="ec-passo" aria-labelledby="ec-2">
        <h2 id="ec-2" className="ec-passo-titulo"><span className="ec-numero" aria-hidden="true">2</span> Os concelhos que ficam entre os melhores</h2>
        <div className="ec-corte" role="group" aria-label="Quão exigente">
          <span>Entre os</span>
          {FRACOES.map((f) => (
            <button key={f} type="button" className="chip" aria-pressed={fracao === f} onClick={() => setFracao(f)}>{f}{" "}%</button>
          ))}
          <span>melhores em {m === 1 ? "esse indicador" : m ? `todos os ${m} indicadores` : "tudo o que escolher"}</span>
        </div>

        <div className="ec-resultado">
          <figure className="ec-mapa" onPointerLeave={() => setSobre(null)}>
            {geo ? (
              <svg viewBox={geo.vista.join(" ")} aria-hidden="true">
                {geo.caixas.map((c) => (
                  <g key={c.codigo}>
                    <rect className="mapa-caixa" x={c.caixa[0]} y={c.caixa[1]} width={c.caixa[2]} height={c.caixa[3]} rx={6} />
                    <text className="mapa-caixa-nome" x={c.rotulo[0]} y={c.rotulo[1]}>{c.nomeCurto}</text>
                  </g>
                ))}
                {geo.formas.map((f) => {
                  const k = indiceConcelho.get(f.codigo);
                  const x = k !== undefined && resultado ? resultado.cumpre[k] : -1;
                  const classe = !resultado ? "ec-neutro" : x === m ? "ec-sim" : m > 1 && x === m - 1 ? "ec-quase" : "ec-nao";
                  return <path key={f.codigo} d={f.d} className={`ec-forma ${classe}`} onPointerEnter={() => setSobre(f.codigo)} />;
                })}
                {sobre && geo.formas.find((f) => f.codigo === sobre) && <path className="mapa-realce" d={geo.formas.find((f) => f.codigo === sobre)!.d} />}
              </svg>
            ) : (
              <div className="mapa-a-carregar" style={{ aspectRatio: "442 / 536" }} />
            )}
            <figcaption>
              {ativo !== undefined ? (
                <p className="ec-mapa-nome">
                  <b>{dados.concelhos[ativo].n}</b>
                  {resultado ? ` · cumpre ${resultado.cumpre[ativo]} de ${m}` : ""}
                </p>
              ) : (
                <ul className="ec-legenda">
                  <li><span className="ec-amostra ec-sim" aria-hidden="true" />Cumpre tudo</li>
                  {m > 1 && <li><span className="ec-amostra ec-quase" aria-hidden="true" />Falta um</li>}
                  <li><span className="ec-amostra ec-nao" aria-hidden="true" />Os outros</li>
                </ul>
              )}
            </figcaption>
          </figure>

          <div className="ec-lado" aria-live="polite">
            {!resultado ? (
              <p className="ec-convite">Escolha pelo menos um indicador para ver os concelhos.</p>
            ) : (
              <>
                <p className="ec-total">
                  <b>{resultado.todos.length}</b> {resultado.todos.length === 1 ? "concelho fica" : "concelhos ficam"} entre os {fracao}{" "}% melhores
                  {m > 1 ? ` em todos os ${m}` : ""}.
                </p>
                <div className="ec-cabecalho" aria-hidden="true">
                  <span>Concelho</span>
                  <span className="ec-cabecalho-ind">
                    {resultado.criterios.map((c) => <span key={c.e.id}>{c.ind.nome}</span>)}
                  </span>
                </div>
                {resultado.todos.length > 0 && <ol className="ec-lista-res">{resultado.todos.map((k) => linhaConcelho(k, true))}</ol>}
                {resultado.quase.length > 0 && (
                  <details className="ec-quase-lista" open={resultado.todos.length < 3}>
                    <summary>{resultado.quase.length} {resultado.quase.length === 1 ? "concelho cumpre" : "concelhos cumprem"} {m - 1} de {m}</summary>
                    <ol className="ec-lista-res">{resultado.quase.map((k) => linhaConcelho(k, false))}</ol>
                  </details>
                )}
              </>
            )}
          </div>
        </div>
        {resultado && (
          <p className="ec-fonte">
            Valores do INE, no período mais recente com valores para quase todos os concelhos:{" "}
            {resultado.criterios.map((c, k) => (
              <span key={c.e.id}>{k ? "; " : ""}<Link href={c.ind.href}>{c.ind.nome}</Link> ({periodoLongo(c.ind.periodo, c.ind.freq)})</span>
            ))}
            . O lugar conta do valor que escolheu como melhor (1.º) para o pior.
          </p>
        )}
      </section>
    </div>
  );
}
