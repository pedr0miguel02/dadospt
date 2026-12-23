"use client";

/** Uma taça por passagem de ano: a altura do espumante é o valor contratado; a espuma, o dos contratos que juntam outras festas. */
import { Info } from "@/components/Info";
import { TituloSeccao } from "@/components/TituloSeccao";
import { euros } from "@/lib/euros";
import { noite, TIPOS } from "@/lib/passagemTipos";
import { useAnimadoLista } from "@/lib/useAnimado";
import { useLargura } from "@/lib/useLargura";
import { useMemo } from "react";

const n0 = (v: number) => v.toLocaleString("pt-PT", { maximumFractionDigits: 0, useGrouping: "always" }), soma = (l: [number, number][]) => l.reduce((s, x) => [s[0] + x[0], s[1] + x[1]], [0, 0]);

export function Tacas({ epocas, so, tudo, k, setK, juntos }: { epocas: number[]; so: [number, number][][]; tudo: [number, number][][]; k: number; setK: (k: number) => void; juntos: boolean }) {
  const [caixa, W] = useLargura<HTMLDivElement>(1120), N = epocas.length, passo = W / N, L = Math.min(46, passo * 0.68), A = W < 620 ? 190 : 230, u = N - 1, a = so.map(soma), b = tudo.map(soma), max = Math.max(...(juntos ? b : a).map((x) => x[1])) * 1.06, alvo = useMemo(() => [...a.map((x) => (x[1] / max) * A), ...b.map((x, i) => (juntos ? ((x[1] - a[i][1]) / max) * A : 0))], [so, tudo, juntos, max, A]), h = useAnimadoLista(alvo, 520); // eslint-disable-line react-hooks/exhaustive-deps
  const melhor = a.reduce((m, x, i) => (x[1] > a[m][1] ? i : m), 0);
  return (
    <section className="parlamento-seccao" aria-labelledby="psg-tacas">
      <TituloSeccao id="psg-tacas">
        De {euros(a[0][1]).replaceAll(" ", "\u00a0")} em {noite(epocas[0])} para {euros(a[u - 1][1]).replaceAll(" ", "\u00a0")} em {noite(epocas[u - 1])}
        <Info sobre="as taças">A altura do espumante é a soma dos contratos só para essa passagem de ano. Com os outros incluídos, a espuma por cima é o valor dos que juntam o Natal, o Carnaval ou outras festas, porque o registo não separa as parcelas. Um contrato para várias passagens de ano conta inteiro na primeira: o do fogo da Madeira de 2025/26, por exemplo, serve também a de 2026/27. As compras mais pequenas não têm de ser publicadas, e nos primeiros anos o portal tinha menos contratos de todos os tipos.</Info>
      </TituloSeccao>
      <p className="parlamento-nota">O valor contratado para cada passagem de ano. A de {noite(epocas[u])} ainda não está completa{a[melhor] === a[u] ? "" : `, e a maior até hoje é a de ${noite(epocas[melhor])}`}.</p>
      <div ref={caixa} className="psg-tacas">
        <svg data-denso width={W} height={A + 78} viewBox={`0 0 ${W} ${A + 78}`} role="group" aria-label="O valor de cada passagem de ano">
          {epocas.map((e, i) => {
            const x = passo * (i + 0.5), y0 = A + 20, hs = Math.max(0, h[i]), hj = Math.max(0, h[N + i]), l = L / 2;
            return (
              <g key={e} className={i === k ? "eleita" : undefined} onClick={() => setK(i)} data-dica={`Passagem de ano de ${noite(e)}\n${euros(a[i][1])}, em ${n0(a[i][0])} contratos\n${so[i].map((t, j) => [TIPOS[j].nome, t[1]] as const).sort((p, q) => q[1] - p[1]).slice(0, 2).filter((p) => p[1]).map((p) => `${p[0]}: ${euros(p[1])}`).join("\n")}\nMais ${euros(b[i][1] - a[i][1])} em ${n0(b[i][0] - a[i][0])} que juntam outras festas`}>
                <rect className="alvo" x={passo * i} width={passo} y={0} height={A + 78} />
                <clipPath id={`psg-t${i}`}><path d={`M${x - l} 12V${y0 - l * 0.9}Q${x - l} ${y0} ${x} ${y0}T${x + l} ${y0 - l * 0.9}V12Z`} /></clipPath>
                <g clipPath={`url(#psg-t${i})`}><rect className="vinho" x={x - l} width={L} y={y0 - hs} height={hs} /><rect className="espuma" x={x - l} width={L} y={y0 - hs - hj} height={hj} />{hs > 12 && Array.from({ length: Math.min(6, Math.ceil(hs / 30)) }, (_, j) => <circle key={j} className="bolha" cx={x - l * 0.55 + ((j * 7 + i * 3) % 10) * l * 0.12} cy={y0 - 6} r={1 + (j % 3) * 0.5} style={{ "--s": `${-(hs - 12)}px`, animationDelay: `${j * 0.55 + (i % 4) * 0.3}s` } as React.CSSProperties} />)}</g>
                <path className="vidro" d={`M${x - l} 12V${y0 - l * 0.9}Q${x - l} ${y0} ${x} ${y0}T${x + l} ${y0 - l * 0.9}V12M${x} ${y0}V${A + 44}M${x - l * 0.62} ${A + 45}h${L * 0.62}`} />
                <text x={x} y={A + 66} textAnchor="middle">{passo > 46 ? noite(e) : `’${String(e).slice(2)}`}</text>
              </g>
            );
          })}
        </svg>
      </div>
      <ul className="psg-chave"><li><i className="vinho" />Só a passagem de ano</li>{juntos && <li><i className="espuma" />Contratos que juntam outras festas</li>}</ul>
      <p className="parlamento-nota">Fonte: IMPIC, Portal BASE.</p>
    </section>
  );
}
