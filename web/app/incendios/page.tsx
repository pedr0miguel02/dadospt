import type { Metadata } from "next";
import { notFound } from "next/navigation";

import Link from "@/components/Ligacao";
import { IconeTema } from "@/components/IconeTema";
import { Info } from "@/components/Info";
import { Pagina } from "@/components/Pagina";
import { Analise } from "@/components/Analise";
import { MapaFogo, type DistritoFogo } from "@/components/incendios/MapaFogo";
import { analiseIncendios } from "@/lib/analiseDia";
import { lerDistritos, lerSerie } from "@/lib/dados";
import { FORMAS_DISTRITOS, VISTA_CONTINENTE } from "@/lib/mapaDistritos";
import { numero } from "@/lib/formato";
import { URL_SITE } from "@/lib/site";
import { DISTRITOS } from "@/lib/territorio";

import "../parlamento/parlamento.css";
import "./incendios.css";

import { cartaoIncendios } from "@/lib/cartoes/dia";
import { PartilharPagina } from "@/components/PartilharPagina";
import { TituloSeccao } from "@/components/TituloSeccao";
export const metadata: Metadata = {
  title: "Incêndios rurais: a área ardida e os incêndios, ano a ano e distrito a distrito",
  description: "A área ardida e o número de incêndios rurais em Portugal continental desde 2001, em cada distrito, com os dados do INE e do Instituto da Conservação da Natureza e das Florestas.",
  alternates: { canonical: "/incendios" },
};

// Os distritos do continente, de norte a sul
const NORTE_SUL = ["Viana do Castelo", "Braga", "Vila Real", "Bragança", "Porto", "Aveiro", "Viseu", "Guarda", "Coimbra", "Castelo Branco",
  "Leiria", "Santarém", "Portalegre", "Lisboa", "Setúbal", "Évora", "Beja", "Faro"];
// Escalões da área ardida num distrito num ano (hectares)
const ESCALOES = [100, 1000, 5000, 20000, 50000];
const ROTULOS_ESCALOES = ["Menos de 100 ha", "100 a 1000 ha", "1000 a 5000 ha", "5000 a 20 000 ha", "20 000 a 50 000 ha", "50 000 ha ou mais"];
const escalao = (ha: number) => ESCALOES.filter((e) => ha >= e).length;

/** O centro de massa do maior contorno de um desenho (só com pontos absolutos M/L). */
function centro(d: string): [number, number] {
  let melhor: [number, number, number] = [0, 0, 0];
  for (const parte of d.split("M").filter(Boolean)) {
    const v = (parte.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);
    let a = 0, x = 0, y = 0;
    for (let i = 0; i + 1 < v.length; i += 2) {
      const [x1, y1, x2, y2] = [v[i], v[i + 1], v[(i + 2) % v.length], v[(i + 3) % v.length]];
      const c = x1 * y2 - x2 * y1;
      a += c; x += (x1 + x2) * c; y += (y1 + y2) * c;
    }
    if (Math.abs(a) > Math.abs(melhor[2])) melhor = [x / (3 * a), y / (3 * a), a];
  }
  return [melhor[0], melhor[1]];
}

const L = 1000;
const A_AREA = 250;
const A_N = 96;
const M = { esq: 8, dir: 8 };

