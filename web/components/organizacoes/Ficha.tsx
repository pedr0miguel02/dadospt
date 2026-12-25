/** A abertura de uma organização: a bandeira ao vento e, ao lado, o essencial (quando nasceu, o que significa a bandeira, o hino, o lema). */
import { Pano } from "./Pano";

export function Ficha({ iso, daBandeira, children, factos }: { iso: string; daBandeira: string; children: React.ReactNode; factos: [string, React.ReactNode][] }) {
  return (
    <section className="org-ficha" data-fundo="ceu" aria-label="O essencial">
      <Pano iso={iso} nome={daBandeira} />
      <div><p className="org-ficha-abre">{children}</p><dl>{factos.map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl></div>
    </section>
  );
}
