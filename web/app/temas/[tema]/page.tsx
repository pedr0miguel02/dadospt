import type { Metadata } from "next";

import { dadosAguas } from "@/lib/aguasBalneares";
import Link from "@/components/Ligacao";
import { notFound } from "next/navigation";

import { IndicadoresINETema } from "@/components/baseDados/IndicadoresINETema";
import { IconeTema } from "@/components/IconeTema";
import { Pagina } from "@/components/Pagina";
import { PortugalEntre27, type LinhaUE } from "@/components/PortugalEntre27";
import { ListaResumos } from "@/components/Resumos";
import { indicadoresINEDoTema } from "@/lib/catalogoIne";
import { itensBPortugalDoTema, itensFontesDoTema } from "@/lib/catalogoBPortugal";
import { itensEurostatDoTema } from "@/lib/catalogoEurostat";
import { indicadoresEuropeus, resumosPorTema } from "@/lib/dados";
import { anoDoCodigo, rotuloCodigoPeriodo } from "@/lib/ine";
import { periodoLongo } from "@/lib/periodos";
import { TEMAS } from "@/lib/temas";

import { cartaoTema } from "@/lib/cartoes/dia";
import { PartilharPagina } from "@/components/PartilharPagina";
export const dynamicParams = false;

export function generateStaticParams() {
  return resumosPorTema().map((g) => ({ tema: g.tema.id }));
}

