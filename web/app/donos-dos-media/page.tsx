import { IconeTema } from "@/components/IconeTema";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Analise } from "@/components/Analise";
import { Info } from "@/components/Info";
import Link from "@/components/Ligacao";
import { type Inicial, Media } from "@/components/media/Media";
import { Pagina } from "@/components/Pagina";
import { PartilharPagina } from "@/components/PartilharPagina";
import { TituloSeccao } from "@/components/TituloSeccao";
import { cartaoMedia } from "@/lib/cartoes/pessoas";
import { analiseMedia, dadosMedia, gruposMedia, nacionaisMedia } from "@/lib/media";
import { faixas } from "@/lib/mediaTipos";
import { dataLonga } from "@/lib/periodos";

import "./media.css";

export const metadata: Metadata = {
  title: "Quem são os donos dos media em Portugal",
  description: "Os donos de cada jornal, rádio, canal de televisão e sítio de notícias registado na ERC, os donos dos donos, os maiores grupos e as contas das empresas.",
  alternates: { canonical: "/donos-dos-media" },
};

export default function PaginaMedia() {
  const d = dadosMedia();
  if (!d) notFound();
  const E = d.entidades, sugestoes = nacionaisMedia(d), [titulo, im] = sugestoes.find(([n]) => n === "TVI") ?? sugestoes[0], m = d.meios[im], e = m[2];
  const inicial: Inicial = { titulo, meio: m[1], dono: e, nome: E[e].n, natureza: E[e].k, blocos: faixas(E, e), irmaos: d.meios.filter((x) => x[2] === e && x[0]).map((x) => [x[0]!, x[1]]) };
  const [, dia, hora] = d.lido.match(/^(\d{4}-\d\d-\d\d)T(\d\d:\d\d)/)!, lx = new Date(`${dia}T${hora}Z`), horaLx = lx.toLocaleTimeString("pt-PT", { timeZone: "Europe/Lisbon", hour: "2-digit", minute: "2-digit" }), diaLx = lx.toLocaleDateString("sv-SE", { timeZone: "Europe/Lisbon" });
  return (
    <Pagina>
      <div className="pagina-media">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho"><Link href="/">Portugal</Link><span aria-hidden="true">/</span><Link href="/temas/cultura-e-desporto">Cultura e desporto</Link></nav>
          <PartilharPagina cartao={cartaoMedia(gruposMedia(d).slice(0, 8).map((g) => ({ nome: E[g.topo].n, titulos: g.titulos })), d.meios.length, `${diaLx.split("-").reverse().join("/")}, às ${horaLx.replace(":", "h")}`)} />
        </div>
        <header className="tema-cabeca">
          <IconeTema tema="media" tamanho={72} classe="tema-icone" />
          <h1>Quem são os donos dos media</h1>
          <p className="tema-resumo">
            De quem é cada jornal, rádio, canal e sítio de notícias, e quem são os donos desse dono.
            <Info sobre="estes dados">Vêm do Portal da Transparência da Entidade Reguladora para a Comunicação Social, onde as empresas são obrigadas por lei a dizer quem tem o seu capital. As rádios e as televisões estão registadas pela empresa que emite, e não canal a canal. São as empresas que preenchem; a ERC avisa que pode haver falhas. O portal identifica as pessoas; aqui só se diz que existem.</Info>
          </p>
        </header>
        <Media total={d.meios.length} inicial={inicial} sugestoes={sugestoes} contas={d.contas} nomesContas={d.contas.map((c) => E[c.e].n)} ano={d.ano}
          frases={<section aria-labelledby="mdi-frases"><TituloSeccao id="mdi-frases">O que os números mostram</TituloSeccao><Analise itens={analiseMedia(d)} /></section>} />
        <p className="parlamento-nota nota-fim">Fonte: <a href={d.url}>Entidade Reguladora para a Comunicação Social, Portal da Transparência</a>. Recolhido a {dataLonga(diaLx)}, às {horaLx.replace(":", "h")}. O capital de cada empresa relê-se aos poucos, ao longo de cerca de duas semanas.</p>
      </div>
    </Pagina>
  );
}
