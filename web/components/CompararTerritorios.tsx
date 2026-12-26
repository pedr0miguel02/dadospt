"use client";

/**
 * Dois a quatro territórios lado a lado (concelhos, distritos ou regiões NUTS III): o valor mais
 * recente de cada indicador do INE, por tema, com o valor do país. Os escolhidos ficam na morada
 * (?a=lisboa&b=porto&c=braga&d=faro), para se poder partilhar. Os valores de cada território vêm de
 * /dados/valores/<tipo>/<código>, gerados na compilação.
 */
import Link from "@/components/Ligacao";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { partesDoValor } from "@/lib/formato";
import { periodoLongo } from "@/lib/periodos";
import type { Frequencia } from "@/lib/tipos";

import { EscolherPais, type OpcaoPais } from "./EscolherPais";
import { IconeTema } from "./IconeTema";
import { BrasaoLado, Contorno, Distancias, Frente } from "./comparar/Frente";
import { Rolo } from "./Rolo";
import { TituloSeccao } from "@/components/TituloSeccao";

import "@/app/historias/historias.css";
import "./comparar/comparar.css";

export interface TerritorioOpcao { slug: string; nome: string; codigo: string; grupo: string }
export type TipoComparar = "concelho" | "distrito" | "regiao";
export interface IndicadorComparar {
  id: string; nome: string; href: string; tema: string; temaNome: string;
  unidade: string; casas: number; frequencia: Frequencia; continente: boolean;
}
export type Valores = Record<string, [number, string, number, number, number | null, 0 | 1]>;

/** Até quantos se comparam, e as letras com que ficam na morada. */
const MAXIMO = 4;
const LETRAS = ["a", "b", "c", "d"] as const;
/** A cor de cada lado, a mesma em todas as barras. */
const FUNDOS = ["azul", "coral", "amarelo", "verde"] as const;
/** Com que pares abre a página, à sorte; nas regiões, quaisquer duas. */
const PARES: Record<TipoComparar, [string, string][] | null> = {
  concelho: [["lisboa", "porto"], ["braga", "guimaraes"], ["coimbra", "aveiro"], ["sintra", "cascais"], ["evora", "beja"], ["funchal", "ponta-delgada"], ["almada", "setubal"], ["leiria", "santarem"], ["viseu", "vila-real"], ["faro", "portimao"], ["matosinhos", "vila-nova-de-gaia"], ["braganca", "guarda"], ["castelo-branco", "covilha"], ["oeiras", "amadora"], ["figueira-da-foz", "nazare"]],
  distrito: [["lisboa", "porto"], ["braga", "aveiro"], ["evora", "beja"], ["faro", "setubal"], ["coimbra", "leiria"], ["braganca", "vila-real"], ["guarda", "viseu"], ["santarem", "castelo-branco"]],
  regiao: null,
};

const TEXTOS: Record<TipoComparar, {
  rotulos: string[]; placeholder: string; abrir: string; fechar: string; vazio: string;
  escolha: string; mesmo: string; todos: string; juntar: string; tirar: string;
}> = {
  concelho: {
    rotulos: ["Primeiro concelho", "Segundo concelho", "Terceiro concelho", "Quarto concelho"], placeholder: "Escreva ou escolha um concelho",
    abrir: "Abrir a lista de concelhos", fechar: "Fechar a lista de concelhos", vazio: "Nenhum concelho com esse nome.",
    escolha: "Escolha pelo menos dois concelhos, até quatro, para comparar os indicadores.", mesmo: "Escolheu o mesmo concelho mais de uma vez.",
    todos: "com valores para todos os concelhos escolhidos", juntar: "Adicionar outro concelho", tirar: "Retirar este concelho",
  },
  distrito: {
    rotulos: ["Primeiro distrito", "Segundo distrito", "Terceiro distrito", "Quarto distrito"], placeholder: "Escreva ou escolha um distrito",
    abrir: "Abrir a lista de distritos", fechar: "Fechar a lista de distritos", vazio: "Nenhum distrito com esse nome.",
    escolha: "Escolha pelo menos dois distritos (ou regiões autónomas), até quatro, para comparar os indicadores.", mesmo: "Escolheu o mesmo distrito mais de uma vez.",
    todos: "com valores para todos os territórios escolhidos", juntar: "Adicionar outro distrito", tirar: "Retirar este distrito",
  },
  regiao: {
    rotulos: ["Primeira região", "Segunda região", "Terceira região", "Quarta região"], placeholder: "Escreva ou escolha uma região",
    abrir: "Abrir a lista de regiões", fechar: "Fechar a lista de regiões", vazio: "Nenhuma região com esse nome.",
    escolha: "Escolha pelo menos duas regiões, até quatro, para comparar os indicadores.", mesmo: "Escolheu a mesma região mais de uma vez.",
    todos: "com valores para todas as regiões escolhidas", juntar: "Adicionar outra região", tirar: "Retirar esta região",
  },
};

