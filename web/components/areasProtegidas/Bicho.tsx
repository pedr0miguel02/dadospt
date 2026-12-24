/** Os desenhos dos animais da página das áreas protegidas. Desenhados aqui, com formas simples, numa caixa de 100 por 100. */
const P = "#1a1410", dupla = (f: (s: 1 | -1) => React.ReactNode) => <>{f(1)}<g transform="translate(100 0) scale(-1 1)">{f(-1)}</g></>;
const linha = (d: string, cor: string, e: number) => <path d={d} fill="none" stroke={cor} strokeWidth={e} strokeLinecap="round" strokeLinejoin="round" />;

const DESENHOS: Record<string, React.ReactNode> = {
  lobo: <>
    {dupla(() => <><path d="M19 8c9 5 18 15 22 26L18 46C13 32 13 19 19 8z" fill="#6d665c" /><path d="M22 17c6 5 11 12 14 20l-14 6c-3-9-3-18 0-26z" fill="#c9b7a2" /></>)}
    <path d="M16 38c10-9 22-12 34-12s24 3 34 12l7 20c-9 4-13 9-17 15-5 12-14 20-24 20s-19-8-24-20c-4-6-8-11-17-15z" fill="#857c70" />
    <path d="M50 50c-9-7-23-6-34 4 3 5 8 7 12 14 5 13 12 22 22 22s17-9 22-22c4-7 9-9 12-14-11-10-25-11-34-4z" fill="#efe6d8" />
    <path d="M40 30c3-1 17-1 20 0l-1 30c0 6-3 14-9 14s-9-8-9-14z" fill="#6d665c" />
    {dupla(() => <><ellipse cx={33} cy={54} rx={5.4} ry={4.2} fill="#f0b429" transform="rotate(16 33 54)" /><circle cx={33.8} cy={54} r={2.5} fill={P} /></>)}
    <path d="M41 74c0-4 4-6 9-6s9 2 9 6-4 8-9 8-9-4-9-8z" fill={P} />{linha("M50 82v4M50 86c-3 3-7 3-9 1M50 86c3 3 7 3 9 1", P, 2)}
  </>,
  lince: <>
    {dupla(() => <><path d="M23 14c8 5 15 12 18 21L19 46c-2-12 0-23 4-32z" fill="#c98f4e" /><path d="M23 14c4 2 7 5 10 9l-11 6c0-5 0-10 1-15z" fill={P} />{linha("M23 15C21 10 20 6 21 2", P, 4)}<path d="M20 52C10 62 8 76 14 90c5-5 10-8 17-9z" fill="#f3e8d6" />{linha("M17 66c0 6 1 11 3 15M24 68c0 5 0 8 2 12", P, 2.6)}</>)}
    <path d="M50 27c19 0 33 10 33 28S68 90 50 90 17 73 17 55s14-28 33-28z" fill="#d9a25f" />
    <path d="M50 58c-10 0-20 5-20 15 0 9 9 17 20 17s20-8 20-17c0-10-10-15-20-15z" fill="#f7eede" />
    {dupla(() => <><path d="M26 53c4-7 13-8 18-1-4 6-13 7-18 1z" fill="#fff" /><circle cx={35} cy={52} r={5} fill="#d6a51f" /><ellipse cx={35} cy={52} rx={1.9} ry={4} fill={P} />{linha("M40 33l3 8M31 36l4 6M24 43l5 3", "#7d4f22", 3)}<circle cx={24} cy={62} r={2} fill="#7d4f22" /><circle cx={28} cy={68} r={1.8} fill="#7d4f22" /></>)}
    <path d="M44 65h12c0 5-3 8-6 8s-6-3-6-8z" fill="#c9604d" />{linha("M50 73v4c-2 4-7 5-10 3M50 77c2 4 7 5 10 3", P, 2)}
  </>,
  lontra: <>
    {dupla(() => <circle cx={21} cy={38} r={8} fill="#5b3620" />)}
    <path d="M50 16c22 0 36 14 36 34 0 24-16 38-36 38S14 74 14 50c0-20 14-34 36-34z" fill="#7a4b2e" />
    <path d="M50 52c17 0 27 7 27 18 0 12-12 20-27 20s-27-8-27-20c0-11 10-18 27-18z" fill="#e8d3b6" />
    {dupla(() => <><circle cx={33} cy={44} r={4.6} fill={P} /><circle cx={34.5} cy={42.5} r={1.5} fill="#fff" />{linha("M34 70L12 64M34 74L11 74M35 78l-21 6", "#fff", 1.6)}</>)}
    <path d="M38 55c0-5 5-7 12-7s12 2 12 7-6 10-12 10-12-5-12-10z" fill={P} />{linha("M50 65v7c-3 5-9 6-13 3M50 72c3 5 9 6 13 3", P, 2.2)}
  </>,
  gato: <>
    {dupla(() => <><path d="M20 12c9 4 17 11 21 20L18 48c-3-13-2-26 2-36z" fill="#8c7356" /><path d="M23 21c5 3 9 7 12 12L22 41c-1-7-1-14 1-20z" fill="#d8b79c" /></>)}
    <path d="M50 25c21 0 35 11 35 30 0 20-16 34-35 34S15 75 15 55c0-19 14-30 35-30z" fill="#a58a68" />
    <path d="M50 58c-9 0-17 5-17 14 0 8 8 15 17 15s17-7 17-15c0-9-8-14-17-14z" fill="#f2e7d6" />
    {linha("M50 26v14M42 27l2 12M58 27l-2 12", "#4b3a28", 4)}
    {dupla(() => <><path d="M24 53c5-8 14-8 19 0-5 6-14 6-19 0z" fill="#cfe07a" /><ellipse cx={34} cy={52} rx={2} ry={5} fill={P} />{linha("M17 57l8 4M16 66l10 1M19 75l9-2", "#4b3a28", 3)}{linha("M37 74l-20 3M37 78l-18 8", "#fff", 1.5)}</>)}
    <path d="M44.5 64h11c0 4-3 7-5.5 7s-5.5-3-5.5-7z" fill="#c26d5a" />{linha("M50 71v4c-2 4-6 4-9 2M50 75c2 4 6 4 9 2", P, 2)}
  </>,
  cabra: <>
    {dupla(() => <><path d="M44 36C40 22 30 12 14 4 7 14 6 28 14 39c-1-10 1-17 5-21 8 5 13 12 15 22z" fill="#5a4a3a" />{linha("M16 11l-6 3M22 13l-9 9M28 20l-9 5M33 27l-7 4", "#8b765e", 2)}<path d="M36 48C26 44 17 46 11 54c8 5 17 5 25 1z" fill="#a97a4c" /></>)}
    <path d="M50 32c10 0 17 6 17 17 0 15-5 25-8 35-1 5-5 8-9 8s-8-3-9-8c-3-10-8-20-8-35 0-11 7-17 17-17z" fill="#c4935f" />
    <path d="M50 32c4 0 8 1 10 3l-5 40H45L40 35c2-2 6-3 10-3z" fill="#6b4a2f" />
    <path d="M50 72c6 0 10 3 9 9-1 7-5 10-9 10s-8-3-9-10c-1-6 3-9 9-9z" fill="#efe0cb" />
    {dupla(() => <><ellipse cx={37.5} cy={53} rx={3.8} ry={4.4} fill="#e7b94a" /><rect x={34.8} y={52} width={5.4} height={2.2} rx={1.1} fill={P} /><ellipse cx={46} cy={79} rx={1.7} ry={2.4} fill={P} transform="rotate(20 46 79)" /></>)}
    <path d="M44 90c1 5 3 8 6 10 3-2 5-5 6-10z" fill="#5a4a3a" />
  </>,
  toupeira: <>
    {linha("M22 62C12 66 6 76 4 90", "#a98474", 5)}
    <path d="M18 60c0-17 15-28 34-28 14 0 23 6 29 14 4 5 8 8 15 11 3 1 3 5 0 6-10 2-17 3-22 7-6 5-14 8-24 8-18 0-32-6-32-18z" fill="#4b3d38" />
    <path d="M30 74c12 5 26 4 38-3-3 5-11 9-20 9-7 0-13-2-18-6z" fill="#b9a79c" />
    <path d="M78 45c5 6 9 9 17 12 4 1 4 6 0 7-7 2-13 2-18 4-3-7-3-16 1-23z" fill="#c89482" />
    <circle cx={70} cy={51} r={2.6} fill="#fff" /><circle cx={70.4} cy={51} r={1.7} fill={P} />
    <path d="M58 76l-3 13 6-3 3 5 4-5 6 2-5-14z" fill="#c89482" /><path d="M30 74l-8 12 7-1 1 6 6-4 6 4 1-14z" fill="#c89482" />
    {linha("M84 66l-3 8M88 65l0 8M82 50l3-7M87 53l5-5", "#8d7467", 1.5)}{linha("M34 44c6-4 13-5 20-4", "#6d5b54", 3)}
  </>,
  cagado: <>
    {dupla(() => <><path d="M30 30C20 22 12 22 8 28c4 8 11 13 20 14z" fill="#3c4a34" /><path d="M28 72c-9 5-14 11-13 18 8 2 16-3 22-11z" fill="#3c4a34" /></>)}
    <path d="M46 88l4 11 4-11z" fill="#3c4a34" /><path d="M50 2c8 0 12 6 12 13 0 6-4 11-12 11s-12-5-12-11C38 8 42 2 50 2z" fill="#3c4a34" />
    <ellipse cx={50} cy={56} rx={30} ry={35} fill="#26301f" /><path d="M50 30l12 9v14l-12 8-12-8V39zM50 61l12 8-3 14H41l-3-14zM38 53l-14 4M62 53l14 4M38 39l-9-7M62 39l9-7M38 69l-11 7M62 69l11 7M50 30v-9" fill="none" stroke="#55663f" strokeWidth={2.4} strokeLinejoin="round" />
    {[[50, 38], [46, 46], [55, 47], [44, 70], [54, 72], [50, 78], [31, 44], [69, 45], [29, 63], [71, 64], [36, 80], [64, 80], [34, 34], [66, 34], [44, 12], [55, 15], [50, 19], [47, 6]].map(([x, y]) => <ellipse key={`${x}-${y}`} cx={x} cy={y} rx={2} ry={1.5} fill="#f3d14a" />)}
    <circle cx={43} cy={8.5} r={1.8} fill="#f3d14a" /><circle cx={57} cy={8.5} r={1.8} fill="#f3d14a" /><circle cx={43} cy={8.5} r={0.9} fill={P} /><circle cx={57} cy={8.5} r={0.9} fill={P} />
  </>,
  lagarto: <>
    {linha("M64 60c10 14 4 28-12 28-20 0-34-6-44 8", "#4d8a3a", 4)}{linha("M64 58c10 14 6 27-8 29-9 1-17 0-25-1", "#4d8a3a", 7)}
    {linha("M34 34L18 40l-4 8M48 26l4-14 9-3M62 62l16-4 7 6M54 70l-14 6-4 10", "#4d8a3a", 5.5)}
    {linha("M37 26c12 2 22 12 26 26 2 6 3 12 1 18", "#62a83f", 17)}
    <path d="M12 18C13 9 24 5 34 10c8 4 13 10 12 17-1 6-7 9-14 8-10-2-20-9-20-17z" fill="#2f8fd8" />
    <circle cx={26} cy={13.5} r={2.6} fill="#fff" /><circle cx={25.5} cy={13.5} r={1.5} fill={P} />{linha("M14 22c5 5 12 8 19 9", "#1b5f97", 1.8)}
    {[[45, 29], [52, 36], [49, 42], [58, 45], [56, 53], [63, 54], [60, 63], [66, 66], [42, 34], [62, 74], [56, 82]].map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r={1.9} fill="#234d18" />)}
  </>,
  salamandra: <>
    {linha("M70 62c10 12 2 24-14 22-18-2-28-6-46 4", "#3a2a1f", 4)}{linha("M70 60c9 12 2 23-12 22-10-1-16-3-24-3", "#3a2a1f", 7)}
    {linha("M36 36l-11 9M44 28l5-12M66 60l13-5M61 66l-12 7", "#3a2a1f", 4)}
    {linha("M30 26c18 2 34 14 39 36", "#3a2a1f", 13)}<ellipse cx={24} cy={24} rx={13} ry={9.5} transform="rotate(12 24 24)" fill="#3a2a1f" />
    {linha("M34 23c18 3 33 16 38 38 6 10 0 18-11 18-10 0-18-3-28-3", "#d98a2b", 3)}{linha("M32 31c15 3 28 13 33 31", "#d98a2b", 3)}
    <circle cx={18} cy={19} r={3} fill="#e9b44c" /><circle cx={18} cy={19} r={1.5} fill={P} /><circle cx={20} cy={30.5} r={2.6} fill="#e9b44c" /><circle cx={20} cy={30.5} r={1.3} fill={P} />
  </>,
  salmao: <>
    <path d="M78 50l19-18c-3 12-3 24 0 36z" fill="#5f7a94" /><path d="M46 30l16-9 5 13zM50 68l12 12 2-14zM30 64l4 14 9-11z" fill="#5f7a94" />
    <path d="M4 52c10-16 28-24 46-23 14 1 24 8 34 19-9 14-22 21-36 21C30 69 14 63 4 52z" fill="#cfd9e2" />
    <path d="M4 52c10-16 28-24 46-23 14 1 24 8 34 19-22-6-50-6-80 4z" fill="#64829e" /><path d="M24 57c20-6 40-7 58-5-9 11-21 17-34 17-9 0-17-4-24-12z" fill="#f2a08a" opacity={0.75} />
    {linha("M25 36c5 9 5 20 0 29", "#48607a", 2.2)}{linha("M4 52c4 2 8 3 12 3", P, 1.8)}<circle cx={16} cy={47} r={3.2} fill="#fff" /><circle cx={16} cy={47} r={1.8} fill={P} />
    {[[34, 37], [42, 34], [40, 42], [50, 36], [48, 43], [58, 38], [56, 44], [66, 42], [32, 44], [73, 46]].map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r={1.6} fill="#24384c" />)}
  </>,
  saramugo: <>
    <path d="M80 50l17-13c-3 9-3 18 0 27z" fill="#a9a48c" /><path d="M54 38l9-10 5 12zM52 60l6 9 5-9zM34 58l1 10 8-8z" fill="#c4bfa6" />
    <path d="M5 51c12-12 28-17 46-16 14 1 25 6 34 14-10 9-22 13-36 13-18 0-34-3-44-11z" fill="#e9e6d6" /><path d="M5 51c12-12 28-17 46-16 14 1 25 6 34 14-24-3-54-3-80 2z" fill="#9c9a72" />
    {linha("M22 50c20-3 42-3 62 0", "#6f7d8c", 2.4)}{linha("M24 40c4 6 4 12 0 18", "#7d7a58", 2)}<circle cx={15} cy={48} r={3.6} fill="#fff" /><circle cx={15} cy={48} r={2.1} fill={P} />
    {[[30, 43], [36, 41], [42, 44], [48, 40], [54, 43], [60, 41], [66, 45], [34, 54], [42, 55], [50, 54], [58, 55], [66, 53], [72, 47]].map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r={1.1} fill="#4e4b30" />)}
  </>,
  "vaca-loura": <>
    {dupla(() => <>{linha("M34 50L18 42l-6-9M32 62L14 63l-7 7M36 76l-13 9-3 11", "#2a1712", 4)}<path d="M46 27C38 24 31 17 31 8c0-3 3-5 4-2 1 4 3 7 6 8-1-3-1-6 1-7 3 2 2 7 4 11 1 3 2 5 3 7z" fill="#8c3a1e" />{linha("M37 29l-11-5-5 4", "#2a1712", 2.2)}</>)}
    <path d="M36 27h28c4 3 4 9 0 13H36c-4-4-4-10 0-13z" fill="#2a1712" /><path d="M33 40h34c4 4 3 9-1 12H34c-4-3-5-8-1-12z" fill="#3a1f16" />
    <path d="M50 52h15c6 12 4 32-15 44-19-12-21-32-15-44z" fill="#6e2f1a" />{linha("M50 53v42", "#2a1712", 2)}{linha("M41 58c-3 9-2 19 3 27", "#a9512f", 2.6)}
    <circle cx={37} cy={31} r={2} fill="#f6d8a8" /><circle cx={63} cy={31} r={2} fill="#f6d8a8" />
  </>,
};

export function Bicho({ id, tamanho = 56 }: { id: string; tamanho?: number }) {
  return <svg className="bicho" viewBox="0 0 100 100" width={tamanho} height={tamanho} aria-hidden="true" focusable="false">{DESENHOS[id]}</svg>;
}
