/**
 * Os ícones do site: um quadro a cores por página e por tema, todos feitos com as mesmas peças (quartos de círculo, meios
 * círculos, traços redondos e quadrados) numa grelha de 100 por 100 e com a mesma paleta. Cada página tem o seu, para se
 * reconhecer de relance no menu, nas listas e no cimo da página; o nome vai sempre ao lado.
 */
const A = "#1764f2", M = "#0b2257", CE = "#8db6fa", P = "#bcd3fb", N = "#dce8fe", AM = "#ffc72e", C = "#f2593d", V = "#0e9384", B = "#fff";
const CC = "#ffd9d1", VC = "#bfebe3";

type Cor = { f: string };
/** Retângulo (por omissão, o quadro todo). */
const R = ({ x = 0, y = 0, w = 100, h = 100, f, r, g }: Cor & { x?: number; y?: number; w?: number; h?: number; r?: number; g?: number }) => <rect x={x} y={y} width={w} height={h} rx={r} fill={f} transform={g ? `rotate(${g} ${x + w / 2} ${y + h / 2})` : undefined} />;
/** Círculo; O é só o aro. */
const K = ({ x = 50, y = 50, r, f }: Cor & { x?: number; y?: number; r: number }) => <circle cx={x} cy={y} r={r} fill={f} />;
const O = ({ x = 50, y = 50, r, f, e = 8 }: Cor & { x?: number; y?: number; r: number; e?: number }) => <circle cx={x} cy={y} r={r} fill="none" stroke={f} strokeWidth={e} />;
/** Meio círculo pousado em y, virado para cima; U é o virado para baixo. */
const H = ({ x = 50, y, r, f }: Cor & { x?: number; y: number; r: number }) => <path d={`M${x - r} ${y}a${r} ${r} 0 0 1 ${2 * r} 0z`} fill={f} />;
const U = ({ x = 50, y, r, f }: Cor & { x?: number; y: number; r: number }) => <path d={`M${x - r} ${y}a${r} ${r} 0 0 0 ${2 * r} 0z`} fill={f} />;
/** Forma livre; T é um traço de pontas redondas. */
const Q = ({ d, f }: Cor & { d: string }) => <path d={d} fill={f} />;
const T = ({ d, f, e = 8 }: Cor & { d: string; e?: number }) => <path d={d} fill="none" stroke={f} strokeWidth={e} strokeLinecap="round" strokeLinejoin="round" />;
const roda = (n: number, r: number, x = 50, y = 50, de = 0) => Array.from({ length: n }, (_, i) => { const a = de + (i * 2 * Math.PI) / n; return [x + r * Math.sin(a), y - r * Math.cos(a)].map((v) => Math.round(v * 10) / 10); });
const estrelas = (r: number, p: number, y = 50) => roda(12, r, 50, y).map(([cx, cy], i) => <circle key={i} cx={cx} cy={cy} r={p} fill={AM} />);
/** Uma pessoa: a cabeça e os ombros. */
const Gente = ({ x, y, r, f }: Cor & { x: number; y: number; r: number }) => <><K x={x} y={y} r={r} f={f} /><H x={x} y={y + r * 3.5} r={r * 2.05} f={f} /></>;
/** Um carro visto de lado. */
const Carro = ({ y = 0, f, v }: Cor & { y?: number; v: string }) => <><Q d={`M10 ${68 + y}V${56 + y}a8 8 0 0 1 8-8h6l9-14a9 9 0 0 1 8-5h21a9 9 0 0 1 8 5l8 14h4a8 8 0 0 1 8 8v12z`} f={f} /><Q d={`M34 ${48 + y}l6.5-9.5a4 4 0 0 1 3.3-1.7H49v11.2zM54 ${48 + y}V${36.8 + y}h6.5a4 4 0 0 1 3.4 2l5.3 9.2z`} f={v} /></>;
/** Uma folha de papel. */
const Folha = ({ f = B }: { f?: string }) => <Q d="M24 18a8 8 0 0 1 8-8h26l18 18v54a8 8 0 0 1-8 8H32a8 8 0 0 1-8-8z" f={f} />;
const Dobra = ({ f }: Cor) => <Q d="M58 10v12a6 6 0 0 0 6 6h12z" f={f} />;
const Casa = ({ f, t }: Cor & { t: string }) => <><Q d="M50 16 88 48H12z" f={t} /><R x={22} y={46} w={56} h={42} f={f} /></>;

