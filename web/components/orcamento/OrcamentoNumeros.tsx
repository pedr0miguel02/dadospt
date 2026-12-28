/**
 * O Orçamento do Estado aprovado, em números (Entidade Orçamental, em dados.gov.pt): a despesa da
 * Administração Central por função, a receita e a despesa efetivas, o saldo e a dívida previstos.
 * A Entidade Orçamental só publica cada ano depois de o Orçamento ser promulgado: enquanto o do ano
 * da página não sai, mostra-se o último publicado, com aviso.
 */
import { Info, Ler } from "@/components/Info";
import { numero } from "@/lib/formato";
import { NOMES_FUNCOES, type DadosOrcamentoEstado } from "@/lib/orcamento";
import { TituloSeccao } from "@/components/TituloSeccao";

const mil = (v: number) => numero(v / 1000, 1);
/** Nomes curtos, para o mosaico. */
const CURTOS: Record<string, string> = {
  "01": "Serviços gerais", "02": "Defesa", "03": "Segurança", "04": "Assuntos económicos", "05": "Ambiente",
  "06": "Habitação", "07": "Saúde", "08": "Cultura e desporto", "09": "Educação", "10": "Proteção social",
};
const W = 96, H = 26;

function Traco({ valores }: { valores: number[] }) {
  if (valores.length < 2) return null;
  const lo = Math.min(...valores), hi = Math.max(...valores);
  const pts = valores.map((v, k) => `${(2 + (k * (W - 4)) / (valores.length - 1)).toFixed(1)},${(H - 3 - ((v - lo) / (hi - lo || 1)) * (H - 6)).toFixed(1)}`);
  const [ux, uy] = pts.at(-1)!.split(",");
  return (
    <svg className="oe-traco" viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
      <polyline points={pts.join(" ")} />
      <circle cx={ux} cy={uy} r={2.6} />
    </svg>
  );
}

function Linha({ serie, rotulo, sufixo, zero }: { serie: [string, number][]; rotulo: string; sufixo: string; zero?: boolean }) {
  if (serie.length < 2) return null;
  const vs = serie.map(([, v]) => v);
  // Numa linha que começa a subir, o primeiro valor fica por baixo do ponto: por cima, a linha passava-lhe por cima
  const abaixo = vs[1] > vs[0];
  const w = 560, h = abaixo ? 190 : 170, e = 18, topo = 26, base = h - (abaixo ? 46 : 26);
  // O saldo com o zero (excedente ou défice); a dívida só com a sua amplitude
  const lo = zero ? Math.min(0, ...vs) : Math.min(...vs) - (Math.max(...vs) - Math.min(...vs)) * 0.15;
  const hi = zero ? Math.max(0, ...vs) : Math.max(...vs);
  const x = (k: number) => e + (k * (w - 2 * e)) / (serie.length - 1);
  const y = (v: number) => base - ((v - lo) / (hi - lo || 1)) * (base - topo);
  return (
    <figure className="oe-linha">
      <figcaption>{rotulo}</figcaption>
      <svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label={`${rotulo}: ${serie.map(([a, v]) => `${a} ${numero(v, 1)}${sufixo}`).join(", ")}`}>
        {zero && lo < 0 && <line x1={e} x2={w - e} y1={y(0)} y2={y(0)} className="oe-linha-zero" />}
        <polyline points={serie.map(([, v], k) => `${x(k)},${y(v)}`).join(" ")} />
        {serie.map(([a, v], k) => (
          <g key={a}>
            <circle cx={x(k)} cy={y(v)} r={3.4} />
            <text x={x(k)} y={abaixo && k === 0 ? y(v) + 20 : y(v) - 9} textAnchor="middle" className="oe-linha-valor halo">{numero(v, 1)}</text>
            <text x={x(k)} y={h - 6} textAnchor="middle" className="oe-linha-ano">{a}</text>
          </g>
        ))}
      </svg>
    </figure>
  );
}

