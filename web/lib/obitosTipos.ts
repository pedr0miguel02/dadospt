/** Os óbitos de cada dia e os índices do frio e do calor (data/temas/obitos.json, ver pipeline/obitos.py). */
export interface Diaria { desde: string; valores: (number | null)[] }
export interface DadosObitos { lido: string; fonte: string; urls: Record<"obitos" | "frio" | "calor", string>; obitos: Diaria; frio: Record<"lisboa" | "porto", Diaria>; calor: Diaria }

export const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const DIA = 86_400_000;
/** Dias desde 1 de janeiro de 1970, para somar e subtrair datas sem horas. */
export const numeroDoDia = (d: string) => Math.round(Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)) / DIA);
export const dataDoNumero = (n: number) => new Date(n * DIA).toISOString().slice(0, 10);
export const porExtenso = (d: string, ano = true) => `${+d.slice(8, 10)} de ${MESES[+d.slice(5, 7) - 1]}${ano ? ` de ${d.slice(0, 4)}` : ""}`;
/** A posição do dia num ano de 366 dias (o 29 de fevereiro tem sempre lugar), de 0 a 365. */
export const lugarNoAno = (d: string) => numeroDoDia(`2024-${d.slice(5, 10)}`) - numeroDoDia("2024-01-01");

/** A média dos sete dias à volta de cada dia: ao fim de semana registam-se menos certificados e à segunda-feira mais. */
export function mediaDaSemana(v: (number | null)[]): (number | null)[] {
  return v.map((_, i) => { const l = v.slice(Math.max(0, i - 3), i + 4).filter((x) => x !== null); return l.length >= 4 ? l.reduce((a, b) => a + b, 0) / l.length : null; });
}

export const CLASSES_OBITOS = [270, 300, 330, 370, 450];
export const classeObitos = (v: number) => { const k = CLASSES_OBITOS.findIndex((c) => v < c); return k < 0 ? CLASSES_OBITOS.length : k; };

export interface AnoObitos { ano: number; dias: number; soma: number; /** Média dos mesmos dias nos cinco anos anteriores. */ antes: number | null; maior: { d: string; v: number } }
/** O total de cada ano e a diferença para a média dos mesmos dias dos cinco anos anteriores (só quando há cinco). */
export function porAno(o: Diaria): AnoObitos[] {
  const n0 = numeroDoDia(o.desde), por = new Map<number, Map<string, number>>();
  o.valores.forEach((v, i) => { if (v === null) return; const d = dataDoNumero(n0 + i), a = +d.slice(0, 4); if (!por.has(a)) por.set(a, new Map()); por.get(a)!.set(d.slice(5), v); });
  return [...por].map(([ano, dias]) => {
    const soma = [...dias.values()].reduce((a, b) => a + b, 0), ant = [1, 2, 3, 4, 5].map((k) => por.get(ano - k));
    const antes = ant.every(Boolean) ? ant.reduce((s, m) => s + [...dias.keys()].reduce((a, k) => a + (m!.get(k) ?? m!.get("02-28")!), 0), 0) / 5 : null;
    const [md, mv] = [...dias].reduce((a, b) => (b[1] > a[1] ? b : a));
    return { ano, dias: dias.size, soma, antes, maior: { d: `${ano}-${md}`, v: mv } };
  });
}
