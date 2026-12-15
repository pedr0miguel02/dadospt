"use client";

/**
 * Dois a quatro territórios lado a lado (concelhos, distritos ou regiões NUTS III): o valor mais
 * recente de cada indicador do INE, por tema, com o valor do país. Os escolhidos ficam na morada
 * (?a=lisboa&b=porto&c=braga&d=faro), para se poder partilhar. Os valores de cada território vêm de
 * /dados/valores/<tipo>/<código>, gerados na compilação.
 */
import Link from "@/components/Ligacao";
import { useEffect, useMemo, useRef, useState } from "react";

import { partesDoValor } from "@/lib/formato";
import { periodoLongo } from "@/lib/periodos";
import type { Frequencia } from "@/lib/tipos";

import { EscolherPais, type OpcaoPais } from "./EscolherPais";
import { IconeTema } from "./IconeTema";
import { TituloSeccao } from "@/components/TituloSeccao";

export interface TerritorioOpcao { slug: string; nome: string; codigo: string; grupo: string }
export type TipoComparar = "concelho" | "distrito" | "regiao";
export interface IndicadorComparar {
  id: string; nome: string; href: string; tema: string; temaNome: string;
  unidade: string; casas: number; frequencia: Frequencia; continente: boolean;
}
type Valores = Record<string, [number, string, number, number, number | null, 0 | 1]>;

/** Até quantos se comparam, e as letras com que ficam na morada. */
const MAXIMO = 4;
const LETRAS = ["a", "b", "c", "d"] as const;

