import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Analise } from "@/components/Analise";
import { IconeTema } from "@/components/IconeTema";
import { Info, Ler } from "@/components/Info";
import Link from "@/components/Ligacao";
import { Pagina } from "@/components/Pagina";
import { PartilharPagina } from "@/components/PartilharPagina";
import { Registo } from "@/components/sondagens/Registo";
import { Sondagens } from "@/components/sondagens/Sondagens";
import { TituloSeccao } from "@/components/TituloSeccao";
import { cartaoSondagens } from "@/lib/cartoes/media";
import { cssCores } from "@/lib/partidos";
import { dataLonga } from "@/lib/periodos";
import { analiseSondagens, comDeposito, dadosSondagens, donosDosClientes } from "@/lib/sondagensDados";

import "../parlamento/parlamento.css";
import "./sondagens.css";

export const metadata: Metadata = {
  title: "Sondagens: intenção de voto em legislativas",
  description: "Todas as sondagens nacionais depositadas na ERC desde as legislativas de 2025, com o resultado de cada partido, a margem de erro e a ficha técnica, e o registo de todos os depósitos desde 2011.",
  alternates: { canonical: "/sondagens" },
};

export default function PaginaSondagens() {
  const d = dadosSondagens();
  if (!d) notFound();
  const l = comDeposito(d), anos = Array.from({ length: Math.max(...d.depositos.map((x) => x.a)) - 2010 }, (_, k) => 2011 + k);
  const conta = new Map<string, number[]>();
  for (const x of d.depositos) { const n = conta.get(x.e) ?? anos.map(() => 0); n[x.a - 2011]++; conta.set(x.e, n); }
  const soma = (n: number[]) => n.reduce((s, x) => s + x, 0), ordem = [...conta].sort((a, b) => soma(b[1]) - soma(a[1])), primeiras = ordem.filter(([, n]) => soma(n) >= 10), outras = ordem.filter(([, n]) => soma(n) < 10);
  const registo = [...primeiras.map(([e, n]) => ({ e, n })), { e: "Outras", n: anos.map((_, k) => outras.reduce((s, [, n]) => s + n[k], 0)), quais: outras.map(([e]) => e) }];
  return (
    <Pagina>
      <style>{cssCores()}</style>
      <div className="pagina-sondagens">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho"><Link href="/">Portugal</Link><span aria-hidden="true">/</span><Link href="/eleicoes">Eleições</Link></nav>
          <PartilharPagina cartao={cartaoSondagens(l[l.length - 1], d.partidos)} />
        </div>
        <header className="tema-cabeca">
          <IconeTema tema="sondagens" tamanho={72} classe="tema-icone" />
          <h1>Sondagens</h1>
          <p className="tema-resumo">Todas as sondagens nacionais sobre o voto em eleições legislativas depositadas na ERC desde maio de 2025, com os resultados e a ficha técnica de cada uma. <Info sobre="o depósito de sondagens">Em Portugal, uma sondagem política só pode ser publicada depois de depositada na Entidade Reguladora para a Comunicação Social (ERC), com o questionário, a ficha técnica e os resultados (Lei n.º 10/2000). Uma sondagem descreve a opinião das pessoas inquiridas nos dias das entrevistas. Não é uma previsão do resultado de uma eleição.</Info></p>
        </header>
        <Sondagens l={l} ordem={d.partidos} eleicao={d.eleicao.v} donos={donosDosClientes(l)} porLer={d.por_ler.flatMap((n) => d.depositos.filter((x) => x.n === n).map(({ e, t, u }) => ({ e, t, u })))} />
        <section className="son-seccao" aria-labelledby="son-registo">
          <TituloSeccao id="son-registo" fonte="ERC, depósito de sondagens">
            Depósitos desde 2011, por empresa
            <Info sobre="o registo"><Ler>Cada círculo é o número de sondagens e inquéritos que uma empresa depositou num ano: quanto maior o círculo, mais depósitos. Escolha um círculo para ver a lista.</Ler>Inclui todos os estudos: eleições locais, regionais, presidenciais e europeias, sondagens à boca das urnas e inquéritos sobre outros temas políticos. A página da ERC não lista depósitos de 2022. «Outras» reúne as empresas com menos de dez depósitos.</Info>
          </TituloSeccao>
          <Registo anos={anos} linhas={registo} />
        </section>
        <section className="son-seccao" aria-labelledby="son-frases"><TituloSeccao id="son-frases" fonte="ERC">Principais resultados</TituloSeccao><Analise itens={analiseSondagens(d, l)} /></section>
        <p className="parlamento-nota nota-fim">
          Fonte: <a href={d.pagina}>ERC, depósito de sondagens</a> (Lei n.º 10/2000); resultado da eleição de 2025, Ministério da Administração Interna. Lido a {dataLonga(d.atualizado.slice(0, 10))}. Ver também <Link href="/eleicoes/legislativas">Eleições legislativas</Link>, <Link href="/partidos-na-televisao">Partidos nos noticiários</Link> e <Link href="/comunicacao-social">Comunicação social</Link>.
        </p>
      </div>
    </Pagina>
  );
}
