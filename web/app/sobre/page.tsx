import type { Metadata } from "next";
import Link from "@/components/Ligacao";

import { IconeTema } from "@/components/IconeTema";
import { IconeX } from "@/components/IconeX";
import { MarcaViva } from "@/components/MarcaViva";
import { Pagina } from "@/components/Pagina";
import { Revelar } from "@/components/Revelar";
import { Rolo } from "@/components/Rolo";
import { numerosCompletos } from "@/lib/contagem";
import { FONTES_OFICIAIS, NOME_GRUPO, type GrupoFonte } from "@/lib/fontesOficiais";
import { ultimaRecolha } from "@/lib/dados";
import { numero } from "@/lib/formato";
import { dataHora } from "@/lib/periodos";
import { CONTACTO, X_URL } from "@/lib/site";
import { TEMAS } from "@/lib/temas";
import { semQuebraNoHifen as t } from "@/lib/texto";

import { cartaoSobre } from "@/lib/cartoes/explorar";
import { PartilharPagina } from "@/components/PartilharPagina";
import { ComoLer } from "@/components/Info";
export const metadata: Metadata = {
  title: "Sobre o Lusómetro",
  description:
    "Objetivo do Lusómetro, percurso dos dados desde a fonte até ao site e princípios seguidos.",
  alternates: { canonical: "/sobre" },
};

/** O caminho de cada valor, da fonte até ao site: é uma sequência, por isso vai numerado. */
const PERCURSO: { titulo: string; texto: string; icone: React.ReactNode }[] = [
  {
    titulo: "A fonte publica",
    texto: "O INE, o Banco de Portugal, o Eurostat e as outras entidades divulgam os valores nos seus sites e bases de dados, segundo o seu calendário.",
    icone: (
      <>
        <path d="M6.5 3.5h8l4 4v13h-12z" />
        <path d="M14.5 3.5v4h4M9.5 12h6M9.5 15h6M9.5 18h4" />
      </>
    ),
  },
  {
    titulo: "Recolha automática",
    texto: "Quatro vezes por dia, todos os dias, o site consulta cada fonte para verificar se há valores novos, pouco depois das horas habituais de publicação. Uma vez por semana lê de novo todas as séries, para incluir as revisões.",
    icone: (
      <>
        <path d="M19.5 12a7.5 7.5 0 0 1-13.1 5" />
        <path d="M4.5 12a7.5 7.5 0 0 1 13.1-5" />
        <path d="M17.8 3.6v3.6h-3.6M6.2 20.4v-3.6h3.6" />
      </>
    ),
  },
  {
    titulo: "Verificações",
    texto: "Cada série recebida tem de passar nas verificações: valores num intervalo plausível, a mesma ordem de grandeza, períodos corretos e sem perda de mais de 10 % dos já guardados. Se uma verificação falhar, mantém-se o último valor validado.",
    icone: (
      <>
        <path d="M12 3.5 19 6v5.5c0 4.3-2.9 7.6-7 9-4.1-1.4-7-4.7-7-9V6z" />
        <path d="m8.8 12 2.3 2.3 4.3-4.6" />
      </>
    ),
  },
  {
    titulo: "Publicação",
    texto: "O site volta a ser gerado com os valores aceites: o gráfico, a comparação europeia, as atualizações recentes e o calendário são atualizados automaticamente. Ao abrir uma página, o navegador confirma na fonte se existe um valor mais recente.",
    icone: (
      <>
        <rect x="3.5" y="4.5" width="17" height="12" rx="1.5" />
        <path d="M8.5 20h7M12 16.5V20" />
        <path d="m6.8 13 3.2-3.2 2.4 2 4.8-4.6" />
      </>
    ),
  },
  {
    titulo: "Revisões registadas",
    texto: "Quando a fonte corrige um valor que já tinha publicado, o gráfico passa a mostrar o novo valor e o anterior fica registado na tabela de revisões do indicador.",
    icone: (
      <>
        <path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3" />
        <path d="M4.5 4.5v3.8h3.8" />
        <path d="M12 8v4.3l2.8 1.8" />
      </>
    ),
  },
];

