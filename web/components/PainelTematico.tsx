/**
 * Um painel temático (lib/paineis.ts): o cabeçalho, as secções com os cartões dos indicadores (os dos indicadores
 * principais da página inicial), cada uma com o botão de partilhar, e o crédito vencido por região onde existe.
 */
import Link from "@/components/Ligacao";
import { IconeTema } from "@/components/IconeTema";
import { Info } from "@/components/Info";
import { NumerosVivos } from "@/components/NumerosVivos";
import { Pagina } from "@/components/Pagina";
import { Sparkline } from "@/components/Sparkline";
import { TituloSeccao } from "@/components/TituloSeccao";
import { DistribuicaoPainel } from "@/components/territorio/DistribuicaoPainel";
import { lerMapa, serieMinima } from "@/lib/dados";
import { valorComUnidade } from "@/lib/formato";
import { PartilharPagina } from "@/components/PartilharPagina";
import { cartaoPainel, PAINEIS, seccoesDoPainel, type RegioesPainel } from "@/lib/paineis";
import { emPeriodo, periodoLongo } from "@/lib/periodos";
import { TEMAS } from "@/lib/temas";
import { concelhos } from "@/lib/territorio";
import { semQuebraNoHifen } from "@/lib/texto";

import "./painel.css";

/** Um indicador publicado só por região: o último mês e o mesmo mês do ano anterior, com uma barra para comparar. */
function Regioes({ r }: { r: RegioesPainel }) {
  const max = Math.max(...r.linhas.flatMap((l) => [l.valor, l.antes ?? 0]));
  const fmt = (v: number) => valorComUnidade(v, r.unidade, r.casas);
  const quando = periodoLongo(r.periodo, r.freq);
  return (
    <figure className="pn-regioes">
      <figcaption className="pn-regioes-titulo">
        <Link href={r.href}>{r.nome}</Link>
        {r.explicacao && <Info sobre="este indicador">{r.explicacao}</Info>}
      </figcaption>
      <p className="pn-regioes-periodo">{quando.replace(/^./, (c) => c.toUpperCase())}, e o mesmo mês do ano anterior. Banco de Portugal.</p>
      <ul className="pn-regioes-lista" style={{ "--linhas": Math.ceil(r.linhas.length / 2) } as React.CSSProperties}>
        {r.linhas.map((l) => (
          <li key={l.nome}>
            <span className="pn-regiao-nome">{l.nome}</span>
            <span className="pn-regiao-barras" aria-hidden="true">
              <span className="pn-barra" style={{ width: `${(l.valor / max) * 100}%` }} />
              {l.antes !== null && <span className="pn-barra pn-barra-antes" style={{ width: `${(l.antes / max) * 100}%` }} />}
            </span>
            <span className="pn-regiao-valor">
              <strong>{fmt(l.valor)}</strong>
              {l.antes !== null && <small>há um ano: {fmt(l.antes)}</small>}
            </span>
          </li>
        ))}
      </ul>
    </figure>
  );
}

