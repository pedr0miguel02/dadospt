import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Analise } from "@/components/Analise";
import { Contas, Dia, Mapa, Perfil, Quantos } from "@/components/bombeiros/Bombeiros";
import { CabecaTema } from "@/components/CabecaTema";
import Link from "@/components/Ligacao";
import { Pagina } from "@/components/Pagina";
import { TituloSeccao } from "@/components/TituloSeccao";
import type { DadosBombeiros } from "@/lib/bombeiros";
import { cartaoBombeiros } from "@/lib/cartoes/novas";
import { lerDados, populacao } from "@/lib/estradasDados";
import { euros } from "@/lib/euros";
import { n0, p } from "@/lib/greves";
import { dataLonga } from "@/lib/periodos";
import { concelhos } from "@/lib/territorio";

import "./bombeiros.css";

export const metadata: Metadata = {
  title: "Bombeiros em Portugal",
  description: "Número de bombeiros em cada concelho, serviços prestados num dia médio, profissionais e voluntários, idade, sexo e contas dos corpos de bombeiros.",
  alternates: { canonical: "/bombeiros" },
};

export default async function PaginaBombeiros() {
  const d = lerDados<DadosBombeiros>("temas/bombeiros.json");
  if (!d) notFound();
  const F = "INE", ano = d.anos.at(-1)!, nomes = Object.fromEntries((await concelhos()).map((c) => [c.codigo, c.nome])), P = populacao(), pop = P.v[Object.keys(P.v).filter((a) => Number(a) <= ano).at(-1)!], u = d.anos.length - 1, q = d.perfil, j = q.anos.length - 1, s = d.servicos, i11 = d.anos.indexOf(2011), T = Object.values(pop).reduce((a, b) => a + b, 0);
  const taxa = Object.entries(d.concelhos).filter(([c, v]) => v[0] && nomes[c]).map(([c, v]) => [nomes[c], (v[0]! / pop[c]) * 1000] as const).sort((a, b) => b[1] - a[1]), sem = Object.entries(d.concelhos).filter(([c, v]) => !v[0] && nomes[c]).map(([c]) => nomes[c]).sort((a, b) => a.localeCompare(b, "pt")), inc = (i: number) => (s.florestais[i] ?? 0) + (s.incendios[i] ?? 0), um = (v: number) => v.toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const frases = [
    { destaque: um((d.bombeiros[u] / T) * 1000), texto: `Bombeiros por mil habitantes no país. O concelho com o valor mais alto é **${taxa[0][0]}** (${um(taxa[0][1])}) e o mais baixo, entre os que têm bombeiros, é **${taxa.at(-1)![0]}** (${um(taxa.at(-1)![1])}).` },
    { destaque: p((q.profissionais[j] / d.bombeiros[u]) * 100), texto: `Bombeiros **profissionais** em ${ano}. Em ${q.anos[0]} eram ${p((q.profissionais[0] / (q.profissionais[0] + q.voluntarios[0])) * 100)}.` },
    { destaque: p((q.mulheres[j] / d.bombeiros[u]) * 100), texto: `**Mulheres** entre os bombeiros de ${ano}. Em ${q.anos[0]} eram ${p((q.mulheres[0] / (q.mulheres[0] + q.homens[0])) * 100)}.` },
    { destaque: p((s.prehospitalar[u]! / s.total[u]!) * 100), texto: `Serviços de ${ano} que foram de **assistência pré‑hospitalar**: ${n0(s.prehospitalar[u]!)}, contra ${n0(s.prehospitalar[i11]!)} em 2011.` },
    { destaque: n0(inc(u)), texto: `Serviços de combate a **incêndios** em ${ano}, dos quais ${n0(s.florestais[u]!)} em povoamentos florestais. São ${p((inc(u) / s.total[u]!) * 100, 1)} de todos os serviços.` },
    { destaque: euros(d.contas.pessoal[u]! * 1000), texto: `Gastos com o **pessoal** em ${ano}, ${p((d.contas.pessoal[u]! / d.contas.gastos[u]!) * 100)} de todos os gastos. Em 2011 foram ${euros(d.contas.pessoal[i11]! * 1000)}.` },
    ...(sem.length ? [{ destaque: String(sem.length), texto: `Concelhos sem nenhum bombeiro no inquérito de ${ano}: ${sem.slice(0, -1).join(", ")}${sem.length > 1 ? " e " : ""}${sem.at(-1)}.` }] : []),
  ];
  return (
    <Pagina>
      <div className="pagina-bom">
        <CabecaTema area={["/temas/justica-e-seguranca", "Justiça e segurança"]} icone="bombeiros" titulo="Bombeiros" resumo={<>Quantos bombeiros há em cada concelho, que serviços prestam e quanto custam, até {ano}. Os incêndios de cada ano estão em <Link href="/incendios">Incêndios rurais</Link>.</>} cartao={cartaoBombeiros(d, nomes, pop)} />
        <Dia d={d} fonte={F} />
        <Mapa d={d} pop={pop} nomes={nomes} fonte={F} />
        <Quantos d={d} fonte={F} />
        <Perfil d={d} fonte={F} />
        <Contas d={d} fonte={F} />
        <section className="pgn-seccao" aria-labelledby="bom-frases"><TituloSeccao id="bom-frases" fonte={F}>Principais resultados</TituloSeccao><Analise itens={frases} /></section>
        <p className="parlamento-nota nota-fim">Fonte: INE, <a href="https://www.ine.pt/xportal/xmain?xpid=INE&xpgid=ine_indicadores&indOcorrCod=0013371&contexto=bd&selTab=tab2">Inquérito às entidades detentoras de corpos de bombeiros</a>. É feito todos os anos. A classificação dos serviços é a mesma desde 2011. Lidos a {dataLonga(d.atualizado.slice(0, 10))}.</p>
      </div>
    </Pagina>
  );
}
