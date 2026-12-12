/**
 * A página de cada Estado-membro da UE: a bandeira, o desenho do território e o lugar no mapa da Europa,
 * a ficha do país (sítio oficial da UE) e a posição em cada indicador europeu do site.
 */
import { Info } from "@/components/Info";
import Link from "@/components/Ligacao";
import { ficheiroBandeira, larguraBandeira } from "@/lib/bandeiras";
import { FORMAS_PAISES } from "@/lib/formasPaises";
import { valorComUnidade } from "@/lib/formato";
import { EUROPA_ALTURA, EUROPA_LARGURA, PAISES_MAPA } from "@/lib/mapaEuropa";
import { fichaPais, indicadoresParaPaises, lugar, lugarBom } from "@/lib/paises";
import { PAISES_UE, type PaisUE } from "@/lib/paisesUE";
import { TEMAS } from "@/lib/temas";

import { PosicoesPais, type GrupoTema, type LinhaIndicador } from "./PosicoesPais";

const maiuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const n = (x: number) => x.toLocaleString("pt-PT").replace(/\s/g, " ");

function Territorio({ pais }: { pais: PaisUE }) {
  const f = FORMAS_PAISES[pais.codigo];
  if (!f) return null;
  const folga = 12;
  return (
    <figure className="pp-territorio">
      <svg viewBox={`${-folga} ${-folga} ${f.largura + 2 * folga} ${f.altura + 2 * folga}`} role="img" aria-label={`Desenho do território ${pais.de}`}>
        <defs>
          <linearGradient id="pp-relevo" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="var(--pp-terra-1)" />
            <stop offset="1" stopColor="var(--pp-terra-2)" />
          </linearGradient>
        </defs>
        <path className="pp-sombra" d={f.d} transform="translate(6 8)" />
        <path className="pp-terra" d={f.d} fill="url(#pp-relevo)" />
      </svg>
      {f.ilhas.length > 0 && (
        <div className="pp-ilhas">
          {f.ilhas.map((i) => (
            <figure key={i.nome}>
              <svg viewBox={`-6 -6 ${i.largura + 12} ${i.altura + 12}`} role="img" aria-label={i.nome}>
                <path className="pp-terra" d={i.d} fill="url(#pp-relevo)" />
              </svg>
              <figcaption>{i.nome}</figcaption>
            </figure>
          ))}
        </div>
      )}
    </figure>
  );
}

function NaEuropa({ pais }: { pais: PaisUE }) {
  return (
    <svg className="pp-localizador" viewBox={`0 0 ${EUROPA_LARGURA} ${EUROPA_ALTURA}`} role="img" aria-label={`Localização ${pais.de} na Europa`}>
      {PAISES_MAPA.map((p) => (
        <path key={p.id} d={p.d} className={p.id === pais.numerico ? "pp-loc-pais" : p.nome ? "pp-loc-ue" : "pp-loc-fora"} />
      ))}
    </svg>
  );
}