/** «Fontes: Banco de Portugal, Eurostat e INE.» (por ordem alfabética, sem repetir): a nota que vai também para as imagens de partilha. */
function textoFontes(lista: string[]): string {
  const f = [...new Set(lista.flatMap((x) => x.split(/\s*\/\s*/)).filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt"));
  if (f.length === 1) return `Fonte: ${f[0]}.`;
  return `Fontes: ${f.slice(0, -1).join(", ")} e ${f[f.length - 1]}.`;
}

/** O indicador por concelho que abre cada painel, quando há um que ajuda a ver as diferenças dentro do país. */
const POR_CONCELHO: Record<string, { id: string; href: string; nome: string }> = {
  habitacao: { id: "pt.habitacao.vendas-m2", href: "/indicadores/preco-por-metro-quadrado", nome: "Preço por m² das casas vendidas" },
  trabalho: { id: "pt.rendimentos.ganho-medio", href: "/indicadores/salario-medio", nome: "Ganho médio mensal" },
};
async function PorConcelho({ id }: { id: string }) {
  const q = POR_CONCELHO[id], m = q && lerMapa(q.id);
  if (!q || !m) return null;
  const nomes = new Map((await concelhos()).map((c) => [c.codigo, c.nome])), p = [...m.periodos].reverse().find((x) => Object.keys(m.valores[x] ?? {}).length >= 250);
  if (!p) return null;
  const linhas = Object.entries(m.valores[p]).filter(([c]) => nomes.has(c)).map(([codigo, valor]) => ({ codigo, nome: semQuebraNoHifen(nomes.get(codigo)!), valor }));
  return <DistribuicaoPainel linhas={linhas} nome={q.nome} href={q.href} unidade={m.unidade} casas={m.casas} total={m.total[p] ?? null} quando={emPeriodo(p, m.frequencia)} fonte="Fonte: INE." />;
}

export function PainelTematico({ id }: { id: string }) {
  const p = PAINEIS.find((x) => x.id === id)!;
  const tema = TEMAS.find((t) => t.id === p.tema);
  const seccoes = seccoesDoPainel(id);
  const outros = PAINEIS.filter((x) => x.id !== id);
  const cartao = cartaoPainel(id);
  return (
    <Pagina>
      <div className="pagina-tema pagina-painel">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho">
            <Link href="/">Portugal</Link>
            <span aria-hidden="true">/</span>
            <Link href={`/temas/${p.tema}`}>{tema?.nome ?? p.tema}</Link>
          </nav>
          {cartao && <PartilharPagina cartao={cartao} />}
        </div>
        <header className="tema-cabeca">
          <IconeTema tema={id === "habitacao" ? "habitacao" : id} tamanho={72} classe="tema-icone" />
          <h1>{p.titulo}</h1>
          <p className="tema-resumo">{p.resumo} Cada cartão abre a página do indicador, com todos os valores e a explicação.</p>
        </header>

        <nav className="pn-indice" aria-label="Nesta página">
          <ul>
            {seccoes.map((s) => (
              <li key={s.id}><a href={`#${s.id}`}>{s.titulo}</a></li>
            ))}
          </ul>
        </nav>

        <PorConcelho id={id} />
        {seccoes.map((s) => (
          <section key={s.id} className="pn-seccao" aria-labelledby={s.id}>
            <TituloSeccao id={s.id} ler={<>Cada cartão é um indicador. O número grande é o valor mais recente, a seta indica a variação desde a data referida e a linha mostra a evolução dos últimos anos. «Melhorou» e «piorou» referem‑se ao significado da variação, e não à subida ou descida do número. Toque num cartão para abrir o gráfico completo.</>}>{s.titulo}</TituloSeccao>
            <p className="pn-intro">{s.texto}</p>
            {s.regioes && !s.regioesNoFim && <Regioes r={s.regioes} />}
            <ol className="momento-grelha pn-grelha">
              {s.cartoes.map((c, j) => (
                <li key={c.slug}>
                  <Link href={c.href} className="momento-celula">
                    <span className="momento-nome">{c.nome}</span>
                    <NumerosVivos
                      tipo="momento"
                      slug={c.slug}
                      serie={serieMinima(c.serie)}
                      ultimo={c.ultimo}
                      variacao={c.variacao}
                      fonte={c.fonte}
                      ordem={j}
                      linha={<Sparkline serie={c.serie} largura={360} altura={56} classe="momento-linha" />}
                    />
                  </Link>
                </li>
              ))}
            </ol>
            {s.regioes && s.regioesNoFim && <Regioes r={s.regioes} />}
            <p className="pn-fontes">{textoFontes([...s.cartoes.map((c) => c.fonte), ...(s.regioes ? ["Banco de Portugal"] : [])])}</p>
            {s.ligacoes.length > 0 && (
              <ul className="pn-ligacoes" data-sem-imagem="">
                {s.ligacoes.map((l) => <li key={l.href}><Link href={l.href}>{l.nome}</Link></li>)}
              </ul>
            )}
          </section>
        ))}

        <p className="pn-mais">
          <Link href={`/temas/${p.tema}`}>Todos os indicadores sobre {(tema?.nome ?? "o tema").toLowerCase()}</Link>, e os outros painéis:{" "}
          {outros.map((o, k) => (
            <span key={o.id}>{k > 0 && (k === outros.length - 1 ? " e " : ", ")}<Link href={`/${o.id}`}>{o.titulo.charAt(0).toLowerCase() + o.titulo.slice(1)}</Link></span>
          ))}
          .
        </p>
      </div>
    </Pagina>
  );
}