export default function Incendios() {
  const cartao = cartaoIncendios();
  const area = lerSerie("pt.ambiente.area-ardida");
  const n = lerSerie("pt.ambiente.incendios-rurais");
  const dArea = lerDistritos("pt.ambiente.area-ardida");
  const dN = lerDistritos("pt.ambiente.incendios-rurais");
  if (!area || !n || !dArea) notFound();

  const anos = area.observacoes.filter((o) => o.valor !== null).map((o) => ({ ano: o.periodo, mil_ha: o.valor as number, provisorio: !!o.provisorio }));
  const nPorAno = new Map(n.observacoes.filter((o) => o.valor !== null).map((o) => [o.periodo, o.valor as number]));
  const ultimo = anos[anos.length - 1];
  const maxArea = Math.max(...anos.map((a) => a.mil_ha));
  const maxN = Math.max(...nPorAno.values());
  const passo = (L - M.esq - M.dir) / anos.length;
  const destaque = new Set([...anos].sort((a, b) => b.mil_ha - a.mil_ha).slice(0, 4).map((a) => a.ano));
  const ordem = [...anos].sort((a, b) => b.mil_ha - a.mil_ha);
  const lugarUltimo = ordem.findIndex((a) => a.ano === ultimo.ano) + 1;

  const distritos = NORTE_SUL.map((nome) => dArea.distritos.find((d) => d.nome === nome)).filter((d): d is NonNullable<typeof d> => !!d);
  const slug = (nome: string) => DISTRITOS.find((d) => d.nome === nome)?.slug;
  // O centro de cada distrito (o da caixa do desenho) para os círculos do mapa
  const fogo: DistritoFogo[] = distritos.flatMap((d) => {
    const f = FORMAS_DISTRITOS.find((x) => x.nome === d.nome);
    if (!f) return [];
    const [x, y] = centro(f.d);
    return [{ nome: d.nome, slug: slug(d.nome) ?? null, d: f.d, x, y, ha: d.valores as Record<string, number>, n: (dN?.distritos.find((q) => q.nome === d.nome)?.valores ?? {}) as Record<string, number> }];
  });

  const dadosEstruturados = {
    "@context": "https://schema.org",
    "@type": "Dataset",
    name: "Área ardida e incêndios rurais em Portugal continental, por distrito",
    description: `Área ardida (hectares) e número de incêndios rurais em Portugal continental e em cada distrito, de ${anos[0].ano} a ${ultimo.ano}. Fonte: Instituto Nacional de Estatística, com dados do Instituto da Conservação da Natureza e das Florestas.`,
    url: `${URL_SITE}/incendios`,
    inLanguage: "pt-PT",
    isAccessibleForFree: true,
    temporalCoverage: `${anos[0].ano}/${ultimo.ano}`,
    spatialCoverage: { "@type": "Place", name: "Portugal continental" },
    variableMeasured: [{ "@type": "PropertyValue", name: "Área ardida", unitText: "hectares" }, { "@type": "PropertyValue", name: "Incêndios rurais", unitText: "número" }],
    creator: { "@type": "Organization", name: "Instituto Nacional de Estatística", url: "https://www.ine.pt/" },
    publisher: { "@type": "Organization", name: "Lusómetro", url: URL_SITE },
    license: "https://creativecommons.org/licenses/by/4.0/",
  };

  return (
    <Pagina>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(dadosEstruturados).replace(/</g, "\\u003c") }} />
      <div className="pagina-parlamento pagina-incendios">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho">
            <Link href="/">Portugal</Link>
          </nav>
          {cartao && <PartilharPagina cartao={cartao} />}
        </div>
        <header className="tema-cabeca parlamento-cabeca">
          <IconeTema tema="incendio" tamanho={56} classe="tema-icone" />
          <h1>Incêndios rurais</h1>
          <p className="tema-resumo">
            Quanto ardeu em cada ano desde {anos[0].ano} e onde: a área ardida e o número de incêndios rurais em Portugal continental,
            no país e em cada distrito, com os registos do Instituto da Conservação da Natureza e das Florestas publicados pelo INE.
          </p>
          <p className="parlamento-nota">
            {ultimo.provisorio ? `Os valores de ${ultimo.ano} são provisórios. ` : ""}O perigo de incêndio de hoje está em{" "}
            <Link href="/meteorologia#mt-incendio">Meteorologia</Link>.
          </p>
        </header>

        <section className="ic-anos" aria-labelledby="ic-anos">
          <TituloSeccao id="ic-anos">
            Os anos do fogo
            <Info sobre="a área ardida">
              A superfície atingida por incêndios rurais em cada ano (povoamentos florestais, matos e terrenos agrícolas), em milhares de
              hectares. Mil hectares são 10 quilómetros quadrados.
            </Info>
          </TituloSeccao>
          <p className="ic-frase">
            Em {ultimo.ano} arderam <strong>{numero(ultimo.mil_ha, 1)} mil hectares</strong>
            {lugarUltimo <= 5 ? <>, a {lugarUltimo === 1 ? "maior" : `${lugarUltimo}.ª maior`} área ardida desde {anos[0].ano}</> : null}.
          </p>
          <figure className="ic-grafico">
            <svg viewBox={`0 0 ${L} ${A_AREA + A_N + 64}`} role="img" aria-label={`Área ardida por ano, de ${anos[0].ano} a ${ultimo.ano}: ${anos.map((a) => `${a.ano}, ${numero(a.mil_ha, 1)} mil hectares`).join("; ")}.`}>
              {anos.map((a, k) => {
                const h = (a.mil_ha / maxArea) * (A_AREA - 40);
                const x = M.esq + k * passo;
                const nAno = nPorAno.get(a.ano);
                const hn = nAno ? (nAno / maxN) * (A_N - 10) : 0;
                return (
                  <g key={a.ano} className="ic-ano" data-destaque={destaque.has(a.ano) ? "" : undefined} data-provisorio={a.provisorio ? "" : undefined}>
                    <title>{`${a.ano}: ${numero(a.mil_ha, 1)} mil hectares${nAno ? `, ${numero(nAno * 1000, 0)} incêndios` : ""}${a.provisorio ? " (provisório)" : ""}`}</title>
                    <rect className="ic-barra" x={x + passo * 0.16} width={passo * 0.68} y={A_AREA - h} height={Math.max(h, 1.5)} rx="3" style={{ "--t": a.mil_ha / maxArea } as React.CSSProperties} />
                    {destaque.has(a.ano) && <text className="ic-valor" x={x + passo / 2} y={A_AREA - h - 8} textAnchor="middle">{numero(a.mil_ha, 0)}</text>}
                    <text className="ic-ano-rotulo" x={x + passo / 2} y={A_AREA + 22} textAnchor="middle">{k % 2 === 0 || k === anos.length - 1 ? `’${a.ano.slice(2)}` : ""}</text>
                    {nAno && <rect className="ic-n" x={x + passo * 0.3} width={passo * 0.4} y={A_AREA + 40} height={hn} rx="2" />}
                  </g>
                );
              })}
              <line className="ic-base" x1={M.esq} x2={L - M.dir} y1={A_AREA} y2={A_AREA} />
              <line className="ic-base" x1={M.esq} x2={L - M.dir} y1={A_AREA + 40} y2={A_AREA + 40} />
            </svg>
            <figcaption className="ic-legenda">
              <span><i className="ic-chave-area" aria-hidden="true" />Área ardida, em milhares de hectares (os quatro maiores anos com o valor)</span>
              <span><i className="ic-chave-n" aria-hidden="true" />Em baixo, invertido: o número de incêndios (o máximo, {numero(maxN, 1)} mil, foi em {[...nPorAno].find(([, v]) => v === maxN)?.[0]})</span>
            </figcaption>
          </figure>
        </section>

        <section className="parlamento-seccao" aria-labelledby="ic-analise">
          <TituloSeccao id="ic-analise">
            O que os números dizem
            <Info sobre="esta análise">Frases escritas automaticamente a partir dos valores publicados pelo INE, sempre com as mesmas regras.</Info>
          </TituloSeccao>
          <Analise itens={analiseIncendios(anos, nPorAno, distritos)} />
        </section>

        <section className="parlamento-seccao" aria-labelledby="ic-ultimo">
          <TituloSeccao id="ic-ultimo">Onde ardeu em cada ano</TituloSeccao>
          <MapaFogo anos={anos.filter((a) => distritos.some((d) => d.valores[a.ano] !== undefined))} distritos={fogo} vista={VISTA_CONTINENTE} />
        </section>

        <section className="parlamento-seccao" aria-labelledby="ic-mapa">
          <TituloSeccao id="ic-mapa">
            Distrito a distrito, ano a ano
            <Info sobre="a grelha dos distritos">
              Cada quadrado é a área ardida num distrito num ano, de norte (em cima) a sul. O valor de cada distrito é a soma dos seus
              concelhos publicada pelo INE, apresentada nos anos em que confere com o total do continente. Passe o rato por um quadrado
              para ver o valor.
            </Info>
          </TituloSeccao>
          <div className="ic-grelha-caixa" tabIndex={0} role="region" aria-label="Grelha da área ardida por distrito e por ano (desliza na horizontal)">
            <table className="ic-grelha">
              <caption className="sr-only">Área ardida em hectares, por distrito (linhas, de norte a sul) e por ano (colunas)</caption>
              <thead>
                <tr>
                  <th scope="col"><span className="sr-only">Distrito</span></th>
                  {dArea.periodos.map((p, k) => <th key={p} scope="col"><span aria-hidden="true">{k % 4 === 0 || k === dArea.periodos.length - 1 ? `’${p.slice(2)}` : ""}</span><span className="sr-only">{p}</span></th>)}
                </tr>
              </thead>
              <tbody>
                {distritos.map((d) => (
                  <tr key={d.codigo}>
                    <th scope="row">{slug(d.nome) ? <Link href={`/distritos/${slug(d.nome)}`}>{d.nome}</Link> : d.nome}</th>
                    {dArea.periodos.map((p) => {
                      const v = d.valores[p];
                      return (
                        <td key={p} data-e={v === undefined ? undefined : escalao(v)} title={v === undefined ? `${d.nome}, ${p}: sem valor` : `${d.nome}, ${p}: ${numero(v, 0)} ha`}>
                          <span className="sr-only">{v === undefined ? "sem valor" : `${numero(v, 0)} ha`}</span>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul className="ic-escala" aria-hidden="true">
            {ROTULOS_ESCALOES.map((r, k) => <li key={r} data-e={k}><i />{r}</li>)}
          </ul>
        </section>

        <p className="parlamento-fonte">
          <IconeTema tema="fontes" tamanho={18} />
          <span>
            Fonte: Instituto Nacional de Estatística, com dados do Instituto da Conservação da Natureza e das Florestas:{" "}
            <a href={area.fonte.url ?? undefined} rel="noopener">superfície ardida</a> e <a href={n.fonte.url ?? undefined} rel="noopener">incêndios rurais</a>,
            por localização geográfica. Os indicadores completos estão em <Link href="/indicadores/area-ardida">Área ardida</Link> e{" "}
            <Link href="/indicadores/incendios-rurais">Incêndios rurais</Link>.
          </span>
        </p>
      </div>
    </Pagina>
  );
}
