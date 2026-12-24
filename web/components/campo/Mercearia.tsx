/** Os dezasseis produtos da mercearia, desenhados de frente num quadrado de 100 por 100 e pousados em y = 98. */
const olho = (l: [number, number][], r: number, f: string) => l.map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r={r} fill={f} />);
const maca = (x: number, y: number, e = 1) => (
  <g key={`${x}${y}`} transform={`translate(${x} ${y}) scale(${e})`}>
    <path d="M0-15c6-6 23-5 23 13C23 13 11 25 5 25c-2 0-3-1-5-1s-3 1-5 1c-6 0-18-12-18-27 0-18 17-19 23-13z" fill="#d92f27" />
    <path d="M0-15c6-6 23-5 23 13C23 13 11 25 5 25c-1 0-2 0-2-.6C14 16 18 0 9-17.5 5-18 2-17 0-15z" fill="#b01c1c" />
    <path d="M-15-8c1-5 4-7 8-7" fill="none" stroke="#ff9d8f" strokeWidth="4" strokeLinecap="round" />
    <path d="M0-14q-1-6 3-11" fill="none" stroke="#5a3a22" strokeWidth="3" strokeLinecap="round" /><path d="M3-20q7-8 15-4-5 8-15 4z" fill="#4e9a47" />
  </g>
);
const laranja = (x: number, y: number, r = 22) => (
  <g key={`${x}${y}`}><circle cx={x} cy={y} r={r} fill="#ff8f1f" /><path d={`M${x + r * 0.2} ${y - r * 0.98}A${r} ${r} 0 0 1 ${x - r * 0.4} ${y + r * 0.916}A${r * 1.2} ${r * 1.2} 0 0 0 ${x + r * 0.2} ${y - r * 0.98}z`} fill="#ea7206" />
    {olho([[x - r * 0.3, y + r * 0.3], [x, y + r * 0.05], [x - r * 0.55, y], [x - r * 0.1, y + r * 0.6]], 1, "#ffc27a")}<path d={`M${x - r * 0.62} ${y - r * 0.3}q${r * 0.14}-${r * 0.36} ${r * 0.5}-${r * 0.42}`} fill="none" stroke="#ffd9a3" strokeWidth="3.6" strokeLinecap="round" /></g>
);
const pera = (x: number, g = 0) => (
  <g key={x} transform={`rotate(${g} ${x} 98)`}>
    <path d={`M${x} 34c9 0 10 9 12 18 3 11 12 15 12 27 0 13-10 19-24 19s-24-6-24-19c0-12 9-16 12-27 2-9 3-18 12-18z`} fill="#b9c546" />
    <path d={`M${x + 3} 34.5c7 2 8 10 9 17.5 3 11 12 15 12 27 0 13-10 19-24 19 18-7 18-20 11-32-6-10-3-22-8-31.5z`} fill="#93a02c" />
    {olho([[x - 9, 74], [x - 3, 84], [x + 5, 72], [x - 13, 82], [x + 2, 62], [x - 5, 66], [x + 9, 84]], 1.1, "#7c7a2a")}
    <path d={`M${x - 14} 72q1-7 6-11`} fill="none" stroke="#eef3b4" strokeWidth="4" strokeLinecap="round" /><path d={`M${x} 36q-1-8 4-13`} fill="none" stroke="#5a3a22" strokeWidth="3.4" strokeLinecap="round" />
  </g>
);
const FEIJOES: [number, number, number][] = [[32, 88, 10], [45, 90, -30], [58, 88, 20], [69, 86, -50], [30, 76, 60], [42, 78, 15], [55, 77, -20], [67, 74, 40], [34, 65, -30], [48, 66, 35], [61, 64, 5], [71, 62, -60], [31, 54, 20], [43, 55, -40], [56, 53, 30], [68, 51, -10], [36, 45, 50], [50, 44, 0], [62, 43, -35]];
const UVAS: [number, number][] = [[30, 40], [44, 38], [58, 38], [71, 41], [24, 52], [37, 51], [51, 50], [64, 51], [77, 53], [31, 63], [44, 63], [58, 63], [70, 64], [38, 74], [51, 74], [64, 74], [45, 84], [57, 84], [51, 89]];
export const MERCEARIA: Record<string, React.ReactNode> = {
  pao: <>
    <path d="M6 78c0-26 20-44 45-44s43 18 43 43c0 14-6 21-18 21H22C11 98 6 91 6 78z" fill="#c67b34" />
    <path d="M10 72c3-22 20-35 41-35s37 13 40 34c-7-11-20-17-40-17s-34 7-41 18z" fill="#e2a357" />
    <path d="M27 47c5 8 6 16 4 27M50 41c5 9 6 19 4 31M73 47c4 8 5 16 3 26" fill="none" stroke="#fbe6c2" strokeWidth="6.5" strokeLinecap="round" />
    <path d="M27 47c5 8 6 16 4 27M50 41c5 9 6 19 4 31M73 47c4 8 5 16 3 26" fill="none" stroke="#fff6e4" strokeWidth="2.5" strokeLinecap="round" />
    <path d="M14 90q36 7 72 0c-3 6-6 8-11 8H24c-5 0-8-2-10-8z" fill="#9a5a21" />
  </>,
  batata: <>
    <path d="M24 34c4-13 14-15 22-10 6-9 20-7 24 1 9-1 13 7 9 15z" fill="#d8ab6c" />{olho([[36, 28], [58, 24], [68, 31], [47, 30]], 1.7, "#8a5f2c")}<path d="M46 24c-1 5 0 8 3 11M70 25c-2 4-2 7 0 10" stroke="#b5823f" strokeWidth="2.2" fill="none" strokeLinecap="round" />
    <path d="M20 40c-8 14-11 34-7 50 1 6 5 8 11 8h52c6 0 10-2 11-8 4-16 1-36-7-50z" fill="#c9a878" />
    <path d="M70 40c7 18 8 38 4 58h2c6 0 10-2 11-8 4-16 1-36-7-50z" fill="#a98755" />
    <path d="M17 34h66a5 5 0 0 1 0 11H17a5 5 0 0 1 0-11z" fill="#e0c597" />
    <path d="M26 56v32M36 52v40M46 51v42M56 51v42M66 53v38M18 62h62M15 72h68M15 82h69" stroke="#b08d5b" strokeWidth="1.1" opacity="0.75" />
    <path d="M36 62h28v20H36z" fill="#fff4df" /><path d="M42 76c-2-6 2-10 8-10s9 3 8 7-4 5-8 5-7-1-8-2z" fill="#c9924c" />
  </>,
  feijao: <>
    <path d="M27 32h46c7 4 9 9 9 17v41a8 8 0 0 1-8 8H26a8 8 0 0 1-8-8V49c0-8 2-13 9-17z" fill="#e6eef8" />
    <path d="M22 44h56c1.3 2 2 5 2 8v37a7 7 0 0 1-7 7H27a7 7 0 0 1-7-7V52c0-3 .7-6 2-8z" fill="#6d2218" />
    {FEIJOES.map(([x, y, a]) => <g key={`${x}${y}`} transform={`rotate(${a} ${x} ${y})`}><ellipse cx={x} cy={y} rx={7.4} ry={4.9} fill="#a8402d" /><path d={`M${x - 3.5} ${y - 1.8}q3-2 6 0`} stroke="#e39a86" strokeWidth="1.6" fill="none" strokeLinecap="round" /></g>)}
    <path d="M25 18h50a4 4 0 0 1 4 4v8a4 4 0 0 1-4 4H25a4 4 0 0 1-4-4v-8a4 4 0 0 1 4-4z" fill="#d9a441" /><path d="M21 25h58v5a4 4 0 0 1-4 4H25a4 4 0 0 1-4-4z" fill="#b5821f" />
    <path d="M27 48v36" stroke="#fff" strokeWidth="4.5" strokeLinecap="round" opacity="0.55" />
  </>,
  acucar: <>
    <path d="M24 24h52l4 8v62a4 4 0 0 1-4 4H24a4 4 0 0 1-4-4V32z" fill="#fff" /><path d="M68 24h8l4 8v62a4 4 0 0 1-4 4h-8z" fill="#d5def0" />
    <path d="M24 24l4-9h44l4 9z" fill="#e9eef8" /><path d="M28 15h44v5H26z" fill="#c3cfe6" />
    <path d="M20 46h60v32H20z" fill="#1764f2" /><path d="M68 46h12v32H68z" fill="#1150c9" />
    <g transform="translate(46 62)"><path d="M0-11l12 5.5v11L0 11l-12-5.5v-11z" fill="#fff" /><path d="M0 0l12-5.5v11L0 11z" fill="#c9d8f7" /><path d="M0 0l-12-5.5v11L0 11z" fill="#e6eefc" /></g>
    <path d="M26 32v8" stroke="#d5def0" strokeWidth="3" strokeLinecap="round" />
  </>,
  vaca: <>
    <path d="M6 84h88l-5 11a5 5 0 0 1-4 3H15a5 5 0 0 1-4-3z" fill="#fff" /><path d="M8 88h84l-3 7a5 5 0 0 1-4 3H15a5 5 0 0 1-4-3z" fill="#d5def0" />
    <path d="M12 66c-4-19 10-36 33-38 26-3 47 9 46 30-1 17-14 28-32 28-10 0-14-5-24-6-12-1-21-3-23-14z" fill="#f7dccb" />
    <path d="M18 65c-3-15 9-29 28-31 22-3 39 7 38 24-1 13-11 22-25 22-9 0-13-5-23-6-10-1-17-2-18-9z" fill="#c9372c" />
    <path d="M58 80c14 0 25-9 26-22 .6-9-4-16-12-20 5 13 0 31-14 42z" fill="#a82420" />
    <path d="M51 34c-2 11 1 18 9 22 5 3 6 9 3 17" fill="none" stroke="#f7dccb" strokeWidth="5" strokeLinecap="round" />
    <path d="M28 58q6-5 14-3M30 66q6-3 11 0M70 48q5 3 6 9" fill="none" stroke="#f4a594" strokeWidth="2.6" strokeLinecap="round" />
    <ellipse cx="56" cy="38" rx="9" ry="6" fill="#fff" /><ellipse cx="56" cy="38" rx="4.5" ry="2.8" fill="#e8c3a9" />
  </>,
  porco: <>
    <path d="M78 22c4-6 11-5 13 0 5 1 6 8 1 11-3 2-6 1-8 0l-9 9-7-7z" fill="#fff" /><path d="M84 33l-9 9-3-3 10-9z" fill="#d9cfc4" />
    <path d="M71 32c6 4 8 9 5 15-8 16-12 25-22 36-10 12-29 18-39 11S5 68 16 56c10-10 21-14 36-23 7-4 13-5 19-1z" fill="#a8542c" />
    <path d="M76 47c-8 16-12 25-22 36-10 12-29 18-39 11-3-2-5-5-6-9 14 6 27 1 37-10 10-12 14-26 27-39 5 3 6 6 3 11z" fill="#863c1c" />
    <path d="M17 60c10-9 25-6 28 5s-8 24-20 25-19-9-17-18c1-5 4-8 9-12z" fill="#f6b3a4" /><path d="M19 65c8-7 18-4 20 4s-6 16-15 17-14-7-12-13c1-4 3-5 7-8z" fill="#de6f63" />
    <circle cx="26" cy="75" r="5" fill="#fff" /><circle cx="26" cy="75" r="2" fill="#e8c3a9" /><path d="M52 41q-9 5-15 9" fill="none" stroke="#dc8f62" strokeWidth="4" strokeLinecap="round" />
  </>,
  frango: <>
    <path d="M4 86h92c-3 8-10 12-20 12H24C14 98 7 94 4 86z" fill="#fff" /><path d="M10 92h80c-4 4-8 6-14 6H24c-6 0-10-2-14-6z" fill="#d5def0" />
    <path d="M14 74c0-22 16-40 38-40s36 15 36 36c0 12-10 18-36 18s-38-3-38-14z" fill="#d98434" />
    <path d="M52 34c22 0 36 15 36 36 0 12-10 18-36 18 26-6 28-34 0-54z" fill="#b9631c" />
    <path d="M22 66c4-15 15-23 29-23" fill="none" stroke="#f3bd78" strokeWidth="5" strokeLinecap="round" />
    <path d="M58 60c10-6 24 0 25 10s-9 17-20 15-14-19-5-25z" fill="#e2943f" /><path d="M78 62l9-9" stroke="#fff" strokeWidth="6" strokeLinecap="round" /><circle cx="86" cy="50" r="4.6" fill="#fff" /><circle cx="91" cy="55" r="4.6" fill="#fff" />
    <path d="M62 66q6-3 11 1" fill="none" stroke="#f8cf96" strokeWidth="3.5" strokeLinecap="round" />
    <path d="M26 78c6-9 17-9 20-2s-5 11-12 10-9-3-8-8z" fill="#e2943f" /><path d="M10 86q3-9 11-8 0 8-6 9zM90 86q-1-8-8-8-2 7 3 9z" fill="#4e9a47" />
  </>,
  ovos: <>
    {[20, 40, 60, 80].map((x, i) => <g key={x}><path d={`M${x} 34c8 0 13 13 13 23 0 9-5 14-13 14s-13-5-13-14c0-10 5-23 13-23z`} fill={i % 2 ? "#e9b98a" : "#f4d3ae"} /><path d={`M${x + 3} 34.8c6 2 10 13 10 22.2 0 9-5 14-13 14 9-6 10-24 3-36.2z`} fill={i % 2 ? "#d39d68" : "#e2b98d"} /><path d={`M${x - 7} 50q1-6 5-9`} fill="none" stroke="#fff6ea" strokeWidth="3" strokeLinecap="round" /></g>)}
    <path d="M3 64l8 6 9-8 10 8 10-8 10 8 10-8 10 8 10-8 9 8 8-6-4 28a7 7 0 0 1-7 6H14a7 7 0 0 1-7-6z" fill="#8f9bb3" />
    <path d="M6 82h88l-1 10a7 7 0 0 1-7 6H14a7 7 0 0 1-7-6z" fill="#74819b" /><path d="M20 72v18M40 72v18M60 72v18M80 72v18" stroke="#74819b" strokeWidth="3" strokeLinecap="round" />
  </>,
  leite: <>
    <path d="M26 40l10-20h28l10 20v54a4 4 0 0 1-4 4H30a4 4 0 0 1-4-4z" fill="#fff" /><path d="M64 20l10 20v54a4 4 0 0 1-4 4H58V40z" fill="#dbe4f4" /><path d="M36 12h28v10H36z" fill="#1764f2" /><path d="M58 12h6v10h-6z" fill="#1150c9" />
    <path d="M36 22l-10 18h32l6-18z" fill="#eef3fb" />
    <path d="M26 62c6-6 11 4 17 0s9-6 15-2v38H30a4 4 0 0 1-4-4z" fill="#1764f2" /><path d="M58 60c6 4 10-4 16 1v33a4 4 0 0 1-4 4H58z" fill="#1150c9" />
    <path d="M42 68c5 7 7 10 7 14a7 7 0 0 1-14 0c0-4 2-7 7-14z" fill="#fff" />
  </>,
  queijo: <>
    <path d="M5 62c0-12 20-20 45-20s45 8 45 20v18c0 11-20 18-45 18S5 91 5 80z" fill="#e9a81c" />
    <path d="M95 62v18c0 11-20 18-45 18V80z" fill="#cc8b0c" /><ellipse cx="50" cy="62" rx="45" ry="20" fill="#ffd75a" />
    <path d="M50 62l34 13c7-3 11-8 11-13s-3-8-8-11z" fill="#fff0b8" /><path d="M50 62l34 13v17c-10 4-21 6-34 6z" fill="#ffe48c" /><path d="M50 62l37-11c5 3 8 7 8 11v18l-8-5z" fill="#f7cf5c" opacity="0" />
    {olho([[60, 78], [72, 83], [58, 89]], 2.8, "#e9b93a")}<path d="M17 57q9-8 25-9" fill="none" stroke="#fff3c4" strokeWidth="4" strokeLinecap="round" />
  </>,
  uva: <>
    <path d="M50 34q-1-10 6-18" fill="none" stroke="#6b4a26" strokeWidth="4.5" strokeLinecap="round" />
    <path d="M52 32c-3-12-14-17-26-14 3 4 2 7-1 9 6 0 8 3 7 7 7-3 13-2 20-2z" fill="#5f9e3a" /><path d="M52 32q-10-8-20-9" stroke="#3f7a22" strokeWidth="2" fill="none" strokeLinecap="round" />
    {UVAS.map(([x, y]) => <g key={`${x}${y}`}><circle cx={x} cy={y} r={8.6} fill="#5b2f9c" stroke="#45207d" strokeWidth="1" /><circle cx={x - 2.6} cy={y - 2.8} r={2.4} fill="#b79be6" /></g>)}
  </>,
  maca: <>{maca(50, 47, 0.98)}{maca(26, 74)}{maca(74, 74)}</>,
  laranja: <>
    <path d="M52 25q8-13 22-7-6 13-22 7z" fill="#4e9a47" />{laranja(50, 45, 21)}{laranja(27, 76, 22)}
    <circle cx="73" cy="76" r="22" fill="#ea7206" /><circle cx="73" cy="76" r="19" fill="#fff0d8" /><circle cx="73" cy="76" r="16.5" fill="#ffa63f" />
    {Array.from({ length: 8 }, (_, i) => { const a = (i * Math.PI) / 4; return <path key={i} d={`M73 76L${(73 + Math.cos(a) * 16.5).toFixed(1)} ${(76 + Math.sin(a) * 16.5).toFixed(1)}`} stroke="#fff0d8" strokeWidth="2" />; })}<circle cx="73" cy="76" r="2.6" fill="#fff0d8" />
  </>,
  vinho: <>
    <path d="M42 6h16v24c0 6 10 10 10 22v42a4 4 0 0 1-4 4H36a4 4 0 0 1-4-4V52c0-12 10-16 10-22z" fill="#2c1a24" /><path d="M58 30c0 6 10 10 10 22v42a4 4 0 0 1-4 4h-6c4-20 4-48 0-68z" fill="#1a0d15" />
    <path d="M41 4h18v15H41z" fill="#8c1c3f" /><path d="M53 4h6v15h-6z" fill="#6a1230" /><path d="M32 58h36v26H32z" fill="#fff4df" /><path d="M58 58h10v26H58z" fill="#e8d6b4" />
    {olho([[44, 66], [50, 66], [56, 66], [47, 71], [53, 71], [50, 76]], 2.9, "#8c1c3f")}<path d="M38 50q1-7 6-11" fill="none" stroke="#7a5a6b" strokeWidth="3" strokeLinecap="round" />
  </>,
  pera: <>{pera(66, 9)}{pera(33, -5)}</>,
  azeite: <>
    <path d="M43 8h14v20c0 5 11 8 11 18v48a4 4 0 0 1-4 4H36a4 4 0 0 1-4-4V46c0-10 11-13 11-18z" fill="#c9d18b" /><path d="M43 34h14c4 3 11 6 11 12v48a4 4 0 0 1-4 4H36a4 4 0 0 1-4-4V46c0-6 7-9 11-12z" fill="#a9a81f" /><path d="M57 34c4 3 11 6 11 12v48a4 4 0 0 1-4 4h-6c4-18 4-46-1-64z" fill="#83840f" />
    <path d="M42 3h16v11H42z" fill="#3c4712" /><path d="M32 56h36v28H32z" fill="#fff8e6" /><path d="M58 56h10v28H58z" fill="#e9dfbf" />
    <path d="M39 64q10-3 20 6" stroke="#5d6b1f" strokeWidth="2" fill="none" strokeLinecap="round" /><path d="M47 62q4-6 10-4-3 6-10 4z" fill="#7b8b1e" /><ellipse cx="45" cy="74" rx="4.6" ry="5.8" fill="#5d6b1f" /><ellipse cx="56" cy="76" rx="4.2" ry="5.2" fill="#3c4712" /><path d="M37 50q1-6 5-9" fill="none" stroke="#f0f1b5" strokeWidth="3.4" strokeLinecap="round" />
  </>,
};
/** A caixa de cada desenho (x e largura), para duas garrafas ou dois pacotes caberem lado a lado. */
export const LARGO: Record<string, [number, number]> = { acucar: [15, 70], feijao: [13, 74], leite: [21, 58], vinho: [27, 46], azeite: [27, 46], uva: [12, 78], pera: [6, 86] };