export function OrcamentoNumeros({ d, ano }: { d: DadosOrcamentoEstado; ano: number }) {
  const anos = Object.keys(d.anos).sort();
  const mostrado = anos.includes(String(ano)) ? String(ano) : anos.filter((a) => a <= String(ano)).at(-1);
  if (!mostrado) return null;
  const a = d.anos[mostrado];
  const funcoes = a.funcional.filter((f) => NOMES_FUNCOES[f.c] && f.v > 0).sort((x, y) => y.v - x.v);
  const total = a.ac?.["DESPESA EFETIVA"] ?? null;
  const max = funcoes[0]?.v ?? 1;
  const ate = anos.filter((x) => x <= mostrado);
  const serieAP = (k: string) => ate.map((x) => [x, d.anos[x].ap?.[k]] as [string, number | undefined]).filter((p): p is [string, number] => p[1] !== undefined);
  const saldoAC = a.ac?.["SALDO GLOBAL"];
  const saldoAP = a.ap?.["SALDO GLOBAL (CN) (%PIB)"];
  const divida = a.ap?.["DÍVIDA DE MAASTRICHT (% PIB)"];
  return (
    <section className="parlamento-seccao oe-contas" aria-labelledby="oe-contas">
      <TituloSeccao id="oe-contas">
        Principais valores do Orçamento
        <Info sobre="estes números"><Ler>A barra completa é a despesa total do Orçamento e cada bloco é uma área. Na lista, a barra por baixo do nome é o valor e a linha à direita mostra os últimos Orçamentos. Nas colunas do saldo, os valores abaixo de zero são défice e os valores acima são excedente.</Ler>O Orçamento do Estado tal como foi aprovado, publicado pela Entidade Orçamental (Direção-Geral do Orçamento). A despesa e a
          receita são as da Administração Central (o Estado e os serviços e fundos autónomos), consolidadas e em contabilidade pública,
          sem as operações financeiras. O saldo e a dívida das Administrações Públicas (com as regiões, as autarquias e a Segurança
          Social) estão em contabilidade nacional, usada nas regras europeias. São os valores previstos no Orçamento e não os executados.
        </Info>
      </TituloSeccao>
      <p className="oe-contas-intro">
        {mostrado === String(ano)
          ? <>O Orçamento para {ano}, tal como foi aprovado.</>
          : <>A Entidade Orçamental publica os números de cada Orçamento depois de ser promulgado; o de {ano} ainda não foi publicado. Até lá, são apresentados os valores do Orçamento para {mostrado}, o último publicado.</>}
      </p>

      <dl className="oe-contas-numeros">
        {total !== null && <div><dt>Despesa efetiva</dt><dd>{mil(total)}<small> mil milhões de euros</small></dd></div>}
        {a.ac?.["RECEITA EFETIVA"] !== undefined && <div><dt>Receita efetiva</dt><dd>{mil(a.ac["RECEITA EFETIVA"])}<small> mil milhões de euros</small></dd></div>}
        {saldoAC !== undefined && <div><dt>Saldo da Administração Central</dt><dd>{saldoAC > 0 ? "+" : ""}{mil(saldoAC)}<small> mil milhões de euros</small></dd></div>}
        {saldoAP !== undefined && <div><dt>Saldo das Administrações Públicas</dt><dd>{saldoAP > 0 ? "+" : ""}{numero(saldoAP, 1)}<small>{" "}% do PIB, previsto</small></dd></div>}
        {divida !== undefined && <div><dt>Dívida pública</dt><dd>{numero(divida, 1)}<small>{" "}% do PIB, prevista</small></dd></div>}
      </dl>

      <h3 className="oe-contas-sub">Despesa por área</h3>
      <div className="oe-mosaico" role="img" aria-label={funcoes.map((f) => `${NOMES_FUNCOES[f.c]}: ${mil(f.v)} mil milhões de euros`).join("; ")}>
        {funcoes.map((f, k) => (
          <span key={f.c} style={{ flexGrow: f.v }} data-k={Math.min(k, 6)} title={`${NOMES_FUNCOES[f.c]}: ${mil(f.v)} mil milhões de euros`}>
            {k < 5 && <><b>{CURTOS[f.c]}</b><i>{mil(f.v)}</i></>}
          </span>
        ))}
      </div>
      <table className="oe-funcoes">
        <thead>
          <tr>
            <th scope="col">Função</th>
            <th scope="col" className="oe-num">Mil milhões de euros</th>
            <th scope="col" className="oe-evolucao">Nos Orçamentos de {ate[0]} a {mostrado}</th>
          </tr>
        </thead>
        <tbody>
          {funcoes.map((f) => (
            <tr key={f.c}>
              <th scope="row">
                {NOMES_FUNCOES[f.c]}
                <span className="oe-barra" aria-hidden="true"><span style={{ width: `${(f.v / max) * 100}%` }} /></span>
              </th>
              <td className="oe-num">{mil(f.v)}</td>
              <td className="oe-evolucao"><Traco valores={ate.map((x) => d.anos[x].funcional.find((g) => g.c === f.c)?.v).filter((v): v is number => v !== undefined)} /></td>
            </tr>
          ))}
        </tbody>
      </table>
      {a.funcional.some((f) => f.c === "01") && (
        <p className="oe-contas-nota">Os serviços gerais incluem os juros da dívida pública.</p>
      )}

      <h3 className="oe-contas-sub">Saldo e dívida previstos em cada Orçamento</h3>
      <div className="oe-linhas">
        <Linha serie={serieAP("SALDO GLOBAL (CN) (%PIB)")} rotulo="Saldo das Administrações Públicas, em % do PIB" sufixo={" %"} zero />
        <Linha serie={serieAP("DÍVIDA DE MAASTRICHT (% PIB)")} rotulo="Dívida pública, em % do PIB" sufixo={" %"} />
      </div>

      <p className="parlamento-nota">
        Fonte: Entidade Orçamental (Direção-Geral do Orçamento), Orçamento do Estado aprovado, em dados.gov.pt (licença {d.licenca}):{" "}
        <a href={d.urls.funcional} rel="noopener">despesa por função</a>,{" "}
        <a href={d.urls.ac} rel="noopener">indicadores da Administração Central</a> e{" "}
        <a href={d.urls.ap} rel="noopener">das Administrações Públicas</a>.
      </p>
    </section>
  );
}
