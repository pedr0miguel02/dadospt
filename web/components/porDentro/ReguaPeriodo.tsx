/**
 * Os números do período numa só régua: um traço por cada valor, do mais baixo ao mais alto, com o último destacado, a média e, ao lado,
 * quanto mudou. O valor de cada traço aparece junto ao cursor. As outras leituras (face à UE, face à referência) vão a seguir.
 */
import { Variacao } from "@/components/Variacao";
import { valorComUnidade } from "@/lib/formato";
import type { Figura } from "@/lib/frases";
import { periodoLongo } from "@/lib/periodos";
import type { Frequencia, Ponto } from "@/lib/tipos";

import "./regua.css";

export function ReguaPeriodo({ figuras, pontos, freq, unidade, casas, de, ate }: { figuras: Figura[]; pontos: Ponto[]; freq: Frequencia; unidade: string; casas: number; de: string; ate: string }) {
  const pts = pontos.filter((p): p is [string, number, ...unknown[]] & Ponto => p[1] !== null) as unknown as [string, number][];
  const vs = pts.map((p) => p[1]), min = Math.min(...vs), max = Math.max(...vs), ult = pts[pts.length - 1];
  const x = (v: number) => ((v - min) / (max - min || 1)) * 100;
  const f = (r: string) => figuras.find((z) => z.rotulo === r);
  const variacao = f("Variação no período"), alto = f("Valor mais alto"), baixo = f("Valor mais baixo"), media = f("Média do período");
  const outras = figuras.filter((z) => z !== variacao && z !== alto && z !== baixo && z !== media);
  const m = vs.reduce((a, v) => a + v, 0) / vs.length;
  const dizer = (p: [string, number]) => `${periodoLongo(p[0], freq)}: ${valorComUnidade(p[1], unidade, casas)}`;
  return (
    <div className="rgp" aria-live="polite">
      <div className="rgp-muda">
        <h3>{de.replace(/^./, (c) => c.toUpperCase())} a {ate}</h3>
        {variacao?.variacao && <p className="rgp-variacao"><Variacao v={variacao.variacao} freq={freq} unidade={unidade} semTexto /></p>}
        {variacao && <p>{variacao.detalhe}</p>}
      </div>
      {max > min && (
        <div className="rgp-escala">
          <div className="rgp-trilho">
            {pts.map((p) => <i key={p[0]} style={{ left: `${x(p[1])}%` }} data-dica={dizer(p)} />)}
            {media && <i className="rgp-media" style={{ left: `${x(m)}%` }} data-dica={`Média do período: ${media.valor}`} />}
            <i className="rgp-ultimo" style={{ left: `${x(ult[1])}%` }} data-dica={dizer(ult)} />
          </div>
          <dl>
            {baixo && <div><dt>Mais baixo</dt><dd><b>{baixo.valor}</b>{baixo.detalhe}</dd></div>}
            {media && <div><dt>Média</dt><dd><b>{media.valor}</b>{media.detalhe}</dd></div>}
            {alto && <div><dt>Mais alto</dt><dd><b>{alto.valor}</b>{alto.detalhe}</dd></div>}
          </dl>
        </div>
      )}
      {outras.length > 0 && <ul className="rgp-outras">{outras.map((z) => <li key={z.rotulo}><b>{z.variacao ? <Variacao v={z.variacao} freq={freq} unidade={unidade} semTexto /> : z.valor}</b><span>{z.rotulo}</span><small>{z.detalhe}</small></li>)}</ul>}
    </div>
  );
}
