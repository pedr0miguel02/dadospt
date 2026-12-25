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
  "protecao-social": [{ href: "/seguranca-social", nome: "A Segurança Social em cada concelho" }, { href: "/creches-e-lares", nome: "Creches e lares" }],
  populacao: [{ href: "/censos", nome: "Os censos, de 1864 a 2021" }, { href: "/nomes", nome: "Os nomes dos bebés" }, { href: "/migracoes", nome: "Migrações" }],
  "energia-e-ambiente": [
    { href: "/poluentes", nome: "O que vai para o ar" },
    { href: "/emissoes-industriais", nome: "Emissões industriais" },
    { href: "/agua-da-torneira", nome: "A água da torneira" },
    { href: "/albufeiras", nome: "Albufeiras" },
    { href: "/eletricidade", nome: "De onde vem a eletricidade" },
    { href: "/simuladores/conta-da-luz", nome: "A sua conta da luz" },
    { href: "/centrais-eletricas", nome: "As centrais elétricas no mapa" },
    { href: "/minas", nome: "Minas, pedreiras e águas minerais" },
    { href: "/areas-protegidas", nome: "As áreas protegidas" },
    { href: "/relevo", nome: "O relevo de Portugal" },
    { href: "/geologia", nome: "A geologia de Portugal" },
    { href: "/rios", nome: "Os rios de Portugal" },
    { href: "/mar", nome: "O mar português" },
    { href: "/incendios", nome: "Incêndios rurais" },
    { href: "/lixo", nome: "O lixo que fazemos" },
    { href: "/combustiveis", nome: "Combustíveis" },
    { href: "/aguas-balneares", nome: "Águas balneares" },
    { href: "/praias", nome: "Praias" },
  ],
  "agricultura-e-pescas": [{ href: "/do-campo-a-mesa", nome: "Do campo à mesa" }, { href: "/mar", nome: "O mar português e a pesca" }],
  economia: [{ href: "/conjuntura", nome: "Conjuntura económica" }, { href: "/precos-na-europa", nome: "Preços na Europa" }, { href: "/jogo-online", nome: "Jogo online" }],
  "emprego-e-rendimentos": [{ href: "/trabalho", nome: "Mercado de trabalho" }, { href: "/emprego-publico", nome: "Quem trabalha para o Estado" }],
  "comercio-externo": [{ href: "/comercio-com-o-mundo", nome: "O que vendemos e compramos ao mundo" }, { href: "/do-campo-a-mesa", nome: "Do campo à mesa" }],
  habitacao: [{ href: "/habitacao", nome: "Mercado da habitação" }],
  "cultura-e-desporto": [{ href: "/historia-de-portugal", nome: "História de Portugal" }, { href: "/cinema", nome: "O cinema em Portugal" }, { href: "/desporto", nome: "O país em campo" }],
  "justica-e-seguranca": [{ href: "/crime", nome: "O crime, das queixas às prisões" }, { href: "/tribunais", nome: "O tempo da justiça" }],
  saude: [{ href: "/hospitais", nome: "Hospitais do SNS perto de si" }, { href: "/listas-de-espera", nome: "As listas de espera" }, { href: "/urgencias", nome: "As urgências, dia a dia" }, { href: "/emergencia-medica", nome: "Quando se liga para o 112" }, { href: "/internamentos", nome: "Porque se vai parar ao hospital" }, { href: "/medicamentos", nome: "Os medicamentos" }, { href: "/ensaios-clinicos", nome: "Os ensaios clínicos" }, { href: "/causas-de-morte", nome: "De que se morre" }],
  "financas-publicas": [{ href: "/contas-do-estado", nome: "Contas do Estado" }, { href: "/orcamento", nome: "Orçamento do Estado" }, { href: "/apoios-publicos", nome: "Apoios públicos" }, { href: "/patrimonio-doado", nome: "O património que o Estado deu" }, { href: "/tribunal-de-contas", nome: "O que o Tribunal de Contas foi ver" }, { href: "/beneficios-fiscais", nome: "Benefícios fiscais" }],
  educacao: [{ href: "/pisa", nome: "O que sabem os alunos (PISA)" }, { href: "/escolas", nome: "As escolas, uma a uma" }, { href: "/cursos-superiores", nome: "Cursos superiores" }],
  turismo: [{ href: "/turismo", nome: "Quem nos visita, quando e onde" }, { href: "/alojamento-local", nome: "Alojamento local" }],
  transportes: [{ href: "/voos", nome: "Para onde se voa de Portugal" }, { href: "/acidentes-na-estrada", nome: "Os acidentes na estrada" }, { href: "/transportes", nome: "Transportes públicos" }],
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
            {(g.itens.length + doINE.length + doEurostat.length + doBP.length + deFontes.length).toLocaleString("pt-PT").replace(/\s/g, "\u202f")} indicadores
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
