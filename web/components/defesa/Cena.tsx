/** A abertura: aeronaves, navios e viaturas das Forças Armadas na mesma escala. Duas composições, uma larga e uma para o telemóvel. */
import { SILHUETAS } from "./silhuetas";

/** Cada peça: o desenho, onde fica (em metros; o zero é a linha de água), se é uma aeronave a voar para a direita e a ordem de entrada. */
type Peca = [id: string, x: number, y: number, voa?: boolean];
const LARGA: { vista: [number, number, number, number]; cais: number; pecas: Peca[] } = {
  vista: [0, -104, 330, 128], cais: 52,
  pecas: [["kc390", 214, -76, true], ["f16", 262, -88, true], ["f16", 246, -61, true], ["c295", 292, -52, true], ["eh101", 160, -48, true], ["leopard", 38, -4], ["pandur", 27, -4], ["m109", 15, -4], ["vamtac", 6.5, -4], ["sagres", 60, 2.6], ["bartolomeudias", 192, 3], ["centauro", 158, 1.2], ["tridente", 96, 21]],
};
const ESTREITA: typeof LARGA = {
  vista: [0, -150, 134, 174], cais: 0,
  pecas: [["kc390", 58, -71, true], ["f16", 100, -88, true], ["f16", 90, -60, true], ["eh101", 17, -58, true], ["bartolomeudias", 6, 3], ["tridente", 34, 21]],
};

function Quadro({ c, classe }: { c: typeof LARGA; classe: string }) {
  const [x, y, w, h] = c.vista, fundo = y + h, onda = (cy: number, a: number) => { let d = `M${-40} ${cy}`; for (let i = -40; i < w + 40; i += 10) d += `q2.5 ${-a} 5 0t5 0`; return `${d}V${fundo + 2}H-40Z`; };
  return (
    <svg className={classe} viewBox={c.vista.join(" ")} aria-hidden="true">
      {c.pecas.filter((p) => p[3]).map(([id, px, py], i) => { const s = SILHUETAS[id]; return <g key={i} className="df-voo" style={{ "--i": i } as React.CSSProperties}><g transform={`translate(${px} ${py}) rotate(90) translate(0 ${-s.h / 2 - s.y})`}>{s.p.map(([t, d], j) => <path key={j} className={`df-${t}`} d={d} />)}</g></g>; })}
      {c.pecas.filter((p) => !p[3] && p[0] !== "tridente").map(([id, px, py], i) => { const s = SILHUETAS[id], terra = py === -4; return <g key={i} className={terra ? "df-roda" : "df-boia"} style={{ "--i": i } as React.CSSProperties}><g transform={`translate(${px - s.x} ${py})`}>{s.p.map(([t, d], j) => <path key={j} className={`df-${t}`} d={d} />)}</g></g>; })}
      {c.cais > 0 && <path className="df-cais" d={`M${x - 2} -4H${c.cais}V${fundo + 2}H${x - 2}Z`} />}
      <path className="df-onda" d={onda(0.6, 1.1)} /><path className="df-onda df-onda-2" d={onda(3.4, 1.4)} />
      {c.pecas.filter((p) => p[0] === "tridente").map(([id, px, py]) => <g key={id} className="df-submerso"><g transform={`translate(${px} ${py})`}>{SILHUETAS[id].p.map(([t, d], j) => <path key={j} className={`df-${t}`} d={d} />)}</g></g>)}
      <g className="df-escala" transform={`translate(${w - 28} ${fundo - 5})`}><path d="M0 -1.6V0H20V-1.6" /><text x="10" y="-3.2" textAnchor="middle">20 metros</text></g>
    </svg>
  );
}

export const Cena = ({ children }: { children: React.ReactNode }) => <header className="df-cena"><Quadro c={LARGA} classe="df-cena-larga" /><Quadro c={ESTREITA} classe="df-cena-estreita" /><div className="df-abertura">{children}</div></header>;
