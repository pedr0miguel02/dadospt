/** As texturas das rochas, em padrões de SVG: grãos no granito, folhas no xisto, tijolos no calcário, como nos cadernos de campo. */
import { ROCHAS } from "@/lib/chao";

function traco(k: string, t: string) {
  const pts = (l: number[][], r = 1.6) => l.map(([x, y, q], i) => <circle key={i} cx={x} cy={y} r={q ?? r} fill={t} />);
  if (k === "areia") return pts([[4, 5], [14, 3, 1.1], [22, 9], [9, 14, 2.1], [18, 18, 1.2], [27, 21, 1.8], [3, 24, 1.3], [13, 27], [23, 29, 1.1]]);
  if (k === "calcario") return <g stroke={t} strokeWidth="1.5" fill="none"><path d="M0 0H32M0 11H32M0 22H32M8 0V11M24 11V22M8 22V32" /></g>;
  if (k === "arenito") return <><g stroke={t} strokeWidth="1.4" fill="none"><path d="M0 8Q8 4 16 8T32 8M0 24Q8 20 16 24T32 24" /></g>{pts([[6, 15, 1.3], [18, 14, 1.1], [27, 17, 1.4], [12, 30, 1.2], [24, 31, 1.1]])}</>;
  if (k === "xisto") return <g stroke={t} strokeWidth="1.7" fill="none" strokeLinecap="round"><path d="M-2 6l12-5M8 9l16-7M22 8l12-5M-2 17l14-6M10 21l15-7M24 19l10-4M-2 28l12-5M8 32l16-7M22 30l12-5" /></g>;
  if (k === "granito") return <g fill={t}><path d="M4 3l4 2-2 4-4-1zM17 6l5-1 1 4-4 2zM26 14l4 1-1 4-4-1zM9 15l4 2-1 4-4-1zM19 20l4 2-2 4-4-2zM3 25l5 1-1 4-4-1z" /><path d="M12 5l3 1-1 3zM27 3l3 2-3 2zM3 15l3 1-2 3zM15 28l3 1-2 2zM28 26l3 2-3 1z" fill="#fff" opacity="0.8" /></g>;
  if (k === "gnaisse") return <g stroke={t} strokeWidth="2.4" fill="none" strokeLinecap="round"><path d="M0 5Q8 1 16 5T32 5" /><path d="M0 14Q8 10 16 14T32 14" strokeWidth="1" /><path d="M0 21Q8 17 16 21T32 21" strokeWidth="3.4" /><path d="M0 29Q8 25 16 29T32 29" strokeWidth="1.2" /></g>;
  if (k === "gabro") return <g fill={t}><path d="M3 4l7-1 2 5-7 2zM18 3l8 2-3 6-6-2zM8 15l8 1-1 7-8-2zM21 17l7-1 2 7-7 1zM3 26l7 1-2 5H2zM16 27l8 1-3 4h-6z" opacity="0.75" /></g>;
  if (k === "vulcanica") return <><g fill="none" stroke={t} strokeWidth="1.8"><circle cx="7" cy="8" r="3" /><circle cx="21" cy="5" r="2" /><circle cx="25" cy="17" r="3.4" /><circle cx="12" cy="21" r="2.2" /><circle cx="4" cy="28" r="1.8" /><circle cx="21" cy="28" r="2.4" /></g></>;
  if (k === "marmore") return <g stroke={t} strokeWidth="1.5" fill="none" strokeLinecap="round"><path d="M-2 10Q6 4 12 12T24 14T34 6M4 32Q8 22 16 25T34 24" /><path d="M12 12q2 7-3 12" strokeWidth="0.9" /></g>;
  return <g stroke={t} strokeWidth="1.5" fill="none"><path d="M3 6h8v5H3zM18 2h9v6h-9zM12 15h9v6h-9zM26 14h8v7h-8zM2 23h8v6H2zM18 26h9v5h-9z" /></g>;
}
/** Os padrões, para usar com fill="url(#id-granito)". */
export function Texturas({ id }: { id: string }) {
  return <defs>{ROCHAS.map((r) => <pattern key={r.k} id={`${id}-${r.k}`} width="32" height="32" patternUnits="userSpaceOnUse"><rect width="32" height="32" fill={r.cor} />{traco(r.k, r.tinta)}</pattern>)}</defs>;
}
