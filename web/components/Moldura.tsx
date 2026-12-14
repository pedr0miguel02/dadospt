import Link from "@/components/Ligacao";

import { dataCurta } from "@/lib/periodos";
import { CONTACTO, X_URL } from "@/lib/site";
import { TEMAS } from "@/lib/temas";

import { AlturaCabecalho } from "./AlturaCabecalho";
import { BotaoCafe } from "./BotaoCafe";
import { IconeX } from "./IconeX";
import { LigacaoNav } from "./LigacaoNav";
import { Marca } from "./Marca";
import { MarcaViva } from "./MarcaViva";
import { anosComPagina } from "@/lib/anos";
import { autarquicas, nacionais, regionais } from "@/lib/eleicoes";

import { MenuPainel, MenuTemas, type ItemMenu, type ItemMenuTema } from "./MenuTemas";
import { Procurar } from "./Procurar";
import { TrocaTema } from "./TrocaTema";

/** Época do Natal, em Lisboa: de 1 de dezembro ao Dia de Reis (6 de janeiro). Conta a data da compilação,
 *  que corre todos os dias com a recolha dos dados. */
function epocaNatal(): boolean {
  const [mes, dia] = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Lisbon", month: "2-digit", day: "2-digit" })
    .format(new Date()).split("-").map(Number);
  return mes === 12 || (mes === 1 && dia <= 6);
}

/** Gorro de Pai Natal no último «O» do nome, só na barra de cima e só na época do Natal. */
function GorroNatal() {
  return (
    <svg className="gorro-natal" viewBox="0 0 36 30" aria-hidden="true" focusable="false">
      <path className="gorro-pano" d="M5.5 21.5C6.5 12.5 11.5 4.5 19.5 3.6C25 3 29.5 6.5 32 12.6L28.6 14C27.6 11.6 26.2 10.6 24.8 11C26.8 14.5 28 18 28.6 21.5Z" />
      <path className="gorro-dobra" d="M20.5 6.2C23.5 6.6 26 9.4 27 12.4" />
      <circle className="gorro-pompom" cx="31.2" cy="13.6" r="3.4" />
      <rect className="gorro-pelo" x="4" y="19" width="26" height="6.5" rx="3.25" />
    </svg>
  );
}

export function Logotipo({ classe = "", anima = false, natal = false }: { classe?: string; anima?: boolean; natal?: boolean }) {
  return (
    <span className={`logo ${classe}`}>
      {anima ? <MarcaViva className="logo-sinal-viva" classe="logo-sinal" /> : <Marca classe="logo-sinal" />}
      <span className="logo-texto">
        <span className="logo-nome">
          {natal ? <>Lusómetr<span className="logo-o-natal">o<GorroNatal /></span></> : "Lusómetro"}
        </span>
        <span className="logo-sub">Um país em dados</span>
      </span>
    </span>
  );
}

/** As eleições do menu, por ordem alfabética, com quantas há e desde quando. */
export function menuEleicoes(): ItemMenu[] {
  const leg = nacionais("legislativas").eleicoes;
  const pres = nacionais("presidenciais").eleicoes;
  const eur = nacionais("europeias").eleicoes;
  const aut = autarquicas().eleicoes;
  const reg = regionais().eleicoes;
  const desde = (l: { id: string }[]) => l[0]?.id.slice(0, 4) ?? "";
  return [
    { href: "/parlamento/agenda", nome: "Agenda do Parlamento", icone: "parlamento", resumo: "O Plenário e as comissões, semana a semana, e quem está em cada comissão." },
    { href: "/eleicoes/autarquicas", nome: "Autárquicas", icone: "autarquicas", total: aut.length, resumo: `Câmaras, assembleias municipais e de freguesia, desde ${desde(aut)}.` },
    { href: "/contratos", nome: "Contratos públicos", icone: "financas-publicas", resumo: "O que o Estado e as autarquias contratam, e com quem, desde 2012." },
    { href: "/eleicoes/democracia", nome: "Desde o 25 de Abril", icone: "cravo", resumo: "Presidentes, governos e a Assembleia, dia a dia, desde 1974." },
    { href: "/eleicoes/europeias", nome: "Europeias", icone: "europeias", total: eur.length, resumo: `Parlamento Europeu, desde ${desde(eur)}.` },
    { href: "/financas-das-camaras", nome: "Finanças das câmaras", icone: "autarquicas", resumo: "As contas rubrica a rubrica, os impostos, a dívida e os trabalhadores de cada câmara." },
    { href: "/fundos-europeus", nome: "Fundos europeus", icone: "europa", resumo: "O que o PRR e o Portugal 2030 aprovaram e pagaram, por área e por concelho." },
    { href: "/eleicoes/legislativas", nome: "Legislativas", icone: "legislativas", total: leg.length, resumo: `Assembleia da República, desde a Constituinte de ${desde(leg)}.` },
    { href: "/orcamento", nome: "Orçamento do Estado", icone: "financas-publicas", resumo: "Como cada partido vota o Orçamento e as propostas de alteração." },
    { href: "/parlamento", nome: "Parlamento", icone: "parlamento", resumo: "Os deputados, as iniciativas e as votações da legislatura atual." },
    { href: "/eleicoes/presidenciais", nome: "Presidenciais", icone: "presidenciais", total: pres.length, resumo: `Presidente da República, desde ${desde(pres)}, com as segundas voltas.` },
    { href: "/presidente", nome: "Presidente da República", icone: "presidenciais", resumo: "Promulgações, vetos e decretos à espera de decisão." },
    { href: "/eleicoes/regionais", nome: "Regionais", icone: "regionais", total: reg.length, resumo: "Assembleias legislativas da Madeira e dos Açores." },
  ];
}

