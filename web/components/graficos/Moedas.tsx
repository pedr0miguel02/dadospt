/**
 * «De cada 100 euros»: cem moedas, pintadas com a cor de cada parte. Lê-se a proporção a contar moedas, sem eixos. As
 * partes arredondam-se a moedas inteiras que somam cem; o valor certo está na legenda. Desenhado no servidor.
 */
import { cemPartes } from "@/lib/desenho";
import { euros, percentagem } from "@/lib/euros";

import "./graficos.css";

export interface ParteMoeda { nome: string; explica?: string; valor: number; cor: number }

export function Moedas({ partes, frase }: { partes: ParteMoeda[]; frase: React.ReactNode }) {
  const ordem = [...partes].sort((a, b) => b.valor - a.valor);
  const total = ordem.reduce((t, p) => t + Math.max(p.valor, 0), 0);
  const cem = cemPartes(ordem.map((p) => p.valor));
  const moedas = ordem.flatMap((p, i) => Array.from({ length: cem[i] }, () => p.cor));
  return (
    <div className="gm">
      <p className="gm-frase">{frase}</p>
      <div className="gm-corpo">
        <svg className="gm-moedas" viewBox="0 0 200 200" role="img" aria-label={ordem.filter((p) => p.valor > 0).map((p, i) => `${p.nome}: ${cem[i]} em cada 100 euros`).join("; ")}>
          {moedas.map((c, i) => {
            const cx = (i % 10) * 20 + 10;
            const cy = Math.floor(i / 10) * 20 + 10;
            return (
              <g key={i} className={`gc-${c}`}>
                <circle cx={cx} cy={cy} r={8.6} fill="var(--gc)" />
                <circle cx={cx} cy={cy} r={6.4} fill="none" stroke="#fff" strokeOpacity={0.5} strokeWidth={0.8} />
                <path d={`M${cx + 2.6} ${cy - 2.5}a3.4 3.4 0 1 0 0 5M${cx - 4.4} ${cy - 0.9}h5M${cx - 4.4} ${cy + 0.9}h4.6`} fill="none" stroke="#fff" strokeOpacity={0.85} strokeWidth={0.9} strokeLinecap="round" />
              </g>
            );
          })}
        </svg>
        <ul className="gm-legenda">
          {ordem.map((p, i) => (
            <li key={p.nome} className={p.valor > 0 ? undefined : "vazio"}>
              <span className="gm-quantas" data-cor={p.cor}><span className={`gc-ponto gc-${p.cor}`} />{p.valor > 0 ? <b>{cem[i] || "< 1"}<small> €</small></b> : <b>0</b>}</span>
              <span className="gm-nome">{p.nome}{p.explica && <small>{p.explica}</small>}</span>
              <span className="gm-valor">{p.valor > 0 ? euros(p.valor) : "sem verba"}{p.valor > 0 && <small>{percentagem((p.valor / total) * 100)}</small>}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
