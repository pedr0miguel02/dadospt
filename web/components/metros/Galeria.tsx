/** Todas as redes, desenhadas na mesma escala: um quilómetro mede o mesmo em todos os desenhos. */
import { BandeiraPais } from "@/components/BandeiraPais";
import { Revelar } from "@/components/Revelar";
import { TituloSeccao } from "@/components/TituloSeccao";
import { type Desenhos, escrito, type Rede } from "@/lib/metros";

export function Galeria({ redes, desenhos, fonte }: { redes: Rede[]; desenhos: Desenhos; fonte: React.ReactNode }) {
  const km = desenhos.unidade / 1000;
  return (
    <section className="me-galeria" aria-labelledby="escala">
      <TituloSeccao id="escala" ler={<>Cada desenho é o traçado de uma rede, com o norte para cima e as cores que a empresa dá às linhas. Um quilómetro mede o mesmo em todos.</>}>Todas na mesma escala</TituloSeccao>
      <Revelar como="ul" limiar={0.05} className="me-quadros">{redes.map((r, k) => { const d = desenhos.redes[r.id]; return (
        <li key={r.id} data-pt={r.pais === "PT" ? "" : undefined} style={{ "--w": (d.w * km).toFixed(2), "--h": (d.h * km).toFixed(2), "--k": k } as React.CSSProperties}>
          <svg viewBox={`-20 -20 ${d.w + 40} ${d.h + 40}`} aria-hidden="true">{d.l.map(([cor, p], i) => <path key={i} d={p} stroke={cor} />)}</svg>
          <p><BandeiraPais pais={r.pais} largura={18} redonda /><b>{r.cidade}</b><span>{r.km === null ? "" : escrito(r, "km")}</span></p>
        </li>); })}
      </Revelar>
      <p className="org-fonte">{fonte}</p>
    </section>
  );
}
