/** Os contornos das áreas, das espécies e das ilhas, uma só vez na página: os mapas, as silhuetas e a lista usam-nos com <use>. */
import type { DadosComFormas } from "@/lib/areasProtegidas";

export function Formas({ d, ilhas }: { d: DadosComFormas; ilhas: { id: string; d: string }[] }) {
  return (
    <svg className="ap-formas" width={0} height={0} aria-hidden="true" focusable="false"><defs>
      <path id="ap-continente" d={d.contorno} />
      {ilhas.map((i) => <path key={i.id} id={`ap-ilha-${i.id}`} d={i.d} />)}
      {d.areas.map((a) => <path key={a.id} id={`ap-${a.id}`} d={a.d} />)}
      {d.especies.map((e) => <path key={e.id} id={`ap-e-${e.id}`} d={e.d} />)}
    </defs></svg>
  );
}
