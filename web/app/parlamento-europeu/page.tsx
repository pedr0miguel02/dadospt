import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Analise } from "@/components/Analise";
import { Apoios, Assuntos } from "@/components/europeu/Apoios";
import { Cidades } from "@/components/europeu/Cidades";
import { Decidiram } from "@/components/europeu/Decidiram";
import { Relatorios } from "@/components/europeu/Relatorios";
import { Sala } from "@/components/europeu/Sala";
import { Textos } from "@/components/europeu/Textos";
import { IconeTema } from "@/components/IconeTema";
import { Info } from "@/components/Info";
import Link from "@/components/Ligacao";
import { Pagina } from "@/components/Pagina";
import { PartilharPagina } from "@/components/PartilharPagina";
import { TituloSeccao } from "@/components/TituloSeccao";
import { cartaoEuropeu } from "@/lib/cartoes/politica";
import { num, PARTIDOS_PE } from "@/lib/europeu";
import { analiseEuropeu, dadosEuropeu, decididas, paresCidades, relatoriosPT, textosVotados } from "@/lib/europeuDados";
import { dataLonga } from "@/lib/periodos";

import "@/app/historias/historias.css";
import "../parlamento/parlamento.css";
import "./europeu.css";

export const metadata: Metadata = {
  title: "Parlamento Europeu: os eurodeputados portugueses e como votam",
  description: "Quem são os 21 eurodeputados portugueses, em que grupos se sentam, como votou cada um e quantas vezes os partidos votam em Bruxelas como votam em Lisboa.",
  alternates: { canonical: "/parlamento-europeu" },
};

export default function PaginaEuropeu() {
  const d = dadosEuropeu();
  if (!d) notFound();
  const r = d.resumo, partidos = PARTIDOS_PE.filter((p) => d.meps.some((m) => m.partido === p.sigla)).map((p) => p.sigla), grupos = Object.fromEntries(d.meps.map((m) => [m.partido, m.grupo])), textos = textosVotados(), rel = relatoriosPT(d);
  return (
    <Pagina>
      <div className="pagina-europeu">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho"><Link href="/">Portugal</Link><span aria-hidden="true">/</span><Link href="/parlamento">Parlamento</Link></nav>
          <PartilharPagina cartao={cartaoEuropeu(d)} />
        </div>
        <header className="tema-cabeca">
          <IconeTema tema="parlamento-europeu" tamanho={72} classe="tema-icone" />
          <h1>Parlamento Europeu</h1>
          <p className="tema-resumo">
            Os eurodeputados eleitos em Portugal e {num(r.nominais)} votações nominais, até {dataLonga(d.ultima)}.
            <Info sobre="estes dados">São os dados abertos do Parlamento Europeu sobre a legislatura que começou a 16 de julho de 2024 e acaba em 2029. Entram todas as votações nominais, em que fica registado o voto de cada um; as que se fazem de braço no ar não deixam esse registo. Os partidos são os que o Parlamento Europeu regista: os eleitos inscritos como Aliança Democrática contam com o PSD, e os do CDS-PP com o seu partido. As correções que um eurodeputado pede depois de votar ficam na ata, mas não mudam o resultado nem entram nas contas.</Info>
          </p>
        </header>
        <Sala meps={d.meps} lugares={r.lugares} total={r.total} medias={r.medias} />
        <Textos iniciais={textos.slice(0, 8)} total={textos.length} nominais={r.nominais} meps={d.meps} grupos={d.grupos} />
        <Cidades pares={paresCidades(d)} desde={dataLonga(r.desde)} />
        <Assuntos resumo={r} nomes={d.comissoesNomes} partidos={partidos} />
        <Decidiram votos={decididas()} nominais={r.nominais} />
        <Apoios autores={r.autores} partidos={partidos} grupos={grupos} />
        {rel.length > 0 && <Relatorios lista={rel} />}
        <section aria-labelledby="eur-frases"><TituloSeccao id="eur-frases">O que os votos mostram</TituloSeccao><Analise itens={analiseEuropeu(d)} /></section>
        <p className="parlamento-nota nota-fim">
          Fontes: Parlamento Europeu, <a href="https://data.europarl.europa.eu/pt/home">portal de dados abertos</a> (eurodeputados, sessões plenárias, votações nominais, perguntas e relatórios), licença CC BY 4.0; fotografias dos eurodeputados © União Europeia, fonte: Parlamento Europeu; Assembleia da República, <a href="https://www.parlamento.pt/Cidadania/Paginas/DadosAbertos.aspx">dados abertos</a>. Contas do Lusómetro.
        </p>
      </div>
    </Pagina>
  );
}
