import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Analise } from "@/components/Analise";
import { CabecaTema } from "@/components/CabecaTema";
import { Cem, Duracao, Flor, Idades, Mapa, MesmoSexo } from "@/components/casamentos/Casamentos";
import { Pagina } from "@/components/Pagina";
import { TituloSeccao } from "@/components/TituloSeccao";
import { cartaoCasamentos } from "@/lib/cartoes/novas";
import type { DadosCasamentos } from "@/lib/casamentos";
import { lerDados, populacao } from "@/lib/estradasDados";
import { MES, n0, p } from "@/lib/greves";
import { dataLonga } from "@/lib/periodos";
import { concelhos } from "@/lib/territorio";

import "./casamentos.css";

export const metadata: Metadata = {
  title: "Casamentos e divórcios em Portugal",
  description: "Casamentos em cada mês desde 1995, idade ao casar, regime de bens, casamentos católicos, civis e entre pessoas do mesmo sexo, e divórcios, em cada concelho.",
  alternates: { canonical: "/casamentos-e-divorcios" },
};

export default async function PaginaCasamentos() {
  const d = lerDados<DadosCasamentos>("temas/casamentos.json");
  if (!d) notFound();
  const F = "INE", nomes = Object.fromEntries((await concelhos()).map((c) => [c.codigo, c.nome])), P = populacao(), pop = P.v[Object.keys(P.v).filter((a) => Number(a) <= d.ano).at(-1)!], anos = Object.keys(d.meses), tot = (a: string) => d.meses[a].reduce<number>((s, x) => s + (x ?? 0), 0), cheios = anos.filter((a) => d.meses[a].every((x) => x !== null)), min = cheios.reduce((a, b) => (tot(b) < tot(a) ? b : a)), u = String(d.ano), i = d.forma.anos.indexOf(d.ano), c = d.forma, tc = c.civil[i] + c.catolica[i] + c.outra[i], g = d.idade, k = g.anos.length - 1, r = d.regime, tr = r.adquiridos + r.geral + r.separacao + r.outra, m = d.mesmoSexo, j = m.anos.length - 1, cat = Object.entries(d.concelhos).filter(([q, v]) => v[1] !== null && (v[0] ?? 0) >= 30 && nomes[q]).sort((a, b) => b[1][1]! - a[1][1]!), verao = d.meses[u].slice(5, 9).reduce<number>((s, x) => s + (x ?? 0), 0);
  const frases = [
    { destaque: n0(tot(u)), texto: `Casamentos em **${u}**. Em ${anos[0]} foram ${n0(tot(anos[0]))}. O ano com menos casamentos desde então foi **${min}**, com ${n0(tot(min))}${min === "2020" ? ", o primeiro ano da pandemia" : ""}.` },
    { destaque: p((verao / tot(u)) * 100), texto: `Casamentos de ${u} celebrados de ${MES[5]} a ${MES[8]}.` },
    { destaque: `+${(g.primeiro.m[k]! - g.primeiro.m[0]!).toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: 1 })} anos`, texto: `Aumento da idade média das mulheres no primeiro casamento entre ${g.anos[0]} e **${g.anos[k]}**. A dos homens aumentou ${(g.primeiro.h[k]! - g.primeiro.h[0]!).toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: 1 })} anos.` },
    { destaque: p((c.catolica[i] / tc) * 100), texto: `Casamentos **católicos** em ${u}. Em ${c.anos[0]} eram ${p((c.catolica[0] / (c.civil[0] + c.catolica[0] + c.outra[0])) * 100)}. Nos concelhos com 30 ou mais casamentos, a parte mais alta é a dos casais que ficaram a viver em **${nomes[cat[0][0]]}** (${p(cat[0][1][1]!)}).` },
    { destaque: p((r.separacao / tr) * 100), texto: `Casamentos com **separação de bens** em ${u}. A comunhão de adquiridos foi o regime de ${p((r.adquiridos / tr) * 100)}.` },
    { destaque: n0(m.h[j] + m.m[j]), texto: `Casamentos entre **pessoas do mesmo sexo** em ${m.anos[j]}, contra ${n0(m.h[0] + m.m[0])} em ${m.anos[0]}.` },
    { destaque: n0(d.divorcios.total.at(-1)!), texto: `**Divórcios** em ${d.anoDivorcios}. Em ${d.divorcios.anos[0]} foram ${n0(d.divorcios.total[0])}. A idade média ao divórcio foi de ${String(g.divorcio[0]).replace(".", ",")} anos para os homens e de ${String(g.divorcio[1]).replace(".", ",")} para as mulheres.` },
  ];
  return (
    <Pagina>
      <div className="pagina-cas">
        <CabecaTema area={["/temas/populacao", "População"]} icone="casamentos-e-divorcios" titulo="Casamentos e divórcios" resumo={`Casamentos em cada mês desde ${anos[0]}, idade ao casar, regime de bens, duração dos casamentos que acabam em divórcio e valores de cada concelho.`} cartao={cartaoCasamentos(d)} />
        <Flor meses={d.meses} fonte={F} />
        <Idades d={d} fonte={F} />
        <Cem d={d} fonte={F} />
        <div className="pgn-dois"><MesmoSexo m={m} fonte={F} /><Duracao d={d} fonte={F} /></div>
        <Mapa d={d} pop={pop} nomes={nomes} fonte={F} />
        <section className="pgn-seccao" aria-labelledby="cas-frases"><TituloSeccao id="cas-frases" fonte={F}>Principais resultados</TituloSeccao><Analise itens={frases} /></section>
        <p className="parlamento-nota nota-fim">Fonte: INE, <a href="https://www.ine.pt/xportal/xmain?xpid=INE&xpgid=ine_indicadores&indOcorrCod=0012694&contexto=bd&selTab=tab2">Estatísticas de casamentos</a> e <a href="https://www.ine.pt/xportal/xmain?xpid=INE&xpgid=ine_indicadores&indOcorrCod=0013271&contexto=bd&selTab=tab2">Estatísticas de divórcios</a>, com os registos das conservatórias do registo civil. Lidos a {dataLonga(d.atualizado.slice(0, 10))}.</p>
      </div>
    </Pagina>
  );
}
