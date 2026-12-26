/**
 * "Portugal e o país", na página de cada Estado-membro: o comércio de bens entre os dois (INE), com o
 * lugar do país entre os destinos e as origens, e as pessoas de cada lado (Eurostat): os portugueses
 * que lá vivem e os cidadãos do país que vivem em Portugal.
 */
import { ficheiroBandeira, larguraBandeira } from "@/lib/bandeiras";
import { numero } from "@/lib/formato";
import type { LigacoesPais } from "@/lib/paises";
import type { PaisUE } from "@/lib/paisesUE";
import { TituloSeccao } from "@/components/TituloSeccao";

const milhoes = (v: number) => (v >= 1000 ? `${numero(v / 1000, 2)} mil milhões de €` : `${numero(v, 0)} milhões de €`);
/** «da Alemanha» → «na Alemanha»; «de França» → «em França». */
const em = (de: string) => de.replace(/^da /, "na ").replace(/^dos /, "nos ").replace(/^do /, "no ").replace(/^de /, "em ");
/** «da Alemanha» → «para a Alemanha»; «de França» → «para França». */
const para = (de: string) => de.replace(/^da /, "para a ").replace(/^dos /, "para os ").replace(/^do /, "para o ").replace(/^de /, "para ");

function Linhas({ anos }: { anos: NonNullable<LigacoesPais["comercio"]>["anos"] }) {
  const L = 320;
  const A = 120;
  const m = { e: 6, d: 6, c: 10, b: 20 };
  const max = Math.max(...anos.flatMap((a) => [a.exportacoes, a.importacoes]), 1);
  const x = (i: number) => m.e + (i / Math.max(1, anos.length - 1)) * (L - m.e - m.d);
  const y = (v: number) => A - m.b - (v / max) * (A - m.b - m.c);
  const caminho = (f: (a: (typeof anos)[number]) => number) => anos.map((a, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(f(a)).toFixed(1)}`).join("");
  const u = anos.length - 1;
  return (
    <svg className="pep-linhas" viewBox={`0 0 ${L} ${A}`} aria-hidden="true">
      <line className="pep-base" x1={m.e} x2={L - m.d} y1={A - m.b} y2={A - m.b} />
      <path className="pep-imp" d={caminho((a) => a.importacoes)} />
      <path className="pep-exp" d={caminho((a) => a.exportacoes)} />
      <circle className="pep-imp-ponto" cx={x(u)} cy={y(anos[u].importacoes)} r={3.5} />
      <circle className="pep-exp-ponto" cx={x(u)} cy={y(anos[u].exportacoes)} r={3.5} />
      <text className="pep-ano" x={m.e} y={A - 4}>{anos[0].ano}</text>
      <text className="pep-ano" x={L - m.d} y={A - 4} textAnchor="end">{anos[u].ano}</text>
    </svg>
  );
}

function Bandeirinha({ codigo }: { codigo: string }) {
  const f = ficheiroBandeira(codigo);
  return f ? <img src={f} width={larguraBandeira(codigo, 26)} height={26} alt="" loading="lazy" /> : null;
}

export function PortugalEPais({ pais, ligacoes }: { pais: PaisUE; ligacoes: LigacoesPais }) {
  const { comercio: c, residentes: r } = ligacoes;
  if (!c && !r) return null;
  return (
    <section className="pep" aria-labelledby="pep-titulo">
      <TituloSeccao id="pep-titulo" ler={<>As duas linhas são as exportações de Portugal para esse país e as importações, em cada ano. Ao lado estão os portugueses residentes nesse país e os nacionais desse país residentes em Portugal.</>}>Portugal e {pais.nome}</TituloSeccao>
      <div className="pep-cartoes">
        {c && (
          <article className="pep-cartao">
            <h3>Comércio de bens em {c.ano}</h3>
            <div className="pep-numeros">
              <p className="pep-numero pep-numero-exp">
                <span className="pep-rotulo">Portugal exportou {para(pais.de)}</span>
                <strong>{milhoes(c.exportacoes)}</strong>
                <small>{c.lugarExportacoes}.º destino das exportações portuguesas</small>
              </p>
              <p className="pep-numero pep-numero-imp">
                <span className="pep-rotulo">e importou {pais.de}</span>
                <strong>{milhoes(c.importacoes)}</strong>
                <small>{c.lugarImportacoes}.º fornecedor de Portugal</small>
              </p>
            </div>
            {c.anos.length > 3 && <Linhas anos={c.anos} />}
            <p className="pep-nota">
              <i className="pep-chave-exp" aria-hidden="true" />Exportações <i className="pep-chave-imp" aria-hidden="true" />Importações, por ano.{" "}
              Fonte: <a href={c.url} rel="noopener">INE, comércio internacional de bens</a>, entre {numero(c.parceiros, 0)} países e territórios.
            </p>
          </article>
        )}
        {r && (
          <article className="pep-cartao pep-pessoas">
            <h3>Residentes em cada país</h3>
            {r.portugueses && (
              <p className="pep-ponte">
                <span className="pep-bandeiras" aria-hidden="true"><Bandeirinha codigo="PT" /><span className="pep-seta" /><Bandeirinha codigo={pais.codigo} /></span>
                <span className="pep-ponte-texto">
                  <strong>{numero(r.portugueses[1], 0)}</strong> portugueses viviam {em(pais.de)}
                  <small>a 1 de janeiro de {r.portugueses[0]}</small>
                </span>
              </p>
            )}
            {r.doPais && (
              <p className="pep-ponte">
                <span className="pep-bandeiras" aria-hidden="true"><Bandeirinha codigo={pais.codigo} /><span className="pep-seta" /><Bandeirinha codigo="PT" /></span>
                <span className="pep-ponte-texto">
                  <strong>{numero(r.doPais[1], 0)}</strong> cidadãos {pais.de} viviam em Portugal
                  <small>a 1 de janeiro de {r.doPais[0]}</small>
                </span>
              </p>
            )}
            <p className="pep-nota">
              Pessoas com a nacionalidade de cada país, sem contar quem também tem a do país onde vive. Fonte:{" "}
              <a href={r.url} rel="noopener">Eurostat, população por nacionalidade</a>.
            </p>
          </article>
        )}
      </div>
    </section>
  );
}
