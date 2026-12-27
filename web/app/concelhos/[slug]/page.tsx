import { deLugar } from "@/lib/lugares";
import type { Metadata } from "next";
import Link from "@/components/Ligacao";
import { notFound } from "next/navigation";

import "@/components/eleicoes/eleicoes.css";
import { HistoricoCamara } from "@/components/eleicoes/HistoricoCamara";
import { ContratosCamara } from "@/components/contratos/ContratosCamara";
import { RecentesConcelho } from "@/components/contratos/recentes/RecentesConcelho";
import { FinancasCamara } from "@/components/autarquias/FinancasCamara";
import { FundosConcelho } from "@/components/fundos/FundosConcelho";
import { MeteoConcelho } from "@/components/meteorologia/MeteoConcelho";
import { ServicosConcelho } from "@/components/servicos/ServicosConcelho";
import { IrParaTerritorio } from "@/components/IrParaTerritorio";
import { AcoesConcelho } from "@/components/concelho/AcoesConcelho";
import { CamaraHoje } from "@/components/concelho/CamaraHoje";
import { EnergiaConcelho } from "@/components/concelho/EnergiaConcelho";
import { EscolasConcelho } from "@/components/concelho/EscolasConcelho";
import { CrechesConcelho, OutrosDados } from "@/components/concelho/MaisConcelho";
import { MapaLugar } from "@/components/concelho/MapaLugar";
import { SoloConcelho } from "@/components/concelho/SoloConcelho";
import { NavLocal } from "@/components/NavLocal";
import { Pagina } from "@/components/Pagina";
import { PerfilTerritorio } from "@/components/PerfilTerritorio";
import { Analise } from "@/components/Analise";
import { Info } from "@/components/Info";
import { RosaPosicoes } from "@/components/territorio/RosaPosicoes";
import { TituloSeccao } from "@/components/TituloSeccao";
import { analiseTerritorio } from "@/lib/analiseTerritorio";
import { energiaDoConcelho } from "@/lib/energiaConcelhos";
import { fundosDoConcelho } from "@/lib/fundos";
import { fichaDoConcelho } from "@/lib/lupa";
import { escolasEm, outrosDados, soloDoConcelho } from "@/lib/maisConcelho";
import { regiaoDoConcelho } from "@/lib/grupos";
import { MEDIDAS, petalas } from "@/lib/perfis";
import { brasao } from "@/lib/brasoes";
import { nomeComprido } from "@/lib/texto";
import { servicosDoConcelho } from "@/lib/servicosPublicos";
import { concelhos, DISTRITOS, porTema, valoresDoConcelho } from "@/lib/territorio";

import { cartaoConcelho } from "@/lib/cartoes/territorio";
import { PartilharPagina } from "@/components/PartilharPagina";
export const dynamicParams = false;

export async function generateStaticParams() {
  return (await concelhos()).map((c) => ({ slug: c.slug }));
}

type Params = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const c = (await concelhos()).find((x) => x.slug === slug);
  if (!c) return {};
  return {
    title: `${c.nome} em números`,
    description: `Indicadores oficiais do INE para o concelho ${deLugar(c.nome)}: população, habitação, rendimentos, saúde e educação, comparados com os outros concelhos e com o país. Também as contas da câmara, os contratos, a eletricidade, a ocupação do solo e as escolas.`,
    alternates: { canonical: `/concelhos/${slug}` },
    openGraph: { images: [{ url: `/partilha/concelhos/${c.codigo}.jpg`, width: 1200, height: 630, alt: `${c.nome}: brasão do município e localização no mapa de Portugal` }] },
    twitter: { card: "summary_large_image", images: [`/partilha/concelhos/${c.codigo}.jpg`] },
  };
}

function deDistrito(nome: string): string {
  return nome.startsWith("Região") ? `da ${nome}` : `do distrito ${deLugar(nome)}`;
}

