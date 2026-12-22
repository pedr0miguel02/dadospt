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
import { FONTES_DOS_INDICADORES, FONTES_OFICIAIS } from "@/lib/fontesOficiais";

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
    { href: "/contratos/alteracoes", nome: "Alterações a contratos", icone: "financas-publicas", resumo: "Os contratos que mudaram de preço ou de prazo depois de assinados, e porquê." },
    { href: "/diario-da-republica", nome: "As leis da semana", icone: "justica-e-seguranca", resumo: "O que saiu na 1.ª série do Diário da República, com o sumário oficial." },
    { href: "/eleicoes/autarquicas", nome: "Autárquicas", icone: "autarquicas", total: aut.length, resumo: `Câmaras, assembleias municipais e de freguesia, desde ${desde(aut)}.` },
    { href: "/contratos/concursos", nome: "Concursos abertos", icone: "financas-publicas", resumo: "Os concursos públicos que ainda recebem propostas, com prazos, preço base e lotes." },
    { href: "/contratos", nome: "Contratos públicos", icone: "financas-publicas", resumo: "O que o Estado e as autarquias contratam, e com quem, desde 2012." },
    { href: "/contratos/recentes", nome: "Contratos recentes", icone: "financas-publicas", resumo: "Os contratos acabados de publicar, no país e em cada concelho." },
    { href: "/contratos/lupa", nome: "Contratos à lupa", icone: "financas-publicas", resumo: "Ajustes diretos encostados ao limite, as mesmas empresas e concursos com um só concorrente." },
    { href: "/eleicoes/democracia", nome: "Desde o 25 de Abril", icone: "cravo", resumo: "Presidentes, governos e a Assembleia, dia a dia, desde 1974." },
    { href: "/eleicoes/europeias", nome: "Europeias", icone: "europeias", total: eur.length, resumo: `Parlamento Europeu, desde ${desde(eur)}.` },
    { href: "/financas-das-camaras", nome: "Finanças das câmaras", icone: "autarquicas", resumo: "As contas de cada câmara desde 2003, rubrica a rubrica, a dívida e os trabalhadores." },
    { href: "/fundos-europeus", nome: "Fundos europeus", icone: "europa", resumo: "O que o PRR e o Portugal 2030 aprovaram e pagaram, por área e por concelho." },
    { href: "/eleicoes/legislativas", nome: "Legislativas", icone: "legislativas", total: leg.length, resumo: `Assembleia da República, desde a Constituinte de ${desde(leg)}.` },
    { href: "/orcamento", nome: "Orçamento do Estado", icone: "financas-publicas", resumo: "Como cada partido vota o Orçamento e as propostas de alteração." },
    { href: "/parlamento", nome: "Parlamento", icone: "parlamento", resumo: "Os deputados, as iniciativas e as votações da legislatura atual." },
    { href: "/eleicoes/presidenciais", nome: "Presidenciais", icone: "presidenciais", total: pres.length, resumo: `Presidente da República, desde ${desde(pres)}, com as segundas voltas.` },
    { href: "/presidente", nome: "Presidente da República", icone: "presidenciais", resumo: "Promulgações, vetos e decretos à espera de decisão." },
    { href: "/eleicoes/regionais", nome: "Regionais", icone: "regionais", total: reg.length, resumo: "Assembleias legislativas da Madeira e dos Açores." },
  ];
}


/** As páginas do dia a dia: o que muda todos os dias ou todas as semanas (por ordem alfabética). */
export function menuHoje(): ItemMenu[] {
  return [
    { href: "/albufeiras", nome: "Albufeiras", icone: "albufeira", resumo: "A água guardada nas barragens, bacia a bacia, semana a semana." },
    { href: "/aguas-balneares", nome: "Águas balneares", icone: "mar", resumo: "A qualidade da água de cada praia e rio na última época balnear." },
    { href: "/diario-da-republica", nome: "As leis da semana", icone: "justica-e-seguranca", resumo: "O que saiu na 1.ª série do Diário da República, com o sumário oficial." },
    { href: "/calendario/publicacoes", nome: "Calendário de publicações", icone: "calendario", resumo: "Quando se espera o próximo valor de cada indicador." },
    { href: "/combustiveis", nome: "Combustíveis", icone: "custo-carro", resumo: "O preço em cada posto e os mais baratos perto de si." },
    { href: "/semana", nome: "Esta semana em números", icone: "calendario", resumo: "Os valores novos dos últimos sete dias e o que vem a seguir." },
    { href: "/calendario", nome: "Feriados e mudança da hora", icone: "calendario", resumo: "Feriados nacionais, regionais e municipais, pontes e o planeador de férias." },
    { href: "/incendios", nome: "Incêndios rurais", icone: "incendio", resumo: "Quanto ardeu em cada ano desde 2001 e em cada distrito." },
    { href: "/meteorologia", nome: "Meteorologia", icone: "meteorologia", resumo: "O tempo nas estações, a previsão, os avisos, o mar e os sismos." },
    { href: "/praias", nome: "Praias", icone: "mar", resumo: "As praias com Bandeira Azul, o mar de hoje e a qualidade da água." },
    { href: "/qualidade-do-ar", nome: "Qualidade do ar", icone: "ar", resumo: "Cada estação de medição, hora a hora, nas últimas 24 horas." },
  ];
}
export const DESTAQUE_HOJE: ItemMenu = { href: "/hoje", nome: "Hoje", icone: "hoje", resumo: "O dia em Portugal: o Sol e a Lua, o tempo, os avisos, o que as fontes publicaram e os números do dia." };