/** Os simuladores do menu, por ordem alfabética. */
export const MENU_SIMULADORES: ItemMenu[] = [
  { href: "/simuladores/a-minha-inflacao", nome: "A minha inflação", icone: "cabaz", resumo: "A subida dos preços do que compra, classe a classe." },
  { href: "/simuladores/credito-habitacao", nome: "Crédito à habitação", icone: "credito", resumo: "A prestação da casa com a Euribor, o spread e o prazo." },
  { href: "/simuladores/credito-automovel", nome: "Crédito automóvel", icone: "credito-auto", resumo: "A prestação, a TAEG e o imposto do selo do crédito para o carro." },
  { href: "/simuladores/dias-para-o-estado", nome: "Dias para o Estado", icone: "dia-fiscal", resumo: "Até que dia do ano o salário paga impostos." },
  { href: "/simuladores/escudos", nome: "Escudos e euros", icone: "escudos", resumo: "A conversão nos dois sentidos, à taxa fixa." },
  { href: "/simuladores/hondt", nome: "Método de Hondt", icone: "legislativas", resumo: "Quantos deputados com outros votos ou um círculo nacional." },
  { href: "/simuladores/imi", nome: "IMI", icone: "imi", resumo: "O imposto da casa com a taxa de cada município." },
  { href: "/simuladores/imt", nome: "IMT e imposto do selo", icone: "imt", resumo: "Os impostos a pagar na compra de uma casa, com o IMT Jovem." },
  { href: "/simuladores/irs", nome: "IRS", icone: "irs", resumo: "O imposto do ano, as deduções e o reembolso." },
  { href: "/simuladores/investimento", nome: "Investimento", icone: "investimento", resumo: "Juros compostos, comissões, impostos e inflação." },
  { href: "/simuladores/iuc", nome: "IUC", icone: "iuc", resumo: "O imposto anual de um carro ou de uma mota." },
  { href: "/simuladores/onde-fico", nome: "Onde fico eu?", icone: "decis", resumo: "O lugar do seu agregado na distribuição do rendimento." },
  { href: "/simuladores/inflacao", nome: "Poder de compra", icone: "inflacao", resumo: "Quanto vale hoje o dinheiro de outros anos." },
  { href: "/simuladores/custo-do-carro", nome: "Quanto custa ter carro", icone: "custo-carro", resumo: "Combustível, IUC, crédito e o resto, por ano e por quilómetro." },
  { href: "/simuladores/renda", nome: "Quanto sobe a minha renda", icone: "renda", resumo: "A nova renda com o coeficiente de atualização do ano." },
  { href: "/simuladores/salario-liquido", nome: "Salário líquido", icone: "salario", resumo: "O líquido, os descontos e o custo para a empresa." },
];

