/**
 * A curva de rendimentos da Zona Euro: o juro de cada prazo, de 3 meses a 30 anos, no dia mais recente,
 * cerca de um mês antes e cerca de um ano antes. Valores do BCE, como publicados.
 */
import type { CurvaDia } from "@/lib/dados";
import { dataLonga } from "@/lib/periodos";

const W = 640;
const H = 260;
const M = { e: 44, d: 16, t: 18, b: 34 };
// Os pontos ficam afastados das margens, para os valores não tocarem nos rótulos do eixo
const DENTRO = 26;
const fmt = (v: number) => v.toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function CurvaRendimentos({ dias, prazos }: { dias: CurvaDia[]; prazos: string[] }) {
  const todos = dias.flatMap((d) => d.valores).filter((v): v is number => v !== null);
  const lo = Math.floor(Math.min(0, ...todos) * 2) / 2;
  const hi = Math.ceil(Math.max(...todos) * 2) / 2 + 0.25;
  const x = (k: number) => M.e + DENTRO + (k * (W - M.e - M.d - 2 * DENTRO)) / (prazos.length - 1);
  const y = (v: number) => M.t + ((hi - v) * (H - M.t - M.b)) / (hi - lo || 1);
  const marcas: number[] = [];
  for (let v = Math.ceil(lo); v <= hi; v += hi - lo > 4 ? 1 : 0.5) marcas.push(Math.round(v * 10) / 10);
  const classes = ["cr-hoje", "cr-mes", "cr-ano"];
  const rotulos = ["Último dia", "Um mês antes", "Um ano antes"];
  const caminho = (vals: (number | null)[]) =>
    vals.map((v, k) => (v === null ? "" : `${k === 0 || vals[k - 1] === null ? "M" : "L"}${x(k).toFixed(1)} ${y(v).toFixed(1)}`)).join("");
  const hoje = dias[0];
  const invertida = hoje.valores[0] !== null && hoje.valores[4] !== null && hoje.valores[0] > hoje.valores[4];
  return (
    <figure className="curva-rend">
      <ul className="curva-rend-legenda">
        {dias.map((d, i) => (
          <li key={d.data}><i className={classes[i]} aria-hidden="true" />{rotulos[i]} <span>{dataLonga(d.data)}</span></li>
        ))}
      </ul>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Curva de rendimentos a ${dataLonga(hoje.data)}: ${prazos.map((p, k) => `${p} ${hoje.valores[k] !== null ? fmt(hoje.valores[k]!) + " %" : "sem valor"}`).join(", ")}`}>
        {marcas.map((v) => (
          <g key={v}>
            <line className="cr-grelha" x1={M.e} x2={W - M.d} y1={y(v)} y2={y(v)} />
            <text className="cr-eixo" x={M.e - 8} y={y(v) + 4} textAnchor="end">{fmt(v).replace(/,00$/, "")} %</text>
          </g>
        ))}
        {lo < 0 && <line className="cr-zero" x1={M.e} x2={W - M.d} y1={y(0)} y2={y(0)} />}
        {prazos.map((p, k) => (
          <text key={p} className="cr-eixo" x={x(k)} y={H - 10} textAnchor="middle">{p}</text>
        ))}
        {[...dias].reverse().map((d, ri) => {
          const i = dias.length - 1 - ri;
          return (
            <g key={d.data} className={classes[i]}>
              <path className="cr-linha" d={caminho(d.valores)} pathLength={1} />
              {d.valores.map((v, k) => v !== null && (
                <circle key={k} className="cr-ponto" cx={x(k)} cy={y(v)} r={i === 0 ? 4.5 : 3}>
                  <title>{`${prazos[k]}, ${dataLonga(d.data)}: ${fmt(v)} %`}</title>
                </circle>
              ))}
            </g>
          );
        })}
        {hoje.valores.map((v, k) => v !== null && (
          <text key={k} className="cr-valor" x={x(k)} y={y(v) - 10} textAnchor="middle">{fmt(v)}</text>
        ))}
      </svg>
      <figcaption>
        {invertida
          ? "No último dia, o juro a 3 meses estava acima do juro a 10 anos: a curva estava invertida."
          : "No último dia, os prazos mais longos pagavam mais juro do que os curtos, o desenho habitual da curva."}{" "}
        Obrigações do Estado com notação AAA da Zona Euro; taxas à vista estimadas pelo BCE.
      </figcaption>
    </figure>
  );
}