/** O país por território (por ordem alfabética). */
export const MENU_TERRITORIO: ItemMenu[] = [
  { href: "/alojamento-local", nome: "Alojamento local", icone: "alojamento", resumo: "As casas registadas para turistas, por concelho e freguesia." },
  { href: "/concelhos/atlas", nome: "Atlas dos concelhos", icone: "camara", resumo: "Os 308 concelhos num gráfico, com dois indicadores à escolha." },
  { href: "/concelhos/comparar", nome: "Comparar concelhos", icone: "comparar", resumo: "Até quatro concelhos lado a lado, com o valor do país." },
  { href: "/concelhos", nome: "Concelhos", icone: "camara", resumo: "Os números de cada concelho, com o mapa e a posição no país." },
  { href: "/distritos", nome: "Distritos", icone: "capital", resumo: "Os 18 distritos e as regiões autónomas, num mapa." },
  { href: "/concelhos/encontrar", nome: "Encontrar concelhos", icone: "encontrar", resumo: "Os concelhos entre os melhores em tudo o que escolher." },
  { href: "/hospitais", nome: "Hospitais do SNS", icone: "saude", resumo: "Os hospitais no mapa, os mais perto de si e como está cada um." },
  { href: "/servicos-publicos", nome: "Lojas e Espaços Cidadão", icone: "fontes", resumo: "Onde tratar de assuntos com o Estado, com a morada e o horário." },
  { href: "/regioes", nome: "Regiões", icone: "superficie", resumo: "As regiões NUTS II e as sub-regiões NUTS III, num mapa." },
  { href: "/seguranca-social", nome: "Segurança Social", icone: "protecao-social", resumo: "Pensões, subsídios, abono e licenças parentais em cada concelho." },
  { href: "/transportes", nome: "Transportes públicos", icone: "transportes", resumo: "O metro e os autocarros de Lisboa e do Porto, e que linha apanhar." },
];

/** Portugal ao lado dos outros países (por ordem alfabética). */
export const MENU_MUNDO: ItemMenu[] = [
  { href: "/europa/regioes", nome: "As regiões na Europa", icone: "europa", resumo: "As regiões portuguesas entre as regiões da União Europeia." },
  { href: "/migracoes", nome: "Migrações", icone: "populacao", resumo: "Quem vive cá vindo de fora, de que países, e quem entra e sai." },
  { href: "/europa", nome: "Portugal na Europa", icone: "europa", resumo: "A posição de Portugal entre os 27 países da União Europeia." },
  { href: "/mundo", nome: "Portugal no mundo", icone: "mundo", resumo: "Ao lado da UE, da OCDE e dos países de língua portuguesa." },
  { href: "/europa/orcamento", nome: "Quem paga e quem recebe", icone: "europa", resumo: "O que cada país entrega ao orçamento da União Europeia e o que recebe dele." },
];

/** As formas de explorar os dados (por ordem alfabética). */
export function menuExplorar(): ItemMenu[] {
  return [
    ...(ANO_RODAPE ? [{ href: `/ano/${ANO_RODAPE}`, nome: `${ANO_RODAPE} em números`, icone: "ano", resumo: "O ano nos números principais e o lugar de Portugal na UE." }] : []),
    { href: "/acha-que-sabe", nome: "Acha que sabe?", icone: "acha", resumo: "O jogo: adivinhe os números de Portugal antes de os ver." },
    { href: "/comparar", nome: "Comparar indicadores", icone: "comparar", resumo: "Dois indicadores no mesmo gráfico, ao longo do tempo." },
    { href: "/conjuntura", nome: "Conjuntura económica", icone: "economia", resumo: "Atividade, preços, consumo, juros, exterior e contas públicas, lado a lado." },
    { href: "/eleicoes/democracia", nome: "Desde o 25 de Abril", icone: "cravo", resumo: "Presidentes, governos e a Assembleia, dia a dia, desde 1974." },
    { href: "/historias", nome: "Histórias com dados", icone: "historias", resumo: "Temas do país contados passo a passo, com gráficos que mudam ao descer." },
    { href: "/maquina-do-tempo", nome: "Máquina do tempo", icone: "maquina", resumo: "Portugal num ano à escolha, desde 1960, ao lado de hoje." },
    { href: "/habitacao", nome: "Mercado da habitação", icone: "habitacao", resumo: "Crédito, juros, prestações, vendas, preços e construção, lado a lado." },
    { href: "/trabalho", nome: "Mercado de trabalho", icone: "emprego-e-rendimentos", resumo: "Emprego, desemprego, ofertas, salários e condições de trabalho, lado a lado." },
    { href: "/habitacao/jovens", nome: "Os jovens e a casa", icone: "habitacao", resumo: "Quantos vivem com os pais, com que idade saem e se compram ou arrendam." },
    { href: "/infograficos", nome: "Portugal em infográficos", icone: "infograficos", resumo: "Os números principais do país, desenhados a partir dos dados." },
  ];
}