export function Cabecalho({ temas }: { temas: ItemMenuTema[] }) {
  return (
    <header className="cabecalho">
      <AlturaCabecalho />
      <div className="cabecalho-linha">
        <Link href="/" className="logo-ligacao">
          <Logotipo anima natal={epocaNatal()} />
          <span className="sr-only"> (página inicial)</span>
        </Link>
        <nav aria-label="Principal" className="nav-principal">
          <MenuTemas temas={temas} />
          <LigacaoNav href="/europa">Europa</LigacaoNav>
          <LigacaoNav href="/mundo">Mundo</LigacaoNav>
          <LigacaoNav href="/concelhos">Concelhos</LigacaoNav>
          <LigacaoNav href="/distritos">Distritos</LigacaoNav>
          <LigacaoNav href="/regioes">Regiões</LigacaoNav>
          <LigacaoNav href="/calendario">Calendário</LigacaoNav>
          <LigacaoNav href="/meteorologia">Meteorologia</LigacaoNav>
          <MenuPainel rotulo="Política" prefixo="/eleicoes" itens={menuEleicoes()} />
          <MenuPainel rotulo="Simuladores" prefixo="/simuladores" itens={MENU_SIMULADORES} />
          <LigacaoNav href="/indicadores" exato>Indicadores</LigacaoNav>
          <LigacaoNav href="/fontes">Metodologia</LigacaoNav>
        </nav>
        <div className="cabecalho-acoes">
          <BotaoCafe />
          <Procurar />
          <TrocaTema />
        </div>
      </div>
    </header>
  );
}

/** O ano mais recente com página "… em números". */
const ANO_RODAPE = anosComPagina().at(-1);

const FONTES = [
  { nome: "Instituto Nacional de Estatística", url: "https://www.ine.pt" },
  { nome: "Banco de Portugal", url: "https://bpstat.bportugal.pt" },
  { nome: "Eurostat", url: "https://ec.europa.eu/eurostat" },
  { nome: "Banco Central Europeu", url: "https://data.ecb.europa.eu" },
  { nome: "Comissão Europeia", url: "https://energy.ec.europa.eu/data-and-analysis/weekly-oil-bulletin_en" },
  { nome: "Portal da Transparência do SNS", url: "https://transparencia.sns.gov.pt" },
  { nome: "Instituto Português do Mar e da Atmosfera", url: "https://www.ipma.pt" },
  { nome: "Agência Portuguesa do Ambiente", url: "https://snirh.apambiente.pt" },
  { nome: "Agência Europeia do Ambiente", url: "https://www.eea.europa.eu" },
  { nome: "Turismo de Portugal", url: "https://dadosabertos.turismodeportugal.pt" },
  { nome: "Recuperar Portugal", url: "https://recuperarportugal.gov.pt" },
  { nome: "Agência para o Desenvolvimento e Coesão", url: "https://www.adcoesao.pt" },
  { nome: "Direção-Geral das Autarquias Locais", url: "https://portalautarquico.dgal.gov.pt" },
  { nome: "Ministério da Administração Interna", url: "https://www.sg.mai.gov.pt/pt/AdministracaoEleitoral/Resultadoseleitorais/Pages/default.aspx" },
  { nome: "Autoridade Tributária e Aduaneira", url: "https://www.portaldasfinancas.gov.pt" },
  { nome: "OCDE", url: "https://data-explorer.oecd.org" },
  { nome: "Banco Mundial", url: "https://data.worldbank.org" },
  { nome: "Direção-Geral de Energia e Geologia", url: "https://precoscombustiveis.dgeg.gov.pt" },
  { nome: "Diário da República", url: "https://diariodarepublica.pt" },
];

