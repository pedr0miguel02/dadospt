"use client";

/** Um fio de luzes por tipo de despesa: cada lâmpada é uma época, com a área proporcional ao valor. */
import { Info } from "@/components/Info";
import { TituloSeccao } from "@/components/TituloSeccao";
import { euros } from "@/lib/euros";
import { CATEGORIAS_NATAL } from "@/lib/natalTipos";
import { useLargura } from "@/lib/useLargura";

import { Icone } from "./Enfeite";

const n0 = (v: number) => v.toLocaleString("pt-PT", { maximumFractionDigits: 0, useGrouping: "always" }), certo = (v: number) => (v < 100_000 ? `${n0(v)} €` : euros(v));

export function Fios({ epocas, totais, k, setK, cat, setCat }: { epocas: number[]; totais: [number, number][][]; k: number; setK: (k: number) => void; cat: number | null; setCat: (c: number | null) => void }) {
  const [caixa, W] = useLargura<HTMLDivElement>(900), N = epocas.length, passo = W / N, max = Math.max(...totais.flat().map((x) => x[1])), R = Math.min(passo * 0.62, 34), raio = (v: number) => (v ? Math.max(1.6, Math.sqrt(v / max) * R) : 0), x = (i: number) => passo * (i + 0.5), soma = (i: number) => totais[i].reduce((s, y) => s + y[1], 0), topo = Math.max(...epocas.map((_, i) => soma(i)));
  return (
    <section className="parlamento-seccao nat-fios" aria-labelledby="nat-fios">
      <TituloSeccao id="nat-fios">
        De {euros(soma(0))} em {epocas[0]} para {euros(soma(N - 1))} em {epocas[N - 1]}
        <Info sobre="os tipos de despesa">O tipo sai das palavras do objeto do contrato, por esta ordem: luzes e decoração, cabazes e alimentos, prendas, almoços e jantares, festas e animação, publicidade. Um contrato que junta luzes e animação conta nas luzes. Só entram os contratos com a palavra Natal no objeto, por isso há despesa que fica de fora, como a que vem em contratos anuais de eventos. Os que juntam o Natal a outras festas, como o Carnaval ou o fim do ano, contam por inteiro.</Info>
      </TituloSeccao>
      <p className="parlamento-nota">O valor contratado para cada Natal, por tipo de despesa. A maior lâmpada vale {euros(max)}.</p>
      <div ref={caixa} className="nat-fios-corpo">
        <svg data-denso className="nat-soma" width={W} height={104} viewBox={`0 0 ${W} 104`} role="group" aria-label="O valor de cada época">
          {epocas.map((a, i) => { const h = (soma(i) / topo) * 74; return <g key={a} className={i === k ? "eleita" : undefined} onClick={() => setK(i)} data-dica={`Natal de ${a}\n${euros(soma(i))}\n${n0(totais[i].reduce((s, y) => s + y[0], 0))} contratos`}><rect className="alvo" x={passo * i} y={0} width={passo} height={104} /><rect className="barra" x={x(i) - Math.min(passo * 0.36, 20)} y={86 - h} width={Math.min(passo * 0.72, 40)} height={h} rx={3} /><text x={x(i)} y={101} textAnchor="middle">{passo > 40 ? a : `’${String(a).slice(2)}`}</text></g>; })}
        </svg>
        {CATEGORIAS_NATAL.map((c, j) => {
          const l = totais.map((t) => t[j]), rs = l.map((v) => raio(v[1])), H = Math.max(...rs) * 2 + 26, fio = (i: number) => 5 + 7 * (1 - (2 * (i % 1) - 1) ** 2);
          return (
            <div key={c.id} className={`nat-fio${cat !== null && cat !== j ? " fora" : ""}`}>
              <button type="button" aria-pressed={cat === j} onClick={() => setCat(cat === j ? null : j)}><Icone c={j} t={20} /><span>{c.nome}</span><b>{certo(l[k][1])}<small> em {epocas[k]}</small></b></button>
              <svg data-denso width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="group" aria-label={`${c.nome}, de ${epocas[0]} a ${epocas[N - 1]}`}>
                <path className="fio" d={`M0 5${epocas.map((_, i) => `Q${x(i)} 19 ${passo * (i + 1)} 5`).join("")}`} />
                {epocas.map((a, i) => <g key={a} className={i === k ? "eleita" : undefined} onClick={() => setK(i)} data-dica={`${c.nome}\nNatal de ${a}: ${certo(l[i][1])}\n${n0(l[i][0])} ${l[i][0] === 1 ? "contrato" : "contratos"}`}><rect className="alvo" x={passo * i} y={0} width={passo} height={H} />{rs[i] > 0 && <><rect className="casquilho" x={x(i) - 2.5} y={fio(0.5) - 1} width={5} height={6} rx={1} /><circle cx={x(i)} cy={16 + rs[i]} r={rs[i]} fill={c.cor} /></>}</g>)}
              </svg>
            </div>
          );
        })}
      </div>
      <p className="parlamento-nota">Fonte: IMPIC, Portal BASE. O Natal de {epocas[N - 1]} ainda não está completo.</p>
    </section>
  );
}
