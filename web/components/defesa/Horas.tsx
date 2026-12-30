/** Horas de voo da Força Aérea em 2025, por aeronave: a barra é o que se voou e o traço o que estava planeado. */
import { Info, Ler } from "@/components/Info";
import { Revelar } from "@/components/Revelar";
import { TituloSeccao } from "@/components/TituloSeccao";
import { FONTES, HORAS, HORAS_TOTAL } from "@/lib/defesa";

const n = (v: number) => Math.round(v).toLocaleString("pt-PT", { useGrouping: "always" });
export function Horas() {
  const l = HORAS.toSorted((a, b) => b[3] - a[3]), maior = Math.max(...l.flatMap((h) => [h[2], h[3]]));
  return (
    <section className="df-horas" aria-labelledby="horas-de-voo">
      <TituloSeccao id="horas-de-voo">Horas de voo da Força Aérea<Info sobre="as horas de voo"><Ler>A barra é o número de horas voadas em 2025 e o traço vertical é o que estava planeado para o ano.</Ler>Segundo a Força Aérea, a diferença deveu‑se sobretudo a uma meta exigente e, em menor escala, à falta de aeronaves prontas para voar e de pessoal.</Info></TituloSeccao>
      <p className="df-abre">Em 2025, a Força Aérea voou {n(HORAS_TOTAL.realizadas)} horas, 84 % das {n(HORAS_TOTAL.planeadas)} planeadas.</p>
      <Revelar como="ol" limiar={0.15} className="df-barras">{l.map(([id, nome, p, r], i) => <li key={id} style={{ "--i": i } as React.CSSProperties}><span>{nome}</span><i aria-hidden="true"><u style={{ width: `${(r / maior) * 100}%` }} />{p > 0 && <s style={{ left: `${(p / maior) * 100}%` }} />}</i><b>{n(r)}</b><small>{p ? `de ${n(p)}` : "sem plano"}</small></li>)}</Revelar>
      <p className="org-fonte">Fonte: Força Aérea, <a href={FONTES.forcaAerea}>Relatório Anual de Atividades de 2025</a>, tabela 7</p>
    </section>
  );
}
