/**
 * As entradas do site: doze ícones a cores, feitos com as mesmas peças (quartos de círculo, traços redondos e quadrados) numa
 * grelha de 100 por 100, e a ligação para cada área.
 */
import Link from "@/components/Ligacao";

const A = "var(--mz-azul)", M = "#0b2257", CE = "#8db6fa", P = "#bcd3fb", N = "#dce8fe", AM = "#ffc72e", C = "#f2593d", V = "#0e9384", B = "#fff";
const R = ({ x = 0, y = 0, w = 100, h = 100, f, r }: { x?: number; y?: number; w?: number; h?: number; f: string; r?: number }) => <rect x={x} y={y} width={w} height={h} rx={r} fill={f} />;
/** Meio círculo pousado em y. */
const Meio = ({ x, y, r, f }: { x: number; y: number; r: number; f: string }) => <path d={`M${x - r} ${y}a${r} ${r} 0 0 1 ${2 * r} 0z`} fill={f} />;
const Q = ({ d, f }: { d: string; f: string }) => <path d={d} fill={f} />;

const ICONES: Record<string, React.ReactNode> = {
  economia: <><R f={N} /><R y={64} w={33.5} h={36} f={CE} /><R x={33.3} y={42} w={33.5} h={58} f={A} /><R x={66.6} y={16} w={33.4} h={84} f={M} /><Q d="M0 0H36A36 36 0 0 1 0 36z" f={AM} /></>,
  habitacao: <><R f={P} /><Meio x={50} y={54} r={42} f={C} /><R x={16} y={54} w={68} h={46} f={M} /><R x={39} y={74} w={22} h={26} f={AM} /><Meio x={50} y={74.5} r={11} f={AM} /></>,
  emprego: <><R f={AM} /><circle cx={50} cy={36} r={17} fill={M} /><Meio x={50} y={100} r={38} f={M} /></>,
  saude: <><R f={C} /><Q d="M0 0H37A37 37 0 0 1 0 37zM100 0V37A37 37 0 0 1 63 0zM100 100H63A37 37 0 0 1 100 63zM0 100V63A37 37 0 0 1 37 100z" f="#ffd9d1" /></>,
  educacao: <><R f={M} /><Q d="M10 24h20a20 20 0 0 1 20 20v38a18 18 0 0 0-18-14H10z" f={B} /><Q d="M90 24H70a20 20 0 0 0-20 20v38a18 18 0 0 1 18-14h22z" f={CE} /></>,
  dinheiro: <><R f={N} /><R x={20} y={66} w={60} h={17} r={8.5} f={M} /><R x={20} y={46} w={60} h={17} r={8.5} f={A} /><R x={20} y={26} w={60} h={17} r={8.5} f={AM} /></>,
  tempo: <><R f={A} /><Q d="M100 0V64A64 64 0 0 1 36 0z" f={AM} /><Meio x={33} y={100} r={27} f={B} /><Meio x={66} y={100} r={38} f={B} /></>,
  energia: <><R f={V} /><Q d="M18 82V50a32 32 0 0 1 32-32h32v32a32 32 0 0 1-32 32z" f="#bfebe3" /><Q d="M18 82a64 64 0 0 1 64-64v32a32 32 0 0 1-32 32z" f={B} /></>,
  territorio: <><R f={P} /><Q d="M50 90C33 70 22 60 22 43a28 28 0 1 1 56 0c0 17-11 27-28 47z" f={A} /><circle cx={50} cy={42} r={11} fill={AM} /></>,
  politica: <><R f={N} /><Meio x={50} y={78} r={42} f={A} /><Meio x={50} y={78.5} r={28} f={N} /><Meio x={50} y={78.5} r={16} f={C} /></>,
  europa: <><R f={A} />{Array.from({ length: 12 }, (_, i) => <circle key={i} cx={Math.round((50 + 33 * Math.sin((i * Math.PI) / 6)) * 10) / 10} cy={Math.round((50 - 33 * Math.cos((i * Math.PI) / 6)) * 10) / 10} r={5.6} fill={AM} />)}</>,
  simuladores: <><R f={P} /><R x={16} y={31} w={68} h={8} r={4} f={B} /><R x={16} y={31} w={42} h={8} r={4} f={A} /><circle cx={58} cy={35} r={12} fill={C} /><R x={16} y={63} w={68} h={8} r={4} f={B} /><R x={16} y={63} w={20} h={8} r={4} f={A} /><circle cx={36} cy={67} r={12} fill={M} /></>,
};
const ENTRADAS: [string, string, string][] = [
  ["economia", "Economia", "/temas/economia"], ["habitacao", "Habitação", "/temas/habitacao"], ["emprego", "Emprego e rendimentos", "/temas/emprego-e-rendimentos"], ["saude", "Saúde", "/temas/saude"],
  ["educacao", "Educação", "/temas/educacao"], ["dinheiro", "Finanças públicas", "/temas/financas-publicas"], ["tempo", "Tempo", "/meteorologia"], ["energia", "Energia e ambiente", "/temas/energia-e-ambiente"],
  ["territorio", "Concelhos", "/concelhos"], ["politica", "Eleições e Parlamento", "/eleicoes"], ["europa", "Europa", "/europa"], ["simuladores", "Simuladores", "/simuladores"],
];

export function Temas() {
  return (
    <ul className="tms">
      {ENTRADAS.map(([id, nome, href]) => (
        <li key={id}><Link href={href}><svg viewBox="0 0 100 100" aria-hidden="true">{ICONES[id]}</svg><span>{nome}</span></Link></li>
      ))}
    </ul>
  );
}
