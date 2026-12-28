"use client";

/**
 * Os concelhos de um indicador, todos de uma vez: um histograma (quantos há em cada intervalo, com as cores do mapa), as caixas de cada
 * distrito e os violinos de cada região. O concelho escolhido no mapa fica assinalado nas três vistas.
 */
import { useId, useMemo, useState } from "react";

import { Distribuicao } from "@/components/graficos/Distribuicao";
import { Histograma } from "@/components/graficos/Histograma";
import { Info, Ler } from "@/components/Info";
import { Seletor } from "@/components/Seletor";
import { TituloSeccao } from "@/components/TituloSeccao";
import { caixa, type Grupo, type Item } from "@/lib/distribuicao";
import NUTS3 from "@/lib/nuts3Concelhos.json";
import { DISTRITOS, distritoDoConcelho } from "@/lib/distritos";

const REGIOES: Record<string, string> = { "11": "Norte", "19": "Centro", "1D": "Oeste e Vale do Tejo", "1A": "Grande Lisboa", "1B": "Península de Setúbal", "1C": "Alentejo", "15": "Algarve", "20": "Açores", "30": "Madeira" };
const curto = (n: string) => n.replace("Região Autónoma dos ", "").replace("Região Autónoma da ", "");
const DE = NUTS3.concelhos as Record<string, string>;
type Vista = "histograma" | "caixas" | "violinos";

export function DistribuicaoConcelhos({ linhas, formatar, unidade, total, quando, escolhido, aoEscolher, classe, id: pedido }: {
  linhas: { codigo: string; nome: string; valor: number }[];
  formatar: (v: number) => string;
  unidade: string;
  total: { nome: string; valor: number } | null;
  quando: string;
  escolhido: string | null;
  aoEscolher: (codigo: string) => void;
  /** A classe de cor do mapa em que cai um valor. */
  classe: (v: number) => number;
  /** O id do título; sem ele, é dado um diferente a cada gráfico da página. */
  id?: string;
}) {
  const automatico = useId();
  const id = pedido ?? `distribuicao-${automatico}`;
  const [vista, setVista] = useState<Vista>("histograma");
  // «284,5 euros por mês» e «12 %», mas a unidade que já é uma frase longa fica só nos títulos
  const u = unidade.length <= 22 ? unidade.replace(/^euros por m²$/, "€/m²").replace(/^euros$/, "€") : "", com = (v: number) => (u ? `${formatar(v)}\u00a0${u}` : formatar(v));
  const itens = useMemo((): Item[] => linhas.map((l) => ({ id: l.codigo, nome: l.nome, v: l.valor })), [linhas]);
  const grupos = useMemo((): Grupo[] => {
    const m = new Map<string, Item[]>();
    for (const i of itens) { const g = vista === "violinos" ? (DE[i.id] ?? "").slice(0, 2) : distritoDoConcelho(i.id); if (g) m.set(g, [...(m.get(g) ?? []), i]); }
    const med = (g: Grupo) => caixa(g.itens)!.med;
    return [...m].map(([id, l]) => ({ id, nome: vista === "violinos" ? REGIOES[id] ?? id : curto(DISTRITOS.find((d) => d.codigo === id)?.nome ?? id), itens: l })).sort((a, b) => med(b) - med(a));
  }, [itens, vista]);
  const c = useMemo(() => caixa(itens), [itens]);
  if (!c || c.min === c.max) return null;
  // O valor do país só se compara com o dos concelhos quando é uma média ou uma taxa; quando é uma soma, fica de fora
  const pais = total && total.valor > c.min && total.valor < c.max ? total : null;
  const maior = [...grupos].filter((g) => g.itens.length >= 5).map((g) => { const q = caixa(g.itens)!; return { nome: g.nome, d: q.q3 - q.q1 }; }).sort((a, b) => b.d - a.d)[0];
  return (
    <section className="dco" aria-labelledby={id}>
      <div className="dco-topo">
        <TituloSeccao id={id}>
          {vista === "histograma" ? <>Metade dos concelhos fica entre {formatar(c.q1)} e {com(c.q3)}</> : vista === "caixas" ? <>Maior diferença entre concelhos: {maior?.nome}</> : <>Distribuição dos concelhos</>}
          <Info sobre="este gráfico"><Ler>Cada coluna é um intervalo de valores, do mais baixo, à esquerda, ao mais alto, à direita. A altura é o número de concelhos dentro desse intervalo. As linhas verticais marcam a mediana dos concelhos e o valor do país. Nas outras vistas, cada distrito ou região tem o seu gráfico, mais largo onde há mais concelhos.</Ler>{vista === "histograma" ? `Cada coluna é um intervalo de valores e a altura é o número de concelhos nesse intervalo, ${quando}. As cores são as do mapa. ${pais ? "As linhas marcam a mediana (metade dos concelhos tem um valor superior e metade inferior) e o valor nacional, que depende da dimensão de cada concelho e por isso é diferente." : "A agulha marca o concelho do meio: metade tem mais, metade tem menos."}`
              : vista === "caixas" ? `Uma linha por distrito e região autónoma. A caixa contém a metade central dos concelhos; as linhas vão até aos valores mais afastados dentro do habitual; os pontos são concelhos com valores muito diferentes dos restantes do mesmo distrito. Uma caixa larga indica grandes diferenças entre concelhos.`
                : `Uma linha por região (NUTS II). A forma é mais larga onde há mais concelhos com esse valor. Uma extremidade comprida indica poucos concelhos com valores muito afastados.`}
          </Info>
        </TituloSeccao>
        <div data-sem-imagem><Seletor legenda="Ver" valor={vista} onMudar={(v) => setVista(v as Vista)} opcoes={[{ valor: "histograma", rotulo: "Histograma" }, { valor: "caixas", rotulo: "Caixas, por distrito", curto: "Caixas" }, { valor: "violinos", rotulo: "Violinos, por região", curto: "Violinos" }]} /></div>
      </div>
      {vista === "histograma" ? (
        <Histograma itens={itens} formatar={formatar} comUnidade={com} nomeItens="concelhos" umItem="concelho" rotulo={`Número de concelhos em cada intervalo, ${quando}`} referencia={pais ? { nome: pais.nome, v: pais.valor } : null} destaque={escolhido} aoEscolher={aoEscolher} cor={(m) => `var(--mapa-${classe(m) + 1})`} />
      ) : (
        <Distribuicao key={vista} grupos={grupos} vista={vista} formatar={formatar} comUnidade={com} itens="concelhos" umItem="concelho" rotulo={`Os concelhos de cada ${vista === "caixas" ? "distrito" : "região"}, ${quando}`} destaque={escolhido} aoEscolher={aoEscolher} />
      )}
    </section>
  );
}
