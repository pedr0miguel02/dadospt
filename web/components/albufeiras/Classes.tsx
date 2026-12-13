/** Quantas albufeiras estão em cada escalão de armazenamento: um quadrado por albufeira. */
import { CLASSES_ALBUFEIRAS } from "@/lib/albufeirasTipos";

const ROTULOS: Record<string, string> = {
  "0-20": "Até 20 %", "21-40": "21 a 40 %", "41-50": "41 a 50 %",
  "51-60": "51 a 60 %", "61-80": "61 a 80 %", "81-100": "Mais de 80 %",
};

export function Classes({ classes, monitorizadas }: { classes: Record<string, number>; monitorizadas: number | null }) {
  const comDados = CLASSES_ALBUFEIRAS.reduce((s, c) => s + (classes[c] ?? 0), 0);
  const semDados = monitorizadas && monitorizadas > comDados ? monitorizadas - comDados : 0;
  return (
    <div className="ab-classes">
      <ol className="ab-quadrados" aria-hidden="true">
        {CLASSES_ALBUFEIRAS.flatMap((c, k) => Array.from({ length: classes[c] ?? 0 }, (_, i) => <li key={`${c}-${i}`} data-c={k} />))}
        {Array.from({ length: semDados }, (_, i) => <li key={`s-${i}`} data-c="sem" />)}
      </ol>
      <ul className="ab-classes-legenda">
        {CLASSES_ALBUFEIRAS.map((c, k) => (
          <li key={c} data-c={k}><i aria-hidden="true" /><b>{classes[c] ?? 0}</b> {ROTULOS[c]}</li>
        ))}
        {semDados > 0 && <li data-c="sem"><i aria-hidden="true" /><b>{semDados}</b> sem dados nesta semana</li>}
      </ul>
    </div>
  );
}
