/**
 * A página de cada Estado-membro da UE: a bandeira, o desenho do território e o lugar no mapa da Europa,
 * a ficha do país (sítio oficial da UE) e a posição em cada indicador europeu do site.
 */
import { Info, Ler } from "@/components/Info";
import Link from "@/components/Ligacao";
import { ficheiroBandeira, larguraBandeira } from "@/lib/bandeiras";
import { valorComUnidade } from "@/lib/formato";
import { fichaPais, indicadoresParaPaises, ligacoesPais, lugar, lugarBom, numerosPais } from "@/lib/paises";
import { PAISES_UE, type PaisUE } from "@/lib/paisesUE";
import { TEMAS } from "@/lib/temas";

import { CuriosidadesPais } from "./CuriosidadesPais";
import { FichaPais } from "./FichaPais";
import { MapaRegiao } from "./MapaRegiao";
import { PortugalEPais } from "./PortugalEPais";
import { PosicoesPais, type GrupoTema, type LinhaIndicador } from "./PosicoesPais";

import { cartaoPaisUE } from "@/lib/cartoes/mundo";
import { PartilharPagina } from "@/components/PartilharPagina";
import { TituloSeccao } from "@/components/TituloSeccao";
const maiuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const n = (x: number) => x.toLocaleString("pt-PT", { useGrouping: "always" }).replace(/\s/g, " ");

/** Um anel com a parte dos indicadores em que o país está melhor do que a média da UE. */
function Anel({ parte, total }: { parte: number; total: number }) {
  const r = 30;
  const c = 2 * Math.PI * r;
  return (
    <svg className="pp-anel" viewBox="0 0 76 76" aria-hidden="true">
      <circle className="pp-anel-fundo" cx="38" cy="38" r={r} />
      <circle className="pp-anel-parte" cx="38" cy="38" r={r} strokeDasharray={`${(parte / total) * c} ${c}`} transform="rotate(-90 38 38)" />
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
  const cartao = cartaoPaisUE(pais);
  const fmt = (l: LinhaIndicador) => valorComUnidade(l.valores[k]!, l.unidade, l.casas);

  return (
    <div className="pagina-pais">
      <div className="caminho-linha">
        <nav aria-label="Localização" className="caminho">
          <Link href="/">Portugal</Link>
          <span aria-hidden="true">/</span>
          <Link href="/europa">Europa</Link>
        </nav>
        {cartao && <PartilharPagina cartao={cartao} />}
      </div>

      <header className="pp-abertura">
        <div className="pp-identidade">
          <img className="pp-bandeira" src={fb} width={larguraBandeira(pais.codigo, 72)} height={72} alt={`Bandeira ${pais.de}`} />
          <h1>{pais.nome}</h1>
          {ficha && (
            <p className="pp-resumo">
              Estado-{"\u2060"}membro da União Europeia desde {ficha.adesao}.{ficha.capital && <> A capital é {ficha.capital}.</>}
            </p>
          )}
          {comparaveis.length > 0 && (
            <p className="pp-placar">
              <Anel parte={acima.length} total={comparaveis.length} />
              <b>{acima.length}</b>
              <span>de {comparaveis.length} indicadores em que {pais.sujeito} {pais.plural ? "estão" : "está"} melhor do que a média da UE</span>
            </p>
          )}
        </div>
        <MapaRegiao pais={pais} capital={ficha?.capital ?? null} />
      </header>

      {ficha && <FichaPais pais={pais} ficha={ficha} fichaPT={fichaPais("PT")} numeros={numerosPais(pais.codigo)} />}

      <CuriosidadesPais pais={pais} capital={ficha?.capital ?? null} />

      <PortugalEPais pais={pais} ligacoes={ligacoesPais(pais.codigo)} />

      {(melhores.length > 0 || piores.length > 0) && (
        <section className="pp-destaques" aria-labelledby="pp-destaques-titulo">
          <TituloSeccao id="pp-destaques-titulo">
            Onde {pais.sujeito} se {pais.plural ? "destacam" : "destaca"}
            <Info sobre="os destaques">
              <Ler>O número da medalha é a posição entre os 27 países, a partir do melhor valor.</Ler>
              Os indicadores em que {pais.sujeito} {pais.plural ? "estão" : "está"} entre os três melhores ou os três piores lugares da UE, considerando apenas os indicadores em que um valor mais alto (ou mais baixo) é claramente melhor. O lugar compara os Estados-{"⁠"}membros com valor publicado no mesmo período.
            </Info>
          </TituloSeccao>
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
          <TituloSeccao id="pp-indicadores-titulo">
            {maiuscula(pais.sujeito)} em cada indicador
            <Info sobre="a posição em cada indicador">
              <Ler>Cada linha é um indicador e cada ponto um país da União, do valor mais baixo, à esquerda, ao mais alto, à direita. O ponto maior é o deste país.</Ler>
              Os valores são os do período mais recente com dados de quase todos os países. O lugar ordena os países do valor mais alto (1.º) para o mais baixo; a cor indica se o país está entre os três melhores ou os três piores, nos indicadores em que um valor mais alto (ou mais baixo) é claramente melhor. Os valores são os da página Europa (sobretudo do Eurostat).
            </Info>
          </TituloSeccao>
          <PosicoesPais grupos={grupos} k={k} kPT={kPT} nomes={PAISES_UE.map((p) => p.nome)} codigos={PAISES_UE.map((p) => p.codigo)} nome={pais.nome} />
        </section>
      )}

      <section className="pp-outros" aria-labelledby="pp-outros-titulo">
        <TituloSeccao id="pp-outros-titulo">Os outros Estados-{"⁠"}membros</TituloSeccao>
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
        Fontes: União Europeia, <a href={ficha?.url ?? "https://european-union.europa.eu/principles-countries-history/eu-countries_pt"} rel="noopener">página {pais.de} na página oficial da UE</a>{" "}
        (licença CC BY 4.0; população e superfície do Eurostat); indicadores do Eurostat e das outras fontes de cada página. Fronteiras: Natural
        Earth (domínio público). Bandeira: domínio público.
      </p>
    </div>
  );
}
