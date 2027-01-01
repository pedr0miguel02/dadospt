import { primeiroAno } from "@/lib/camaras";
import { Ambito, NiveisContratos } from "@/components/contratos/Nivel";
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
  title: "Contratos públicos recentes, no país e em cada concelho",
  description: "Contratos publicados nos últimos dias no Portal BASE: objeto, entidade, empresa, valor e local de execução, com pesquisa e mapa por concelho.",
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
          <h1>Contratos públicos recentes</h1>
          <p className="tema-resumo">Contratos publicados nos últimos dias por serviços do Estado, câmaras, hospitais e escolas, com o objeto, a empresa, o valor e o concelho de execução.</p>
          <p className="parlamento-nota">Contratos publicados no Portal BASE até {dataLonga(d.ate)}, lidos a {dataHora(d.atualizado)}. O site lê o portal ao fim da tarde e de manhã cedo, porque o IMPIC reserva o horário das 9h às 18h para as pesquisas das pessoas. Os contratos publicados entretanto estão no <a href="https://www.base.gov.pt/Base4/pt/pesquisa/?type=contratos" rel="noopener">Portal BASE</a>. Valores sem IVA.</p>
        </header>
        <NiveisContratos ativo="pais"><b>A lista começa com todo o país e todas as entidades públicas.</b> Escolha um município no campo ou no mapa para ver só esse concelho.</NiveisContratos>

        <section className="parlamento-seccao" aria-labelledby="crc-lista">
          <TituloSeccao id="crc-lista">
            Contratos por dia e por município
            <Info sobre="a lista"><Ler>Na linha de dias, cada círculo é um dia e o tamanho é o valor dos contratos publicados. No mapa, cada círculo é um concelho. Escolha um dia ou um concelho para ver os contratos na lista.</Ler>Todos os contratos publicados nos últimos {d.dias.length} dias. Ao escolher um município, são apresentados os contratos com esse local de execução e os da câmara municipal, ou só estes. Os da câmara de outras datas estão na página do município. O local é o que a entidade registou; muitos contratos têm apenas «Portugal» e, se não forem de uma câmara, não aparecem em nenhum concelho. A data é a de publicação no BASE. Quando o contrato é com uma pessoa singular, o nome não aparece e, em vez do texto do contrato, está a descrição do tipo de compra.</Info>
          </TituloSeccao>
          <Recentes inicial={recorte(d, dosUltimosDias(d).slice(0, 12))} dias={d.dias} faltam={d.faltam} historico={primeiroAno()} concelhos={lista.map((c) => ({ codigo: c.codigo, nome: c.nome, slug: c.slug, grupo: nomeGrupo(c) }))} />
        </section>

        <section className="parlamento-seccao" aria-labelledby="crc-analise">
          <TituloSeccao id="crc-analise">Principais resultados<Info sobre="esta análise">Textos gerados automaticamente a partir dos registos do BASE, com regras fixas. São atualizados todos os dias.</Info></TituloSeccao>
          <Ambito nivel="pais" />
          <Analise itens={analiseRecentes(d, Object.fromEntries(lista.map((c) => [c.codigo, c.nome])))} />
          <p className="parlamento-nota">Fonte: IMPIC, Portal BASE.</p>
        </section>

        <p className="parlamento-fonte">
          <span>
            Fonte: <a href="https://www.base.gov.pt" rel="noopener">IMPIC, Portal BASE</a>: o <a href={d.url} rel="noopener">ficheiro publicado em dados.gov.pt</a> e, para os dias que ainda não tem, o próprio portal. Cada linha abre o contrato no BASE; o
            nome de uma entidade ou de uma empresa abre a sua ficha em <Link href="/contratos/entidades">Contratos por entidade</Link>. Os totais de cada
            ano estão em <Link href="/contratos">Contratos públicos</Link>.
          </span>
        </p>
      </div>
    </Pagina>
  );
}
