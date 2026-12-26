import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Analise } from "@/components/Analise";
import { IconeTema } from "@/components/IconeTema";
import { Info, Ler } from "@/components/Info";
import Link from "@/components/Ligacao";
import { Pagina } from "@/components/Pagina";
import { PartilharPagina } from "@/components/PartilharPagina";
import { type Base, PaginaAnuncios } from "@/components/publicidade/Pagina";
import { Pilhas } from "@/components/publicidade/Pilhas";
import { type PontoRegional, Regional } from "@/components/publicidade/Regional";
import { TituloSeccao } from "@/components/TituloSeccao";
import { cartaoPublicidade } from "@/lib/cartoes/media";
import { lerDados } from "@/lib/estradasDados";
import { dataLonga } from "@/lib/periodos";
import { analisePublicidade, type DadosPublicidade, mesLongo } from "@/lib/publicidade";

import "../parlamento/parlamento.css";
import "./publicidade.css";

export const metadata: Metadata = {
  title: "Publicidade do Estado: valor pago a cada meio",
  description: "Quanto recebeu cada jornal, rádio, canal de televisão e meio digital em publicidade do Estado desde 2021, por entidade e por campanha, e a parte dos órgãos regionais e locais.",
  alternates: { canonical: "/publicidade-do-estado" },
};

export default function PaginaPublicidade() {
  const d = lerDados<DadosPublicidade>("temas/publicidade-estado.json");
  if (!d) notFound();
  const anos = [...new Set(d.campanhas.map((c) => Number(c.m.slice(0, 4))))].sort(), pontos: PontoRegional[] = d.campanhas.filter((c) => c.t >= 5000 && c.r !== null).map((c) => [Math.round((c.r! / c.t) * 1000) / 10, Math.round(c.t), c.n, d.entidades[c.e].curto, Number(c.m.slice(0, 4))]);
  // Até a lista das campanhas chegar ao navegador, a página mostra uma só, com a soma de todas
  const soma = new Map<number, number>(); for (const c of d.campanhas) for (const [k, v] of c.l) soma.set(k, (soma.get(k) ?? 0) + v);
  const inicial: Base = { entidades: d.entidades.slice(0, 1), orgaos: d.orgaos, campanhas: [{ m: d.ate, e: 0, n: "", p: "", t: d.campanhas.reduce((s, c) => s + c.t, 0), r: null, l: [...soma] }] };
  return (
    <Pagina>
      <div className="pagina-pub">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho"><Link href="/">Portugal</Link><span aria-hidden="true">/</span><Link href="/comunicacao-social">Comunicação social</Link></nav>
          <PartilharPagina cartao={cartaoPublicidade(d)} />
        </div>
        <header className="tema-cabeca">
          <IconeTema tema="publicidade-do-estado" tamanho={72} classe="tema-icone" />
          <h1>Publicidade do Estado</h1>
          <p className="tema-resumo">Valor que os serviços e institutos públicos pagam a jornais, rádios, televisões e meios digitais para divulgar campanhas. <Info sobre="a publicidade institucional">A lei obriga os serviços da administração direta, os institutos públicos e as empresas do Estado a comunicar à ERC cada campanha de publicidade, com o plano de meios (Lei n.º 95/2015). As câmaras municipais, os governos regionais e as campanhas comerciais das empresas públicas não estão abrangidos.</Info></p>
        </header>
        <PaginaAnuncios anos={anos} inicial={inicial} ate={mesLongo(d.ate)} />
        <section className="pub-seccao" aria-labelledby="pub-anos">
          <TituloSeccao id="pub-anos" fonte="ERC, relatórios da publicidade institucional do Estado">
            Total por ano e tipo de meio
            <Info sobre="os anos"><Ler>Cada pilha é um ano e cada folha representa 100 mil euros. A cor da folha indica o tipo de meio. Escolha um ano para ver os valores.</Ler>Os totais são os dos relatórios anuais da ERC, que têm mais campanhas do que os mensais. O asterisco indica os anos em que o valor é a soma dos relatórios mensais: 2021, em que a página da ERC não tem relatório anual, e o ano que ainda não terminou.</Info>
          </TituloSeccao>
          <Pilhas anos={d.anos} />
        </section>
        <section className="pub-seccao" aria-labelledby="pub-regional">
          <TituloSeccao id="pub-regional" fonte="ERC, relatórios mensais da publicidade institucional do Estado">
            Campanhas e a regra dos 25&nbsp;%
            <Info sobre="a regra dos 25&nbsp;%"><Ler>Cada folha de jornal é uma campanha de 5000 euros ou mais. As folhas vermelhas são as campanhas em que menos de 25&nbsp;% do valor foi para órgãos regionais e locais; as azuis, as que chegaram aos 25&nbsp;%. As linhas separam as campanhas pela percentagem entregue. As colunas de cima mostram, em cada ano, a percentagem de campanhas que chegaram aos 25&nbsp;%.</Ler>A Lei n.º 95/2015 manda afetar a órgãos regionais e locais, pelo menos, 25&nbsp;% do valor de cada campanha de 5000 euros ou mais. A lei admite exceções fundamentadas e a regra não se adapta às campanhas feitas no estrangeiro, que também estão na conta. Este cálculo não avalia o cumprimento da lei, que cabe à ERC.</Info>
          </TituloSeccao>
          <Regional l={pontos} anos={anos} />
        </section>
        <section className="pub-seccao" aria-labelledby="pub-frases"><TituloSeccao id="pub-frases" fonte="ERC">Principais resultados</TituloSeccao><Analise itens={analisePublicidade(d)} /></section>
        <p className="parlamento-nota nota-fim">
          Fonte: <a href={d.pagina}>ERC, publicidade institucional do Estado</a> (Lei n.º 95/2015). Dados até {mesLongo(d.ate)}, lidos a {dataLonga(d.atualizado.slice(0, 10))}. Nos meses em que a mesma campanha vem repetida em dois relatórios, conta uma só vez. Ver também <Link href="/comunicacao-social">Comunicação social</Link> e <Link href="/contratos">Contratos públicos</Link>.
        </p>
      </div>
    </Pagina>
  );
}
