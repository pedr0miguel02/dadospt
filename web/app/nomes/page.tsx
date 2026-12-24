import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Analise } from "@/components/Analise";
import { IconeTema } from "@/components/IconeTema";
import { Info } from "@/components/Info";
import Link from "@/components/Ligacao";
import { Alfabeto } from "@/components/nomes/Alfabeto";
import { Corrida } from "@/components/nomes/Corrida";
import { Estendal } from "@/components/nomes/Estendal";
import { Parede } from "@/components/nomes/Parede";
import { Pulseira } from "@/components/nomes/Pulseira";
import { Recusados, Unicos } from "@/components/nomes/Unicos";
import { Pagina } from "@/components/Pagina";
import { PartilharPagina } from "@/components/PartilharPagina";
import { TituloSeccao } from "@/components/TituloSeccao";
import { cartaoNomes } from "@/lib/cartoes/pais";
import { chave } from "@/lib/nomes";
import { analiseNomes, baralhar, dadosNomes, letrasDe, soma } from "@/lib/nomesDados";

import "@/app/historias/historias.css";
import "../parlamento/parlamento.css";
import "./nomes.css";

export const metadata: Metadata = {
  title: "Os nomes dos portugueses: quantos bebés receberam cada nome",
  description: "Escreva um nome e veja quantos bebés o receberam, os nomes mais dados em cada ano, os que só um bebé tem e os que o registo civil não admitia.",
  alternates: { canonical: "/nomes" },
};

export default function PaginaNomes() {
  const d = dadosNomes();
  if (!d) notFound();
  const totais = { f: soma(d.f), m: soma(d.m) }, um = (["f", "m"] as const).flatMap((s) => d[s].filter((x) => x[1] === 1 && x[0].length > 2 && x[0].length < 14).map((x) => ({ n: x[0], s }))), raros = baralhar(um), porFita = 22;
  const hoje = new Set([...d.lista.f, ...d.lista.m].map(chave)), nomes = baralhar(d.recusados.n.filter((n) => n.length > 2 && n.length < 13), 11).slice(0, 120).map((n) => ({ n, v: hoje.has(chave(n)) }));
  return (
    <Pagina>
      <div className="pagina-nomes">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho"><Link href="/">Portugal</Link><span aria-hidden="true">/</span><Link href="/temas/populacao">População</Link></nav>
          <PartilharPagina cartao={cartaoNomes(d)} />
        </div>
        <header className="tema-cabeca">
          <IconeTema tema="nomes" tamanho={72} classe="tema-icone" />
          <h1>Os nomes dos bebés</h1>
          <p className="tema-resumo">
            Quantos bebés receberam cada nome, segundo o Instituto dos Registos e do Notariado, onde são todos registados.
            <Info sobre="estes dados">Os nomes são os do Instituto dos Registos e do Notariado, que publicou a lista completa de {d.ano}, os vinte primeiros de cada ano até 2023 e, para 2024, 2025 e 2026, apenas os dez primeiros, ainda provisórios. A lista dos nomes já registados em Portugal é de junho de 2021 e a dos não admitidos é do fim de 2016. Os documentos que já não estão no sítio do Instituto foram lidos no Arquivo.pt, o arquivo da Internet portuguesa da Fundação para a Ciência e a Tecnologia.</Info>
          </p>
        </header>
        <Estendal topo={d.topo} recente={d.recente} />
        <Pulseira ano={d.ano} topo={d.topo} recente={d.recente} inicial={{ f: d.f.slice(0, 60), m: d.m.slice(0, 60), totais }} />
        <Parede ano={d.ano} listas={{ f: d.f.slice(0, 60), m: d.m.slice(0, 60) }} totais={totais} topo={d.topo} recente={d.recente} />
        <Corrida topo={d.topo} recente={d.recente} />
        <Alfabeto letras={letrasDe(d)} ano={d.ano} />
        <Unicos ano={d.ano} fitas={[0, 1, 2, 3].map((i) => raros.slice(i * porFita, (i + 1) * porFita))} unicos={d.f.filter((x) => x[1] === 1).length + d.m.filter((x) => x[1] === 1).length} nomes={d.f.length + d.m.length} />
        <Recusados nomes={nomes} total={d.recusados.n.length} voltaram={d.recusados.n.filter((n) => hoje.has(chave(n))).length} />
        <section aria-labelledby="nom-frases"><TituloSeccao id="nom-frases" fonte="Instituto dos Registos e do Notariado">O que os números mostram</TituloSeccao><Analise itens={analiseNomes(d)} /></section>
        <p className="parlamento-nota nota-fim">
          Fontes: Instituto dos Registos e do Notariado, <a href="https://dados.justica.gov.pt/dataset/nomesfeminino">nomes de rapariga</a> e <a href="https://dados.justica.gov.pt/dataset/nomesmasculino">nomes de rapaz</a> registados em cada ano, <a href="https://irn.justica.gov.pt/Portals/33/Regras%20Nome%20Proprio/Lista%20Nomes%20Pr%C3%B3prios.pdf">lista de nomes próprios</a> e vocábulos admitidos e não admitidos; <a href="https://arquivo.pt">Arquivo.pt</a>, da Fundação para a Ciência e a Tecnologia.
        </p>
      </div>
    </Pagina>
  );
}