const D: Record<string, React.ReactNode> = {
  /* ---- Temas ---- */
  economia: <><R f={N} /><R y={64} w={33.5} h={36} f={CE} /><R x={33.3} y={42} w={33.5} h={58} f={A} /><R x={66.6} y={16} w={33.4} h={84} f={M} /><Q d="M0 0H36A36 36 0 0 1 0 36z" f={AM} /></>,
  "emprego-e-rendimentos": <><R f={AM} /><K y={36} r={17} f={M} /><H y={100} r={38} f={M} /></>,
  "comercio-externo": <><R f={P} /><R x={24} y={42} w={25} h={20} f={C} /><R x={51} y={42} w={25} h={20} f={AM} /><R x={37.5} y={20} w={25} h={20} f={A} /><Q d="M9 64h82a26 26 0 0 1-26 24H35A26 26 0 0 1 9 64z" f={M} /><R y={84} h={16} f={A} /></>,
  turismo: <><R f={AM} /><T d="M38 34v-8a6 6 0 0 1 6-6h12a6 6 0 0 1 6 6v8" f={M} e={7} /><R x={18} y={34} w={64} h={48} r={11} f={C} /><R x={31} y={34} w={9} h={48} f={M} /><R x={60} y={34} w={9} h={48} f={M} /></>,
  "protecao-social": <><R f={N} /><T d="M50 50v26a9 9 0 0 0 18 0" f={M} e={7} /><H y={54} r={38} f={A} /><H y={54.3} r={14} f={CE} /><K y={14} r={5} f={M} /></>,
  "financas-publicas": <><R f={N} /><R x={20} y={66} w={60} h={17} r={8.5} f={M} /><R x={20} y={46} w={60} h={17} r={8.5} f={A} /><R x={20} y={26} w={60} h={17} r={8.5} f={AM} /></>,
  habitacao: <><R f={P} /><H y={54} r={42} f={C} /><R x={16} y={54} w={68} h={46} f={M} /><R x={39} y={74} w={22} h={26} f={AM} /><H y={74.5} r={11} f={AM} /></>,
  populacao: <><R f={P} /><Gente x={24} y={46} r={11} f={CE} /><Gente x={76} y={46} r={11} f={AM} /><Q d="M22 100a28 28 0 0 1 56 0z" f={P} /><K y={42} r={15} f={A} /><H y={100} r={31} f={A} /></>,
  sexos: <><R w={50} f={P} /><R x={50} w={50} f={CC} /><K x={26} y={28} r={11} f={A} /><R x={14} y={43} w={24} h={44} r={9} f={A} /><K x={74} y={28} r={11} f={C} /><Q d="M74 43c7 0 9 3 10 7l7 25a4 4 0 0 1-4 5h-6v7H67v-7h-6a4 4 0 0 1-4-5l7-25c1-4 3-7 10-7z" f={C} /></>,
  saude: <><R f={C} /><Q d="M0 0H37A37 37 0 0 1 0 37zM100 0V37A37 37 0 0 1 63 0zM100 100H63A37 37 0 0 1 100 63zM0 100V63A37 37 0 0 1 37 100z" f={CC} /></>,
  educacao: <><R f={M} /><Q d="M10 24h20a20 20 0 0 1 20 20v38a18 18 0 0 0-18-14H10z" f={B} /><Q d="M90 24H70a20 20 0 0 0-20 20v38a18 18 0 0 1 18-14h22z" f={CE} /></>,
  empresas: <><R f={CE} /><R x={14} y={48} w={34} h={52} f={A} /><R x={44} y={18} w={42} h={82} f={M} /><R x={53} y={30} w={9} h={11} f={AM} /><R x={69} y={30} w={9} h={11} f={B} /><R x={53} y={50} w={9} h={11} f={B} /><R x={69} y={50} w={9} h={11} f={AM} /><R x={59} y={74} w={13} h={26} f={CE} /><R x={24} y={60} w={9} h={11} f={B} /><R x={24} y={80} w={9} h={11} f={AM} /></>,
  "banca-e-credito": <><R f={M} /><Q d="M50 14 90 40H10z" f={AM} /><R x={18} y={46} w={12} h={30} f={B} /><R x={44} y={46} w={12} h={30} f={B} /><R x={70} y={46} w={12} h={30} f={B} /><R x={10} y={80} w={80} h={9} f={CE} /></>,
  "mercados-financeiros": <><R f={M} /><T d="M22 34v50M50 18v52M78 12v48" f={CE} e={4} /><R x={14} y={48} w={16} h={26} r={3} f={C} /><R x={42} y={30} w={16} h={28} r={3} f={AM} /><R x={70} y={20} w={16} h={28} r={3} f="#2fc3a8" /></>,
  "energia-e-ambiente": <><R f={V} /><Q d="M18 82V50a32 32 0 0 1 32-32h32v32a32 32 0 0 1-32 32z" f={VC} /><Q d="M18 82a64 64 0 0 1 64-64v32a32 32 0 0 1-32 32z" f={B} /></>,
  transportes: <><R f={AM} /><T d="M30 90l6-10M70 90l-6-10" f={M} e={6} /><R x={22} y={16} w={56} h={66} r={14} f={A} /><R x={30} y={26} w={40} h={26} r={6} f={B} /><K x={35} y={67} r={5.5} f={AM} /><K x={65} y={67} r={5.5} f={AM} /></>,
  "ciencia-e-digital": <><R f={M} /><T d="M36 14v72M50 14v72M64 14v72M14 36h72M14 50h72M14 64h72" f={CE} e={5} /><R x={24} y={24} w={52} h={52} r={9} f={A} /><K r={13} f={AM} /></>,
  "cultura-e-desporto": <><R f={C} /><Q d="M18 20h64v28a32 32 0 0 1-64 0z" f={B} /><Q d="M50 20h32v28a32 32 0 0 1-32 32z" f={AM} /><H x={35} y={42} r={7} f={M} /><H x={65} y={42} r={7} f={M} /><U y={54} r={14} f={M} /></>,
  "agricultura-e-pescas": <><R f={P} /><K x={72} y={28} r={14} f={AM} /><Q d="M0 52c26-14 60-10 100 6v42H0z" f={V} /><T d="M18 100C24 80 34 68 44 60M46 100c4-16 10-27 16-34M76 100c2-10 6-20 11-26" f={VC} e={6} /></>,
  "justica-e-seguranca": <><R f={N} /><R x={46.5} y={18} w={7} h={64} f={M} /><R x={30} y={80} w={40} h={8} r={4} f={M} /><R x={18} y={24} w={64} h={7} r={3.5} f={M} /><T d="M22 30 10 54M22 30l12 24M78 30 66 54M78 30l12 24" f={CE} e={3} /><U x={22} y={54} r={15} f={A} /><U x={78} y={54} r={15} f={C} /></>,

  /* ---- Indicadores ---- */
  infograficos: <><R f={N} /><Q d="M46 54V14a40 40 0 1 0 40 40z" f={A} /><Q d="M56 44V8a36 36 0 0 1 36 36z" f={AM} /></>,
  indicadores: <><R f={A} /><R x={16} y={20} w={68} h={14} r={7} f={B} /><R x={16} y={43} w={48} h={14} r={7} f={AM} /><R x={16} y={66} w={58} h={14} r={7} f={CE} /></>,
  censos: <><R f={N} />{[14, 24, 34, 30, 20].map((w, i) => <g key={i}><R x={48 - w} y={12 + i * 16} w={w} h={12} f={A} /><R x={52} y={12 + i * 16} w={w + (i === 0 ? 5 : 0)} h={12} f={C} /></g>)}</>,
  conjuntura: <><R f={M} /><Q d="M10 70a40 40 0 0 1 20-34.6l10 17.3A20 20 0 0 0 30 70z" f={C} /><Q d="M33 33.7a40 40 0 0 1 34 0l-8.5 18.1a20 20 0 0 0-17 0z" f={AM} /><Q d="M70 35.4A40 40 0 0 1 90 70H70a20 20 0 0 0-10-17.3z" f="#2fc3a8" /><T d="M50 72 66 48" f={B} e={7} /><K y={72} r={8} f={B} /></>,
  trabalho: <><R f={C} /><T d="M37 34v-7a6 6 0 0 1 6-6h14a6 6 0 0 1 6 6v7" f={M} e={7} /><R x={12} y={34} w={76} h={48} r={10} f={M} /><R x={12} y={53} w={76} h={6} f={C} /><R x={42} y={48} w={16} h={16} r={4} f={AM} /></>,
  "jovens-casa": <><R f={CE} /><Casa f={B} t={M} /><K y={58} r={8} f={C} /><H y={88} r={16} f={C} /></>,
  crime: <><R f={M} /><T d="M20 78V50a30 30 0 0 1 60 0v28" f={CE} e={6} /><T d="M34 86V50a16 16 0 0 1 32 0v36" f={B} e={6} /><T d="M50 50v38" f={AM} e={6} /></>,
  tribunais: <><R f={P} /><R x={18} y={78} w={64} h={11} r={5.5} f={M} /><g transform="rotate(-38 52 42)"><R x={46} y={52} w={11} h={40} r={5} f={C} /><R x={28} y={26} w={47} h={27} r={4} f={M} /><R x={23} y={22} w={10} h={35} r={5} f={AM} /><R x={70} y={22} w={10} h={35} r={5} f={AM} /></g></>,
  cinema: <><R f={AM} /><Q d="M10 32 84 12l4 15-74 20z" f={M} /><Q d="m26 28 11-3 1 14-11 3zM50 21.5l11-3 1 14-11 3zM73 15l11-3 2 14-11 3z" f={B} /><R x={12} y={48} w={76} h={40} r={6} f={M} /><Q d="M43 57v22l19-11z" f={C} /></>,
  desporto: <><R f={V} /><K r={34} f={B} /><Q d="m50 35 14.3 10.4-5.5 16.8H41.2l-5.5-16.8z" f={M} /><T d="M50 35V18M64 45.5l16-5M59 62l10 14M41 62 31 76M36 45.5l-16-5" f={M} e={5} /></>,
  "causas-de-morte": <><R f={M} /><R x={20} y={12} w={60} h={9} r={4.5} f={AM} /><R x={20} y={79} w={60} h={9} r={4.5} f={AM} /><Q d="M27 21h46c0 16-12 20-19 29 7 9 19 13 19 29H27c0-16 12-20 19-29-7-9-19-13-19-29z" f={CE} /><Q d="M36 30h28c-3 8-9 12-14 18-5-6-11-10-14-18zM32 79c2-10 11-13 18-13s16 3 18 13z" f={C} /></>,
  urgencias: <><R f={CC} /><Q d="M38 12h24v26h26v24H62v26H38V62H12V38h26z" f={C} /><K r={19} f={B} /><T d="M50 40v10l7 6" f={M} e={5} /></>,
  "emergencia-medica": <><R f={M} /><T d="M50 22V10M24 32l-9-8M76 32l9-8" f={AM} e={7} /><Q d="M24 74V58a26 26 0 0 1 52 0v16z" f={C} /><T d="M37 60a13 13 0 0 1 10-13" f={CC} e={6} /><R x={14} y={74} w={72} h={14} r={7} f={CE} /></>,
  internamentos: <><R f={P} /><R x={8} y={26} w={8} h={60} r={4} f={M} /><R x={8} y={62} w={84} h={12} f={M} /><R x={84} y={52} w={8} h={34} r={4} f={M} /><K x={30} y={47} r={11} f={C} /><Q d="M44 62V52a10 10 0 0 1 10-10h20a14 14 0 0 1 14 14v6z" f={A} /></>,
  medicamentos: <><R f={N} /><g transform="rotate(-42 50 50)"><R x={12} y={32} w={76} h={36} r={18} f={B} /><Q d="M50 32h20a18 18 0 0 1 0 36H50z" f={C} /></g><K x={24} y={24} r={9} f={AM} /><K x={77} y={77} r={9} f={A} /></>,
  "ensaios-clinicos": <><R f={VC} /><Q d="M40 14h20v26l20 36a9 9 0 0 1-8 13H28a9 9 0 0 1-8-13l20-36z" f={B} /><Q d="m31.5 56 37-.2L80 76a9 9 0 0 1-8 13H28a9 9 0 0 1-8-13z" f={V} /><R x={34} y={10} w={32} h={9} r={4.5} f={M} /><K x={43} y={70} r={5} f={AM} /><K x={58} y={78} r={4} f={B} /></>,
  escolas: <><R f={A} /><g transform="rotate(45 50 50)"><R x={38} y={2} w={24} h={14} r={5} f={C} /><R x={38} y={14} w={24} h={54} f={AM} /><R x={46} y={14} w={8} h={54} f="#ffdf80" /><Q d="M38 68h24L50 92z" f={B} /><Q d="m46 84 4 8 4-8z" f={M} /></g></>,
  "cursos-superiores": <><R f={P} /><Q d="M26 50h48v18a24 13 0 0 1-48 0z" f={A} /><Q d="M50 20 94 42 50 64 6 42z" f={M} /><T d="M84 46v24" f={AM} e={5} /><K x={84} y={74} r={6} f={AM} /></>,
  comparar: <><R f={N} /><K x={37} r={27} f={A} /><K x={63} r={27} f={C} /><Q d="M50 26.3a27 27 0 0 1 0 47.4 27 27 0 0 1 0-47.4z" f={M} /></>,
  hoje: <><R f={A} /><T d="M50 28V16M24 38l-8-8M76 38l8-8" f={AM} e={7} /><H y={70} r={26} f={AM} /><R y={70} h={30} f={M} /></>,
  semana: <><R f={M} />{[30, 44, 26, 56, 40, 66, 50].map((h, i) => <R key={i} x={10.5 + i * 11.7} y={84 - h} w={8.5} h={h} r={4.25} f={i === 5 ? AM : i === 6 ? C : CE} />)}</>,
  calendario: <><R f={C} /><R x={14} y={20} w={72} h={66} r={10} f={B} /><Q d="M14 40V30a10 10 0 0 1 10-10h52a10 10 0 0 1 10 10v10z" f={M} /><R x={30} y={11} w={8} h={18} r={4} f={AM} /><R x={62} y={11} w={8} h={18} r={4} f={AM} /><R x={26} y={50} w={12} h={11} r={3} f={P} /><R x={44} y={50} w={12} h={11} r={3} f={P} /><R x={62} y={50} w={12} h={11} r={3} f={A} /><R x={26} y={67} w={12} h={11} r={3} f={P} /><R x={44} y={67} w={12} h={11} r={3} f={P} /></>,

  /* ---- Tempo e ambiente ---- */
  meteorologia: <><R f={A} /><Q d="M100 0V64A64 64 0 0 1 36 0z" f={AM} /><H x={33} y={100} r={27} f={B} /><H x={66} y={100} r={38} f={B} /></>,
  sol: <><R f={CE} />{roda(8, 33).map(([x, y], i) => <K key={i} x={x} y={y} r={7} f={B} />)}<K r={21} f={AM} /></>,
  aviso: <><R f={AM} /><Q d="M42.2 19.5a9 9 0 0 1 15.6 0l30 52A9 9 0 0 1 80 85H20a9 9 0 0 1-7.8-13.5z" f={M} /><T d="M50 38v18" f={B} e={9} /><K y={71} r={5.5} f={C} /></>,
  mar: <><R f={N} />{[[34, CE], [54, A], [74, M]].map(([y, f]) => <path key={y} d={`M0 ${y}c12.5 0 12.5-13 25-13s12.5 13 25 13 12.5-13 25-13 12.5 13 25 13v${100 - +y}H0z`} fill={f as string} />)}<K x={76} y={16} r={8} f={AM} /></>,
  chuva: <><R f={M} /><T d="M30 66l-5 13M50 70l-6 16M70 66l-5 13" f={CE} e={7} /><H x={34} y={56} r={20} f={B} /><H x={60} y={56} r={29} f={B} /></>,
  lua: <><R f={M} /><Q d="M58 14a36 36 0 1 0 29 50A32 32 0 0 1 58 14z" f={AM} /><K x={74} y={28} r={4.5} f={B} /><K x={86} y={46} r={3} f={CE} /></>,
  sismo: <><R f={CC} /><K x={34} y={66} r={52} f="#ffb3a4" /><K x={34} y={66} r={36} f="#ff8e78" /><K x={34} y={66} r={21} f={C} /><K x={34} y={66} r={8} f={M} /></>,
  "agua-da-torneira": <><R f={N} /><Q d="M50 10c14 20 28 31 28 50a28 28 0 0 1-56 0c0-19 14-30 28-50z" f={A} /><T d="M37 62a14 14 0 0 0 12 13" f={B} e={7} /></>,
  albufeira: <><R f={P} /><Q d="M0 44c9 0 9-7 17-7s8 7 17 7 9-7 17-7v63H0z" f={A} /><Q d="M50 24h14l24 76H50z" f={M} /><Q d="M64 24h8l24 76h-8z" f={CE} /></>,
  praias: <><R f={CE} /><R y={76} h={24} f={AM} /><g transform="rotate(18 50 46)"><R x={47} y={42} w={6} h={46} f={M} /><H y={48} r={36} f={C} /><Q d="M38 48c0-16 4-29 12-36 8 7 12 20 12 36z" f={B} /></g></>,
  "aguas-balneares": <><R f={A} /><K x={66} y={36} r={13} f={AM} /><Q d="M14 58 42 34l14 14-10 14z" f={C} /><T d="M4 70c8 0 8-7 15.3-7S27 70 34.7 70 42 63 50 63s8 7 15.3 7S73 63 80.7 63 88 70 96 70M4 86c8 0 8-7 15.3-7S27 86 34.7 86 42 79 50 79s8 7 15.3 7S73 79 80.7 79 88 86 96 86" f={B} e={6} /></>,
  eletricidade: <><R f={M} /><Q d="M58 8 22 56h22l-6 36 40-52H54z" f={AM} /></>,
  "centrais-eletricas": <><R f={P} /><Q d="M0 100c10-22 34-30 60-24 18 4 32 12 40 24z" f={V} /><R x={46.5} y={40} w={7} h={46} f={M} /><g fill={B}><path d="M50 40c-7-8-7-20 0-32 5 12 6 22 0 32z" /><path d="M50 40c10-3 21 2 28 14-13 1-23-3-28-14z" /><path d="M50 40c-3 10-13 17-27 16 6-11 15-18 27-16z" /></g><K y={40} r={5} f={C} /></>,
  ar: <><R f={CE} /><T d="M12 38h46a11 11 0 1 0-11-11M12 54h66a11 11 0 1 1-11 11M12 70h36a9 9 0 1 1-9 9" f={B} e={7} /></>,
  poluentes: <><R f={AM} /><K x={34} y={36} r={20} f={M} /><K x={70} y={30} r={11} f={C} /><K x={68} y={68} r={17} f={A} /><K x={32} y={74} r={9} f={C} /><K x={50} y={54} r={5} f={B} /><K x={86} y={50} r={5} f={M} /></>,
  "emissoes-industriais": <><R f={P} /><K x={38} y={22} r={11} f={B} /><K x={54} y={16} r={14} f={B} /><K x={72} y={22} r={10} f={B} /><R x={28} y={36} w={13} h={40} f={C} /><R x={49} y={36} w={13} h={40} f={C} /><Q d="M8 100V66l20-12v12l20-12v12l20-12v12l24-12v46z" f={M} /><R x={20} y={78} w={12} h={10} f={AM} /><R x={42} y={78} w={12} h={10} f={AM} /><R x={64} y={78} w={12} h={10} f={AM} /></>,
  relevo: <><R f={P} /><K x={76} y={24} r={11} f={AM} /><Q d="M-6 78 26 34 52 70 68 48 108 92v14H-6z" f={A} /><Q d="m26 34 11.5 15.3-7 3.7-5-4.5-6 5-4.8-3.5z" f={B} /><Q d="M-6 100V82q24-14 52-4t60-2v24z" f={V} /><Q d="M-6 104V94q30-9 56-2t56-3v15z" f={M} /></>,
  "areas-protegidas": <><R f={VC} /><Q d="M50 9 75 42H61l20 26H55v24H45V68H19l20-26H25z" f={V} /><Q d="M50 9 75 42H61l20 26H50z" f="#0a6257" /><R y={86} h={14} f={M} /><K x={80} y={22} r={9} f={AM} /></>,
  minas: <><R f={AM} /><Q d="M0 34 40 22l60 16v62H0z" f={C} /><Q d="M0 58 50 48l50 14v38H0z" f={M} /><Q d="m50 62 14 14-14 18-14-18z" f={CE} /><Q d="m50 62 14 14H36z" f={B} /></>,
  incendio: <><R f={M} /><Q d="M52 8c4 18 28 26 28 52a30 30 0 0 1-60 0c0-14 8-20 12-30 4 4 6 8 7 13 7-8 13-20 13-35z" f={C} /><Q d="M51 50c2 9 13 12 13 24a14 14 0 0 1-28 0c0-10 11-13 15-24z" f={AM} /></>,

  /* ---- Território ---- */
  concelhos: <><R f={P} /><Q d="M50 90C33 70 22 60 22 43a28 28 0 1 1 56 0c0 17-11 27-28 47z" f={A} /><K y={42} r={11} f={AM} /></>,
  camara: <><R f={P} /><T d="M50 24V8" f={M} e={5} /><Q d="M52 7h20l-5 6 5 6H52z" f={C} /><Q d="M50 22 86 44H14z" f={A} /><R x={18} y={44} w={64} h={44} f={M} /><R x={27} y={54} w={10} h={14} f={P} /><R x={63} y={54} w={10} h={14} f={P} /><R x={42} y={62} w={16} h={26} f={AM} /><H y={62.5} r={8} f={AM} /></>,
  capital: <><R f={N} /><Q d="M0 0h54v30L34 48H0z" f={A} /><Q d="M58 0h42v52L74 44 58 30z" f={CE} /><Q d="M0 52h34l20 18v30H0z" f={M} /><Q d="M58 34 74 48l26 8v44H58V68L40 50z" f={AM} /></>,
  superficie: <><R f={M} /><Q d="M12 12h42a14 14 0 0 1 0 28 14 14 0 0 1-14 14H12z" f={V} /><Q d="M60 12h28v42H48a10 10 0 0 1 6-10 18 18 0 0 0 6-32z" f={AM} /><Q d="M12 60h34v28H12zM52 60h36v28H52z" f={CE} /></>,
  atlas: <><R f={N} /><Q d="m50 38 42 24-42 26L8 62z" f={P} />{[[24, 60, 24, CE], [38, 68, 44, A], [50, 56, 34, CE], [60, 72, 58, C], [74, 60, 30, A]].map(([x, y, h, f], i) => <T key={i} d={`M${x} ${y}v-${h}`} f={f as string} e={8} />)}</>,
  encontrar: <><R f={AM} /><T d="m66 66 20 20" f={M} e={13} /><K x={44} y={44} r={31} f={M} /><K x={44} y={44} r={21} f={B} /><Q d="M44 23a21 21 0 0 1 21 21H44z" f={CE} /></>,
  hospitais: <><R f={N} /><R x={10} y={44} w={80} h={56} f={CE} /><R x={28} y={16} w={44} h={84} f={A} /><Q d="M45 24h10v9h9v10h-9v9H45v-9h-9V33h9z" f={B} /><R x={41} y={72} w={18} h={28} f={M} /><R x={15} y={56} w={8} h={10} f={B} /><R x={15} y={76} w={8} h={10} f={B} /><R x={77} y={56} w={8} h={10} f={B} /><R x={77} y={76} w={8} h={10} f={B} /></>,
  combustiveis: <><R f={C} /><R x={18} y={14} w={42} h={74} r={8} f={M} /><R x={26} y={23} w={26} h={20} r={4} f={B} /><R x={12} y={82} w={54} h={8} r={4} f={M} /><T d="M62 48h6a6 6 0 0 1 6 6v16a6.5 6.5 0 0 0 13 0V38L76 26" f={AM} e={6} /></>,
  servicos: <><R f={A} /><Q d="M16 28a8 8 0 0 1 8-8h52a8 8 0 0 1 8 8v14a9 9 0 0 0 0 17v13a8 8 0 0 1-8 8H24a8 8 0 0 1-8-8V59a9 9 0 0 0 0-17z" f={B} /><T d="M62 26v48" f={P} e={4} /><R x={27} y={34} w={25} h={8} r={4} f={M} /><R x={27} y={48} w={18} h={8} r={4} f={CE} /><K x={73} y={50} r={6} f={C} /></>,
  alojamento: <><R f={M} /><Q d="M74 12a15 15 0 1 0 14 21 12 12 0 0 1-14-21z" f={AM} /><R x={10} y={34} w={8} h={50} r={4} f={CE} /><R x={10} y={62} w={80} h={14} f={CE} /><R x={82} y={56} w={8} h={28} r={4} f={CE} /><R x={22} y={48} w={22} h={14} r={5} f={B} /><Q d="M48 62V50a6 6 0 0 1 6-6h20a8 8 0 0 1 8 8v10z" f={C} /></>,

  /* ---- Política e dinheiro público ---- */
  parlamento: <><R f={N} /><H y={78} r={42} f={A} /><H y={78.5} r={28} f={N} /><H y={78.5} r={16} f={C} /></>,
  agenda: <><R f={A} /><R x={14} y={18} w={72} h={68} r={10} f={B} /><Q d="M14 36v-8a10 10 0 0 1 10-10h52a10 10 0 0 1 10 10v8z" f={AM} /><H y={76} r={25} f={M} /><H y={76.3} r={15} f={B} /><H y={76.3} r={8} f={C} /></>,
  presidenciais: <><R f={VC} /><K y={32} r={16} f={M} /><H y={100} r={42} f={M} /><Q d="M22 68 40 60l28 40H50z" f={C} /><Q d="m33 62.5 7-2.5 28 40h-9z" f={AM} /></>,
  diario: <><R f={CE} /><Folha /><Dobra f={M} /><R x={33} y={37} w={34} h={8} r={4} f={C} /><R x={33} y={53} w={34} h={6} r={3} f={P} /><R x={33} y={65} w={34} h={6} r={3} f={P} /><R x={33} y={77} w={20} h={6} r={3} f={P} /></>,
  cravo: <><R f={VC} /><T d="M50 50c0 18-2 28-6 42" f={V} e={7} /><Q d="M47 74c-14 2-22-4-26-14 14-2 24 3 26 14z" f={V} /><K x={34} y={34} r={15} f={C} /><K x={66} y={34} r={15} f={C} /><K y={24} r={16} f={C} /><K y={42} r={16} f="#c93b22" /></>,
  governos: <><R f={M} />{roda(10, 36).map(([x, y], i) => <K key={i} x={x} y={y} r={8.5} f={i === 0 ? AM : CE} />)}<K r={21} f={A} /></>,
  chefes: <><R f={AM} /><R x={29} y={16} w={42} h={52} r={4} f={M} /><R x={29} y={50} w={42} h={11} f={C} /><R x={12} y={66} w={76} h={13} r={6.5} f={M} /></>,
  legislativas: <><R f={M} />{[[18, 5], [28.5, 8], [39, 11]].flatMap(([r, n]) => Array.from({ length: n }, (_, k) => { const a = Math.PI - (Math.PI * k) / (n - 1); return <K key={`${r}-${k}`} x={Math.round((50 + r * Math.cos(a)) * 10) / 10} y={Math.round((74 - r * Math.sin(a)) * 10) / 10} r={4.4} f={k / n < 0.36 ? C : k / n < 0.72 ? AM : CE} />; }))}</>,
  autarquicas: <><R f={AM} /><R x={26} y={14} w={48} h={40} r={5} f={B} /><T d="m39 33 8 8 14-16" f={C} e={7} /><Q d="M12 46h76v32a9 9 0 0 1-9 9H21a9 9 0 0 1-9-9z" f={M} /><R x={28} y={54} w={44} h={7} r={3.5} f={AM} /></>,
  eleicoes: <><R f={CE} /><R x={28} y={12} w={44} h={42} r={5} f={B} /><T d="m40 31 8 8 13-15" f={A} e={7} /><Q d="M12 46h76v32a9 9 0 0 1-9 9H21a9 9 0 0 1-9-9z" f={A} /><R x={28} y={54} w={44} h={7} r={3.5} f={M} /></>,
  europeias: <><R f={A} />{estrelas(36, 4.8)}<R x={33} y={30} w={34} h={40} r={5} f={B} /><T d="m42 50 6 6 11-13" f={C} e={6} /></>,
  regionais: <><R f={CE} /><Q d="M14 34a14 9 0 0 1 28 0 12 7 0 0 1-28 0z" f={V} /><Q d="M48 24a11 7 0 0 1 22 0 9 5 0 0 1-22 0z" f={V} /><Q d="M22 66c6-14 24-18 40-14 14 3 22 11 18 19-6 9-52 12-58-5z" f={V} /><K x={52} y={63} r={6} f={AM} /><K x={28} y={34} r={4} f={AM} /></>,
  "contas-do-estado": <><R w={50} h={50} f={A} /><R x={50} w={50} h={50} f={M} /><R y={50} w={50} h={50} f={AM} /><R x={50} y={50} w={50} h={50} f={C} /><Q d="M0 50A50 50 0 0 1 50 0v50z" f="#5c98f8" /><Q d="M50 0a50 50 0 0 1 50 50H50z" f="#27478f" /><Q d="M0 50h50v50A50 50 0 0 1 0 50z" f="#ffdc80" /><Q d="M50 50h50a50 50 0 0 1-50 50z" f="#ff8e78" /></>,
  orcamento: <><R f={VC} /><Folha /><Dobra f={V} /><Q d="M48 68V46a22 22 0 1 0 22 22z" f={A} /><Q d="M53 62V42a20 20 0 0 1 20 20z" f={AM} /></>,
  "financas-das-camaras": <><R f={M} /><Q d="M42 14 74 34H10z" f={CE} /><R x={14} y={36} w={56} h={46} f={B} /><R x={23} y={46} w={9} h={13} f={A} /><R x={39} y={46} w={9} h={13} f={A} /><R x={34} y={64} w={14} h={18} f={M} /><K x={70} y={68} r={20} f={AM} /><O x={70} y={68} r={11.5} f={M} e={4} /></>,
  "fundos-europeus": <><R f={A} />{estrelas(36, 5)}<K r={20} f={AM} /><T d="M57 42a10 10 0 1 0 0 16M38 47h13M38 53.5h13" f={M} e={4.5} /></>,
  "apoios-publicos": <><R f={CC} /><K x={56} y={30} r={18} f={AM} /><O x={56} y={30} r={9} f={M} e={4} /><Q d="M12 60h22c10 0 14 6 24 6h10a7 7 0 0 1 0 14H48" f={C} /><Q d="M10 58h24c10 0 14 7 23 7h9a7 7 0 0 1 0 13l22-7a7 7 0 0 1 5 12L66 94H10z" f={C} /><R x={4} y={54} w={13} h={42} f={M} /></>,
  "patrimonio-doado": <><R f={C} /><R x={18} y={46} w={64} h={42} r={5} f={B} /><R x={12} y={32} w={76} h={16} r={5} f={CC} /><R x={44} y={32} w={12} h={56} f={M} /><T d="M50 30c-8-16-26-14-24-4 1 5 14 5 24 4 10 1 23 1 24-4 2-10-16-12-24 4z" f={M} e={6} /></>,
  "tribunal-de-contas": <><R f={V} /><Q d="M42 14 74 34H10z" f={VC} /><R x={16} y={38} w={9} h={34} f={B} /><R x={37} y={38} w={9} h={34} f={B} /><R x={58} y={38} w={9} h={34} f={B} /><R x={10} y={76} w={64} h={9} f={VC} /><T d="m76 76 12 12" f={AM} e={8} /><K x={66} y={64} r={17} f={AM} /><K x={66} y={64} r={10} f={M} /></>,
  "beneficios-fiscais": <><R f={M} /><K x={46} y={54} r={34} f={AM} /><Q d="M46 54V20a34 34 0 0 1 34 34z" f={M} /><Q d="M56 44V12a32 32 0 0 1 32 32z" f={C} /></>,
  contratos: <><R f={P} /><Folha /><Dobra f={CE} /><R x={33} y={36} w={26} h={6} r={3} f={P} /><R x={33} y={48} w={34} h={6} r={3} f={P} /><T d="M33 74c5-10 8-10 9-3s5 6 9-2" f={A} e={5} /><K x={68} y={76} r={12} f={C} /></>,
  lupa: <><R f={M} /><T d="m68 68 20 20" f={C} e={13} /><K x={44} y={44} r={33} f={AM} /><K x={44} y={44} r={24} f={B} /><R x={31} y={44} w={6} h={13} f={CE} /><R x={41} y={36} w={6} h={21} f={A} /><R x={51} y={30} w={6} h={27} f={C} /></>,
  recentes: <><R f={A} /><R x={18} y={24} w={48} h={62} r={7} f={CE} /><R x={28} y={14} w={48} h={62} r={7} f={B} /><R x={37} y={30} w={24} h={7} r={3.5} f={M} /><R x={37} y={43} w={30} h={6} r={3} f={P} /><R x={37} y={55} w={22} h={6} r={3} f={P} /><K x={75} y={18} r={12} f={C} /></>,
  concursos: <><R f={AM} /><Q d="M20 40h22l34-20v58L42 58H20a9 9 0 0 1 0-18z" f={M} /><Q d="M28 58h15l5 26a6 6 0 0 1-12 1z" f={C} /><T d="M84 38a16 16 0 0 1 0 22" f={M} e={6} /></>,
  alteracoes: <><R f={N} /><T d="M16 40h62M62 22l18 18-18 18" f={A} e={10} /><T d="M84 68H26M40 52 24 68l16 16" f={C} e={10} /></>,
  natal: <><R f={M} /><T d="M30 0v30M66 0v46" f={CE} e={3} /><K x={30} y={44} r={15} f={C} /><R x={25} y={26} w={10} h={7} r={2} f={AM} /><K x={66} y={64} r={20} f={AM} /><R x={60} y={42} w={12} h={7} r={2} f={CE} /><Q d="M46 64a20 20 0 0 0 40 0z" f="#ffdc80" /></>,

  /* ---- Europa e mundo ---- */
  europa: <><R f={A} />{estrelas(33, 5.6)}</>,
  "regioes-ue": <><R f={P} /><Q d="M12 12h34v22L30 46H12z" f={A} /><Q d="M50 12h38v30H62L50 32z" f={CE} /><Q d="M12 50h18l16-10v48H12z" f={M} /><Q d="M50 38l10 8h28v42H50z" f={A} />{[[28, 28], [70, 27], [29, 68], [69, 66]].map(([x, y], i) => <K key={i} x={x} y={y} r={5.5} f={AM} />)}</>,
  "precos-na-europa": <><R f={A} /><Q d="M14 18h32a10 10 0 0 1 7 3l34 34a10 10 0 0 1 0 14L69 87a10 10 0 0 1-14 0L21 53a10 10 0 0 1-3-7z" f={AM} /><K x={33} y={35} r={7} f={A} /><T d="M66 54a10 10 0 1 0 2 14" f={M} e={5} /><T d="m46 60 12 0M48 67h10" f={M} e={4} /></>,
  "orcamento-ue": <><R f={M} /><T d="M32 84V24M14 42l18-18 18 18" f="#2fc3a8" e={10} /><T d="M70 16v60M52 58l18 18 18-18" f={C} e={10} /></>,
  mundo: <><R f={M} /><K r={36} f={A} /><T d="M50 14c-22 20-22 52 0 72M50 14c22 20 22 52 0 72M15 50h70" f={CE} e={4.5} /><K x={40} y={40} r={8} f={AM} /></>,
  migracoes: <><R f={P} /><O r={33} f={CE} e={6} /><T d="M17 50a33 33 0 0 1 56-24" f={A} e={9} /><Q d="M78 12v24H54z" f={A} /><T d="M83 50a33 33 0 0 1-56 24" f={C} e={9} /><Q d="M22 88V64h24z" f={C} /><K y={43} r={8} f={M} /><H y={66} r={14} f={M} /></>,

  /* ---- Simuladores ---- */
  simuladores: <><R f={P} /><R x={16} y={31} w={68} h={8} r={4} f={B} /><R x={16} y={31} w={42} h={8} r={4} f={A} /><K x={58} y={35} r={12} f={C} /><R x={16} y={63} w={68} h={8} r={4} f={B} /><R x={16} y={63} w={20} h={8} r={4} f={A} /><K x={36} y={67} r={12} f={M} /></>,
  salario: <><R f={V} /><R x={10} y={28} w={80} h={46} r={7} f={VC} /><Q d="M10 28h14a14 14 0 0 1-14 14zM90 28v14a14 14 0 0 1-14-14zM90 74H76a14 14 0 0 1 14-14zM10 74V60a14 14 0 0 1 14 14z" f="#2fc3a8" /><K y={51} r={13} f={V} /><T d="M55 46a6.5 6.5 0 1 0 0 10M42.5 49.5h8M42.5 53.5h8" f={B} e={2.6} /></>,
  irs: <><R f={CC} /><Folha /><Dobra f={C} /><R x={33} y={37} w={24} h={7} r={3.5} f={M} /><T d="m36 72 26-22" f={A} e={7} /><K x={38} y={55} r={6.5} f={A} /><K x={61} y={70} r={6.5} f={C} /></>,
  "recibos-verdes": <><R f={VC} /><Q d="M22 12h56v76l-9.3-7-9.4 7-9.3-7-9.3 7-9.4-7L22 88z" f={V} /><R x={32} y={26} w={36} h={7} r={3.5} f={B} /><R x={32} y={40} w={24} h={7} r={3.5} f={VC} /><R x={32} y={56} w={36} h={12} r={4} f={AM} /></>,
  "sim-desemprego": <><R f={N} /><T d="M40 44v-8a5 5 0 0 1 5-5h10a5 5 0 0 1 5 5v8" f={M} e={6} /><R x={18} y={44} w={64} h={42} r={9} f={M} /><R x={43} y={58} w={14} h={12} r={3} f={AM} /><Q d="M4 40a46 34 0 0 1 92 0z" f={C} /><Q d="M36 40c0-16 5-28 14-34 9 6 14 18 14 34z" f={CC} /></>,
  "fim-do-contrato": <><R f={C} /><Q d="M22 10h56v36l-9 8-10-9-10 9-10-9-8 8-9-8z" f={B} /><Q d="m22 58 9 8 8-8 10 9 10-9 10 9 9-8v31H22z" f={CC} /><R x={32} y={22} w={36} h={7} r={3.5} f={M} /><T d="M32 78c5-8 8-8 9-2s5 5 9-2" f={M} e={5} /></>,
  "sim-reforma": <><R f={C} /><H y={62} r={30} f={AM} /><R y={62} h={38} f={M} /><T d="M30 72h40M38 83h24" f={AM} e={6} /></>,
  decis: <><R f={M} />{[16, 24, 33, 43, 54, 68].map((h, i) => <R key={i} x={10 + i * 13.7} y={86 - h} w={10.5} h={h} r={2} f={i === 3 ? AM : CE} />)}</>,
  "sim-compra-renda": <><R f={M} /><T d="M52 58 84 26M72 38l10 10M62 48l8 8" f={AM} e={8} /><K x={36} y={68} r={21} f={AM} /><K x={34} y={70} r={8} f={M} /></>,
  credito: <><R f={A} /><Casa f={B} t={AM} /><T d="m40 76 20-20" f={C} e={6} /><K x={41} y={59} r={5.5} f={C} /><K x={59} y={74} r={5.5} f={C} /></>,
  imt: <><R f={V} /><Casa f={B} t={M} /><R x={42} y={62} w={16} h={26} f={VC} /><K x={74} y={74} r={18} f={AM} /><T d="m66 74 6 6 10-11" f={M} e={5} /></>,
  imi: <><R f={AM} /><Casa f={M} t={C} /><R x={32} y={56} w={12} h={12} f={AM} /><R x={56} y={56} w={12} h={12} f={AM} /><R x={43} y={72} w={14} h={16} f={P} /></>,
  renda: <><R f={CC} /><Q d="M40 24 72 50H8z" f={M} /><R x={16} y={48} w={48} h={40} f={A} /><R x={33} y={64} w={14} h={24} f={CC} /><T d="M80 84V36M68 48l12-12 12 12" f={C} e={8} /></>,
  "custo-carro": <><R f={CE} /><K x={74} y={24} r={15} f={AM} /><O x={74} y={24} r={7.5} f={M} e={3.5} /><Carro y={6} f={M} v={CE} /><K x={29} y={76} r={10} f={C} /><K x={71} y={76} r={10} f={C} /></>,
  iuc: <><R f={N} /><Carro y={2} f={A} v={B} /><K x={29} y={72} r={10} f={M} /><K x={71} y={72} r={10} f={M} /><K x={29} y={72} r={4} f={AM} /><K x={71} y={72} r={4} f={AM} /></>,
  "credito-auto": <><R f={AM} /><Carro y={8} f={C} v={B} /><K x={29} y={78} r={10} f={M} /><K x={71} y={78} r={10} f={M} /><R x={12} y={14} w={56} h={9} r={4.5} f={M} /><R x={12} y={14} w={30} h={9} r={4.5} f={A} /></>,
  inflacao: <><R f={M} /><K x={32} y={62} r={22} f={AM} /><T d="M39 55a10 10 0 1 0 0 14M19 60h13M19 65h13" f={M} e={4} /><T d="M54 74 84 26M66 24h20v20" f={C} e={9} /></>,
  cabaz: <><R f={V} /><K x={36} y={36} r={13} f={C} /><R x={50} y={16} w={13} h={34} r={5} f={B} /><K x={70} y={39} r={10} f={AM} /><R x={10} y={46} w={80} h={10} r={5} f={M} /><Q d="M17 56h66l-7 26a8 8 0 0 1-8 6H32a8 8 0 0 1-8-6z" f="#ffdc80" /><T d="M38 62v18M50 62v18M62 62v18" f={M} e={4} /></>,
  investimento: <><R f={N} /><Q d="M10 88C48 86 74 62 84 16h6v72z" f={V} /><K x={26} y={34} r={14} f={AM} /><O x={26} y={34} r={7} f={M} e={3.5} /></>,
  "sim-aforro": <><R f={P} /><K x={52} y={22} r={11} f={AM} /><Q d="M20 58a28 22 0 0 1 28-22h10c4 0 8 1 11 3l10-6v13c3 3 5 6 6 9h6v14h-8c-2 4-5 7-9 9v10H62v-7H44v7H32V77c-7-4-12-11-12-19z" f={C} /><K x={70} y={53} r={3.5} f={M} /><R x={42} y={37} w={20} h={6} r={3} f={M} /></>,
  escudos: <><R f={M} /><K x={38} y={42} r={27} f={CE} /><O x={38} y={42} r={18} f={M} e={3} /><K x={63} y={62} r={27} f={AM} /><T d="M71 54a11 11 0 1 0 0 16M48 60h15M48 65.5h15" f={M} e={4} /></>,
  "dia-fiscal": <><R f={AM} /><K r={37} f={B} /><Q d="M50 50V13a37 37 0 0 1 29 60z" f={C} /><T d="M50 50V26M50 50l16 13" f={M} e={7} /><K r={5} f={M} /></>,

  /* ---- Explorar ---- */
  maquina: <><R f={M} /><K r={37} f={CE} /><K r={27} f={B} /><T d="M50 32v18l-13 9" f={M} e={7} /><Q d="M4 42h28L18 60z" f={AM} /></>,
  historias: <><R f={C} /><Q d="M10 26h28a12 12 0 0 1 12 12v46a12 12 0 0 0-12-8H10z" f={B} /><Q d="M90 26H62a12 12 0 0 0-12 12v46a12 12 0 0 1 12-8h28z" f={CC} /><T d="m18 62 9-12 8 6 7-12M58 60l8-6 8 5 9-16" f={M} e={5} /></>,
  ano: <><R f={N} /><R x={12} y={18} w={76} h={70} r={10} f={M} /><R x={30} y={9} w={8} h={18} r={4} f={C} /><R x={62} y={9} w={8} h={18} r={4} f={C} /><R x={24} y={58} w={12} h={18} f={CE} /><R x={44} y={44} w={12} h={32} f={AM} /><R x={64} y={52} w={12} h={24} f={CE} /></>,
  acha: <><R f={AM} /><T d="M32 36a18 18 0 1 1 27 15.6c-6 3.5-9 6.4-9 12.4" f={M} e={12} /><K y={83} r={8} f={C} /></>,
  ferias: <><R f={CE} /><K x={76} y={24} r={13} f={AM} /><Q d="M0 74c20-10 60-10 100 0v26H0z" f="#ffdc80" /><T d="M42 78c0-18 2-28 6-38" f={M} e={6} /><Q d="M48 40c-8-14-24-14-32-4 12-2 22 0 32 4zM48 40c-14-2-24 6-24 18 6-10 14-14 24-18zM48 40c4-15 18-18 28-10-12 1-20 4-28 10zM48 40c12-2 22 6 22 18-6-9-12-14-22-18z" f={V} /></>,
  fontes: <><R f={N} /><Q d="M18 28v44c0 9 14 16 32 16s32-7 32-16V28z" f={A} /><ellipse cx="50" cy="28" rx="32" ry="15" fill={AM} /><T d="M18 45c4 8 16 12 32 12s28-4 32-12M18 62c4 8 16 12 32 12s28-4 32-12" f={N} e={5} /></>,
  glossario: <><R f={A} /><Q d="M10 80 32 22h12l22 58H52l-4-12H28l-4 12zM32 56h12l-6-18z" f={B} /><K x={72} y={66} r={14} f={AM} /><R x={78} y={50} w={9} h={30} f={AM} /><K x={72} y={66} r={6} f={A} /></>,
  faq: <><R f={P} /><Q d="M12 22a10 10 0 0 1 10-10h40a10 10 0 0 1 10 10v24a10 10 0 0 1-10 10H34L20 70V56a10 10 0 0 1-8-10z" f={A} /><Q d="M42 62h26a12 12 0 0 0 12-12V38a9 9 0 0 1 8 9v24a9 9 0 0 1-8 9v12L66 80H50a8 8 0 0 1-8-8z" f={C} /><K x={28} y={34} r={5} f={B} /><K x={42} y={34} r={5} f={B} /><K x={56} y={34} r={5} f={B} /></>,
  sobre: <><R f={N} /><O x={45} y={58} r={26} f={M} e={11} /><T d="M69.7 26.5 74 21" f={A} e={11} /></>,

  /* ---- Ficha de cada país ---- */
  lingua: <><R f={A} /><Q d="M12 22a10 10 0 0 1 10-10h40a10 10 0 0 1 10 10v24a10 10 0 0 1-10 10H34L20 70V56a10 10 0 0 1-8-10z" f={B} /><Q d="M42 62h26a12 12 0 0 0 12-12V38a9 9 0 0 1 8 9v24a9 9 0 0 1-8 9v12L66 80H50a8 8 0 0 1-8-8z" f={AM} /><T d="M24 28h34M24 40h22" f={P} e={6} /></>,
  moeda: <><R f={V} /><K r={35} f={AM} /><O r={25} f="#e0a800" e={3} /><T d="M61 39a15 15 0 1 0 0 22M30 47h21M30 54h21" f={M} e={5.5} /></>,
  "zona-euro": <><R f={M} />{estrelas(38, 4.4)}<K r={23} f={AM} /><T d="M58 42a11 11 0 1 0 0 16M36 47h15M36 53h15" f={M} e={4.5} /></>,
  schengen: <><R f={P} /><R x={12} y={40} w={12} h={48} r={3} f={M} /><g transform="rotate(-24 18 46)"><R x={14} y={40} w={78} h={12} r={6} f={B} /><R x={30} y={40} w={14} h={12} f={C} /><R x={58} y={40} w={14} h={12} f={C} /></g><K x={18} y={46} r={5} f={AM} /></>,
  sistema: <><R f={CE} /><Q d="M50 14 90 38H10z" f={M} /><R x={18} y={42} w={10} h={34} f={B} /><R x={36} y={42} w={10} h={34} f={B} /><R x={54} y={42} w={10} h={34} f={B} /><R x={72} y={42} w={10} h={34} f={B} /><R x={10} y={80} w={80} h={9} f={M} /><K y={29} r={5} f={AM} /></>,
};

export function IconeTema({ tema, tamanho = 24, classe = "" }: { tema: string; tamanho?: number; classe?: string }) {
  const desenho = D[tema];
  if (!desenho) return null;
  return <svg className={`icone ${classe}`} width={tamanho} height={tamanho} viewBox="0 0 100 100" aria-hidden="true">{desenho}</svg>;
}
