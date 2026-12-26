/** As gravuras das medalhas: um objeto de cada modalidade, um ramo de louro e o recorte das letras. Desenhos do Lusómetro, numa grelha de 48 por 48. */
const TRACOS: Record<string, string[]> = {
  Atletismo: ["M6 31V21c4 3 8 1.6 11-3.4l13 9.6c4 2.8 10 2 12 5.8V36H9.4C7 36 6 34.200 6 31Z", "M6 31.600H41.600", "M20.400 20.200l-3 3.400M24.200 23l-3 3.400M28 25.800l-3 3.400", "M27 36v3.600M32.500 36v3.600M38 36v3.600"],
  Vela: ["M7 35H41l-4.600 6.600H12Z", "M23.400 5V35", "M26.400 8C34.500 15 38.600 23.500 39.400 31.400H26.400Z", "M20.400 12C16.600 19.600 12.400 25.600 9 31.400H20.400Z"],
  Judo: ["M17.600 7 9 11 4 24.600l6.600 2.400 2-4.600V42H35.400V22.400l2 4.600 6.600-2.400L39 11l-8.600-4", "M17.600 7 27.600 27M30.400 7 20.400 27", "M12.600 27.400H35.400M12.600 31.200H35.400", "M23 31.200 18.600 39.600M25 31.200l4.400 8.400"],
  Equestre: ["M14 42c-.4-8.600 2.600-12.600 8-17.400-2.800.6-4.600 2-6.400 4.200-2.200 1.200-5-.6-5.400-3.400l.8-3.600L20 11l1.200-5.600 4.400 4C33.800 11 38.400 18.600 38.400 28.600c0 5.600-1.600 9.800-2.800 13.400Z", "M27 13.600c4.200 3 6.400 8 6.200 14.400", "M19.400 16.400h.02"],
  Ciclismo: ["M12.400 23.200a8.600 8.600 0 1 0 .01 0ZM35.600 23.200a8.600 8.600 0 1 0 .01 0Z", "M12.400 31.800 19.600 17H31.600L35.600 31.800M19.600 17 24.600 31.800 31.600 17M12.400 31.800H24.600", "M31.600 17 30 11.600h5M16.200 13.800h6.400"],
  Canoagem: ["M3.600 30C13 37.800 35 37.800 44.400 30 35 24.600 13 24.600 3.600 30Z", "M18.600 29.800c2.600 2 8.200 2 10.800 0", "M9.800 10.200 38.200 40.200", "M6.400 6.600c3.400-1.600 6.400 1.400 5 5.200-3.800.4-6.200-2-5-5.200ZM41.600 43.800c-3.400 1.600-6.400-1.400-5-5.200 3.800-.4 6.200 2 5 5.200Z"],
  Esgrima: ["M12.600 35.400 39.400 6.600M35.400 35.400 8.600 6.600", "M7.600 32.600c1.400 4.800 4 7.400 8.400 8.400M40.400 32.600c-1.400 4.800-4 7.400-8.400 8.400", "M11.200 37 6.800 41.800M36.800 37l4.400 4.800"],
  Tiro: ["M24 9.400a14.600 14.600 0 1 0 .01 0Z", "M24 17.400a6.600 6.600 0 1 0 .01 0Z", "M24 4v10.600M24 33.400V44M4 24h10.600M33.400 24H44"],
  Triatlo: ["M7 9.400q4.250-4.400 8.500 0t8.500 0 8.500 0 8.500 0M7 14.800q4.250-4.400 8.500 0t8.500 0 8.500 0 8.500 0", "M13.600 22.200a9 9 0 1 0 .01 0Z", "M13.600 22.200v18M4.600 31.200h18M7.200 24.800 20 37.600M20 24.800 7.200 37.600", "M27 37.600v-9.200c2.600 1.800 5 1 6.800-1.800l6.200 5c2.200 1.600 4.200 1.600 5 3.600v2.400Z"],
};
/** Gravado no metal: a luz na borda de baixo e o traço escuro por cima. */
export function Gravado({ children, desvio = 0.9 }: { children: React.ReactNode; desvio?: number }) {
  return <><g className="grv-luz" transform={`translate(0 ${desvio})`} aria-hidden="true">{children}</g><g className="grv-traco">{children}</g></>;
}
export const Objeto = ({ m }: { m: string }) => <>{(TRACOS[m] ?? []).map((d) => <path key={d} d={d} />)}</>;
export function Simbolo({ m, desvio = 1.1 }: { m: string; desvio?: number }) {
  return <svg className="grv" viewBox="0 0 48 48" aria-hidden="true" focusable="false" data-sem-movimento><Gravado desvio={desvio}><Objeto m={m} /></Gravado></svg>;
}
/** Dois ramos de louro, de baixo para cima, à volta do centro (raio r, numa grelha de 240). */
export function Louro({ r = 78 }: { r?: number }) {
  const folhas: string[] = [], n = 9;
  for (const s of [-1, 1]) for (let i = 0; i < n; i++) {
    const t = ((18 + i * 13.5) * Math.PI) / 180, x = 120 + s * Math.sin(t) * r, y = 120 + Math.cos(t) * r;
    for (const q of [0.62, -0.62]) { const a = Math.atan2(-Math.sin(t), s * Math.cos(t)) + s * q, k = 15 - i * 0.55, dx = Math.cos(a) * k, dy = Math.sin(a) * k, px = -Math.sin(a) * 3.6, py = Math.cos(a) * 3.6, f = (v: number) => v.toFixed(1); folhas.push(`M${f(x)} ${f(y)}Q${f(x + dx / 2 + px)} ${f(y + dy / 2 + py)} ${f(x + dx)} ${f(y + dy)}Q${f(x + dx / 2 - px)} ${f(y + dy / 2 - py)} ${f(x)} ${f(y)}Z`); }
  }
  const ramo = (s: number) => { const p = (g: number) => { const t = (g * Math.PI) / 180; return `${(120 + s * Math.sin(t) * r).toFixed(1)} ${(120 + Math.cos(t) * r).toFixed(1)}`; }; return `M${p(6)}A${r} ${r} 0 0 ${s > 0 ? 0 : 1} ${p(128)}`; };
  return <><path className="cheio" d={folhas.join("")} /><path d={ramo(1) + ramo(-1)} /></>;
}
