import { IconeTema } from "@/components/IconeTema";
import { deLugar } from "@/lib/lugares";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import Link from "@/components/Ligacao";
import { Analise } from "@/components/Analise";
import { Recentes } from "@/components/contratos/recentes/Recentes";
import { Info, Ler } from "@/components/Info";
import { Pagina } from "@/components/Pagina";
import { PartilharPagina } from "@/components/PartilharPagina";
import { TituloSeccao } from "@/components/TituloSeccao";
import { cartaoRecentes } from "@/lib/cartoes/politica";
import { dataHora, dataLonga } from "@/lib/periodos";
import { analiseRecentes, dadosRecentes, dosUltimosDias, recorte } from "@/lib/recentes";
import { concelhos, DISTRITOS } from "@/lib/territorio";

import "../../parlamento/parlamento.css";
import "../contratos.css";
import "./recentes.css";

export const metadata: Metadata = {
  title: "Contratos públicos mais recentes, no país e em cada concelho",
  description: "Os contratos acabados de publicar no Portal BASE: o que foi comprado, que entidade comprou, a que empresa, por quanto e onde se executa. Com procura, um mapa por concelho e a ligação a cada contrato.",
  alternates: { canonical: "/contratos/recentes" },
};

export default async function ContratosRecentes() {
  const d = await dadosRecentes();
  if (!d || !d.contratos.length) notFound();
  const lista = await concelhos();
  const cartao = await cartaoRecentes();
  const nomeGrupo = (c: { codigo: string; distrito: string }) => (c.codigo.startsWith("3") ? "Madeira" : c.codigo.startsWith("4") ? "Açores" : `Distrito ${deLugar(DISTRITOS.find((x) => x.codigo === c.distrito)?.nome ?? "")}`);
  return (
    <Pagina>
      <div className="pagina-parlamento pagina-contratos pagina-recentes">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho">
            <Link href="/">Portugal</Link>
            <span aria-hidden="true">/</span>
            <Link href="/contratos">Contratos públicos</Link>
          </nav>
          {cartao && <PartilharPagina cartao={cartao} />}
        </div>
        <header className="tema-cabeca parlamento-cabeca">
          <IconeTema tema="recentes" tamanho={72} classe="tema-icone" />
          <h1>Contratos acabados de publicar</h1>
          <p className="tema-resumo">
            O que o Estado, as câmaras, os hospitais e as escolas acabaram de contratar: o que foi comprado, a quem, por quanto e em que
            concelho se executa.
          </p>
          <p className="parlamento-nota">Contratos publicados no Portal BASE até {dataLonga(d.ate)}. O IMPIC atualiza o ficheiro cerca de duas vezes por semana. Valores sem IVA, lidos a {dataHora(d.atualizado)}.</p>
        </header>

        <section className="parlamento-seccao" aria-labelledby="crc-lista">
          <TituloSeccao id="crc-lista">
            Dia a dia, concelho a concelho
            <Info sobre="a lista"><Ler>Cada círculo de cima é um dia e o tamanho é o valor dos contratos publicados. No mapa, cada círculo é um concelho. Escolha um dia ou um concelho para ver os contratos na lista.</Ler>Todos os contratos publicados nos últimos {d.dias.length} dias do ficheiro do IMPIC. Ao escolher um concelho, vêem-se também os anteriores, até aos últimos 25 publicados. O concelho é o do local de execução que a entidade registou, e não o da sede de quem contrata; os contratos registados só com «Portugal» não têm concelho. A data é a de publicação no BASE. Quando o contrato é com uma pessoa singular, o nome não aparece e, em vez do texto do contrato, está a descrição do tipo de compra.</Info>
          </TituloSeccao>
          <Recentes inicial={recorte(d, dosUltimosDias(d).slice(0, 12))} dias={d.dias} concelhos={lista.map((c) => ({ codigo: c.codigo, nome: c.nome, slug: c.slug, grupo: nomeGrupo(c) }))} />
        </section>

        <section className="parlamento-seccao" aria-labelledby="crc-analise">
          <TituloSeccao id="crc-analise">O que se publicou<Info sobre="esta análise">Frases escritas automaticamente a partir dos registos do BASE, com regras fixas. Mudam em cada ficheiro novo.</Info></TituloSeccao>
          <Analise itens={analiseRecentes(d, Object.fromEntries(lista.map((c) => [c.codigo, c.nome])))} />
          <p className="parlamento-nota">Fonte: IMPIC, Portal BASE.</p>
        </section>

        <p className="parlamento-fonte">
          <span>
            Fonte: <a href={d.url} rel="noopener">IMPIC, contratos públicos do Portal BASE, em dados.gov.pt</a>. Cada linha abre o contrato no BASE; o
            nome de uma entidade ou de uma empresa abre a sua ficha em <Link href="/contratos/lupa">Contratos à lupa</Link>. Os totais de cada
            ano estão em <Link href="/contratos">Contratos públicos</Link>.
          </span>
        </p>
      </div>
    </Pagina>
  );
}