type Params = { params: Promise<{ tema: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { tema } = await params;
  const t = TEMAS.find((x) => x.id === tema);
  return t ? { title: `${t.nome} em Portugal`, description: `${t.resumo} Indicadores oficiais sobre Portugal.`, alternates: { canonical: `/temas/${tema}` } } : {};
}

/** Páginas próprias de cada tema, ligadas por baixo do título. */
const VER_TAMBEM: Record<string, { href: string; nome: string }[]> = {
  "protecao-social": [{ href: "/seguranca-social", nome: "Segurança Social" }, { href: "/creches-e-lares", nome: "Creches e lares" }],
  populacao: [{ href: "/censos", nome: "Censos desde 1864" }, { href: "/nomes", nome: "Nomes dos bebés" }, { href: "/casamentos-e-divorcios", nome: "Casamentos e divórcios" }, { href: "/migracoes", nome: "Migrações" }],
  "energia-e-ambiente": [
    { href: "/poluentes", nome: "Emissões de poluentes" },
    { href: "/emissoes-industriais", nome: "Emissões industriais" },
    { href: "/agua-da-torneira", nome: "Água da torneira" },
    { href: "/albufeiras", nome: "Albufeiras" },
    { href: "/eletricidade", nome: "Eletricidade" },
    { href: "/simuladores/conta-da-luz", nome: "Fatura da eletricidade" },
    { href: "/centrais-eletricas", nome: "Centrais elétricas" },
    { href: "/minas", nome: "Minas e pedreiras" },
    { href: "/ocupacao-do-solo", nome: "Ocupação do solo" },
    { href: "/areas-protegidas", nome: "Áreas protegidas" },
    { href: "/relevo", nome: "Relevo" },
    { href: "/geologia", nome: "Geologia" },
    { href: "/rios", nome: "Rios e bacias hidrográficas" },
    { href: "/mar", nome: "Mar português" },
    { href: "/incendios", nome: "Incêndios rurais" },
    { href: "/lixo", nome: "Resíduos urbanos" },
    { href: "/combustiveis", nome: "Combustíveis" },
    { href: "/aguas-balneares", nome: "Águas balneares" },
    { href: "/praias", nome: "Praias" },
  ],
  "agricultura-e-pescas": [{ href: "/do-campo-a-mesa", nome: "Produção e consumo de alimentos" }, { href: "/mar", nome: "Mar português" }],
  economia: [{ href: "/conjuntura", nome: "Conjuntura económica" }, { href: "/precos-na-europa", nome: "Preços na Europa" }, { href: "/jogo-online", nome: "Jogo online" }],
  "emprego-e-rendimentos": [{ href: "/trabalho", nome: "Mercado de trabalho" }, { href: "/emprego-publico", nome: "Emprego público" }, { href: "/rendimentos-e-irs", nome: "Rendimentos e IRS" }, { href: "/greves", nome: "Greves" }],
  "comercio-externo": [{ href: "/comercio-com-o-mundo", nome: "Comércio internacional" }, { href: "/do-campo-a-mesa", nome: "Produção e consumo de alimentos" }],
  habitacao: [{ href: "/habitacao", nome: "Mercado da habitação" }],
  "cultura-e-desporto": [{ href: "/historia-de-portugal", nome: "História de Portugal" }, { href: "/cinema", nome: "Cinema" }, { href: "/desporto", nome: "Desporto" }, { href: "/cultura", nome: "Museus, espetáculos e livros" }],
  "justica-e-seguranca": [{ href: "/crime", nome: "Criminalidade" }, { href: "/tribunais", nome: "Tribunais" }, { href: "/bombeiros", nome: "Bombeiros" }, { href: "/defesa", nome: "Defesa" }],
  saude: [{ href: "/habitos-de-saude", nome: "Hábitos de saúde" }, { href: "/hospitais", nome: "Hospitais do SNS" }, { href: "/listas-de-espera", nome: "Listas de espera" }, { href: "/urgencias", nome: "Urgências hospitalares" }, { href: "/emergencia-medica", nome: "Emergência médica" }, { href: "/internamentos", nome: "Internamentos" }, { href: "/medicamentos", nome: "Medicamentos" }, { href: "/ensaios-clinicos", nome: "Ensaios clínicos" }, { href: "/causas-de-morte", nome: "Mortalidade" }, { href: "/alertas-alimentares", nome: "Alertas alimentares" }],
  "financas-publicas": [{ href: "/contas-do-estado", nome: "Contas do Estado" }, { href: "/empresas-do-estado", nome: "Empresas do Estado" }, { href: "/orcamento", nome: "Orçamento do Estado" }, { href: "/apoios-publicos", nome: "Apoios públicos" }, { href: "/patrimonio-doado", nome: "Património público doado" }, { href: "/tribunal-de-contas", nome: "Tribunal de Contas" }, { href: "/beneficios-fiscais", nome: "Benefícios fiscais" }],
  educacao: [{ href: "/pisa", nome: "Resultados do PISA" }, { href: "/exames-nacionais", nome: "Exames nacionais" }, { href: "/escolas", nome: "Escolas" }, { href: "/cursos-superiores", nome: "Cursos superiores" }],
  turismo: [{ href: "/turismo", nome: "Turistas e dormidas" }, { href: "/alojamento-local", nome: "Alojamento local" }],
  empresas: [{ href: "/empresas", nome: "Criação e dissolução de empresas" }, { href: "/empresas-do-estado", nome: "Empresas do Estado" }],
  "banca-e-credito": [{ href: "/meios-de-pagamento", nome: "Meios de pagamento" }, { href: "/habitacao", nome: "Mercado da habitação" }],
  transportes: [{ href: "/voos", nome: "Voos e aeroportos" }, { href: "/acidentes-na-estrada", nome: "Acidentes rodoviários" }, { href: "/transportes", nome: "Mapa dos transportes" }, { href: "/em-movimento", nome: "Em movimento" }, { href: "/espaco-aereo", nome: "Espaço aéreo" }, { href: "/metros-da-europa", nome: "Metros da União Europeia" }],
};

export default async function PaginaTema({ params }: Params) {
  const { tema } = await params;
  const grupos = resumosPorTema();
  const i = grupos.findIndex((x) => x.tema.id === tema);
  if (i < 0) notFound();
  const g = grupos[i];
  const cartao = cartaoTema(g.tema, g.itens);
  const anterior = grupos[(i - 1 + grupos.length) % grupos.length].tema;
  const seguinte = grupos[(i + 1) % grupos.length].tema;
  const naEuropa = new Set(indicadoresEuropeus().map((x) => x.slug));
  // Com comparação europeia: os de página própria que a têm e todos os do Eurostat (contados mais abaixo)
  const nEuropaSite = g.itens.filter((r) => naEuropa.has(r.slug)).length;
  // Portugal entre os 27: os indicadores deste tema com comparação europeia, pela ordem do tema
  const ordem = new Map(g.itens.map((r, k) => [r.slug, k]));
  const naUE: LinhaUE[] = indicadoresEuropeus()
    .filter((e) => ordem.has(e.slug) && e.ambito === "UE" && e.paises.filter((p) => !/^(EU|EA)/.test(p.codigo)).length >= 20)
    .sort((a, b) => (ordem.get(a.slug) ?? 0) - (ordem.get(b.slug) ?? 0))
    .map((e) => ({
      slug: e.slug,
      nome: e.nome,
      unidade: e.unidade,
      casas: e.casas,
      periodo: periodoLongo(e.periodo, e.freq).replace(/^./, (c) => c.toUpperCase()),
      paises: e.paises.filter((p) => !/^(EU|EA)/.test(p.codigo)),
      ue: e.paises.find((p) => p.codigo === "EU27_2020")?.valor ?? null,
      medida: e.medida,
    }));

  // Os outros indicadores sobre o tema, sem página própria (lista em catalogo/ine-indicadores.json;
  // os que já têm página no site não se repetem)
  const doINE = indicadoresINEDoTema(g.tema.id, rotuloCodigoPeriodo, anoDoCodigo);
  // ... e os do Eurostat sem página própria (catalogo/eurostat-indicadores.json)
  const doEurostat = itensEurostatDoTema(g.tema.id);
  // ... e os do Banco de Portugal (catalogo/bportugal-indicadores.json)
  const doBP = itensBPortugalDoTema(g.tema.id);
  // ... e os do BCE, da Comissão Europeia, do SNS, da OCDE e do Banco Mundial
  const deFontes = itensFontesDoTema(g.tema.id);

  return (
    <Pagina>
      <div className="pagina-tema">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho">
            <Link href="/">Portugal</Link>
            <span aria-hidden="true">/</span>
            <span>Temas</span>
          </nav>
          {cartao && <PartilharPagina cartao={cartao} />}
        </div>
        <header className="tema-cabeca">
          <IconeTema tema={g.tema.id} tamanho={72} classe="tema-icone" />
          <h1>{g.tema.nome}</h1>
          <p className="tema-resumo">{g.tema.resumo}</p>
          <p className="tema-contagem">
            {(g.itens.length + doINE.length + doEurostat.length + doBP.length + deFontes.length).toLocaleString("pt-PT", { useGrouping: "always" }).replace(/\s/g, "\u00a0")} indicadores
            {nEuropaSite + doEurostat.length > 0 && <>, {nEuropaSite + doEurostat.length} com comparação europeia</>}.
          </p>
        </header>
        {VER_TAMBEM[g.tema.id] && (
          <ul className="ver-tambem">
            {VER_TAMBEM[g.tema.id].filter((v) => v.href !== "/aguas-balneares" || dadosAguas()).map((v) => <li key={v.href}><Link href={v.href}><IconeTema tema={g.tema.id} tamanho={18} />{v.nome}</Link></li>)}
          </ul>
        )}
        <ListaResumos itens={g.itens} morfar europa={[...naEuropa]} />
        {naUE.length > 0 && <PortugalEntre27 linhas={naUE} />}
        {doINE.length + doEurostat.length + doBP.length + deFontes.length > 0 && <IndicadoresINETema itens={doINE} eurostat={doEurostat} bportugal={doBP} fontes={deFontes} tema={g.tema.nome} />}
        <nav className="paginacao" aria-label="Outros temas">
          <Link href={`/temas/${anterior.id}`} className="paginacao-ligacao" rel="prev">
            <span className="paginacao-rotulo">Tema anterior</span>
            <span className="paginacao-titulo"><IconeTema tema={anterior.id} tamanho={22} />{anterior.nome}</span>
          </Link>
          <Link href={`/temas/${seguinte.id}`} className="paginacao-ligacao seguinte" rel="next">
            <span className="paginacao-rotulo">Tema seguinte</span>
            <span className="paginacao-titulo"><IconeTema tema={seguinte.id} tamanho={22} />{seguinte.nome}</span>
          </Link>
        </nav>
      </div>
    </Pagina>
  );
}