const TEXTOS: Record<TipoComparar, {
  rotulos: string[]; placeholder: string; abrir: string; fechar: string; vazio: string;
  escolha: string; mesmo: string; todos: string; juntar: string; tirar: string;
}> = {
  concelho: {
    rotulos: ["Primeiro concelho", "Segundo concelho", "Terceiro concelho", "Quarto concelho"], placeholder: "Escreva ou escolha um concelho",
    abrir: "Abrir a lista de concelhos", fechar: "Fechar a lista de concelhos", vazio: "Nenhum concelho com esse nome.",
    escolha: "Escolha pelo menos dois concelhos, até quatro, para ver os indicadores lado a lado.", mesmo: "Escolheu o mesmo concelho mais de uma vez.",
    todos: "com valores para todos os concelhos escolhidos", juntar: "Juntar outro concelho", tirar: "Tirar este concelho",
  },
  distrito: {
    rotulos: ["Primeiro distrito", "Segundo distrito", "Terceiro distrito", "Quarto distrito"], placeholder: "Escreva ou escolha um distrito",
    abrir: "Abrir a lista de distritos", fechar: "Fechar a lista de distritos", vazio: "Nenhum distrito com esse nome.",
    escolha: "Escolha pelo menos dois distritos (ou regiões autónomas), até quatro, para ver os indicadores lado a lado.", mesmo: "Escolheu o mesmo distrito mais de uma vez.",
    todos: "com valores para todos os territórios escolhidos", juntar: "Juntar outro distrito", tirar: "Tirar este distrito",
  },
  regiao: {
    rotulos: ["Primeira região", "Segunda região", "Terceira região", "Quarta região"], placeholder: "Escreva ou escolha uma região",
    abrir: "Abrir a lista de regiões", fechar: "Fechar a lista de regiões", vazio: "Nenhuma região com esse nome.",
    escolha: "Escolha pelo menos duas regiões, até quatro, para ver os indicadores lado a lado.", mesmo: "Escolheu a mesma região mais de uma vez.",
    todos: "com valores para todas as regiões escolhidas", juntar: "Juntar outra região", tirar: "Tirar esta região",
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

  // Os territórios da morada, ao abrir a página
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const validos = LETRAS.map((l) => q.get(l)).filter((s): s is string => !!s && lista.some((c) => c.slug === s));
    setLugares(validos.length >= 2 ? validos : [...validos, "", ""].slice(0, 2));
  }, [lista]);

  // A morada acompanha a escolha
  useEffect(() => {
    const q = new URLSearchParams();
    lugares.filter(Boolean).forEach((s, k) => q.set(LETRAS[k], s));
    const nova = `${window.location.pathname}${q.toString() ? `?${q}` : ""}`;
    if (nova !== `${window.location.pathname}${window.location.search}`) window.history.replaceState(null, "", nova);
  }, [lugares]);

  const escolher = (k: number, slug: string) => setLugares((l) => l.map((s, j) => (j === k ? slug : s)));
  const tirar = (k: number) => setLugares((l) => { const n = l.filter((_, j) => j !== k); return n.length >= 2 ? n : [...n, ""]; });
  const juntar = () => setLugares((l) => (l.length < MAXIMO ? [...l, ""] : l));
  const trocar = () => setLugares((l) => [l[1], l[0]]);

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

  return (
    <div className="comparar-concelhos">
      <div className="comparar-escolha" data-n={lugares.length}>
        {lugares.map((s, k) => (
          <div key={k} className="comparar-lado" data-k={k}>
            <EscolherPais opcoes={opcoes} valor={s} onEscolher={(v) => escolher(k, v)} rotulo={t.rotulos[k]} textos={caixa} classe="escolher-coluna" />
            {lugares.length > 2 && (
              <button type="button" className="comparar-tirar" onClick={() => tirar(k)} aria-label={`${t.tirar}: ${t.rotulos[k].toLowerCase()}`} title={t.tirar}>
                <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
              </button>
            )}
          </div>
        ))}
        <div className="comparar-acoes">
          {lugares.length === 2 && (
            <button type="button" className="comparar-trocar" onClick={trocar} disabled={!lugares[0] && !lugares[1]} aria-label="Trocar a ordem dos dois" title="Trocar a ordem dos dois">
              <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 8h15" /><path d="M15 4l4 4-4 4" /><path d="M20 16H5" /><path d="M9 12l-4 4 4 4" />
              </svg>
            </button>
          )}
          {lugares.length < MAXIMO && (
            <button type="button" className="comparar-juntar" onClick={juntar}>
              <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>
              {t.juntar}
            </button>
          )}
        </div>
      </div>

      {escolhidos.length < 2 && <p className="comparar-aviso">{t.escolha}</p>}
      {repetido && <p className="comparar-aviso">{t.mesmo}</p>}
      {erro && <p className="comparar-aviso">Não foi possível carregar os valores. Tente outra vez daqui a pouco.</p>}
      {escolhidos.length >= 2 && !repetido && !prontos && !erro && <p className="comparar-aviso">A carregar os valores…</p>}

      {prontos && (
        <>
          <p className="comparar-resumo">
            {comTodos} indicadores do INE {t.todos}, cada um com o valor mais recente publicado.
            As barras comparam os valores, com a mesma escala em cada linha.
          </p>
          <ul className="comparar-legenda" aria-label="Os escolhidos">
            {escolhidos.map(({ k, c }) => <li key={c.slug} data-k={k}><i aria-hidden="true" />{c.nome}{!c.grupo.includes(c.nome) && <span>{c.grupo}</span>}</li>)}
          </ul>
          <div className="perfil">
            {grupos.map((g) => (
              <section key={g.tema} className="perfil-tema" aria-labelledby={`comparar-${tipo}-${g.tema}`}>
                <TituloSeccao base="" id={`comparar-${tipo}-${g.tema}`}><IconeTema tema={g.tema} tamanho={22} classe="perfil-icone" />{g.temaNome}</TituloSeccao>
                <table className="perfil-tabela comparar-tabela" data-n={escolhidos.length}>
                  <thead>
                    <tr>
                      <th scope="col">Indicador</th>
                      {escolhidos.map(({ k, c }) => <th key={c.slug} scope="col" className="perfil-num" data-k={k}>{c.nome}</th>)}
                      <th scope="col" className="perfil-num">País</th>
                    </tr>
                  </thead>
                  <tbody>
                    {g.itens.map((i) => {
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
              </section>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
