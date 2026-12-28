import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Analise } from "@/components/Analise";
import { CabecaTema } from "@/components/CabecaTema";
import { Despesa, Estante, Jornais, Mapa, Museus, Plateia } from "@/components/cultura/Cultura";
import Link from "@/components/Ligacao";
import { Pagina } from "@/components/Pagina";
import { TituloSeccao } from "@/components/TituloSeccao";
import { cartaoCultura } from "@/lib/cartoes/novas";
import type { DadosCultura } from "@/lib/cultura";
import { lerDados, populacao } from "@/lib/estradasDados";
import { euros } from "@/lib/euros";
import { n0, p } from "@/lib/greves";
import { dataLonga } from "@/lib/periodos";
import { concelhos } from "@/lib/territorio";

import "./cultura.css";

export const metadata: Metadata = {
  title: "Museus, espetáculos e livros em Portugal",
  description: "Visitantes de museus, espectadores e preço dos bilhetes de espetáculos, livros editados, jornais vendidos em papel e despesa das câmaras municipais em cultura.",
  alternates: { canonical: "/cultura" },
};

export default async function PaginaCultura() {
  const d = lerDados<DadosCultura>("temas/cultura.json");
  if (!d) notFound();
  const F = "INE", nomes = Object.fromEntries((await concelhos()).map((c) => [c.codigo, c.nome])), P = populacao(), aP = Object.keys(P.v).filter((a) => Number(a) <= d.ano).at(-1)!, pop = P.v[aP], T = Object.values(pop).reduce((a, b) => a + b, 0), m = d.museus, u = m.anos.length - 1, E = d.espetaculos, k = E.anos.length - 1, musica = E.modalidades.find((x) => x.id === "3")!, z = d.zoo, j = z.anos.length - 1, desp = Object.entries(d.concelhos).filter(([c, v]) => v[5] !== null && nomes[c]).sort((a, b) => b[1][5]! - a[1][5]!), cla = Object.entries(d.concelhos).filter(([c]) => nomes[c]).sort((a, b) => (b[1][8] ?? 0) - (a[1][8] ?? 0)), t = E.total, um = (v: number) => (v / 1e6).toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: 1, maximumFractionDigits: 1 }), preco = (i: number) => (t.receitas[i]! / t.bilhetes[i]!).toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const frases = [
    { destaque: `${preco(k)} €`, texto: `Preço médio de um bilhete de espetáculo em **${E.anos[k]}**. Em ${E.anos[0]} era de ${preco(0)} €.` },
    { destaque: p((musica.espectadores[k]! / t.espectadores[k]!) * 100), texto: `Espectadores de ${E.anos[k]} que foram a **concertos e outros espetáculos de música**. O teatro teve ${p((E.modalidades.find((x) => x.id === "1")!.espectadores[k]! / t.espectadores[k]!) * 100)}.` },
    { destaque: p((m.estrangeiros[u]! / m.visitantes[u]!) * 100), texto: `Visitantes **estrangeiros** nos museus em ${m.anos[u]}. Em ${m.anos[0]} eram ${p((m.estrangeiros[0]! / m.visitantes[0]!) * 100)}.` },
    { destaque: euros(d.pais.despesaHab), texto: `Despesa das câmaras em cultura por habitante. A mais alta foi a de **${nomes[desp[0][0]]}** (${euros(Math.round(desp[0][1][5]!))}) e a mais baixa a de **${nomes[desp.at(-1)![0]]}** (${euros(Math.round(desp.at(-1)![1][5]!))}).` },
    { destaque: n0(d.pais.classificados), texto: `Bens imóveis **classificados** no país, dos quais ${n0(d.pais.monumentos)} são monumentos nacionais. O concelho com mais é **${nomes[cla[0][0]]}** (${n0(cla[0][1][8]!)}).` },
    { destaque: `${um(z.zoologicos[j]! + z.botanicos[j]! + z.aquarios[j]!)} milhões`, texto: `Visitantes de jardins zoológicos (${um(z.zoologicos[j]!)} milhões), jardins botânicos (${um(z.botanicos[j]!)} milhões) e aquários (${um(z.aquarios[j]!)} milhões) em ${z.anos[j]}.` },
  ];
  return (
    <Pagina>
      <div className="pagina-ctr">
        <CabecaTema area={["/temas/cultura-e-desporto", "Cultura e desporto"]} icone="cultura" titulo="Museus, espetáculos e livros" resumo={<>Público dos espetáculos e dos museus, livros editados e despesa das câmaras em cultura, até {d.ano}. As salas de cinema têm uma página própria: <Link href="/cinema">Cinema</Link>.</>} cartao={cartaoCultura(d)} />
        <Plateia d={E} fonte={F} />
        <Museus m={m} fonte={F} />
        <Estante l={d.livros} fonte={F} />
        <Jornais j={d.jornais} habitantes={T} fonte={F} />
        <Mapa d={d} pop={pop} nomes={nomes} fonte={F} />
        <Despesa d={d.despesa} fonte={F} />
        <section className="pgn-seccao" aria-labelledby="ctr-frases"><TituloSeccao id="ctr-frases" fonte={F}>Principais resultados</TituloSeccao><Analise itens={frases} /></section>
        <p className="parlamento-nota nota-fim">Fontes: INE, <a href="https://www.ine.pt/xportal/xmain?xpid=INE&xpgid=ine_indicadores&indOcorrCod=0007578&contexto=bd&selTab=tab2">Inquérito aos espetáculos ao vivo</a>, <a href="https://www.ine.pt/xportal/xmain?xpid=INE&xpgid=ine_indicadores&indOcorrCod=0007519&contexto=bd&selTab=tab2">Inquérito aos museus</a>, <a href="https://www.ine.pt/xportal/xmain?xpid=INE&xpgid=ine_indicadores&indOcorrCod=0003768&contexto=bd&selTab=tab2">Inquérito às publicações periódicas</a> e <a href="https://www.ine.pt/xportal/xmain?xpid=INE&xpgid=ine_indicadores&indOcorrCod=0013555&contexto=bd&selTab=tab2">Inquérito ao financiamento das atividades culturais pelas câmaras municipais</a>; Biblioteca Nacional de Portugal, <a href="https://www.ine.pt/xportal/xmain?xpid=INE&xpgid=ine_indicadores&indOcorrCod=0011773&contexto=bd&selTab=tab2">livros com depósito legal</a>. Lidos a {dataLonga(d.atualizado.slice(0, 10))}.</p>
      </div>
    </Pagina>
  );
}
