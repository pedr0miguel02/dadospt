import type { Metadata } from "next";
import Link from "@/components/Ligacao";

import { Analise } from "@/components/Analise";
import { Info } from "@/components/Info";
import { recorde } from "@/lib/recordes";
import { IconeTema } from "@/components/IconeTema";
import { NumerosVivos } from "@/components/NumerosVivos";
import { Pagina } from "@/components/Pagina";
import { Sparkline } from "@/components/Sparkline";
import { DIAS_SEMANA, DIAS_SEMANA_CURTOS, MESES, diaDaSemana, hojeLisboa, somar } from "@/lib/calendario";
import { paginas, resumo, serieMinima, ultimaRecolha, type Resumo } from "@/lib/dados";
import { compararNomes } from "@/lib/ordem";
import { anterior, dataHora, periodoLongo } from "@/lib/periodos";
import { NOME_TEMA, TEMAS } from "@/lib/temas";
import type { Frequencia } from "@/lib/tipos";
import { semQuebraNoHifen } from "@/lib/texto";
import { estadoDe } from "@/lib/variacao";

import { cartaoSemana } from "@/lib/cartoes/dia";
import { PartilharPagina } from "@/components/PartilharPagina";
import { TituloSeccao } from "@/components/TituloSeccao";
export const metadata: Metadata = {
  title: "Valores publicados esta semana",
  description: "Valores dos indicadores oficiais sobre Portugal publicados nos últimos sete dias, com a variação e a evolução de cada um, e publicações previstas para a semana seguinte.",
  alternates: { canonical: "/semana" },
};

/** Os indicadores que, quando têm um valor novo, aparecem primeiro e em grande (por esta ordem). */
const PRIORIDADE = [
  "crescimento-do-pib", "inflacao", "desemprego", "taxa-de-emprego", "salario-medio", "preco-das-casas",
  "divida-publica", "saldo-orcamental", "exportacoes-de-bens", "juro-obrigacoes-10-anos", "rendas",
  "licencas-de-construcao", "volume-de-negocios", "credito-habitacao-a-taxa-variavel", "preco-da-gasolina",
];

type Novo = { r: Resumo; visto: string; estado: ReturnType<typeof estadoDe> };
type Seguinte = { slug: string; nome: string; tema: string; fonte: string; data: string; periodo: string };

const ORDEM_ESTADO = { melhorou: 0, estavel: 1, neutro: 2, piorou: 3 } as const;
const LEGENDA = { melhorou: "Melhorou", piorou: "Piorou", estavel: "Estável", neutro: "Sem classificação" } as const;
const NOME_ESTADO = { melhorou: "melhorou", piorou: "piorou", estavel: "estável", neutro: "sem classificação de favorável ou desfavorável" } as const;

/** "5 a 11 de dezembro de 2026" (ou "28 de novembro a 4 de dezembro de 2026", ou com anos diferentes). */
function intervalo(a: string, b: string): string {
  const [ya, ma, da] = a.split("-").map(Number);
  const [yb, mb, db] = b.split("-").map(Number);
  if (ya !== yb) return `${da} de ${MESES[ma - 1]} de ${ya} a ${db} de ${MESES[mb - 1]} de ${yb}`;
  if (ma !== mb) return `${da} de ${MESES[ma - 1]} a ${db} de ${MESES[mb - 1]} de ${yb}`;
  return `${da} a ${db} de ${MESES[mb - 1]} de ${yb}`;
}

function dados(hoje: string) {
  const inicio = somar(hoje, -6);
  const fimSeguinte = somar(hoje, 7);
  const novos: Novo[] = [];
  const seguintes: Seguinte[] = [];
  for (const p of paginas()) {
    const f = p.ficheiro;
    // Os indicadores diários (câmbio, taxas do BCE) têm valores novos todos os dias úteis
    if (f.frequencia === "diaria") continue;
    const ult = f.observacoes.filter((o) => o.valor !== null).at(-1);
    const visto = (ult as { visto_pela_1a_vez?: string | null } | undefined)?.visto_pela_1a_vez?.slice(0, 10);
    if (visto && visto >= inicio && visto <= hoje) {
      const r = resumo(p, 6);
      novos.push({ r, visto, estado: estadoDe(r.variacao) });
    }
    const prox = f.datas.proxima_publicacao_esperada?.slice(0, 10);
    const ultimo = f.datas.ultimo_periodo;
    if (prox && ultimo && prox > hoje && prox <= fimSeguinte) {
      seguintes.push({
        slug: p.slug, nome: f.nome, tema: f.tema, fonte: f.fonte.entidade, data: prox,
        periodo: periodoLongo(anterior(ultimo, f.frequencia as Frequencia, -1), f.frequencia as Frequencia),
      });
    }
  }
  const ordemTema = new Map(TEMAS.map((t, k) => [t.id, k]));
  novos.sort((a, b) => (ordemTema.get(a.r.tema) ?? 99) - (ordemTema.get(b.r.tema) ?? 99) || compararNomes(a.r.nome, b.r.nome));
  seguintes.sort((a, b) => (a.data !== b.data ? (a.data < b.data ? -1 : 1) : compararNomes(a.nome, b.nome)));
  return { inicio, novos, seguintes };
}

