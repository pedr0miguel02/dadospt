import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Analise } from "@/components/Analise";
import { Bandeiras } from "@/components/historia/Bandeiras";
import { Constituicoes } from "@/components/historia/Constituicoes";
import { Dinheiro } from "@/components/historia/Dinheiro";
import { Euros } from "@/components/historia/Euros";
import { Fio } from "@/components/historia/Fio";
import { Monumentos } from "@/components/historia/Monumentos";
import { Mundo } from "@/components/historia/Mundo";
import { NotasAntigas } from "@/components/historia/NotasAntigas";
import { NotasEuro } from "@/components/historia/NotasEuro";
import { Riqueza } from "@/components/historia/Riqueza";
import { SalaDosReis } from "@/components/historia/SalaDosReis";
import { Territorio } from "@/components/historia/Territorio";
import { IconeTema } from "@/components/IconeTema";
import Link from "@/components/Ligacao";
import { Pagina } from "@/components/Pagina";
import { PartilharPagina } from "@/components/PartilharPagina";
import { TituloSeccao } from "@/components/TituloSeccao";
import { cartaoHistoria } from "@/lib/cartoes/terra";
import { dadosDemocracia } from "@/lib/democracia";
import { CIDADES, DIA, type Governante, HOJE, PRESIDENTES, REIS } from "@/lib/historia";
import { analiseHistoria, censosPais, dadosHistoria, monumentos, precosDesde } from "@/lib/historiaDados";
import { concelhos } from "@/lib/territorio";

import "@/app/historias/historias.css";
import "../parlamento/parlamento.css";
import "./historia-de-portugal.css";
import "./notas.css";

export const metadata: Metadata = {
  title: "História de Portugal desde 1128",
  description: "Mais de cem acontecimentos da história de Portugal desde 1128, com os retratos dos reis, as bandeiras, as moedas, as notas, a evolução do território, as constituições e 3500 monumentos no mapa.",
  alternates: { canonical: "/historia-de-portugal" },
};
/** O que ficou de cada Presidência em democracia: só factos com data. */
const FACTOS: Record<string, string> = {
  "Junta de Salvação Nacional": "Militares que assumiram o poder na noite de 25 de Abril de 1974.",
  "António de Spínola": "O primeiro presidente depois do 25 de Abril. Demitiu-se ao fim de quatro meses.",
  "Francisco da Costa Gomes": "Presidente durante a descolonização e a Assembleia Constituinte.",
  "António Ramalho Eanes": "O primeiro presidente eleito por todos os portugueses adultos, em 1976. Fez dois mandatos.",
  "Mário Soares": "O primeiro presidente civil em 60 anos. Fez dois mandatos.",
  "Jorge Sampaio": "Presidente durante a transferência de Macau para a China e a entrada em circulação do euro. Cumpriu dois mandatos.",
  "Aníbal Cavaco Silva": "Foi antes primeiro-ministro durante dez anos. Fez dois mandatos.",
  "Marcelo Rebelo de Sousa": "Eleito em 2016 e reeleito em 2021. Presidente durante a pandemia.",
};