const PRINCIPIOS: { titulo: string; texto: string }[] = [
  { titulo: "Só dados oficiais", texto: "Todos os valores provêm de entidades públicas ou de organismos oficiais de estatística, com a citação completa na ficha técnica de cada indicador." },
  { titulo: "Tal como a fonte os publica", texto: "Sem estimativas, previsões ou indicadores próprios. Quando o site soma ou conta valores publicados (por exemplo, os totais nacionais do SNS ou as paragens de autocarro de um município), essa informação consta da página." },
  { titulo: "Transparência", texto: "Cada indicador mostra a fonte, a data de publicação, a data prevista do valor seguinte, as revisões feitas pela fonte e as condições de reutilização." },
  { titulo: "Avaliação apenas quando é clara", texto: "Uma evolução só é classificada como favorável ou desfavorável quando o sentido desejável é claro para a generalidade das pessoas." },
  { titulo: "Linguagem simples", texto: "Cada indicador explica o que mede e como se lê. Os termos técnicos estão no glossário." },
  { titulo: "Gratuito", texto: "Sem publicidade, sem registo de utilizadores e sem cookies." },
  { titulo: "Para todas as pessoas", texto: "Navegável com o teclado, legível com leitores de ecrã, em modo claro e escuro e com menos movimento quando o sistema está configurado para isso." },
];

const NAO_FAZ: string[] = [
  "Não faz previsões nem preenche valores em falta.",
  "Não toma posições políticas nem comenta a atualidade.",
  "Não substitui as publicações oficiais: cada valor tem uma ligação para a fonte.",
  "Não combina séries diferentes para criar indicadores novos.",
];

const USOS: { titulo: string; texto: string; href: string; ligacao: string }[] = [
  { titulo: "Confirmar um número", texto: "Verificar um valor antes de o citar num trabalho ou num artigo, com a fonte e a data corretas.", href: "/indicadores", ligacao: "Todos os indicadores" },
  { titulo: "Comparar Portugal com a Europa", texto: "Ver a posição do país entre os 27 e escolher os países com que comparar.", href: "/europa", ligacao: "Portugal na Europa" },
  { titulo: "Comparar dois indicadores", texto: "Ver dois indicadores no mesmo período, por exemplo a inflação e a taxa de juro do BCE.", href: "/comparar", ligacao: "Comparar indicadores" },
  { titulo: "Acompanhar as próximas publicações", texto: "Consultar a data prevista do valor seguinte de cada indicador.", href: "/calendario/publicacoes", ligacao: "Calendário de publicações" },
  { titulo: "Consultar um concelho", texto: "Indicadores de cada concelho, no mapa e em comparação com os outros 307.", href: "/concelhos", ligacao: "Concelhos" },
  { titulo: "Usar os simuladores", texto: "Calcular o salário líquido, o IRS, o IMI, o custo de um crédito ou a inflação pessoal com as regras oficiais.", href: "/simuladores", ligacao: "Simuladores" },
];

const GRUPOS_OUTRAS: GrupoFonte[] = ["estado", "ambiente", "servicos", "territorio"];

/** Primeira letra em minúscula, exceto em siglas ("PIB"). */
function minuscula(s: string): string {
  return /^\p{Lu}\p{Ll}/u.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s;
}

/** Pictograma de traço, no mesmo desenho dos ícones dos temas. */
function Pictograma({ tamanho, children }: { tamanho: number; children: React.ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" width={tamanho} height={tamanho} className="icone" aria-hidden="true"
      fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      {children}
    </svg>
  );
}

