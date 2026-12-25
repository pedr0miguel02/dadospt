import type { Metadata } from "next";

import "@/app/historias/historias.css";
import "@/components/globo/globo.css";
import "./voos.css";

import { Embarque } from "@/components/voos/Embarque";
import { Painel } from "@/components/voos/Painel";
import { Pista } from "@/components/voos/Pista";
import { Rotas } from "@/components/voos/Rotas";
import { Info } from "@/components/Info";
import Link from "@/components/Ligacao";
import { Pagina } from "@/components/Pagina";
import { PartilharPagina } from "@/components/PartilharPagina";
import { cartaoVoos } from "@/lib/cartoes/mundo";
import { nomePais } from "@/lib/paisesMundo";
import { dadosVoos } from "@/lib/voos";
import { MESES } from "@/lib/voosTipos";

export const metadata: Metadata = {
  title: "Para onde se voa de Portugal",
  description: "Todas as rotas de Lisboa, Porto, Faro, Funchal, Ponta Delgada e dos outros aeroportos, com os passageiros de cada uma, os países com mais passageiros e as ligações que mais ganharam e perderam desde 2019.",
  alternates: { canonical: "/voos" },
};

export default function Voos() {
  const d = dadosVoos(), rotasTab = "https://ec.europa.eu/eurostat/databrowser/view/avia_par_pt/default/table?lang=en", paisesTab = "https://ec.europa.eu/eurostat/databrowser/view/avia_paocc/default/table?lang=en", ult = d.meses.at(-1)!, ate = `${MESES[+ult.slice(5) - 1]} de ${ult.slice(0, 4)}`, ano = d.anos.at(-1)!;
  const rotas = <>Fonte: Eurostat, <a href={rotasTab}>avia_par_pt</a>, com os dados da ANAC e dos outros países. As rotas de {ano + 1} ainda não foram publicadas</>;
  return (
    <Pagina>
      <div className="pagina-voos">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho"><Link href="/">Portugal</Link><span aria-hidden="true">/</span><Link href="/temas/transportes">Transportes</Link></nav>
          <PartilharPagina cartao={cartaoVoos(d)} />
        </div>
        <div className="vo-noite"><header className="vo-cabeca"><h1>Para onde se voa de Portugal</h1>
          <p>Escolha um aeroporto e veja a que cidades está ligado e os passageiros de cada rota, à ida e à volta.<Info sobre="as rotas">Contam os passageiros transportados em cada ligação direta, nos dois sentidos. O Eurostat só publica as rotas com mais movimento; quando uma falta na tabela portuguesa, usa‑se a do outro país. Quem faz escala conta na rota de cada voo. Nalguns anos, os registos trazem o código de um aeroporto que já não recebia estes voos (Mirabel, em Montreal, o antigo de Doha e o de Benguela): aqui contam no aeroporto principal.</Info></p></header>
          <Painel anos={d.anos} aeroportos={d.aeroportos} rotas={d.rotas} origens={d.origens} nomes={Object.fromEntries([...new Set(Object.values(d.aeroportos).map((a) => a.pais))].map((c) => [c, nomePais(c)]))} fonte={rotas} /></div>
        <Embarque anos={d.anosPaises} paises={d.paises} primeiroMes={+ult.slice(5) % 12} ate={ate} fonte={<>Fonte: Eurostat, <a href={paisesTab}>avia_paocc</a>, com os dados da ANAC: passageiros a chegar e a partir</>} />
        <div className="vo-noite"><Pista meses={d.meses} porMes={d.porMes} fonte={<>Fonte: Eurostat, <a href={paisesTab}>avia_paocc</a>, até {ate}. Soma dos voos internos e de cada país</>} /></div>
        <Rotas subiram={d.subiram} desceram={d.desceram} ano={ano} fonte={rotas} />
      </div>
    </Pagina>
  );
}
