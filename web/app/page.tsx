import type { Metadata } from "next";
import Link from "@/components/Ligacao";

import { CaixaProcura } from "@/components/CaixaProcura";
import { MeusConcelhos } from "@/components/MeusConcelhos";
import { MeusIndicadores } from "@/components/MeusIndicadores";
import { Pagina } from "@/components/Pagina";
import { Barometro } from "@/components/inicio/Barometro";
import { Abertura } from "@/components/inicio/Abertura";
import { Pais } from "@/components/inicio/Pais";
import { Temas } from "@/components/inicio/Temas";
import { MosaicoContas } from "@/components/contasEstado/MosaicoContas";
import { Portas } from "@/components/inicio/Portas";
import { contasInicio, mapaVivo } from "@/lib/inicio";
import { Sumario } from "@/components/Sumario";
import { itensEurostat } from "@/lib/catalogoEurostat";
import { totalIndicadores, totalPorTema } from "@/lib/contagem";
import { indicadoresEuropeus, paginaPorSlug, publicacoesRecentes, resumo, resumosPorTema, ultimaRecolha, type Resumo } from "@/lib/dados";
import { dataCurta, dataHora, periodoCurto } from "@/lib/periodos";
import { URL_SITE, X_URL } from "@/lib/site";

import { cartaoInicio } from "@/lib/cartoes/explorar";
import { PartilharPagina } from "@/components/PartilharPagina";
import { TituloSeccao } from "@/components/TituloSeccao";
/** Os seis indicadores principais, por ordem, e o nome curto do separador. */
const PRINCIPAIS = ["inflacao", "crescimento-do-pib", "desemprego", "salario-medio", "preco-das-casas", "divida-publica"];
const NOME_CURTO: Record<string, string> = { "crescimento-do-pib": "Crescimento do PIB", desemprego: "Desemprego" };


export const metadata: Metadata = { alternates: { canonical: "/" } };

// Nome do site nos resultados da Google (a Google lê-o só na página inicial).
const DADOS_SITE = JSON.stringify({
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: "Lusómetro",
  alternateName: "Lusometro",
  url: `${URL_SITE}/`,
  sameAs: [X_URL],
});

export default async function Inicio() {
  const vivo = await mapaVivo();
  const contas = contasInicio();
  const principais: Resumo[] = PRINCIPAIS.map((s) => paginaPorSlug(s)).filter((p) => p !== null).map((p) => resumo(p, 10));
  const cartao = cartaoInicio(principais);
  const temas = resumosPorTema();
  const totalDoTema = totalPorTema();
  const recentes = publicacoesRecentes(7);
  // Todos os indicadores; com comparação europeia: os de página própria que a têm e todos os do Eurostat
  const total = totalIndicadores();
  const comEuropa = indicadoresEuropeus().length + itensEurostat().length;
  const recolha = ultimaRecolha();

  return (
    <Pagina>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: DADOS_SITE }} />
      <Abertura itens={principais.map((r) => ({ slug: r.slug, nome: NOME_CURTO[r.slug] ?? r.nome, serie: r.serie }))} />
      <div className="inicio-procura">
        <CaixaProcura />
        <p>{total.toLocaleString("pt-PT").replace(/\s/g, "\u202f")} indicadores oficiais sobre Portugal, {comEuropa} com comparação europeia.</p>
        {cartao && <PartilharPagina cartao={cartao} />}
      </div>

      <MeusIndicadores />
      <MeusConcelhos />

      <section className="inicio-pais" aria-labelledby="pais"><Pais {...vivo} /></section>

      {contas && (
        <section className="inicio-contas">
          <MosaicoContas dados={contas} k={0}><Link href="/contas-do-estado" className="prt-mais" data-sem-imagem="">Ver as contas do Estado desde 1995</Link></MosaicoContas>
        </section>
      )}

      <Portas />

      <section className="inicio-temas" aria-labelledby="temas">
        <TituloSeccao id="temas" fonte="Lusómetro">Por onde quer começar</TituloSeccao>
        <Temas />
        <p className="inicio-todos"><Link href="/indicadores">Todos os indicadores</Link><Link href="/conjuntura">Conjuntura económica</Link><Link href="/habitacao">Mercado da habitação</Link><Link href="/trabalho">Mercado de trabalho</Link></p>
      </section>

      <section className="painel-seccao" aria-labelledby="painel">
        <TituloSeccao id="painel" fonte="Lusómetro, a partir da fonte oficial de cada indicador" ler={<>Cada traço é um indicador. Para a direita, a verde, os que melhoraram; para a esquerda, a vermelho, os que pioraram; a cinzento, os que ficaram iguais ou que não têm um lado melhor.</>}>O que melhorou e o que piorou</TituloSeccao>
        <Barometro temas={temas} totais={totalDoTema} />
      </section>

      <div className="inicio-fim">
        <section className="recentes" aria-labelledby="recentes">
          <TituloSeccao id="recentes" fonte="Fontes: as indicadas em cada linha">Atualizações recentes</TituloSeccao>
          <ol className="recentes-lista">
            {recentes.map((p) => (
              <li key={p.slug}>
                <time dateTime={p.data}>{dataCurta(p.data).replace(/ \d{4}$/, "")}</time>
                <Link href={`/indicadores/${p.slug}`}>{p.nome}</Link>
                <span>{p.revisto ? `Valores revistos (último: ${periodoCurto(p.periodo, p.freq)})` : `Último valor: ${periodoCurto(p.periodo, p.freq)}`}. {p.fonte}</span>
              </li>
            ))}
          </ol>
          <p className="recentes-nota">Data em que os valores de Portugal mudaram no site: um valor novo ou valores revistos pela fonte. <span data-sem-imagem=""><a href="/rss.xml" type="application/rss+xml">Seguir por RSS</a>, num leitor de notícias, sem conta nem email.</span>{recolha && ` Última verificação das fontes a ${dataHora(recolha)}.`}</p>
        </section>

        <nav className="inicio-outras" aria-labelledby="outras-formas">
          <TituloSeccao id="outras-formas" fonte="Lusómetro">Acompanhar os dados</TituloSeccao>
          <Sumario
            classe="sumario-uma"
            itens={[
              { href: "/calendario/publicacoes", nome: "Calendário de publicações", resumo: "Quando se espera o próximo valor de cada indicador.", icone: "calendario" },
              { href: "/comparar", nome: "Comparar indicadores", resumo: "Dois indicadores lado a lado, com o mesmo eixo do tempo.", icone: "comparar" },
              { href: "/semana", nome: "Esta semana em números", resumo: "Os valores novos dos últimos sete dias, com a variação de cada um.", icone: "hoje" },
              { href: "/fontes#estado", nome: "Estado de atualização", resumo: "Os indicadores em dia e os que esperam o valor seguinte da fonte.", icone: "infograficos" },
              { href: "/fontes", nome: "Fontes e metodologia", resumo: "De onde vem cada número e como é verificado.", icone: "fontes" },
            ]}
          />
        </nav>
      </div>
    </Pagina>
  );
}