export default function Sobre() {
  const cartao = cartaoSobre();
  const n = numerosCompletos();
  const recolha = ultimaRecolha();
  const maxFonte = Math.max(...n.porFonte.map((x) => x.n));
  const comparacao = n.comparacao ?? [];
  // As outras fontes: as que não publicam indicadores com página própria
  const outras = FONTES_OFICIAIS.filter((f) => f.grupo !== "estatistica");
  const NUMEROS = [
    { valor: numero(n.indicadores, 0), rotulo: "indicadores oficiais" },
    { valor: String(TEMAS.length), rotulo: "temas, da economia à justiça" },
    { valor: String(FONTES_OFICIAIS.length), rotulo: "fontes oficiais" },
    { valor: numero(n.valores, 0), rotulo: "valores oficiais guardados, contando os dos outros países da UE" },
    ...(n.desde && n.desdeIndicador ? [{ valor: n.desde, rotulo: `ano do valor mais antigo (${minuscula(n.desdeIndicador.nome)})` }] : []),
  ];

  return (
    <Pagina>
      <div className="pagina-sobre">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho">
            <Link href="/">Portugal</Link>
          </nav>
          {cartao && <PartilharPagina cartao={cartao} />}
        </div>

        <header className="sobre-abertura">
          <div className="sobre-abertura-texto">
            <h1>Sobre o Lusómetro</h1>
            <p className="sobre-lead">
              {t(`O Lusómetro reúne num único site os indicadores oficiais sobre Portugal publicados pelo INE, pelo Banco de Portugal, pelo Eurostat e por outras entidades, com a série histórica completa e uma explicação de cada um.`)}
            </p>
            <div className="abertura-acoes">
              <Link href="/indicadores" className="botao-principal">Explorar os indicadores</Link>
              <a href="#percurso" className="botao-secundario">Funcionamento</a>
            </div>
          </div>
          <MarcaViva como="div" className="sobre-simbolo" tamanho={360} classe="sobre-marca" />
        </header>

        <section className="sobre-numeros" aria-labelledby="sobre-numeros-titulo">
          <h2 id="sobre-numeros-titulo" className="sr-only">Dados do site</h2>
          <ul>
            {NUMEROS.map((x, i) => (
              <li key={x.rotulo}>
                <strong><Rolo texto={x.valor} atraso={i * 90} /></strong>
                <span>{x.rotulo}</span>
              </li>
            ))}
          </ul>
          {recolha && <p className="sobre-numeros-nota">Contagem feita a {dataHora(recolha)}, com os dados da última verificação das fontes.</p>}
        </section>

        <section id="percurso" className="sobre-seccao" aria-labelledby="percurso-titulo">
          <div className="sobre-seccao-cabeca">
            <h2 id="percurso-titulo">Percurso dos dados</h2>
            <p>{t("Os valores são recolhidos automaticamente. Estas são as etapas entre a fonte e o gráfico.")}</p>
          </div>
          <Revelar como="ol" className="sobre-percurso" limiar={0.3}>
            {PERCURSO.map((p, i) => (
              <li key={p.titulo} style={{ "--i": i } as React.CSSProperties}>
                <span className="sobre-percurso-marco" aria-hidden="true">
                  <Pictograma tamanho={26}>{p.icone}</Pictograma>
                </span>
                <span className="sobre-percurso-num" aria-hidden="true">{i + 1}</span>
                <h3>{p.titulo}</h3>
                <p>{t(p.texto)}</p>
              </li>
            ))}
          </Revelar>
          <p className="sobre-mais">
            Os critérios de inclusão, as verificações e o tratamento dos dados estão descritos em detalhe em{" "}
            <Link href="/fontes">Fontes e metodologia</Link>.
          </p>
        </section>

        <section id="fontes" className="sobre-seccao" aria-labelledby="fontes-titulo">
          <div className="sobre-seccao-cabeca">
            <h2 id="fontes-titulo">Fontes dos dados<ComoLer>O comprimento da barra é o número de indicadores dessa fonte.</ComoLer></h2>
            <p>
              {t(`Os dados provêm de ${FONTES_OFICIAIS.length} entidades oficiais e instituições científicas. A lista começa pelas fontes dos indicadores, com o número de cada uma: os ${numero(n.indicadores, 0)} com página própria`)}
              {comparacao.length > 0 && <>{t(" e, nas páginas de comparação, ")}{comparacao.map((c, i) => (
                <span key={c.href}>{i > 0 ? (i === comparacao.length - 1 ? " e " : ", ") : ""}{t(`os ${c.n} ${c.fonte === "Banco Mundial" ? "do Banco Mundial" : `regionais do ${c.fonte}`} em `)}<Link href={c.href}>{c.pagina}</Link></span>
              ))}</>}
              {t(". Os dados que o INE difunde em nome de outras entidades, como a Direção-Geral da Política de Justiça, contam como INE.")}
            </p>
          </div>
          <Revelar como="ul" className="sobre-fontes" limiar={0.25}>
            {n.porFonte.map((f, i) => {
              const extra = comparacao.filter((c) => c.fonte === f.id);
              return (
                <li key={f.id} style={{ "--i": i, "--parte": f.n / maxFonte } as React.CSSProperties}>
                  <div className="sobre-fonte-nome">
                    <strong>{f.nome}</strong>
                    <span>{t(f.resumo)}</span>
                    {extra.map((c) => (
                      <span key={c.href} className="sobre-fonte-extra">{t(`${f.n - c.n} com página própria e ${c.n} em `)}<Link href={c.href}>{c.pagina}</Link></span>
                    ))}
                  </div>
                  <div className="sobre-fonte-barra" aria-hidden="true"><span /></div>
                  <span className="sobre-fonte-n">{f.n}<span className="sr-only">{f.n === 1 ? " indicador" : " indicadores"}</span></span>
                </li>
              );
            })}
          </Revelar>
          <h3 className="sobre-outras-titulo">{t(`Fontes das outras páginas (${outras.length})`)}</h3>
          <div className="sobre-outras">
            {GRUPOS_OUTRAS.map((g) => (
              <div key={g}>
                <h4>{NOME_GRUPO[g]}</h4>
                <ul>
                  {outras.filter((f) => f.grupo === g).map((f) => (
                    <li key={f.id}>
                      <strong>{f.url ? <a href={f.url} rel="noopener">{f.nome}</a> : f.nome}</strong>
                      <span>{t(f.texto)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <p className="sobre-mais">
            {t("Apenas os elementos dos mapas têm outra origem: os locais de interesse do mapa dos transportes são da Wikidata e os contornos dos países nos mapas da Europa e do mundo e nos mapas de pontos (tempo, combustíveis, praias e outros), da Natural Earth.")}
          </p>
        </section>

        <section id="temas" className="sobre-seccao" aria-labelledby="temas-titulo">
          <div className="sobre-seccao-cabeca">
            <h2 id="temas-titulo">{TEMAS.length} temas</h2>
            <p>{t("Os indicadores estão organizados por temas. Cada tema tem a sua página, com os indicadores e a evolução recente de cada um.")}</p>
          </div>
          <ul className="sobre-temas">
            {TEMAS.map((x) => (
              <li key={x.id}>
                <Link href={`/temas/${x.id}`}>
                  <IconeTema tema={x.id} tamanho={26} />
                  <span className="sobre-tema-nome">{x.nome}</span>
                  <span className="sobre-tema-n">{n.porTema[x.id] ?? 0} indicadores</span>
                  <span className="sobre-tema-resumo">{t(x.resumo)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section id="usos" className="sobre-seccao" aria-labelledby="usos-titulo">
          <div className="sobre-seccao-cabeca">
            <h2 id="usos-titulo">Utilizações</h2>
            <p>
              {t(`O site destina-se a qualquer pessoa que queira consultar dados sobre o país sem procurar em várias bases de dados, como estudantes, professores, jornalistas ou analistas. Exemplos de utilização:`)}
            </p>
          </div>
          <ul className="sobre-usos">
            {USOS.map((u) => (
              <li key={u.titulo}>
                <h3>{u.titulo}</h3>
                <p>{t(u.texto)}</p>
                <Link href={u.href}>{u.ligacao}</Link>
              </li>
            ))}
          </ul>
        </section>

        <section id="principios" className="sobre-seccao" aria-labelledby="principios-titulo">
          <div className="sobre-seccao-cabeca">
            <h2 id="principios-titulo">Princípios</h2>
          </div>
          <div className="sobre-principios-grelha">
            <ul className="sobre-principios">
              {PRINCIPIOS.map((p) => (
                <li key={p.titulo}>
                  <Pictograma tamanho={22}><path d="m5.5 12.5 4.2 4.2 8.8-9.4" /></Pictograma>
                  <div>
                    <h3>{p.titulo}</h3>
                    <p>{t(p.texto)}</p>
                  </div>
                </li>
              ))}
            </ul>
            <aside className="sobre-nao-faz" aria-labelledby="nao-faz-titulo">
              <h3 id="nao-faz-titulo">Limites do Lusómetro</h3>
              <ul>
                {NAO_FAZ.map((x) => <li key={x}>{t(x)}</li>)}
              </ul>
            </aside>
          </div>
        </section>

        <section id="contacto" className="fecho-escuro" aria-labelledby="contacto-titulo">
          <div>
            <h2 id="contacto-titulo">Independente e aberto a sugestões</h2>
            <p>
              {t(`O Lusómetro é um projeto pessoal, gratuito e sem fins comerciais. Não tem qualquer ligação às entidades cujos
              dados apresenta, nem representa a posição de nenhuma delas. Erros, barreiras de acessibilidade, sugestões de
              indicadores e outras questões podem ser enviados para o endereço de contacto do site.`)}
            </p>
          </div>
          <div className="fecho-escuro-acoes">
            <a href={`mailto:${CONTACTO}`} className="fecho-escuro-email">{CONTACTO}</a>
            <a href={X_URL} className="fecho-escuro-x" rel="noopener me">
              <IconeX tamanho={16} />
              <span>Siga o Lusómetro no X</span>
            </a>
            <ul>
              <li><Link href="/fontes">Fontes e metodologia</Link></li>
              <li><Link href="/glossario">Glossário</Link></li>
              <li><Link href="/faq">FAQs</Link></li>
              <li><Link href="/privacidade">Privacidade</Link></li>
              <li><Link href="/termos">Termos</Link></li>
              <li><Link href="/acessibilidade">Acessibilidade</Link></li>
            </ul>
          </div>
        </section>
      </div>
    </Pagina>
  );
}