function Numero({ valor, i, referencia }: { valor: number; i: IndicadorComparar; referencia?: number }) {
  const p = partesDoValor(valor, i.unidade, i.casas, referencia);
  return (
    <>
      <span className="numero">{p.numero}</span>
      {p.sufixo && <span className="unidade">{p.sufixo === "%" ? " %" : ` ${p.sufixo}`}</span>}
    </>
  );
}

const maiuscula = (t: string) => t.replace(/^./, (c) => c.toUpperCase());

export function CompararTerritorios({ tipo, opcoes: lista, indicadores }: { tipo: TipoComparar; opcoes: TerritorioOpcao[]; indicadores: IndicadorComparar[] }) {
  const t = TEXTOS[tipo];
  const caixa = { placeholder: t.placeholder, abrir: t.abrir, fechar: t.fechar, vazio: t.vazio };
  // Um lugar por território; um lugar vazio é "" (há sempre pelo menos dois lugares)
  const [lugares, setLugares] = useState<string[]>(["", ""]);
  const [dados, setDados] = useState<Record<string, Valores | "erro">>({});

  const pares = PARES[tipo];
  const baralhar = useCallback(() => { const l = pares ?? Array.from({ length: 12 }, () => { const x = lista[Math.floor(Math.random() * lista.length)], y = lista.filter((z) => z !== x)[Math.floor(Math.random() * (lista.length - 1))]; return [x.slug, y.slug] as [string, string]; }), atual = lugares.join(); let p = l[Math.floor(Math.random() * l.length)]; for (let i = 0; i < 9 && p.join() === atual; i++) p = l[Math.floor(Math.random() * l.length)]; setLugares(Math.random() < 0.5 ? p : [p[1], p[0]]); }, [pares, lista, lugares]);
  // Os territórios da morada, ao abrir a página; sem nenhum, um par à sorte
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const validos = LETRAS.map((l) => q.get(l)).filter((s): s is string => !!s && lista.some((c) => c.slug === s));
    if (validos.length) setLugares(validos.length >= 2 ? validos : [...validos, "", ""].slice(0, 2)); else baralhar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lista]);

  // A morada acompanha a escolha
  useEffect(() => {
    if (!lugares.some(Boolean)) return;
    const q = new URLSearchParams();
    lugares.filter(Boolean).forEach((s, k) => q.set(LETRAS[k], s));
    const nova = `${window.location.pathname}${q.toString() ? `?${q}` : ""}`;
    if (nova !== `${window.location.pathname}${window.location.search}`) window.history.replaceState(null, "", nova);
  }, [lugares]);

  const escolher = (k: number, slug: string) => setLugares((l) => l.map((s, j) => (j === k ? slug : s)));
  const tirar = (k: number) => setLugares((l) => { const n = l.filter((_, j) => j !== k); return n.length >= 2 ? n : [...n, ""]; });
  const juntar = () => setLugares((l) => (l.length < MAXIMO ? [...l, ""] : l));

  // Os escolhidos, pela ordem dos lugares, cada um com a sua cor (a do lugar)
  const escolhidos = useMemo(() => lugares
    .map((s, k) => ({ k, c: lista.find((x) => x.slug === s) }))
    .filter((x): x is { k: number; c: TerritorioOpcao } => !!x.c), [lugares, lista]);
  const repetido = new Set(escolhidos.map((x) => x.c.slug)).size < escolhidos.length;

  // Cada território pede-se uma vez só
  const pedidos = useRef(new Set<string>());
  useEffect(() => {
    for (const { c } of escolhidos) {
      if (pedidos.current.has(c.codigo)) continue;
      pedidos.current.add(c.codigo);
      fetch(`/dados/valores/${tipo}/${c.codigo}`)
        .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
        .then((j: { valores: Valores }) => setDados((d) => ({ ...d, [c.codigo]: j.valores })))
        .catch(() => setDados((d) => ({ ...d, [c.codigo]: "erro" })));
    }
  }, [escolhidos, tipo]);

  const opcoes: OpcaoPais[] = useMemo(() => lista.map((c) => ({ valor: c.slug, rotulo: c.nome, grupo: c.grupo })), [lista]);

  const valores = escolhidos.map((x) => dados[x.c.codigo]);
  const erro = valores.includes("erro");
  const prontos = escolhidos.length >= 2 && !repetido && valores.every((v) => v && v !== "erro");
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const vs = useMemo(() => (prontos ? valores : []) as Valores[], [prontos, dados, escolhidos]);

  const grupos = useMemo(() => {
    if (!prontos) return [];
    const g = new Map<string, { temaNome: string; itens: IndicadorComparar[] }>();
    for (const i of indicadores) {
      if (!vs.some((v) => v[i.id])) continue;
      const x = g.get(i.tema) ?? { temaNome: i.temaNome, itens: [] };
      x.itens.push(i);
      g.set(i.tema, x);
    }
    return [...g.entries()].map(([tema, x]) => ({ tema, ...x }));
  }, [prontos, indicadores, vs]);

  const comTodos = prontos ? indicadores.filter((i) => vs.every((v) => v[i.id])).length : 0;
  const nomes = escolhidos.map((x) => x.c.nome);
  // Em quantos indicadores, dos que têm valor para todos, é cada um o mais alto (os empates não contam)
  const altos = useMemo(() => { const n = vs.map(() => 0); if (prontos) for (const i of indicadores) { const l = vs.map((v) => v[i.id]?.[0]); if (l.some((x) => x === undefined)) continue; const m = Math.max(...(l as number[])); if (l.filter((x) => x === m).length === 1) n[l.indexOf(m)]++; } return n; }, [prontos, vs, indicadores]);

  const [tema, setTema] = useState<string | null>(null), grupo = grupos.find((g) => g.tema === tema) ?? grupos.find((g) => g.tema === "populacao") ?? grupos[0];

  return (
    <div className="comparar-concelhos">
      <div className="ff-palco" data-n={lugares.length}>
        {lugares.map((s, k) => { const c = lista.find((x) => x.slug === s); return (
          <div key={k} className="ff-lado" data-fundo={FUNDOS[k]}>
            <div className="ff-escolha">
              <EscolherPais opcoes={opcoes} valor={s} onEscolher={(v) => escolher(k, v)} rotulo={t.rotulos[k]} textos={caixa} classe="escolher-coluna" />
              {lugares.length > 2 && <button type="button" className="comparar-tirar" onClick={() => tirar(k)} aria-label={`${t.tirar}: ${t.rotulos[k].toLowerCase()}`} title={t.tirar}><svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg></button>}
            </div>
            <Contorno tipo={tipo} codigo={c?.codigo ?? null} />
            <div className="ff-nome">
              <h2>{tipo === "concelho" && c && <BrasaoLado codigo={c.codigo} />}<span>{c ? c.nome : "Escolha"}</span></h2>
              <p>{c ? c.grupo.includes(c.nome) ? " " : c.grupo : " "}</p>
              {prontos && <p className="ff-placar"><b><Rolo texto={String(altos[escolhidos.findIndex((x) => x.k === k)] ?? 0)} sempre /></b><span>vezes com o valor mais alto</span></p>}
            </div>
          </div>
        ); })}
      </div>
      <div className="ff-acoes" data-sem-imagem>
        <button type="button" onClick={baralhar}><svg width="19" height="19" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h3.5c5 0 6 12 11 12H21M3 18h3.5c1.8 0 3-1.5 4-3.4M13.5 9.2C14.5 7.3 15.7 6 17.5 6H21M18 3l3 3-3 3M18 15l3 3-3 3" /></svg>Baralhar</button>
        {lugares.length < MAXIMO && <button type="button" onClick={juntar}><svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>{t.juntar}</button>}
        {prontos && <p>{comTodos} indicadores {t.todos}, cada um com o valor mais recente do INE.</p>}
      </div>

      {repetido && <p className="comparar-aviso">{t.mesmo}</p>}
      {erro && <p className="comparar-aviso">Não foi possível carregar os valores. Tente novamente dentro de alguns minutos.</p>}

      {prontos && grupo && (
        <>
          <Frente indicadores={indicadores} vs={vs} lados={escolhidos.map(({ k, c }) => ({ k, nome: c.nome }))} />
          <Distancias indicadores={indicadores} vs={vs} lados={escolhidos.map(({ k, c }) => ({ k, nome: c.nome }))} />
          <section className="perfil ff-todos" aria-labelledby={`comparar-${tipo}-todos`}>
            <TituloSeccao id={`comparar-${tipo}-todos`} ler={<>Em cada linha, as barras têm a mesma escala: a mais comprida corresponde ao valor mais alto. A última coluna é o valor do país.</>}>Todos os indicadores</TituloSeccao>
            <div className="ff-temas" role="group" aria-label="Tema" data-sem-imagem>
              {grupos.map((g) => <button key={g.tema} type="button" aria-pressed={g.tema === grupo.tema} onClick={() => setTema(g.tema)}><IconeTema tema={g.tema} tamanho={26} />{g.temaNome}<span>{g.itens.length}</span></button>)}
            </div>
            <div key={grupo.tema} className="perfil-tema">
                <table className="perfil-tabela comparar-tabela" data-n={escolhidos.length}>
                  <thead>
                    <tr>
                      <th scope="col">Indicador</th>
                      {escolhidos.map(({ k, c }) => <th key={c.slug} scope="col" className="perfil-num" data-k={k}>{c.nome}</th>)}
                      <th scope="col" className="perfil-num">País</th>
                    </tr>
                  </thead>
                  <tbody>
                    {grupo.itens.map((i) => {
                      const linha = vs.map((v) => v[i.id]);
                      const comValor = linha.map((x, j) => ({ x, nome: nomes[j] })).filter((y) => y.x);
                      const periodos = [...new Set(comValor.map((y) => y.x![1]))];
                      // O valor do país do período mais recente entre os escolhidos
                      const recente = comValor.reduce<(typeof comValor)[number] | undefined>((m, y) => (!m || y.x![1] > m.x![1] ? y : m), undefined);
                      const total = recente?.x?.[4] ?? null;
                      // Barras só com todos os valores positivos (a escala começa no zero)
                      const todosPositivos = comValor.length >= 2 && comValor.every((y) => y.x![0] >= 0);
                      const max = todosPositivos ? Math.max(...comValor.map((y) => y.x![0])) : 0;
                      // Os valores na mesma escala (não "1 864 986" ao lado de "20,8 milhões")
                      const ref = comValor.length ? Math.max(...comValor.map((y) => Math.abs(y.x![0]))) : undefined;
                      return (
                        <tr key={i.id}>
                          <th scope="row">
                            <Link href={i.href}>{i.nome}</Link>
                            <span className="perfil-periodo">
                              {periodos.length === 0 ? "" : periodos.length === 1
                                ? maiuscula(periodoLongo(periodos[0], i.frequencia))
                                : comValor.map((y) => `${y.nome}: ${periodoLongo(y.x![1], i.frequencia)}`).join("; ")}
                              {comValor.some((y) => y.x![5]) ? ". Soma dos concelhos, calculada pelo Lusómetro" : ""}
                            </span>
                          </th>
                          {linha.map((x, j) => (
                            <td key={escolhidos[j].c.slug} className="perfil-num perfil-valor comparar-valor" data-rotulo={nomes[j]} data-k={escolhidos[j].k}>
                              {x ? <Numero valor={x[0]} i={i} referencia={ref} /> : <span className="perfil-sem">Sem valor</span>}
                              {max > 0 && x && <span className="comparar-barra" aria-hidden="true"><span style={{ width: `${(x[0] / max) * 100}%` }} /></span>}
                            </td>
                          ))}
                          <td className="perfil-num perfil-pais" data-rotulo={i.continente ? "Continente" : "País"}>
                            {total !== null ? <><Numero valor={total} i={i} />{i.continente && <span className="perfil-continente"> (continente)</span>}</> : <span className="perfil-sem">Sem valor</span>}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
