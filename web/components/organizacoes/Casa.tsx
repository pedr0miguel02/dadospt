/** A sede de uma organização: a maquete que roda e a ficha do edifício ao lado. */
import { MaqueteDe } from "@/components/edificios/Maquete";
import { TituloSeccao } from "@/components/TituloSeccao";
import type { Sede } from "@/lib/organizacoesTipos";

export function Casa({ id, titulo, sede, texto, factos, fonte }: { id: string; titulo: string; sede: Sede; texto: React.ReactNode; factos: [string, React.ReactNode][]; fonte: React.ReactNode }) {
  return (
    <section className="org-casa" data-fundo="ceu" aria-labelledby={id}>
      <div className="org-casa-texto"><TituloSeccao id={id}>{titulo}</TituloSeccao><p>{texto}</p><dl>{factos.map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl><p className="org-fonte">{fonte}</p></div>
      <MaqueteDe alvo={sede} />
    </section>
  );
}
