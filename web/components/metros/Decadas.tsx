/** Quando abriu cada rede: uma coluna por década e, em cada uma, as cidades por ordem de abertura. */
import { BandeiraPais } from "@/components/BandeiraPais";
import { Revelar } from "@/components/Revelar";
import { TituloSeccao } from "@/components/TituloSeccao";
import type { Rede } from "@/lib/metros";

export function Decadas({ redes }: { redes: Rede[] }) {
  const ordem = redes.toSorted((a, b) => a.abriu - b.abriu || a.cidade.localeCompare(b.cidade, "pt")), primeira = Math.floor(ordem[0].abriu / 10) * 10, ultima = Math.floor(ordem.at(-1)!.abriu / 10) * 10;
  const decadas = Array.from({ length: (ultima - primeira) / 10 + 1 }, (_, i) => primeira + i * 10);
  return (
    <section className="me-decadas" aria-labelledby="abertura">
      <TituloSeccao id="abertura" ler={<>Cada coluna é uma década. As cidades estão empilhadas pela ordem em que o metro abriu, de baixo para cima, com o ano ao lado do nome.</>}>Ano de abertura</TituloSeccao>
      <Revelar como="ol" limiar={0.15} className="me-colunas">{decadas.map((d, i) => { const l = ordem.filter((r) => Math.floor(r.abriu / 10) * 10 === d); return (
        <li key={d} style={{ "--i": i } as React.CSSProperties} data-vazia={l.length ? undefined : ""}>
          <b>{d}</b><ul>{l.map((r) => <li key={r.id} data-pt={r.pais === "PT" ? "" : undefined}><span>{r.cidade}</span><small><BandeiraPais pais={r.pais} largura={14} redonda />{r.abriu}</small></li>)}</ul>
        </li>); })}
      </Revelar>
    </section>
  );
}
