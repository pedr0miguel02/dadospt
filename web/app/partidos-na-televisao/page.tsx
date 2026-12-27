import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Analise } from "@/components/Analise";
import { IconeTema } from "@/components/IconeTema";
import { Info, Ler } from "@/components/Info";
import Link from "@/components/Ligacao";
import { Pagina } from "@/components/Pagina";
import { Campanhas } from "@/components/partidosTv/Campanhas";
import { ParedeTv } from "@/components/partidosTv/ParedeTv";
import { PartilharPagina } from "@/components/PartilharPagina";
import { SimboloPartido } from "@/components/SimboloPartido";
import { TituloSeccao } from "@/components/TituloSeccao";
import { cartaoPartidosTv } from "@/lib/cartoes/media";
import { lerDados } from "@/lib/estradasDados";
import { candidato, corVar, cssCores } from "@/lib/partidos";
import { analiseTv, comNomesDeHoje, type DadosTv, FORMACOES, horas, num } from "@/lib/partidosTv";

import "../parlamento/parlamento.css";
import "./partidos-tv.css";

export const metadata: Metadata = {
  title: "Partidos nos noticiários: presenças em cada canal",
  description: "Quantas vezes cada partido, o Governo e o Presidente da República apareceram nos noticiários de horário nobre da RTP, SIC, TVI e CMTV, por ano, e nas campanhas eleitorais, segundo a ERC.",
  alternates: { canonical: "/partidos-na-televisao" },
};

const LISTAS: Record<string, string> = { AD: "psd", CH: "ch", PS: "ps", IL: "il", L: "livre", CDU: "cdu", BE: "be", PAN: "pan", JPP: "jpp", ADN: "adn", "Ergue-te!": "pnr", MPT: "mpt", "Nós, Cidadãos!": "nc", "Nova Direita": "nd", "PCTP/MRPP": "pctp", PLS: "pls", PPM: "ppm", PTP: "ptp", RIR: "rir", Volt: "volt" };

export default function PaginaPartidosTv() {
  const lidos = lerDados<DadosTv>("temas/partidos-tv.json");
  if (!lidos) notFound();
  const d = comNomesDeHoje(lidos);
  const cores = { ...Object.fromEntries(Object.entries(LISTAS).map(([k, v]) => [k, corVar(v)])), ...Object.fromEntries(d.campanhas.filter((c) => c.id.startsWith("pre")).flatMap((c) => c.linhas.map((n) => [n, corVar(candidato(n === "André Pestana" ? "André Pestana da Silva" : n, "2026").cor)]))) };
  const e = d.entrevistas, anos = Object.keys(d.relatorios).sort();
  return (
    <Pagina>
      <style>{cssCores()}</style>
      <div className="pagina-ptv">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho"><Link href="/">Portugal</Link><span aria-hidden="true">/</span><Link href="/comunicacao-social">Comunicação social</Link></nav>
          <PartilharPagina cartao={cartaoPartidosTv(d)} />
        </div>
        <header className="tema-cabeca">
          <IconeTema tema="partidos-na-televisao" tamanho={72} classe="tema-icone" />
          <h1>Partidos nos noticiários</h1>
          <p className="tema-resumo">Presença de cada partido, do Governo e do Presidente da República nos noticiários de horário nobre, contada pela ERC em cada canal. <Info sobre="esta contagem">A Entidade Reguladora para a Comunicação Social (ERC) analisa todos os anos os noticiários de horário nobre dos canais de acesso livre para verificar o pluralismo político. Desde 2022 conta todas as edições. O relatório de um ano sai no fim do ano seguinte.</Info></p>
        </header>
        <ParedeTv d={d} />
        <section className="ptv-seccao" aria-labelledby="ptv-campanhas">
          <TituloSeccao id="ptv-campanhas" fonte="ERC, cobertura jornalística de eleições">
            Presenças nas campanhas eleitorais
            <Info sobre="as campanhas"><Ler>Cada linha é uma candidatura e cada ponto é um canal. A posição do ponto é a percentagem das presenças que essa candidatura teve no noticiário do canal durante a campanha oficial. A barra vai do canal com a percentagem mais baixa ao que tem a mais alta.</Ler>O número ao lado de cada canal é o total de presenças contadas. Na eleição legislativa, as candidaturas com deputados eleitos estão pela ordem do número de deputados e as outras por ordem alfabética. Nas presidenciais, os candidatos estão por ordem alfabética.</Info>
          </TituloSeccao>
          <Campanhas l={d.campanhas} cores={cores} />
        </section>
        <section className="ptv-seccao" aria-labelledby="ptv-entrevistas">
          <TituloSeccao id="ptv-entrevistas" fonte="ERC, relatório do pluralismo político‑partidário de 2025">
            Entrevistas na televisão, {e.ano}
            <Info sobre="as entrevistas"><Ler>Cada balão é uma entrevista a um membro do Governo ou a um representante do partido. À direita estão o número de entrevistas e a soma da sua duração.</Ler>São as entrevistas dos noticiários e dos programas de entrevista de {e.canais.length} canais: {e.canais.join(", ").replace(/, ([^,]*)$/, " e $1")}. As repetições e as entrevistas a candidatos presidenciais não contam. A duração do PSD está arredondada no relatório e inclui as entrevistas ao Governo Regional da Madeira.</Info>
          </TituloSeccao>
          <ul className="ptv-entrevistas">
            {e.linhas.map(([p, n, min]) => { const f = FORMACOES[p === "Governo" ? "gov" : p]; return (
              <li key={p} style={{ "--c": f.cor } as React.CSSProperties}><b><SimboloPartido sigla={p} largura={40} altura={21} />{f.nome}</b><div aria-hidden="true">{Array.from({ length: n }, (_, k) => <i key={k} style={{ "--k": k } as React.CSSProperties} />)}</div><span><strong>{num(n)}</strong> {e.aprox.includes(p) ? "cerca de " : ""}{horas(min * 60)}</span></li>); })}
          </ul>
        </section>
        <section className="ptv-seccao" aria-labelledby="ptv-frases"><TituloSeccao id="ptv-frases" fonte="ERC">Principais resultados</TituloSeccao><Analise itens={analiseTv(d)} /></section>
        <p className="parlamento-nota nota-fim">
          Fonte: <a href={d.pagina}>ERC</a>, relatórios do pluralismo político‑partidário de {anos.map((a, k) => <span key={a}>{k ? (k === anos.length - 1 ? " e " : ", ") : ""}<a href={d.relatorios[a]}>{a}</a></span>)} e da cobertura jornalística das eleições legislativas de 2025 e presidenciais de 2026. Ver também <Link href="/contas-dos-partidos">Contas dos partidos</Link>, <Link href="/sondagens">Sondagens</Link>, <Link href="/comunicacao-social">Comunicação social</Link> e <Link href="/parlamento">Parlamento</Link>.
        </p>
      </div>
    </Pagina>
  );
}
