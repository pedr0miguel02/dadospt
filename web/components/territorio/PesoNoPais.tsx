/**
 * O que um distrito pesa no país em cada coisa que se conta, ao lado do que pesa na população (a linha vertical). O que fica à
 * direita da linha pesa mais do que a população; à esquerda, menos. A escala é logarítmica: cada marca é o dobro (ou perto
 * disso) da anterior, para se verem ao mesmo tempo 0,5 % e 40 %.
 */
import Link from "@/components/Ligacao";
import type { PesoPais } from "@/lib/analiseTerritorio";
import { numero } from "@/lib/formato";

import "./territorio.css";

const MARCAS = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100];
const pc = (v: number) => `${numero(v, v < 10 ? 1 : 0)} %`;

export function PesoNoPais({ populacao, itens }: { populacao: number; itens: PesoPais[] }) {
  const comValor = itens.filter((i) => i.peso > 0).sort((a, b) => b.peso - a.peso);
  const todos = [populacao, ...comValor.map((i) => i.peso)];
  const min = [...MARCAS].reverse().find((m) => m <= Math.min(...todos)) ?? MARCAS[0];
  const max = MARCAS.find((m) => m >= Math.max(...todos)) ?? 100;
  const x = (v: number) => (Math.log(Math.max(v, min) / min) / Math.log(max / min)) * 100;
  const zero = itens.filter((i) => i.peso === 0);
  return (
    <div className="pnp" style={{ "--pp-pop": x(populacao) / 100 } as React.CSSProperties}>
      <p className="pnp-cabeca" aria-hidden="true"><span><b>{pc(populacao)}</b> da população</span></p>
      <ul>
        {comValor.map((i) => {
          const [a, b] = [x(populacao), x(i.peso)];
          const mais = i.peso >= populacao;
          return (
            <li key={i.id} className={mais ? "mais" : "menos"}>
              <Link href={i.href} className="pnp-nome">{i.nome}<small>{i.periodo.slice(0, 4)}</small></Link>
              <span className="pnp-pista" aria-hidden="true"><i className="pnp-fio" style={{ left: `${Math.min(a, b)}%`, width: `${Math.abs(b - a)}%` }} /><i className="pnp-ponto" style={{ left: `${b}%` }} /></span>
              <b className="pnp-valor">{pc(i.peso)}</b>
            </li>
          );
        })}
      </ul>
      <p className="pnp-eixo" aria-hidden="true"><span>{MARCAS.filter((m) => m >= min && m <= max).map((m) => <i key={m} style={{ left: `${x(m)}%` }}>{numero(m, m < 1 ? 1 : 0)} %</i>)}</span></p>
      {zero.length > 0 && <p className="pnp-zero">Sem nenhum valor neste distrito: {zero.map((z) => z.nome.toLowerCase()).join(", ")}.</p>}
    </div>
  );
}
