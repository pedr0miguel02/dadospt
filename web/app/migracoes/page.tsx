import { verificadoEm } from "@/lib/verificado";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import Link from "@/components/Ligacao";
import { IconeTema } from "@/components/IconeTema";
import { Info, Ler } from "@/components/Info";
import { BandeiraPais } from "@/components/BandeiraPais";
import { Pagina } from "@/components/Pagina";
import { MapaOrigens } from "@/components/migracoes/MapaOrigens";
import { PorConcelho } from "@/components/migracoes/PorConcelho";
import { dadosEstrangeiros } from "@/lib/estrangeiros";
import { numero } from "@/lib/formato";
import { dadosMigracoes, isoDe, MOTIVOS, type Autorizacoes } from "@/lib/migracoes";
import { nomePais } from "@/lib/paisesMundo";
import { dataHora } from "@/lib/periodos";
import { concelhos } from "@/lib/territorio";

import "./migracoes.css";

import { cartaoMigracoes } from "@/lib/cartoes/mundo";
import { PartilharPagina } from "@/components/PartilharPagina";
import { TituloSeccao } from "@/components/TituloSeccao";
export const metadata: Metadata = {
  title: "Migrações: estrangeiros residentes, entradas e saídas",
  description: "Estrangeiros residentes em Portugal por nacionalidade, motivos das autorizações de residência, entradas e saídas, aquisição de nacionalidade e pedidos de asilo.",
  alternates: { canonical: "/migracoes" },
};

const n0 = (v: number) => numero(v, 0);
const CORES: Record<string, string> = { BR: "#1a9e4b", AO: "#c8102e", CV: "#2e6fd0", GB: "#23306b", GW: "#e0a100", CN: "#8f1d3f", ST: "#0b8f8f", UA: "#5aa9e6", RO: "#7a4bb0", MD: "#e0703a", OUTROS: "var(--mg-resto)" };
const pais = (c: string) => nomePais(isoDe(c));

/** Uma linha (ou duas) ao longo dos anos, com o primeiro e o último valor escritos. */
function Linhas({ series, altura = 150, largura = 640, rotulos }: { series: { valores: Record<string, number>; classe: string; nome: string }[]; altura?: number; largura?: number; rotulos?: boolean }) {
  const anos = [...new Set(series.flatMap((s) => Object.keys(s.valores)))].sort();
  if (anos.length < 2) return null;
  const w = largura, esq = 8, dir = 8, topo = 24, base = altura - 24;
  const max = Math.max(...series.flatMap((s) => Object.values(s.valores))) * 1.08;
  const x = (a: string) => esq + ((w - esq - dir) * anos.indexOf(a)) / (anos.length - 1);
  const y = (v: number) => base - (v / max) * (base - topo);
  return (
    <svg className={`mg-linhas${largura > 640 ? " mg-linhas-largo" : ""}`} viewBox={`0 0 ${w} ${altura}`} role="img" aria-label={series.map((s) => `${s.nome}: ${Object.entries(s.valores).map(([a, v]) => `${a} ${n0(v)}`).join(", ")}`).join(". ")}>
      <line x1={esq} x2={w - dir} y1={base} y2={base} className="mg-eixo" />
      {series.map((s) => {
        const pts = anos.filter((a) => s.valores[a] !== undefined);
        // Um ano sem valor corta a linha (não se liga por cima do buraco)
        const d = pts.map((a, k) => `${k && anos.indexOf(a) === anos.indexOf(pts[k - 1]) + 1 ? "L" : "M"}${x(a).toFixed(1)},${y(s.valores[a]).toFixed(1)}`).join("");
        const area = `${d}L${x(pts.at(-1)!).toFixed(1)},${base}L${x(pts[0]).toFixed(1)},${base}Z`;
        const ult = pts.at(-1)!, pen = pts.at(-2);
        // Se a linha chega ao fim a descer, o número vai por baixo, para não a cortar.
        const desce = pen !== undefined && s.valores[pen] > s.valores[ult];
        return (
          <g key={s.nome} className={s.classe}>
            {series.length === 1 && <path d={area} className="mg-area" />}
            <path d={d} className="mg-linha" />
            <circle cx={x(ult)} cy={y(s.valores[ult])} r={4} className="mg-fim" />
            {rotulos && <text x={x(ult) - 8} y={y(s.valores[ult]) + (desce ? 20 : -10)} className="mg-rotulo" textAnchor="end">{n0(s.valores[ult])}</text>}
          </g>
        );
      })}
      {anos.filter((_, k) => k === 0 || k === anos.length - 1 || (k % 4 === 0 && anos.length - 1 - k >= 3)).map((a) => (
        <text key={a} x={x(a)} y={altura - 6} className="mg-ano" textAnchor={a === anos[0] ? "start" : a === anos.at(-1) ? "end" : "middle"}>{a}</text>
      ))}
    </svg>
  );
}