export default async function PaginaHistoria() {
  const d = dadosHistoria(), m = monumentos();
  if (!d || !m.length) notFound();
  // Menos de um ano no cargo diz-se em meses
  const curto = (a: string, b: string | null) => { const f = b ?? DIA, n = (Number(f.slice(0, 4)) - Number(a.slice(0, 4))) * 12 + Number(f.slice(5, 7)) - Number(a.slice(5, 7)) - (f.slice(8) < a.slice(8) ? 1 : 0); return n < 12 ? { t: `${b ? "" : "Há "}${n < 1 ? "menos de um mês" : n === 1 ? "um mês" : `${n} meses`}` } : {}; };
  const ano = (s: string) => Number(s.slice(0, 4)), democracia: Governante[] = dadosDemocracia().presidentes.filter((p) => !p.nome.startsWith("Junta")).map((p) => ({ n: p.nome, c: "Presidente da República", de: ano(p.inicio), ate: p.fim ? ano(p.fim) : HOJE + 1, ...curto(p.inicio, p.fim), q: FACTOS[p.nome] ?? `Tomou posse em março de ${ano(p.inicio)}.`, d: 7 }));
  // Dois mandatos seguidos da mesma pessoa contam-se juntos
  const juntos: Governante[] = []; for (const g of democracia) { const u = juntos[juntos.length - 1]; if (u?.n === g.n) u.ate = g.ate; else juntos.push({ ...g }); }
  const governantes = [...REIS, ...PRESIDENTES, ...juntos], nomes = Object.fromEntries((await concelhos()).filter((c) => Number(c.codigo.slice(0, 2)) <= 18).map((c) => [c.codigo, c.nome]));
  const contagem: Record<string, number> = {}; for (const x of m) contagem[x[4]] = (contagem[x[4]] ?? 0) + 1;
  // Da longitude e latitude para PT-TM06, como os outros mapas do continente (aproximação de segundo grau, a menos de um quilómetro)
  const cidades = CIDADES.map(([a, n, lon, lat]) => { const f = (lat * Math.PI) / 180, l = ((lon + 8.13310833333) * Math.PI) / 180, e2 = 0.00669438, N = 6378.137 / Math.sqrt(1 - e2 * Math.sin(f) ** 2), M = (g: number) => 6378.137 * (0.998324298 * g - 0.002514607 * Math.sin(2 * g) + 0.0000026390 * Math.sin(4 * g)); return { a, n, x: Math.round(N * Math.cos(f) * l * 10) / 10, y: Math.round(-(M(f) - M((39.6682583333 * Math.PI) / 180) + (N * Math.sin(f) * Math.cos(f) * l * l) / 2) * 10) / 10 }; });
  return (
    <Pagina>
      <div className="pagina-historia">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho"><Link href="/">Portugal</Link><span aria-hidden="true">/</span><Link href="/temas/cultura-e-desporto">Cultura e desporto</Link></nav>
          <PartilharPagina cartao={cartaoHistoria(governantes)} />
        </div>
        <header className="tema-cabeca">
          <IconeTema tema="historia-de-portugal" tamanho={72} classe="tema-icone" />
          <h1>História de Portugal</h1>
          <p className="tema-resumo">Reis, território, bandeiras, moedas, constituições e monumentos, de 1128 à atualidade. Arraste a linha do tempo para avançar ou recuar.</p>
        </header>
        <Fio governantes={governantes} censos={censosPais()} />
        <SalaDosReis governantes={governantes} />
        <Bandeiras />
        <Constituicoes />
        <Territorio etapas={d.etapas} cidades={cidades} />
        <Monumentos contorno={d.contorno} contagem={contagem} concelhos={nomes} />
        <Dinheiro />
        <NotasAntigas precos={precosDesde()} />
        <Euros />
        <NotasEuro />
        <Riqueza series={{ PRT: d.riqueza.PRT, GBR: d.riqueza.GBR, ESP: d.riqueza.ESP, FRA: d.riqueza.FRA, NLD: d.riqueza.NLD }} />
        <Mundo />
        <section aria-labelledby="hh-frases"><TituloSeccao id="hh-frases" fonte="Museu da Presidência da República, Projeto Maddison e Património Cultural, I. P.">Principais resultados</TituloSeccao><Analise itens={analiseHistoria(d, m)} /></section>
        <p className="parlamento-nota nota-fim">
          Fontes: <a href="https://www.parlamento.pt">Assembleia da República</a>, constituições; <a href="https://www.museu.presidencia.pt">Museu da Presidência da República</a>, presidentes; <a href="https://www.presidencia.pt">Presidência da República</a>, símbolos nacionais; <a href="https://antt.dglab.gov.pt">Arquivo Nacional da Torre do Tombo</a>, tratados e bulas; <a href="https://www.patrimoniocultural.gov.pt">Património Cultural, I.P.</a>, e Direção-Geral do Território, imóveis classificados; <a href="https://www.museucasadamoeda.pt">Museu Casa da Moeda</a> e <a href="https://www.bportugal.pt">Banco de Portugal</a>, história do dinheiro; <a href="https://www.rug.nl/ggdc/historicaldevelopment/maddison">Maddison Project Database 2023</a>, Universidade de Groningen, rendimento e população antes de 1864; <a href="https://www.ine.pt">INE</a>, recenseamentos; Direção-Geral do Território, Carta Administrativa Oficial de Portugal. As fotografias das moedas, os retratos e as gravuras são do Wikimedia Commons, em domínio público ou com licença livre. Os <Link href="/chefes-do-governo">chefes do governo desde 1820</Link>, os <Link href="/censos">censos desde 1864</Link> e as <Link href="/historias">histórias em imagens</Link> têm páginas próprias.
        </p>
      </div>
    </Pagina>
  );
}
