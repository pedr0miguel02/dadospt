"use client";

/**
 * Dois territórios lado a lado (concelhos, distritos ou regiões NUTS III): o valor mais recente de
 * cada indicador do INE, por tema, com o valor do país. Os escolhidos ficam na morada
 * (?a=lisboa&b=porto), para se poder partilhar. Os valores de cada território vêm de
 * /dados/valores/<tipo>/<código>, gerados na compilação.
 */
import Link from "@/components/Ligacao";
import { useEffect, useMemo, useState } from "react";

import { partesDoValor } from "@/lib/formato";
import { periodoLongo } from "@/lib/periodos";
import type { Frequencia } from "@/lib/tipos";

import { EscolherPais, type OpcaoPais } from "./EscolherPais";
import { IconeTema } from "./IconeTema";

export interface TerritorioOpcao { slug: string; nome: string; codigo: string; grupo: string }
export type TipoComparar = "concelho" | "distrito" | "regiao";
export interface IndicadorComparar {
  id: string; nome: string; href: string; tema: string; temaNome: string;
  unidade: string; casas: number; frequencia: Frequencia; continente: boolean;
}
type Valores = Record<string, [number, string, number, number, number | null, 0 | 1]>;

const TEXTOS: Record<TipoComparar, {
  rotulos: [string, string]; placeholder: string; abrir: string; fechar: string; vazio: string;
  escolha: string; mesmo: string; ambos: string;
}> = {
  concelho: {
    rotulos: ["Primeiro concelho", "Segundo concelho"], placeholder: "Escreva ou escolha um concelho",
    abrir: "Abrir a lista de concelhos", fechar: "Fechar a lista de concelhos", vazio: "Nenhum concelho com esse nome.",
    escolha: "Escolha os dois concelhos para ver os indicadores lado a lado.", mesmo: "Escolheu o mesmo concelho duas vezes.",
    ambos: "com valores para os dois concelhos",
  },
  distrito: {
    rotulos: ["Primeiro distrito", "Segundo distrito"], placeholder: "Escreva ou escolha um distrito",
    abrir: "Abrir a lista de distritos", fechar: "Fechar a lista de distritos", vazio: "Nenhum distrito com esse nome.",
    escolha: "Escolha os dois distritos (ou regiões autónomas) para ver os indicadores lado a lado.", mesmo: "Escolheu o mesmo distrito duas vezes.",
    ambos: "com valores para os dois territórios",
  },
  regiao: {
    rotulos: ["Primeira região", "Segunda região"], placeholder: "Escreva ou escolha uma região",
    abrir: "Abrir a lista de regiões", fechar: "Fechar a lista de regiões", vazio: "Nenhuma região com esse nome.",
    escolha: "Escolha as duas regiões para ver os indicadores lado a lado.", mesmo: "Escolheu a mesma região duas vezes.",
    ambos: "com valores para as duas regiões",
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
  const [a, setA] = useState("");
  const [b, setB] = useState("");
  const [dados, setDados] = useState<Record<string, Valores | "erro">>({});

  // Os concelhos da morada, ao abrir a página
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const valido = (s: string | null) => (s && lista.some((c) => c.slug === s) ? s : "");
    setA(valido(q.get("a")));
    setB(valido(q.get("b")));
  }, [lista]);

  // A morada acompanha a escolha
  useEffect(() => {
    const q = new URLSearchParams();
    if (a) q.set("a", a);
    if (b) q.set("b", b);
    const nova = `${window.location.pathname}${q.toString() ? `?${q}` : ""}`;
    if (nova !== `${window.location.pathname}${window.location.search}`) window.history.replaceState(null, "", nova);
  }, [a, b]);

  const ca = lista.find((c) => c.slug === a);
  const cb = lista.find((c) => c.slug === b);

  useEffect(() => {
    for (const c of [ca, cb]) {
      if (!c || dados[c.codigo]) continue;
      fetch(`/dados/valores/${tipo}/${c.codigo}`)
        .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
        .then((j: { valores: Valores }) => setDados((d) => ({ ...d, [c.codigo]: j.valores })))
        .catch(() => setDados((d) => ({ ...d, [c.codigo]: "erro" })));
    }
  }, [ca, cb, dados, tipo]);

  const opcoes: OpcaoPais[] = useMemo(() => lista.map((c) => ({ valor: c.slug, rotulo: c.nome, grupo: c.grupo })), [lista]);

  const va = ca ? dados[ca.codigo] : undefined;
  const vb = cb ? dados[cb.codigo] : undefined;
  const prontos = ca && cb && va && vb && va !== "erro" && vb !== "erro";

  const grupos = useMemo(() => {
    if (!prontos) return [];
    const g = new Map<string, { temaNome: string; itens: IndicadorComparar[] }>();
    for (const i of indicadores) {
      if (!va[i.id] && !vb[i.id]) continue;
      const x = g.get(i.tema) ?? { temaNome: i.temaNome, itens: [] };
      x.itens.push(i);
      g.set(i.tema, x);
    }
    return [...g.entries()].map(([tema, x]) => ({ tema, ...x }));
  }, [prontos, indicadores, va, vb]);

  const ambos = prontos ? indicadores.filter((i) => va[i.id] && vb[i.id]).length : 0;

  return (
    <div className="comparar-concelhos">
      <div className="comparar-escolha">
        <div className="comparar-lado comparar-lado-a">
          <EscolherPais opcoes={opcoes} valor={a} onEscolher={setA} rotulo={t.rotulos[0]} textos={caixa} classe="escolher-coluna" />
        </div>
        <button
          type="button"
          className="comparar-trocar"
          onClick={() => { setA(b); setB(a); }}
          disabled={!a && !b}
          aria-label="Trocar a ordem dos dois"
          title="Trocar a ordem dos dois"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 8h15" /><path d="M15 4l4 4-4 4" /><path d="M20 16H5" /><path d="M9 12l-4 4 4 4" />
          </svg>
        </button>
        <div className="comparar-lado comparar-lado-b">
          <EscolherPais opcoes={opcoes} valor={b} onEscolher={setB} rotulo={t.rotulos[1]} textos={caixa} classe="escolher-coluna" />
        </div>
      </div>

      {(!ca || !cb) && <p className="comparar-aviso">{t.escolha}</p>}
      {ca && cb && a === b && <p className="comparar-aviso">{t.mesmo}</p>}
      {(va === "erro" || vb === "erro") && <p className="comparar-aviso">Não foi possível carregar os valores. Tente outra vez daqui a pouco.</p>}
      {ca && cb && !prontos && va !== "erro" && vb !== "erro" && <p className="comparar-aviso">A carregar os valores…</p>}

      {prontos && ca && cb && (
        <>
          <p className="comparar-resumo">
            {ambos} indicadores do INE {t.ambos}, cada um com o valor mais recente publicado.
            As barras comparam os dois valores, com a mesma escala em cada linha.
          </p>
          <div className="perfil">
            {grupos.map((g) => (
              <section key={g.tema} className="perfil-tema" aria-labelledby={`comparar-${tipo}-${g.tema}`}>
                <h2 id={`comparar-${tipo}-${g.tema}`}><IconeTema tema={g.tema} tamanho={22} classe="perfil-icone" />{g.temaNome}</h2>
                <table className="perfil-tabela comparar-tabela">
                  <thead>
                    <tr>
                      <th scope="col">Indicador</th>
                      <th scope="col" className="perfil-num">{ca.nome}</th>
                      <th scope="col" className="perfil-num">{cb.nome}</th>
                      <th scope="col" className="perfil-num">País</th>
                    </tr>
                  </thead>
                  <tbody>
                    {g.itens.map((i) => {
                      const x = va[i.id];
                      const y = vb[i.id];
                      const periodos = [x?.[1], y?.[1]].filter(Boolean) as string[];
                      const mesmo = periodos.length === 2 && periodos[0] === periodos[1];
                      const total = (mesmo || !y ? x?.[4] : y?.[4]) ?? null;
                      // Barras só com os dois valores positivos (a escala começa no zero)
                      const max = x && y && x[0] >= 0 && y[0] >= 0 ? Math.max(x[0], y[0]) : 0;
                      // Os dois valores na mesma escala (não "1 864 986" ao lado de "20,8 milhões")
                      const ref = x && y ? Math.max(Math.abs(x[0]), Math.abs(y[0])) : undefined;
                      return (
                        <tr key={i.id}>
                          <th scope="row">
                            <Link href={i.href}>{i.nome}</Link>
                            <span className="perfil-periodo">
                              {periodos.length === 0 ? "" : mesmo || periodos.length === 1
                                ? maiuscula(periodoLongo(periodos[0], i.frequencia))
                                : `${ca.nome}: ${periodoLongo(x![1], i.frequencia)}; ${cb.nome}: ${periodoLongo(y![1], i.frequencia)}`}
                              {(x?.[5] || y?.[5]) ? ". Soma dos concelhos, calculada pelo Lusómetro" : ""}
                            </span>
                          </th>
                          <td className="perfil-num perfil-valor comparar-valor" data-rotulo={ca.nome}>
                            {x ? <Numero valor={x[0]} i={i} referencia={ref} /> : <span className="perfil-sem">Sem valor</span>}
                            {max > 0 && <span className="comparar-barra comparar-barra-a" aria-hidden="true"><span style={{ width: `${(x![0] / max) * 100}%` }} /></span>}
                          </td>
                          <td className="perfil-num perfil-valor comparar-valor" data-rotulo={cb.nome}>
                            {y ? <Numero valor={y[0]} i={i} referencia={ref} /> : <span className="perfil-sem">Sem valor</span>}
                            {max > 0 && <span className="comparar-barra comparar-barra-b" aria-hidden="true"><span style={{ width: `${(y![0] / max) * 100}%` }} /></span>}
                          </td>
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