/** Lista de países com barras (os primeiros N). */
function ListaPaises({ paises, n = 12, total }: { paises: Record<string, number>; n?: number; total?: number }) {
  const lista = Object.entries(paises).slice(0, n);
  const max = lista[0]?.[1] ?? 1;
  return (
    <ol className="mg-lista">
      {lista.map(([c, v], k) => (
        <li key={c}>
          <span className="mg-lista-n">{k + 1}</span>
          <span className="mg-lista-nome"><BandeiraPais pais={isoDe(c)} largura={20} /><span>{pais(c)}</span></span>
          <span className="mg-lista-pista" aria-hidden="true"><span style={{ width: `${(v / max) * 100}%` }} /></span>
          <span className="mg-lista-valor">{n0(v)}</span>
        </li>
      ))}
      {total !== undefined && <li className="mg-lista-total"><span /><span>Total</span><span /><span className="mg-lista-valor">{n0(total)}</span></li>}
    </ol>
  );
}

/** Os motivos numa barra só, com a legenda e os números. */
function Motivos({ a }: { a: Autorizacoes }) {
  const ordem = Object.keys(MOTIVOS).filter((m) => (a.motivos[m] ?? 0) > 0).sort((x, y) => (a.motivos[y] ?? 0) - (a.motivos[x] ?? 0));
  const soma = ordem.reduce((s, m) => s + (a.motivos[m] ?? 0), 0);
  return (
    <div className="mg-motivos">
      <div className="mg-barra" role="img" aria-label={ordem.map((m) => `${MOTIVOS[m].nome}: ${n0(a.motivos[m])}`).join(", ")}>
        {ordem.map((m) => <span key={m} style={{ flexGrow: a.motivos[m], background: MOTIVOS[m].cor }} title={`${MOTIVOS[m].nome}: ${n0(a.motivos[m])}`} />)}
      </div>
      <ul className="mg-motivos-legenda">
        {ordem.map((m) => (
          <li key={m}><i style={{ background: MOTIVOS[m].cor }} aria-hidden="true" /><span>{MOTIVOS[m].nome}</span><strong>{n0(a.motivos[m])}</strong></li>
        ))}
      </ul>
      {soma !== a.total && <p className="mg-nota">A soma dos motivos pode diferir do total, publicado pelo Eurostat em separado.</p>}
    </div>
  );
}

/** Cada nacionalidade com os seus motivos (a largura de cada barra é o total dessa nacionalidade). */
function MotivosPorPais({ a, n = 10 }: { a: Autorizacoes; n?: number }) {
  const lista = Object.entries(a.paises).slice(0, n);
  const max = lista[0]?.[1].TOTAL ?? 1;
  const motivos = Object.keys(MOTIVOS);
  return (
    <ol className="mg-porpais">
      {lista.map(([c, m]) => (
        <li key={c}>
          <span className="mg-lista-nome"><BandeiraPais pais={isoDe(c)} largura={20} /><span>{pais(c)}</span></span>
          <span className="mg-porpais-barra" style={{ width: `${(m.TOTAL / max) * 100}%` }} role="img" aria-label={`${pais(c)}: ${motivos.filter((k) => m[k]).map((k) => `${MOTIVOS[k].nome} ${n0(m[k])}`).join(", ")}`}>
            {motivos.filter((k) => (m[k] ?? 0) > 0).map((k) => <span key={k} style={{ flexGrow: m[k], background: MOTIVOS[k].cor }} title={`${MOTIVOS[k].nome}: ${n0(m[k])}`} />)}
          </span>
          <span className="mg-lista-valor">{n0(m.TOTAL)}</span>
        </li>
      ))}
    </ol>
  );
}

