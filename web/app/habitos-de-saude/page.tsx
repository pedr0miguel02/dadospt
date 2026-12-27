import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Analise } from "@/components/Analise";
import { CabecaTema } from "@/components/CabecaTema";
import { Cigarros, Comparar, Pessoas } from "@/components/habitos/Habitos";
import { Pagina } from "@/components/Pagina";
import { TituloSeccao } from "@/components/TituloSeccao";
import { cartaoHabitos } from "@/lib/cartoes/novas";
import { lerDados } from "@/lib/estradasDados";
import { chaveDe, type DadosHabitos, type Escola, f1, HABITOS, type Sexo } from "@/lib/habitos";
import { dataLonga } from "@/lib/periodos";

import "./habitos.css";

export const metadata: Metadata = {
  title: "Hábitos de saúde: tabaco, álcool, peso, alimentação e exercício",
  description: "Percentagem da população que fuma, bebe álcool, tem excesso de peso, come fruta e legumes e faz exercício físico, por sexo, idade e escolaridade, do Inquérito Nacional de Saúde.",
  alternates: { canonical: "/habitos-de-saude" },
};

export default function PaginaHabitos() {
  const d = lerDados<DadosHabitos>("temas/habitos-saude.json");
  if (!d) notFound();
  const F = "INE, Inquérito Nacional de Saúde", v = (id: string, s: Sexo = "T", e: Escola = "T", ano?: number) => { const h = d.habitos.find((x) => x.id === id)!, k = ano ? h.anos.indexOf(ano) : h.anos.length - 1; return chaveDe(h, HABITOS.find((x) => x.id === id)!, s, e, k)!; }, um = (id: string, r: number, s: Sexo = "T", e: Escola = "T") => d.habitos.find((x) => x.id === id)!.v[s][e].at(-1)![r]!;
  const frases = [
    { destaque: f1(v("tabaco")), texto: `Pessoas com 15 ou mais anos que **fumam**, todos os dias ou às vezes. Nos homens são ${f1(v("tabaco", "1"))} e nas mulheres ${f1(v("tabaco", "2"))}.` },
    { destaque: f1(v("alcool")), texto: `Pessoas que bebem **álcool todos os dias**. Em 2014 eram ${f1(v("alcool", "T", "T", 2014))}. Nos homens são ${f1(v("alcool", "1"))} e nas mulheres ${f1(v("alcool", "2"))}.` },
    { destaque: f1(v("peso")), texto: `Adultos com **excesso de peso ou obesidade**. A obesidade atinge ${f1(um("peso", 4))}: ${f1(um("peso", 4, "T", "2"))} das pessoas com o ensino básico e ${f1(um("peso", 4, "T", "4"))} das que têm o ensino superior.` },
    { destaque: f1(um("exercicio", 0)), texto: `Pessoas que **não fazem exercício físico** em nenhum dia de uma semana normal.` },
    { destaque: f1(v("fruta")), texto: `Pessoas que comem **fruta todos os dias**. Legumes ou saladas, sem contar a sopa, são ${f1(v("legumes"))}.` },
    { destaque: f1(v("sentado")), texto: `Pessoas que passam **8 ou mais horas por dia sentadas**. Entre as que têm o ensino superior são ${f1(v("sentado", "T", "4"))}.` },
  ];
  return (
    <Pagina>
      <div className="pagina-hab">
        <CabecaTema area={["/temas/saude", "Saúde"]} icone="habitos-de-saude" titulo="Hábitos de saúde" resumo={`O que a população come, bebe e fuma, quanto se mexe e que peso tem, segundo o Inquérito Nacional de Saúde de ${d.ano}.`} cartao={cartaoHabitos(d)} />
        <Pessoas d={d} fonte={F} />
        <Comparar d={d} fonte={F} />
        <Cigarros d={d} fonte={F} />
        <section className="pgn-seccao" aria-labelledby="hab-frases"><TituloSeccao id="hab-frases" fonte={F}>Principais resultados</TituloSeccao><Analise itens={frases} /></section>
        <p className="parlamento-nota nota-fim">Fonte: INE, <a href="https://www.ine.pt/xportal/xmain?xpid=INE&xpgid=ine_indicadores&indOcorrCod=0008915&contexto=bd&selTab=tab2">Inquérito Nacional de Saúde</a>, feito em 2014, 2019 e {d.ano}. O INE publica o número de pessoas em cada resposta e a percentagem é calculada sobre o total do grupo. Lidos a {dataLonga(d.atualizado.slice(0, 10))}.</p>
      </div>
    </Pagina>
  );
}