export function Rodape({ atualizado, total }: { atualizado: string | null; total: number }) {
  return (
    <footer className="rodape">
      <div className="rodape-grelha">
        <div className="rodape-sobre">
          <Logotipo classe="logo-rodape" />
          <p>
            {total.toLocaleString("pt-PT").replace(/\s/g, "\u202f")} indicadores sobre a economia, as finanças públicas e a sociedade portuguesa, recolhidos e validados
            automaticamente a partir das fontes oficiais. Sem estimativas próprias.
          </p>
          {atualizado && <p className="rodape-data">Última verificação das fontes: {dataCurta(atualizado)}.</p>}
          <div className="rodape-sociais">
            <a className="rodape-social" href={X_URL} rel="noopener me">
              <IconeX tamanho={15} />
              <span>Siga o Lusómetro no X</span>
            </a>
            <BotaoCafe classe="rodape-social" />
          </div>
        </div>
        <nav className="rodape-coluna rodape-coluna-temas" aria-label="Temas">
          <p className="rodape-titulo">Temas</p>
          <ul className="rodape-temas">
            {TEMAS.map((t) => <li key={t.id}><Link href={`/temas/${t.id}`}>{t.nome}</Link></li>)}
          </ul>
        </nav>
        <nav className="rodape-coluna" aria-label="Consultar">
          <p className="rodape-titulo">Consultar</p>
          <ul>
            <li><Link href="/indicadores">Todos os indicadores</Link></li>
            <li><Link href="/hoje">Hoje</Link></li>
            <li><Link href="/semana">Esta semana em números</Link></li>
            {ANO_RODAPE && <li><Link href={`/ano/${ANO_RODAPE}`}>{ANO_RODAPE} em números</Link></li>}
            <li><Link href="/infograficos">Portugal em infográficos</Link></li>
            <li><Link href="/europa">Portugal na Europa</Link></li>
            <li><Link href="/europa/regioes">As regiões na Europa</Link></li>
            <li><Link href="/mundo">Portugal no mundo</Link></li>
            <li><Link href="/concelhos">Concelhos</Link></li>
            <li><Link href="/concelhos/atlas">Atlas dos concelhos</Link></li>
            <li><Link href="/concelhos/encontrar">Encontrar concelhos</Link></li>
            <li><Link href="/servicos-publicos">Lojas e Espaços Cidadão</Link></li>
            <li><Link href="/seguranca-social">Segurança Social nos concelhos</Link></li>
            <li><Link href="/hospitais">Hospitais do SNS</Link></li>
            <li><Link href="/combustiveis">Combustíveis posto a posto</Link></li>
            <li><Link href="/distritos">Distritos</Link></li>
            <li><Link href="/regioes">Regiões</Link></li>
            <li><Link href="/migracoes">Migrações</Link></li>
            <li><Link href="/comparar">Comparar indicadores</Link></li>
            <li><Link href="/calendario">Calendário</Link></li>
            <li><Link href="/eleicoes/legislativas">Eleições</Link></li>
            <li><Link href="/parlamento">Parlamento</Link></li>
            <li><Link href="/diario-da-republica">As leis da semana</Link></li>
            <li><Link href="/presidente">Presidente da República</Link></li>
            <li><Link href="/orcamento">Orçamento do Estado</Link></li>
            <li><Link href="/contratos">Contratos públicos</Link></li>
            <li><Link href="/financas-das-camaras">Finanças das câmaras</Link></li>
            <li><Link href="/fundos-europeus">Fundos europeus</Link></li>
            <li><Link href="/meteorologia">Meteorologia</Link></li>
            <li><Link href="/albufeiras">Albufeiras</Link></li>
            <li><Link href="/praias">Praias</Link></li>
            <li><Link href="/qualidade-do-ar">Qualidade do ar</Link></li>
            <li><Link href="/incendios">Incêndios rurais</Link></li>
            <li><Link href="/alojamento-local">Alojamento local</Link></li>
            <li><Link href="/transportes">Carris Metropolitana</Link></li>
            <li><Link href="/acha-que-sabe">Acha que sabe?</Link></li>
            <li><Link href="/historias">Histórias com dados</Link></li>
            <li><Link href="/maquina-do-tempo">Máquina do tempo</Link></li>
            <li><Link href="/simuladores/salario-liquido">Simuladores</Link></li>
            <li><Link href="/fontes">Fontes e metodologia</Link></li>
            <li><Link href="/glossario">Glossário</Link></li>
            <li><Link href="/faq">FAQs</Link></li>
            <li><Link href="/sobre">Sobre o Lusómetro</Link></li>
          </ul>
        </nav>
        <div className="rodape-coluna">
          <p className="rodape-titulo">Fontes oficiais</p>
          <ul>
            {FONTES.map((f) => <li key={f.url}><a href={f.url} rel="noopener">{f.nome}</a></li>)}
          </ul>
        </div>
      </div>
      <div className="rodape-base">
        <p>Sem cookies, sem publicidade e sem registo de utilizadores.</p>
        <p className="rodape-ligacoes">
          <Link href="/privacidade">Política de privacidade</Link>
          <Link href="/termos">Termos de utilização</Link>
          <Link href="/acessibilidade">Acessibilidade</Link>
          <Link href="/fontes#licencas">Licenças e reutilização</Link>
          <a href={`mailto:${CONTACTO}`}>Contacto</a>
        </p>
      </div>
    </footer>
  );
}
