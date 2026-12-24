/**
 * O céu de cada tipo de tempo do IPMA, em desenho simples: sol, nuvem, gotas, raio, flocos, nevoeiro.
 * O sol é cor de laranja (o site não usa amarelo fora dos avisos).
 */
import type { Ceu } from "@/lib/meteoClasses";

/** Duas casas decimais chegam (o ícone tem 48 unidades); poupa bytes em cada página que o mostra. */
const r2 = (v: number) => Math.round(v * 100) / 100;

const Sol = ({ cx = 24, cy = 22, r = 8 }: { cx?: number; cy?: number; r?: number }) => (
  <g className="it-sol">
    <circle cx={cx} cy={cy} r={r} />
    {Array.from({ length: 8 }, (_, k) => {
      const a = (k * Math.PI) / 4;
      return <line key={k} x1={r2(cx + Math.cos(a) * (r + 3.5))} y1={r2(cy + Math.sin(a) * (r + 3.5))} x2={r2(cx + Math.cos(a) * (r + 7.5))} y2={r2(cy + Math.sin(a) * (r + 7.5))} />;
    })}
  </g>
);

/** À noite, a Lua em vez do Sol. */
const Luar = ({ cx = 24, cy = 22, r = 8 }: { cx?: number; cy?: number; r?: number }) => (
  <path className="it-lua" d={`M${r2(cx + r * 0.42)} ${r2(cy - r * 1.02)}a${r2(r * 1.1)} ${r2(r * 1.1)} 0 1 0 ${r2(r * 0.72)} ${r2(r * 1.56)}a${r2(r * 0.9)} ${r2(r * 0.9)} 0 0 1 ${r2(-r * 0.72)} ${r2(-r * 1.56)}z`} />
);

const Nuvem = ({ x = 0, y = 0, escura = false }: { x?: number; y?: number; escura?: boolean }) => (
  <path
    className={escura ? "it-nuvem escura" : "it-nuvem"}
    transform={`translate(${x} ${y})`}
    d="M14 36h22a8 8 0 0 0 0-16 11 11 0 0 0-21-2.5A7.5 7.5 0 0 0 14 36z"
  />
);

const Gotas = ({ n = 3, fortes = false }: { n?: number; fortes?: boolean }) => (
  <g className="it-gota">
    {Array.from({ length: n }, (_, k) => {
      const x = 17 + k * (n === 3 ? 8 : 6);
      return <line key={k} x1={x} y1={39} x2={x - 3} y2={fortes ? 47 : 45} />;
    })}
  </g>
);

const Flocos = () => (
  <g className="it-floco">
    {[17, 25, 33].map((x, k) => (
      <g key={x} transform={`translate(${x} ${k === 1 ? 45 : 42})`}>
        <line x1={-2.6} y1={0} x2={2.6} y2={0} />
        <line x1={-1.3} y1={-2.25} x2={1.3} y2={2.25} />
        <line x1={-1.3} y1={2.25} x2={1.3} y2={-2.25} />
      </g>
    ))}
  </g>
);

export function IconeTempo({ ceu, tamanho = 44, titulo, x, y, noite = false }: { ceu: Ceu; tamanho?: number; titulo?: string; x?: number; y?: number; noite?: boolean }) {
  return (
    <svg className={`icone-tempo it-${ceu}`} x={x} y={y} viewBox="0 0 48 48" width={tamanho} height={tamanho} role={titulo ? "img" : undefined} aria-label={titulo} aria-hidden={titulo ? undefined : true}>
      {ceu === "limpo" && (noite ? <Luar cx={24} cy={24} r={11} /> : <Sol cx={24} cy={24} r={9} />)}
      {ceu === "geada" && (
        <>
          <Sol cx={17} cy={17} r={6} />
          <g className="it-floco" transform="translate(31 32)">
            <line x1={-7} y1={0} x2={7} y2={0} />
            <line x1={-3.5} y1={-6} x2={3.5} y2={6} />
            <line x1={-3.5} y1={6} x2={3.5} y2={-6} />
          </g>
        </>
      )}
      {ceu === "pouco-nublado" && (
        <>
          {noite ? <Luar cx={19} cy={16} r={8} /> : <Sol cx={18} cy={17} r={7} />}
          <Nuvem x={4} y={6} />
        </>
      )}
      {ceu === "nublado" && (
        <>
          <Nuvem x={-6} y={-4} escura />
          <Nuvem x={2} y={4} />
        </>
      )}
      {ceu === "aguaceiros" && (
        <>
          <Nuvem x={0} y={-4} />
          <Gotas />
        </>
      )}
      {ceu === "chuva-forte" && (
        <>
          <Nuvem x={0} y={-4} escura />
          <Gotas n={4} fortes />
        </>
      )}
      {ceu === "trovoada" && (
        <>
          <Nuvem x={0} y={-6} escura />
          <path className="it-raio" d="M25 31l-6 9h5l-3 7 8-10h-5l3-6z" />
        </>
      )}
      {ceu === "granizo" && (
        <>
          <Nuvem x={0} y={-4} escura />
          <g className="it-granizo">{[17, 25, 33].map((x, k) => <circle key={x} cx={x} cy={k === 1 ? 45 : 42} r={2.2} />)}</g>
        </>
      )}
      {ceu === "neve" && (
        <>
          <Nuvem x={0} y={-6} />
          <Flocos />
        </>
      )}
      {ceu === "nevoeiro" && (
        <>
          <Nuvem x={0} y={-8} />
          <g className="it-nevoeiro">
            <line x1={9} y1={34} x2={39} y2={34} />
            <line x1={13} y1={40} x2={35} y2={40} />
            <line x1={17} y1={46} x2={31} y2={46} />
          </g>
        </>
      )}
    </svg>
  );
}