export default async function PaginaConcelho({ params }: Params) {
  const { slug } = await params;
  const todos = await concelhos();
  const c = todos.find((x) => x.slug === slug);
  if (!c) notFound();
  const distrito = DISTRITOS.find((d) => d.codigo === c.distrito)!;
  const valores = valoresDoConcelho(c.codigo);
  const cartao = cartaoConcelho(c, distrito.nome, valores);
  const vizinhos = todos.filter((x) => x.distrito === c.distrito && x.codigo !== c.codigo);
  const b = brasao(c.codigo);
  const rosa = petalas(valores, MEDIDAS);
  const analise = analiseTerritorio(valores, MEDIDAS, { codigo: c.codigo, entre: (n) => (n === 308 ? "os 308 concelhos" : `os ${n} concelhos com valor`) });
  const sub = await regiaoDoConcelho(c.codigo);
  const energia = energiaDoConcelho(c.codigo), solo = soloDoConcelho(c.codigo), escolas = escolasEm(c.codigo), outros = outrosDados(c.codigo);
  const indice = ([
    [analise.length > 2, "analise", "Resultados"], [valores.length > 0, `perfil-${porTema(valores)[0]?.tema}`, "Indicadores"], [true, "ele-historico-titulo", "Eleições"], [true, "cm-camara-titulo", "Contas da câmara"],
    [true, "ct-camara-titulo", "Contratos"], [fundosDoConcelho(c.codigo), "fu-concelho-titulo", "Fundos europeus"], [energia, "eletricidade-concelho", "Eletricidade"], [solo, "solo-concelho", "Solo"], [true, "mt-concelho-titulo", "Meteorologia"],
    [escolas, "escolas-concelho", "Escolas"], [c.distrito < "20", "creches-concelho", "Creches e lares"], [servicosDoConcelho(c.codigo).length, "svc-titulo", "Atendimento"], [outros.length, "outros-dados", "Outros dados"],
  ] as [unknown, string, string][]).flatMap(([ha, id, rotulo]) => (ha ? [{ id, rotulo }] : []));
  return (
    <Pagina>
      <div className="pagina-territorio">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho">
            <Link href="/">Portugal</Link>
            <span aria-hidden="true">/</span>
            <Link href="/concelhos">Concelhos</Link>
            <span aria-hidden="true">/</span>
            <Link href={`/distritos/${distrito.slug}`}>{distrito.nome}</Link>
          </nav>
          {cartao && <PartilharPagina cartao={cartao} />}
        </div>
        <div className="perfil-abertura">
          <header className="tema-cabeca">
            <div className="concelho-titulo">
              {b && <img className="concelho-brasao" src={b.src} width={b.largura} height={b.altura} alt={`Brasão do município ${deLugar(c.nome)}`} />}
              <h1 data-nome={`Concelho: ${c.nome}`} className={nomeComprido(c.nome) ? "nome-comprido" : undefined}>{c.nome}</h1>
            </div>
            <p className="tema-resumo">
              Concelho {deDistrito(distrito.nome)}{sub && c.distrito < "20" && <>, na sub-região <Link href={`/regioes/${sub.slug}`}>{sub.nome}</Link></>}. {valores.length} indicadores do INE, cada um com o valor mais recente
              publicado para o concelho, a posição entre os concelhos (1.º é o valor mais alto) e o valor do país.
            </p>
            <CamaraHoje codigo={c.codigo} />
            <IrParaTerritorio
              rotulo="Outro concelho"
              tipo="concelho"
              valor={c.slug}
              lista="/dados/concelhos.json"
              atual={{ valor: c.slug, rotulo: c.nome, grupo: distrito.nome }}
            />
            <AcoesConcelho slug={c.slug} nome={c.nome} />
          </header>
          <MapaLugar
            nome={c.nome}
            este={c.codigo}
            distrito={c.distrito}
            dentro={todos.filter((x) => x.distrito === c.distrito)}
            legenda={`${distrito.nome.startsWith("Região") ? distrito.nome : `Distrito ${deLugar(distrito.nome)}`}: ${todos.filter((x) => x.distrito === c.distrito).length} concelhos. Escolha outro no mapa.`}
          />
        </div>
        <NavLocal seccoes={indice} titulo={c.nome} />
        {analise.length > 2 && (
          <section className="tg-seccao tg-primeira" aria-labelledby="analise">
            <TituloSeccao base="" id="analise">
              Principais resultados
              <Info sobre="esta análise">Textos gerados automaticamente a partir dos dados publicados, com as mesmas regras em todos os concelhos. São atualizados com cada novo valor.</Info>
            </TituloSeccao>
            <Analise itens={analise} />
            <p className="ranking-nota">Fonte: INE.</p>
          </section>
        )}
        {rosa.length > 5 && (
          <section className="tg-seccao tg-antes" aria-labelledby="perfil">
            <TituloSeccao base="" id="perfil" ler={<>Cada pétala é um indicador e a cor é o assunto. Quanto mais comprida, mais alto é o valor deste concelho entre os 308. Um valor mais alto não significa um resultado melhor. Toque numa pétala para ver o número.</>}>Perfil do concelho</TituloSeccao>
            <RosaPosicoes petalas={rosa} entre="os concelhos" />
            <p className="ranking-nota">Fonte: INE.</p>
          </section>
        )}
        <PerfilTerritorio valores={valores} nomeTerritorio={c.nome} />
        <HistoricoCamara codigo={c.codigo} nome={c.nome} />
        <FinancasCamara codigo={c.codigo} nome={c.nome} slug={c.slug} />
        <ContratosCamara concelho={c} ficha={await fichaDoConcelho(c.codigo)} />
        <RecentesConcelho codigo={c.codigo} nome={c.nome} slug={c.slug} />
        <FundosConcelho codigo={c.codigo} />
        {energia && <EnergiaConcelho d={energia} nome={c.nome} />}
        {solo && <SoloConcelho c={solo.c} anos={solo.anos} nome={c.nome} />}
        <MeteoConcelho codigo={c.codigo} nome={c.nome} distrito={c.distrito} nomeDistrito={distrito.nome} />
        {escolas && <EscolasConcelho d={escolas} nome={c.nome} />}
        <CrechesConcelho codigo={c.codigo} nome={c.nome} />
        <ServicosConcelho codigo={c.codigo} nome={c.nome} />
        <OutrosDados cartoes={outros} />
        {vizinhos.length > 0 && (
          <section className="perfil-vizinhos" aria-labelledby="vizinhos">
            <h2 id="vizinhos">Outros concelhos {deDistrito(distrito.nome)}</h2>
            <ul>
              {vizinhos.map((v) => <li key={v.codigo}><Link href={`/concelhos/${v.slug}`}>{v.nome}</Link></li>)}
            </ul>
          </section>
        )}
        <p className="ranking-nota">
          Fonte: Instituto Nacional de Estatística (INE). A fonte de cada valor está na página do indicador.
          {b && <> Brasão do município e presidente da Câmara: Direção-Geral das Autarquias Locais, <a href={b.pagina} rel="noopener">Portal Autárquico</a>.</>}
          {" "}Lojas do Cidadão e Espaços Cidadão: Agência para a Reforma Tecnológica do Estado (dados.gov.pt, CC BY 4.0).
          {" "}Símbolos dos partidos: registo do Tribunal Constitucional. Limites dos concelhos: CAOP, Direção-Geral do Território.
          {c.distrito >= "20" && <>{" "}As fontes da eletricidade, da ocupação do solo, das escolas, das creches e dos lares só publicam valores por concelho para o continente.</>}
        </p>
      </div>
    </Pagina>
  );
}