/** Como o site funciona (por ordem alfabética). */
export const MENU_SOBRE: ItemMenu[] = [
  { href: "/fontes", nome: "Fontes e metodologia", icone: "fontes", resumo: "De onde vêm os dados, como se recolhem e validam, e as licenças." },
  { href: "/glossario", nome: "Glossário", icone: "lingua", resumo: "Os termos dos indicadores, explicados em português simples." },
  { href: "/faq", nome: "Perguntas frequentes", icone: "acha", resumo: "O que é o site, de onde vêm os números e como os usar." },
  { href: "/sobre", nome: "Sobre o Lusómetro", icone: "hoje", resumo: "Quem faz o site, porquê, e como contactar." },
];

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
          <MenuPainel rotulo="Hoje" prefixo={["/hoje", ...menuHoje().map((i) => i.href)]} itens={menuHoje()} destaque={DESTAQUE_HOJE} />
          <MenuPainel rotulo="Território" prefixo={MENU_TERRITORIO.map((i) => i.href)} itens={MENU_TERRITORIO} />
          <MenuPainel rotulo="Europa e mundo" prefixo={MENU_MUNDO.map((i) => i.href)} itens={MENU_MUNDO} />
          <MenuPainel rotulo="Política" prefixo={["/eleicoes", "/parlamento", "/presidente", "/orcamento", "/contratos", "/financas-das-camaras", "/fundos-europeus"]} itens={menuEleicoes()} todas={{ href: "/eleicoes", rotulo: "Toda a política" }} />
          <MenuPainel rotulo="Explorar" prefixo={["/ano", "/acha-que-sabe", "/comparar", "/historias", "/maquina-do-tempo", "/infograficos"]} itens={menuExplorar()} />
          <MenuPainel rotulo="Simuladores" prefixo="/simuladores" itens={MENU_SIMULADORES} todas={{ href: "/simuladores", rotulo: "Todos os simuladores" }} />
          <LigacaoNav href="/indicadores" exato>Indicadores</LigacaoNav>
          <MenuPainel rotulo="Sobre" prefixo={MENU_SOBRE.map((i) => i.href)} itens={MENU_SOBRE} />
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

/** No rodapé, as fontes dos indicadores; as outras estão na página Fontes e metodologia. */
const FONTES = FONTES_DOS_INDICADORES.map((f) => ({ nome: f.nome.replace(/ \((INE|IEFP)\)$/, ""), url: f.url ?? "" }));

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
        <div className="rodape-secoes">
          {[
            { titulo: "Hoje", itens: [DESTAQUE_HOJE, ...menuHoje()] },
            { titulo: "Território", itens: MENU_TERRITORIO },
            { titulo: "Europa e mundo", itens: MENU_MUNDO },
            { titulo: "Política", itens: menuEleicoes() },
            { titulo: "Explorar", itens: [...menuExplorar(), { href: "/indicadores", nome: "Todos os indicadores", icone: "", resumo: "" }, { href: "/simuladores", nome: "Simuladores", icone: "", resumo: "" }] },
            { titulo: "Sobre", itens: MENU_SOBRE },
          ].map((g) => (
            <nav key={g.titulo} className="rodape-coluna" aria-label={g.titulo}>
              <p className="rodape-titulo">{g.titulo}</p>
              <ul>
                {g.itens.map((i) => <li key={i.href}><Link href={i.href}>{i.nome}</Link></li>)}
              </ul>
            </nav>
          ))}
        </div>
        <div className="rodape-coluna">
          <p className="rodape-titulo">Fontes oficiais</p>
          <ul>
            {FONTES.map((f) => <li key={f.url}><a href={f.url} rel="noopener">{f.nome}</a></li>)}
            <li><Link href="/fontes#fontes">Todas as {FONTES_OFICIAIS.length} fontes</Link></li>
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