export function PaginaPais({ pais }: { pais: PaisUE }) {
  const ficha = fichaPais(pais.codigo);
  const k = PAISES_UE.findIndex((p) => p.codigo === pais.codigo);
  const kPT = PAISES_UE.findIndex((p) => p.codigo === "PT");
  const inds = indicadoresParaPaises();
  const linhas: (LinhaIndicador & { tema: string })[] = inds.map((i) => ({
    slug: i.slug, vista: i.vista, nome: i.nome, unidade: i.unidade, casas: i.casas, polaridade: i.polaridade, periodo: i.periodo,
    valores: i.valores, referencia: i.referencia, tema: i.tema, lugar: lugar(i.valores, k), bom: lugarBom(i, k),
  }));
  const grupos: GrupoTema[] = TEMAS.map((t) => ({
    tema: t.id,
    nome: t.nome,
    linhas: linhas.filter((l) => l.tema === t.id && l.valores[k] !== null).sort((a, b) => a.nome.localeCompare(b.nome, "pt")),
  })).filter((g) => g.linhas.length > 0);
  const comValor = linhas.filter((l) => l.valores[k] !== null);
  const melhores = comValor.filter((l) => l.bom !== null && l.bom <= 3).sort((a, b) => a.bom! - b.bom! || a.nome.localeCompare(b.nome, "pt"));
  const piores = comValor.filter((l) => l.bom !== null && l.lugar && l.bom > l.lugar.de - 3).sort((a, b) => b.bom! - a.bom! || a.nome.localeCompare(b.nome, "pt"));
  // Melhor do que a média da UE: só nos indicadores com média e em que mais (ou menos) é claramente melhor
  const comparaveis = comValor.filter((l) => l.referencia && (l.polaridade === "mais_melhor" || l.polaridade === "menos_melhor"));
  const acima = comparaveis.filter((l) => (l.polaridade === "mais_melhor" ? l.valores[k]! > l.referencia!.valor : l.valores[k]! < l.referencia!.valor));
  const fb = ficheiroBandeira(pais.codigo)!;
  const futuras = ficha?.presidencias.filter((p) => Number(p.slice(-4)) > new Date().getFullYear()) ?? [];
  const passadas = ficha?.presidencias.filter((p) => !futuras.includes(p)) ?? [];
  const fmt = (l: LinhaIndicador) => valorComUnidade(l.valores[k]!, l.unidade, l.casas);

  return (
    <div className="pagina-pais">
      <nav aria-label="Localização" className="caminho">
        <Link href="/">Portugal</Link>
        <span aria-hidden="true">/</span>
        <Link href="/europa">Europa</Link>
      </nav>

      <header className="pp-abertura">
        <div className="pp-identidade">
          <img className="pp-bandeira" src={fb} width={larguraBandeira(pais.codigo, 96)} height={96} alt={`Bandeira ${pais.de}`} />
          <h1>{pais.nome}</h1>
          {ficha && (
            <p className="pp-resumo">
              Estado-{"⁠"}membro da União Europeia desde {ficha.adesao}.{ficha.capital && <> A capital é {ficha.capital}.</>}
            </p>
          )}
          <NaEuropa pais={pais} />
          {comparaveis.length > 0 && (
            <p className="pp-placar">
              <b>{acima.length}</b>
              <span>de {comparaveis.length} indicadores em que {pais.sujeito} {pais.plural ? "estão" : "está"} melhor do que a média da UE</span>
            </p>
          )}
        </div>
        <div className="pp-mapas">
          <Territorio pais={pais} />
        </div>
      </header>

      {ficha && (
        <section className="pp-ficha" aria-labelledby="pp-ficha-titulo">
          <h2 id="pp-ficha-titulo" className="sr-only">Ficha do país</h2>
          <dl>
            {ficha.capital && <div><dt>Capital</dt><dd>{ficha.capital}</dd></div>}
            {ficha.linguas && <div><dt>{/,| e /.test(ficha.linguas) ? "Línguas oficiais da UE" : "Língua oficial da UE"}</dt><dd>{ficha.linguas}</dd></div>}
            {ficha.populacao && <div><dt>População</dt><dd>{n(ficha.populacao)}<small>pessoas{ficha.ano_dados ? `, 1 de janeiro de ${ficha.ano_dados}` : ""}</small></dd></div>}
            {ficha.superficie && <div><dt>Superfície</dt><dd>{n(ficha.superficie)} km²</dd></div>}
            {ficha.moeda && <div><dt>Moeda</dt><dd>{ficha.moeda}{ficha.euro_texto && <small>{ficha.euro_texto}</small>}</dd></div>}
            <div><dt>Área do euro</dt><dd>{ficha.euro ? <>Desde {ficha.euro}</> : "Não"}</dd></div>
            <div><dt>Espaço Schengen</dt><dd>{ficha.schengen ? <>Desde {ficha.schengen}</> : ficha.schengen_texto ?? "—"}</dd></div>
            {ficha.sistema && <div><dt>Sistema político</dt><dd>{ficha.sistema.charAt(0).toUpperCase() + ficha.sistema.slice(1)}</dd></div>}
            {ficha.deputados_pe && <div><dt>Deputados ao Parlamento Europeu</dt><dd>{ficha.deputados_pe}<small>de 720</small></dd></div>}
            {ficha.presidencias.length > 0 && (
              <div className="pp-ficha-largo">
                <dt>Presidências do Conselho da UE</dt>
                <dd>
                  <ol className="pp-presidencias">
                    {passadas.map((p) => <li key={p}>{p}</li>)}
                    {futuras.map((p) => <li key={p} className="futura">{p}<small>prevista</small></li>)}
                  </ol>
                </dd>
              </div>
            )}
          </dl>
        </section>
      )}

      {(melhores.length > 0 || piores.length > 0) && (
        <section className="pp-destaques" aria-labelledby="pp-destaques-titulo">
          <h2 id="pp-destaques-titulo" className="titulo-seccao">
            Onde {pais.sujeito} se {pais.plural ? "destacam" : "destaca"}
            <Info sobre="os destaques">
              Os indicadores em que {pais.sujeito} {pais.plural ? "estão" : "está"} entre os três melhores ou os três piores lugares da UE, contando só aqueles em
              que mais (ou menos) é claramente melhor. O lugar compara os Estados-{"⁠"}membros com valor publicado no mesmo período.
            </Info>
          </h2>
          <div className="pp-destaques-colunas">
            {[{ titulo: "Entre os melhores da UE", lista: melhores, classe: "bom" }, { titulo: "Entre os piores da UE", lista: piores, classe: "mau" }].map((c) => (
              <div key={c.titulo} className={`pp-destaques-col ${c.classe}`}>
                <h3>{c.titulo}</h3>
                {c.lista.length ? (
                  <ol>
                    {c.lista.map((l) => (
                      <li key={`${l.slug}-${l.vista}`}>
                        <span className="pp-medalha">{l.bom}.º</span>
                        <span className="pp-destaque-texto">
                          <Link href={`/indicadores/${l.slug}${l.vista ? `?vista=${l.vista}` : ""}`}>{l.nome}</Link>
                          <small>{fmt(l)}</small>
                        </span>
                      </li>
                    ))}
                  </ol>
                ) : <p className="ele-nota">Nenhum indicador.</p>}
              </div>
            ))}
          </div>
        </section>
      )}

      {grupos.length > 0 && (
        <section aria-labelledby="pp-indicadores-titulo">
          <h2 id="pp-indicadores-titulo" className="titulo-seccao">
            {maiuscula(pais.sujeito)} em cada indicador
            <Info sobre="a posição em cada indicador">
              Cada ponto é um Estado-{"⁠"}membro, ao longo da escala dos valores do período mais recente com valores de quase todos os
              países. O lugar ordena os países do valor mais alto (1.º) para o mais baixo; a cor do lugar diz se o país está entre os três
              melhores ou os três piores, quando mais (ou menos) é claramente melhor. Os valores são os da página Europa (sobretudo do Eurostat).
            </Info>
          </h2>
          <PosicoesPais grupos={grupos} k={k} kPT={kPT} nomes={PAISES_UE.map((p) => p.nome)} codigos={PAISES_UE.map((p) => p.codigo)} nome={pais.nome} />
        </section>
      )}

      <section className="pp-outros" aria-labelledby="pp-outros-titulo">
        <h2 id="pp-outros-titulo" className="titulo-seccao">Os outros Estados-{"⁠"}membros</h2>
        <ul>
          {PAISES_UE.filter((p) => p.codigo !== pais.codigo).map((p) => (
            <li key={p.codigo}>
              <Link href={`/europa/${p.slug}`}>
                <img src={ficheiroBandeira(p.codigo)!} width={larguraBandeira(p.codigo, 22)} height={22} alt="" loading="lazy" />
                {p.nome}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <p className="ranking-nota">
        Fontes: União Europeia, <a href={ficha?.url ?? "https://european-union.europa.eu/principles-countries-history/eu-countries_pt"} rel="noopener">página {pais.de} no sítio oficial da UE</a>{" "}
        (licença CC BY 4.0; população e superfície do Eurostat); indicadores do Eurostat e das outras fontes de cada página. Fronteiras: Natural
        Earth (domínio público). Bandeira: domínio público.
      </p>
    </div>
  );
}