export default async function Migracoes() {
  const cartao = cartaoMigracoes();
  const d = dadosMigracoes();
  if (!d) notFound();
  const p = d.populacao, e = dadosEstrangeiros();
  const nomes = e ? (await concelhos()).filter((c) => e.lugares[c.codigo]).map((c) => [c.codigo, c.nome] as [string, string]).sort((a, b) => a[1].localeCompare(b[1], "pt")) : [];
  const [primeiro, ...outros] = Object.entries(p.paises);
  return (
    <Pagina>
      <div className="pagina-tema pagina-migracoes">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho">
            <Link href="/">Portugal</Link>
            <span aria-hidden="true">/</span>
            <Link href="/temas/populacao">População</Link>
          </nav>
          {cartao && <PartilharPagina cartao={cartao} />}
        </div>
        <header className="tema-cabeca">
          <IconeTema tema="migracoes" tamanho={72} classe="tema-icone" />
          <h1>Migrações</h1>
          <p className="tema-resumo">Estrangeiros residentes em Portugal por nacionalidade, motivos das autorizações de residência, entradas e saídas do país, aquisição de nacionalidade e pedidos de asilo. São os dados oficiais que o INE e a AIMA enviam ao Eurostat.</p>
          <p className="mg-nota">Eurostat, verificado a {dataHora(verificadoEm("migracoes", d.verificado))}.</p>
        </header>

        <section className="mg-abertura" aria-labelledby="mg-quantos">
          <div className="mg-abertura-texto">
            <h2 id="mg-quantos" className="mg-sr">Estrangeiros residentes em Portugal<Info rotulo="Como se lê este gráfico"><Ler>A altura da linha é o número de estrangeiros residentes em Portugal no primeiro dia de cada ano. Passe o rato ou toque para ver o valor de cada ano.</Ler></Info></h2>
            <p className="mg-grande"><strong>{n0(p.estrangeiros)}</strong></p>
            <p className="mg-grande-legenda">estrangeiros residentes em Portugal a 1 de janeiro de {p.ano}, entre {p.total ? n0(p.total) : "—"} residentes.</p>
            <dl className="mg-contas">
              {p.fora_ue !== null && <div><dt>De países fora da União Europeia</dt><dd>{n0(p.fora_ue)}</dd></div>}
              {p.ue !== null && <div><dt>De outros países da UE</dt><dd>{n0(p.ue)}</dd></div>}
              {primeiro && <div><dt>Nacionalidade mais representada: <BandeiraPais pais={isoDe(primeiro[0])} largura={18} /> {pais(primeiro[0])}</dt><dd>{n0(primeiro[1])}</dd></div>}
            </dl>
          </div>
          <figure className="mg-abertura-grafico">
            <Linhas series={[{ valores: p.serie, classe: "mg-s-estrangeiros", nome: "Estrangeiros residentes em Portugal" }]} altura={260} rotulos />
            <figcaption className="mg-nota">Estrangeiros residentes em Portugal a 1 de janeiro de cada ano.</figcaption>
          </figure>
        </section>

        <section className="mg-seccao" aria-labelledby="mg-origem">
          <TituloSeccao id="mg-origem" ler={<>Quanto mais escuro o país, mais residentes em Portugal com essa nacionalidade. Os arcos ligam os dez países com mais residentes. As barras mostram os mesmos valores, por ordem.</>}>Residentes por nacionalidade</TituloSeccao>
          <p className="mg-intro">Os residentes estrangeiros pela nacionalidade, a 1 de janeiro de {p.ano}. Os arcos ligam a Portugal as dez nacionalidades com mais residentes.</p>
          <div className="mg-origem">
            <MapaOrigens paises={p.paises} ano={p.ano} />
            <ListaPaises paises={p.paises} n={15} />
          </div>
          {outros.length > 0 && <p className="mg-nota">{Object.keys(p.paises).length} nacionalidades com residentes em Portugal no Eurostat. {p.apatridas ? `E ${n0(p.apatridas)} apátridas.` : ""}</p>}
        </section>

        {e && <PorConcelho anos={e.anos} nacionalidades={e.nacionalidades} nomes={nomes} pais={e.lugares.PT} primeiro={{ codigo: "1111", dados: e.lugares["1111"] }} cores={CORES}
          nomesPais={Object.fromEntries(e.nacionalidades.map((c) => [c, c === "OUTROS" ? "Outros países" : nomePais(c)]))} />}

        <section className="mg-seccao" aria-labelledby="mg-porque">
          <TituloSeccao id="mg-porque">
            Motivos das autorizações de residência
            <Info sobre="as autorizações de residência"><Ler>A primeira barra é o total de autorizações, dividido por motivo. Nas seguintes, cada barra é uma nacionalidade: o comprimento é o número de pessoas e as cores são os mesmos motivos.</Ler>Autorizações de residência válidas a 31 de dezembro, para cidadãos de fora da União Europeia, pelo motivo com que foram
              dadas (as primeiras, as renovadas e as que mudaram de motivo). «Outros motivos» inclui, por exemplo, só residência (como a de um reformado), razões humanitárias, vítimas de tráfico de pessoas ou menores não
              acompanhados; o Eurostat não publica quantas são de cada tipo. São registos administrativos da AIMA e não uma estimativa. Os cidadãos da UE não precisam de autorização de residência.
            </Info>
          </TituloSeccao>
          <p className="mg-intro">{n0(d.autorizacoes.total)} autorizações de residência válidas no fim de {d.autorizacoes.ano}, pelo motivo.</p>
          <Motivos a={d.autorizacoes} />
          <h3 className="mg-subtitulo">Motivos por nacionalidade</h3>
          <MotivosPorPais a={d.autorizacoes} />
          <p className="mg-nota">Fonte: Eurostat, com os registos de autorizações de residência da AIMA.</p>
        </section>

        <section className="mg-seccao" aria-labelledby="mg-chegaram">
          <TituloSeccao id="mg-chegaram">
            Primeiras autorizações de residência em {d.primeiras.ano}
            <Info sobre="as primeiras autorizações"><Ler>A primeira barra é o total de primeiras autorizações nesse ano, dividido por motivo. As barras seguintes mostram os valores por país e a linha mostra os outros anos.</Ler>Primeiras autorizações de residência dadas durante o ano a cidadãos de fora da UE (de pelo menos três meses), pelo motivo.
            </Info>
          </TituloSeccao>
          <p className="mg-intro">{n0(d.primeiras.total)} primeiras autorizações de residência em {d.primeiras.ano}.</p>
          <Motivos a={d.primeiras} />
          <div className="mg-duas">
            <div>
              <h3 className="mg-subtitulo">Por nacionalidade</h3>
              <ListaPaises paises={Object.fromEntries(Object.entries(d.primeiras.paises).map(([c, m]) => [c, m.TOTAL]))} n={10} />
            </div>
            <div>
              <h3 className="mg-subtitulo">Evolução anual</h3>
              <Linhas series={[{ valores: d.primeiras.serie, classe: "mg-s-primeiras", nome: "Primeiras autorizações de residência" }]} altura={280} rotulos />
            </div>
          </div>
          <p className="mg-nota">Fonte: Eurostat, com os registos de autorizações de residência da AIMA.</p>
        </section>

        <section className="mg-seccao" aria-labelledby="mg-portugueses">
          <TituloSeccao id="mg-portugueses" ler={<>Cada barra é a nacionalidade anterior e o comprimento é o número de pessoas que adquiriram a nacionalidade portuguesa. A linha mostra o total de cada ano.</>}>Aquisição da nacionalidade portuguesa</TituloSeccao>
          <p className="mg-intro">{n0(d.nacionalidade.total)} estrangeiros adquiriram a nacionalidade portuguesa em {d.nacionalidade.ano}, por nacionalidade anterior.</p>
          <div className="mg-duas">
            <ListaPaises paises={d.nacionalidade.paises} n={10} />
            <Linhas series={[{ valores: d.nacionalidade.serie, classe: "mg-s-nacionalidade", nome: "Aquisições da nacionalidade portuguesa" }]} altura={280} rotulos />
          </div>
        </section>

        <section className="mg-seccao" aria-labelledby="mg-asilo">
          <TituloSeccao id="mg-asilo">
            Pedidos de asilo
            <Info sobre="os pedidos de asilo"><Ler>Cada barra é a nacionalidade de quem pediu asilo e o comprimento é o número de pedidos. A linha mostra o total de cada ano.</Ler>Pessoas que pediram proteção internacional em Portugal pela primeira vez durante o ano, pela nacionalidade.</Info>
          </TituloSeccao>
          <p className="mg-intro">{n0(d.asilo.total)} pedidos de asilo pela primeira vez em {d.asilo.ano}.</p>
          <div className="mg-duas">
            <ListaPaises paises={d.asilo.paises} n={10} />
            <Linhas series={[{ valores: d.asilo.serie, classe: "mg-s-asilo", nome: "Pedidos de asilo pela primeira vez" }]} altura={280} rotulos />
          </div>
        </section>

        <section className="mg-seccao" aria-labelledby="mg-fluxos">
          <TituloSeccao id="mg-fluxos">
            Imigração e emigração
            <Info sobre="os imigrantes e os emigrantes"><Ler>A linha azul é o número de imigrantes em cada ano e a cor‑de‑rosa é o de emigrantes. Quando a azul está acima, o saldo migratório é positivo.</Ler>Imigrantes e emigrantes de cada ano, portugueses e estrangeiros, estimados pelo INE e enviados ao Eurostat: pessoas que passaram a residir em Portugal, ou deixaram de residir, por um ano ou mais.
            </Info>
          </TituloSeccao>
          <p className="mg-legenda-linhas">
            <span><i className="mg-chave-imi" aria-hidden="true" />Imigrantes</span>
            <span><i className="mg-chave-emi" aria-hidden="true" />Emigrantes</span>
          </p>
          <Linhas
            series={[
              { valores: d.fluxos.imigrantes, classe: "mg-s-imigrantes", nome: "Imigrantes" },
              { valores: d.fluxos.emigrantes, classe: "mg-s-emigrantes", nome: "Emigrantes" },
            ]}
            altura={340}
            largura={1160}
            rotulos
          />
          {(() => {
            const anos = Object.keys(d.fluxos.imigrantes).filter((a) => d.fluxos.emigrantes[a] === undefined);
            return anos.length > 0 && (
              <p className="mg-nota">
                Faltam os emigrantes de {anos.length === 1 ? anos[0] : `${anos.slice(0, -1).join(", ")} e ${anos.at(-1)}`}: o Eurostat marca esses valores como estimativa.
              </p>
            );
          })()}
          <p className="mg-mais">
            <Link href="/indicadores/imigrantes">Imigrantes</Link> <Link href="/indicadores/emigrantes">Emigrantes</Link>{" "}
            <Link href="/indicadores/populacao-estrangeira">População estrangeira</Link> <Link href="/indicadores/remessas-dos-emigrantes">Remessas dos emigrantes</Link>
          </p>
        </section>

        <p className="mg-fonte">
          Fontes: INE, com os registos da AIMA, nos números por concelho; no resto, Eurostat, com os dados do Instituto Nacional de Estatística e da Agência para a Integração, Migrações e Asilo
          (conjuntos migr_pop1ctz, migr_resvalid, migr_resfirst, migr_acq, migr_asyappctza, migr_imm1ctz e migr_emi1ctz).
          Os valores assinalados pelo Eurostat como estimativa não são incluídos. <a href={d.url} rel="noopener">Base de dados das migrações no Eurostat</a>.
        </p>
      </div>
    </Pagina>
  );
}
