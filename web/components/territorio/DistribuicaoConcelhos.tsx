"use client";

/**
 * Os concelhos de um indicador, todos de uma vez: um histograma (quantos há em cada intervalo, com as cores do mapa), as caixas de cada
 * distrito e os violinos de cada região. O concelho escolhido no mapa fica assinalado nas três vistas.
 */
import { useMemo, useState } from "react";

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

export function DistribuicaoConcelhos({ linhas, formatar, unidade, total, quando, escolhido, aoEscolher, classe }: {
  linhas: { codigo: string; nome: string; valor: number }[];
  formatar: (v: number) => string;
  unidade: string;
  total: { nome: string; valor: number } | null;
  quando: string;
  escolhido: string | null;
  aoEscolher: (codigo: string) => void;
  /** A classe de cor do mapa em que cai um valor. */
  classe: (v: number) => number;
}) {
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
    <section className="dco" aria-labelledby="distribuicao">
      <div className="dco-topo">
        <TituloSeccao id="distribuicao">
          {vista === "histograma" ? <>Metade dos concelhos fica entre {formatar(c.q1)} e {com(c.q3)}</> : vista === "caixas" ? <>Onde os concelhos mais diferem entre si: {maior?.nome}</> : <>A forma de cada região</>}
          <Info sobre="este gráfico"><Ler>Cada coluna é um intervalo de valores, do mais baixo, à esquerda, ao mais alto, à direita. A altura é o número de concelhos dentro desse intervalo. As linhas de pé marcam o concelho do meio e o valor do país. Nas outras vistas, cada distrito ou região tem a sua caixa ou o seu violino: mais largo onde há mais concelhos.</Ler>{vista === "histograma" ? `Cada coluna é um intervalo de valores e a altura é o número de concelhos lá dentro, ${quando}. As cores são as do mapa. ${pais ? "As agulhas marcam o concelho do meio (metade tem mais, metade tem menos) e o valor nacional, que conta com o tamanho de cada concelho e por isso não é o mesmo." : "A agulha marca o concelho do meio: metade tem mais, metade tem menos."}`
              : vista === "caixas" ? `Uma linha por distrito e região autónoma. A caixa tem a metade dos concelhos que fica ao centro; os riscos vão até aos últimos valores normais; os pontos são concelhos muito acima ou muito abaixo dos outros do mesmo distrito. Uma caixa larga quer dizer que os concelhos são muito diferentes entre si.`
                : `Uma linha por região (NUTS II). A forma é mais larga onde há mais concelhos com esse valor: duas barrigas são dois grupos de concelhos, uma cauda comprida são poucos concelhos muito afastados.`}
          </Info>
        </TituloSeccao>
        <div data-sem-imagem><Seletor legenda="Ver" valor={vista} onMudar={(v) => setVista(v as Vista)} opcoes={[{ valor: "histograma", rotulo: "Histograma" }, { valor: "caixas", rotulo: "Caixas, por distrito", curto: "Caixas" }, { valor: "violinos", rotulo: "Violinos, por região", curto: "Violinos" }]} /></div>
      </div>
      {vista === "histograma" ? (
        <Histograma itens={itens} formatar={formatar} comUnidade={com} nomeItens="concelhos" umItem="concelho" rotulo={`Quantos concelhos há em cada intervalo, ${quando}`} referencia={pais ? { nome: pais.nome, v: pais.valor } : null} destaque={escolhido} aoEscolher={aoEscolher} cor={(m) => `var(--mapa-${classe(m) + 1})`} />
      ) : (
        <Distribuicao key={vista} grupos={grupos} vista={vista} formatar={formatar} comUnidade={com} itens="concelhos" umItem="concelho" rotulo={`Os concelhos de cada ${vista === "caixas" ? "distrito" : "região"}, ${quando}`} destaque={escolhido} aoEscolher={aoEscolher} />
      )}
    </section>
  );
}