export default function Semana() {
  const cartao = cartaoSemana();
  const hoje = hojeLisboa();
  const { inicio, novos, seguintes } = dados(hoje);
  const recolha = ultimaRecolha();

  const destaques = PRIORIDADE.map((s) => novos.find((n) => n.r.slug === s)).filter((n): n is Novo => !!n).slice(0, 3);
  const emDestaque = new Set(destaques.map((d) => d.r.slug));
  const porTema = TEMAS.map((t) => ({ tema: t, itens: novos.filter((n) => n.r.tema === t.id && !emDestaque.has(n.r.slug)) })).filter((g) => g.itens.length);
  const fontes = new Set(novos.map((n) => n.r.fonte.split(" / ")[0]));

  // A semana em azulejos: um quadrado por valor novo, no dia em que foi publicado no site
  const dias = Array.from({ length: 7 }, (_, k) => somar(inicio, k));
  const porDia = dias.map((d) => novos.filter((n) => n.visto === d).sort((a, b) => ORDEM_ESTADO[a.estado] - ORDEM_ESTADO[b.estado]));
  const contagem = { melhorou: 0, piorou: 0, estavel: 0, neutro: 0 };
  for (const n of novos) contagem[n.estado]++;

  const seguintesPorDia = new Map<string, Seguinte[]>();
  for (const s of seguintes) seguintesPorDia.set(s.data, [...(seguintesPorDia.get(s.data) ?? []), s]);

  const comNovos = new Set(novos.map((n) => n.r.slug));
  const recordes = paginas().filter((p) => comNovos.has(p.slug)).flatMap((p) => recorde(p) ?? []).sort((a, b) => Number(b.total) - Number(a.total) || b.anos - a.anos).slice(0, 8);

  let ordem = 0;

  return (
    <Pagina>
      <div className="pagina-semana">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho">
            <Link href="/">Portugal</Link>
          </nav>
          {cartao && <PartilharPagina cartao={cartao} />}
        </div>
        <header className="tema-cabeca semana-cabeca">
          <IconeTema tema="semana" tamanho={72} classe="tema-icone" />
          <h1>Valores publicados esta semana</h1>
          <p className="tema-resumo">
            {novos.length === 0
              ? <>Nos últimos sete dias, de {intervalo(inicio, hoje)}, não foram publicados valores novos.</>
              : <>
                  {novos.length === 1 ? "O valor novo publicado" : `Os ${novos.length} valores novos publicados`} no Lusómetro nos últimos
                  sete dias, de {intervalo(inicio, hoje)}, {fontes.size === 1 ? `publicados pelo ${[...fontes][0]}` : `de ${fontes.size} fontes oficiais`}, com
                  a variação e a evolução de cada um.
                </>}
          </p>
          {recolha && <p className="semana-nota">Última verificação das fontes a {dataHora(recolha)}.</p>}
        </header>

        {novos.length > 0 && (
          <figure className="semana-mosaico" aria-labelledby="semana-mosaico-legenda">
            <ol className="semana-dias">
              {dias.map((d, k) => (
                <li key={d} className="semana-dia" data-hoje={d === hoje ? "" : undefined}>
                  <span className="semana-dia-total">{porDia[k].length || ""}</span>
                  <span className="semana-pilha">
                    {porDia[k].map((n) => (
                      <Link
                        key={n.r.slug}
                        href={`/indicadores/${n.r.slug}`}
                        className="semana-azulejo"
                        data-estado={n.estado}
                        style={{ "--i": ordem++ } as React.CSSProperties}
                        title={`${n.r.nome}: ${NOME_ESTADO[n.estado]}`}
                        aria-label={`${n.r.nome}, ${NOME_ESTADO[n.estado]}`}
                      />
                    ))}
                  </span>
                  <span className="semana-dia-nome">
                    <abbr title={semQuebraNoHifen(DIAS_SEMANA[diaDaSemana(d)])}>{DIAS_SEMANA_CURTOS[diaDaSemana(d)].replace(".", "")}</abbr> {Number(d.slice(8))}
                  </span>
                </li>
              ))}
            </ol>
            <figcaption id="semana-mosaico-legenda" className="semana-legenda">
              <span>Cada quadrado é um valor novo, no dia em que foi publicado no site.</span>
              <span className="semana-legenda-itens">
                {(["melhorou", "piorou", "estavel", "neutro"] as const).filter((e) => contagem[e]).map((e) => (
                  <span key={e}><i className="semana-azulejo" data-estado={e} aria-hidden="true" />{LEGENDA[e]}: {contagem[e]}</span>
                ))}
              </span>
            </figcaption>
          </figure>
        )}

        {destaques.length > 0 && (
          <section className="semana-seccao" aria-labelledby="semana-destaques">
            <TituloSeccao id="semana-destaques" ler={<>O cartão mostra o valor mais recente e a variação, e a linha mostra os últimos anos. «Melhorou» e «piorou» indicam se a variação é favorável ou desfavorável.</>}>Em destaque</TituloSeccao>
            <ol className="momento-grelha semana-destaques">
              {destaques.map((n, j) => (
                <li key={n.r.slug}>
                  <Link href={`/indicadores/${n.r.slug}`} className="momento-celula">
                    <span className="momento-tema"><IconeTema tema={n.r.tema} tamanho={16} />{NOME_TEMA[n.r.tema]}</span>
                    <span className="momento-nome">{n.r.nome}</span>
                    <NumerosVivos
                      tipo="momento"
                      slug={n.r.slug}
                      serie={n.r.serie}
                      ultimo={n.r.ultimo}
                      variacao={n.r.variacao}
                      fonte={n.r.fonte}
                      ordem={j}
                      linha={<Sparkline serie={n.r.serie} largura={360} altura={56} classe="momento-linha" />}
                    />
                  </Link>
                </li>
              ))}
            </ol>
          </section>
        )}

        {recordes.length > 0 && (
          <section className="semana-seccao" aria-labelledby="semana-recordes">
            <TituloSeccao id="semana-recordes">
              Valores mais altos ou mais baixos em vários anos
              <Info sobre="estas frases">Valores novos da semana que são os mais altos ou os mais baixos da própria série em, pelo menos, dois anos. Texto gerado automaticamente, sem as séries com alterações de método.</Info>
            </TituloSeccao>
            <Analise itens={recordes.map((x) => ({ destaque: x.destaque, texto: x.texto }))} />
          </section>
        )}

        {porTema.length > 0 && (
          <section className="semana-seccao" aria-labelledby="semana-todos">
            <TituloSeccao id="semana-todos">{destaques.length ? "Outros valores novos" : "Valores novos"}</TituloSeccao>
            {/* Uma grelha só, por ordem de tema, com o tema por cima de cada cartão: sem linhas a meio por preencher */}
            <ul className="cartoes semana-cartoes">
              {porTema.flatMap(({ tema, itens }) => itens.map((n, k) => (
                    <li key={n.r.slug}>
                      <p className="semana-rotulo" data-repetido={k > 0 || undefined}><IconeTema tema={tema.id} tamanho={16} />{tema.nome}</p>
                      <Link href={`/indicadores/${n.r.slug}`} className="cartao" data-estado={n.estado}>
                        <span className="cartao-nome">{n.r.nome}</span>
                        <NumerosVivos
                          tipo="cartao"
                          slug={n.r.slug}
                          serie={serieMinima(n.r.serie)}
                          ultimo={n.r.ultimo}
                          variacao={n.r.variacao}
                          fonte={n.r.fonte}
                          linha={<Sparkline serie={n.r.serie} largura={240} altura={40} classe="cartao-linha" />}
                        />
                      </Link>
                    </li>
              )))}
            </ul>
          </section>
        )}

        <section className="semana-seccao" aria-labelledby="semana-seguinte">
          <TituloSeccao id="semana-seguinte">Nos próximos sete dias</TituloSeccao>
          {seguintes.length === 0 ? (
            <p className="semana-vazio">Não há publicações previstas para os próximos sete dias.</p>
          ) : (
            <>
              <p className="semana-intro-seguinte">
                {seguintes.length === 1 ? "Uma publicação prevista" : `${seguintes.length} publicações previstas`}, pelas datas indicativas das fontes.
              </p>
              <ol className="semana-agenda">
                {[...seguintesPorDia.entries()].map(([d, xs]) => (
                  <li key={d}>
                    <h3>
                      <span className="semana-agenda-dia">{Number(d.slice(8))}</span>
                      <span className="semana-agenda-semana">{semQuebraNoHifen(DIAS_SEMANA[diaDaSemana(d)])}<br />{MESES[Number(d.slice(5, 7)) - 1]}</span>
                    </h3>
                    <ul>
                      {xs.map((s) => (
                        <li key={s.slug}>
                          <IconeTema tema={s.tema} tamanho={16} />
                          <Link href={`/indicadores/${s.slug}`}>{s.nome}</Link>
                          <span>{s.periodo.replace(/^./, (c) => c.toUpperCase())}. {s.fonte}</span>
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ol>
            </>
          )}
          <p className="semana-nota">
            <Link href="/calendario/publicacoes">Calendário de publicações completo</Link>. Os indicadores diários (o câmbio do euro e
            as taxas do BCE) não estão incluídos nesta página, porque têm valores novos todos os dias úteis.{" "}
            <a href="/rss.xml" type="application/rss+xml">Seguir as atualizações por RSS</a>.
          </p>
        </section>
      </div>
    </Pagina>
  );
}
