"use client";

/**
 * A mesma paisagem ao longo de nove séculos: um castelo, um rio, uma povoação. Cada peça sabe em que anos existe e nasce do chão, ou desaparece,
 * quando o ano muda. Não é um sítio verdadeiro.
 */
import { memo, useId } from "react";

import { bandeiraDe } from "@/lib/historia";

const A = "#1764f2", M = "#0b2257", CE = "#8db6fa", AM = "#ffc72e", C = "#f2593d", V = "#0e9384", VE = "#0a6257", B = "#fff", PE = "#d9d2c3", PS = "#b9b09c", TJ = "#e2c9a0", CZ = "#55617a";

/** Uma peça que existe de `de` a `ate`. */
function P({ ano, de, ate = 9999, t = 0, vivo, children }: { ano: number; de: number; ate?: number; t?: number; vivo?: string; children: React.ReactNode }) {
  return <g className="hp-peca" data-on={ano >= de && ano < ate ? "" : undefined} style={{ "--t": `${t}s` } as React.CSSProperties}><g className={vivo}>{children}</g></g>;
}
const Casa = ({ x, y, w = 34, h = 26, f = B, r = C, j = M }: { x: number; y: number; w?: number; h?: number; f?: string; r?: string; j?: string }) => <><rect x={x} y={y - h} width={w} height={h} fill={f} /><path d={`M${x - 4} ${y - h}l${w / 2 + 4}-${w * 0.42} ${w / 2 + 4} ${w * 0.42}z`} fill={r} /><rect x={x + w * 0.38} y={y - h * 0.52} width={w * 0.24} height={h * 0.52} fill={j} /></>;
const Palhota = ({ x, y }: { x: number; y: number }) => <><rect x={x} y={y - 15} width="30" height="15" fill={TJ} /><path d={`M${x - 6} ${y - 14}l21-20 21 20z`} fill="#c08a3a" /><rect x={x + 11} y={y - 11} width="8" height="11" fill="#5c4326" /></>;
const Pombalina = ({ x, y, f }: { x: number; y: number; f: string }) => <><rect x={x} y={y - 74} width="66" height="74" fill={f} /><path d={`M${x - 3} ${y - 74}l8-15h56l8 15z`} fill={C} />{[0, 1, 2].map((l) => [0, 1, 2, 3].map((c) => <rect key={`${l}${c}`} x={x + 7 + c * 14.6} y={y - 66 + l * 20} width="8" height="12" rx="1" fill={M} opacity="0.85" />))}<path d={`M${x + 6} ${y}v-9a4.5 4.5 0 0 1 9 0v9zM${x + 28} ${y}v-9a4.5 4.5 0 0 1 9 0v9zM${x + 50} ${y}v-9a4.5 4.5 0 0 1 9 0v9z`} fill={M} /></>;
const Predio = ({ x, y, h, w = 44, f }: { x: number; y: number; h: number; w?: number; f: string }) => <><rect x={x} y={y - h} width={w} height={h} fill={f} />{Array.from({ length: Math.floor(h / 15) - 1 }, (_, i) => <rect key={i} x={x + 5} y={y - h + 8 + i * 15} width={w - 10} height="6.5" fill={M} opacity="0.6" />)}</>;
const Arvore = ({ x, y, k = 1, f = VE }: { x: number; y: number; k?: number; f?: string }) => <g transform={`translate(${x} ${y}) scale(${k})`}><rect x="-2.5" y="-16" width="5" height="16" fill="#5c4326" /><circle cy="-26" r="15" fill={f} /></g>;
const Pinheiro = ({ x, y, k = 1 }: { x: number; y: number; k?: number }) => <g transform={`translate(${x} ${y}) scale(${k})`}><rect x="-2.4" y="-30" width="4.8" height="30" fill="#5c4326" /><path d="M-24-30q24-32 48 0-24 8-48 0z" fill={VE} /></g>;
const Turbina = ({ x, y, k, d }: { x: number; y: number; k: number; d: number }) => <g transform={`translate(${x} ${y}) scale(${k})`}><path d="M-2.4 0 -1.2-96h2.4L2.4 0z" fill={B} /><g className="hp-gira" style={{ transformOrigin: "0 -96px", animationDelay: `${d}s` }}>{[0, 120, 240].map((a) => <path key={a} d="M-2-96Q0-140 2-142 5-118 2-96z" fill={B} transform={`rotate(${a} 0 -96)`} />)}</g><circle cy="-96" r="3.6" fill={CE} /></g>;
const Caravela = ({ x, y, k = 1 }: { x: number; y: number; k?: number }) => <g transform={`translate(${x} ${y}) scale(${k})`}><path d="M-46 0h92q-6 24-26 26h-46q-16-4-20-26z" fill="#7a4a24" /><path d="M-46 0h92l-1.6 6h-89z" fill="#a0622d" /><rect x="-16" y="-74" width="4" height="74" fill="#5c4326" /><rect x="20" y="-52" width="3.4" height="52" fill="#5c4326" /><path d="M-10-74Q26-42 2-8l-16-2z" fill={B} /><path d="M24-52q24 20 6 44l-8-1z" fill={B} /><path d="M-4-50h9M.5-55v10" stroke={C} strokeWidth="4.4" /><path d="M-12-74l14 4-14 5z" fill={C} /></g>;

export const Paisagem = memo(function Paisagem({ ano }: { ano: number }) {
  const id = useId().replace(/[^a-z0-9]/gi, ""), noite = ano === 1755, b = bandeiraDe(ano);
  return (
    <svg viewBox="0 0 1600 560" preserveAspectRatio="xMidYMax slice" className="hp" data-tremor={noite ? "" : undefined} data-cravos={ano >= 1974 && ano < 1977 ? "" : undefined} role="img" aria-label={`A paisagem em ${ano}`}>
      <defs><linearGradient id={`${id}c`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="var(--hp-ceu-1)" /><stop offset="1" stopColor="var(--hp-ceu-2)" /></linearGradient><clipPath id={`${id}m`}><rect width="1600" height="560" /></clipPath></defs>
      <rect width="1600" height="560" fill={`url(#${id}c)`} /><circle cx="1180" cy="112" r="46" className="hp-sol" />
      <g className="hp-nuvens"><path d="M620 188h120a22 22 0 0 0 0-44 34 34 0 0 0-62-12 26 26 0 0 0-46 16 20 20 0 0 0-12 40zM830 92h84a16 16 0 0 0 0-32 24 24 0 0 0-44-8 19 19 0 0 0-32 12 14 14 0 0 0-8 28zM1420 150h96a17 17 0 0 0 0-34 26 26 0 0 0-48-9 20 20 0 0 0-36 13 15 15 0 0 0-12 30z" /></g>
      <P ano={ano} de={1946} vivo="hp-aviao"><path d="M0 0h54q12 2 16 8-8 5-18 5H8L-6-10h8zM22 8l-14 20h9L42 10zM26 2 18-10h6l14 12z" fill={B} /></P>
      <path d="M0 330Q260 250 520 306T1040 262 1600 292V560H0z" fill="var(--hp-serra-1)" /><path d="M190 520Q470 330 1010 240 1260 300 1600 250V560H190z" fill="var(--hp-serra-2)" />
      <P ano={ano} de={2001} t={0.2}><Turbina x={1376} y={272} k={0.86} d={-1} /><Turbina x={1466} y={262} k={1.05} d={-2.2} /><Turbina x={1556} y={256} k={0.92} d={-0.4} /></P>
      <P ano={ano} de={1748}><path fillRule="evenodd" d={`M1180 296H1600V470H1180z${Array.from({ length: 8 }, (_, i) => `M${1192 + i * 52} 470V350a20 20 0 0 1 40 0V470z`).join("")}`} fill={PE} /><path d="M1176 288h424v10h-424z" fill={PS} /></P>
      <path d="M430 530Q700 380 1010 262 1180 330 1600 392V560H430z" fill="var(--hp-monte)" />
      {/* O castelo, com as ameias, e a bandeira de cada tempo */}
      <P ano={ano} de={1000}><path d="M916 306v-62h12v-10h10v10h12v-10h10v10h10v-42h10v-10h10v10h12v-10h10v10h10v-10h10v10h8v42h12v-10h10v10h12v-10h10v10h10v66q-90-34-178 16z" fill={PE} /><path d="M970 202h70v14h-70z" fill={PS} /><path d="M996 288v-24a10 10 0 0 1 20 0v20zM934 268h5v14h-5zM1066 260h5v14h-5zM1002 226h7v14h-7z" fill={M} /><path d="M1005 194v-92" stroke="#8a6a3c" strokeWidth="3.4" strokeLinecap="round" /><g className="hp-bandeira"><image href={`/historia/bandeiras/${b.a}.svg`} x="1007" y="102" width={b.quadrada ? 58 : 87} height="58" /></g></P>
      <P ano={ano} de={1150}><path d="M812 396v-86h16v-16l9-10 9 10v16h22v-16l9-10 9 10v16h14v72z" fill={PE} /><path d="M843 396v-22a11 11 0 0 1 22 0v14z" fill={M} /><circle cx="854" cy="338" r="9" fill={C} /><circle cx="854" cy="338" r="4" fill={AM} /><path d="M833 308h7v13h-7zM873 308h7v13h-7z" fill={M} /></P>
      <P ano={ano} de={1128} ate={1520}><Palhota x={690} y={456} /><Palhota x={738} y={444} /><Palhota x={952} y={412} /><Palhota x={1130} y={404} /></P>
      <P ano={ano} de={1290} ate={1520}><Casa x={634} y={470} f={B} /></P>
      <P ano={ano} de={1290} t={0.1}><Casa x={906} y={372} f={TJ} w={30} h={22} /><Casa x={1082} y={372} f={B} /></P>
      <P ano={ano} de={1520} ate={1756}><Casa x={640} y={468} w={42} h={36} f={B} /><Casa x={688} y={462} w={36} h={46} f={TJ} /><Casa x={730} y={456} w={40} h={34} f={B} /><Casa x={776} y={448} w={32} h={42} f="#f6d9cf" /><Casa x={900} y={424} w={40} h={34} f={B} /><Casa x={948} y={420} w={34} h={42} f={TJ} /></P>
      <P ano={ano} de={1756} t={0.25}><Pombalina x={636} y={474} f="#f7e3b0" /><Pombalina x={706} y={466} f="#cfe0fb" /><Pombalina x={776} y={458} f="#fbd3c2" /></P>
      <P ano={ano} de={1756} t={0.35}><Casa x={902} y={424} w={44} h={36} f={B} /><Casa x={952} y={420} w={38} h={46} f="#f7e3b0" /><Casa x={1050} y={412} w={40} h={34} f={B} /></P>
      <P ano={ano} de={1300} ate={1990}><g transform="translate(1158 372)"><path d="M-15 0-11-42h22L15 0z" fill={B} /><path d="M-14-41 0-60l14 19z" fill={C} /><path d="M-3 0v-14h6V0z" fill={M} /><g className="hp-gira hp-lento" style={{ transformOrigin: "0 -40px" }}>{[0, 90, 180, 270].map((a) => <path key={a} d="M-1.4-40V-76h13q0 18-11 30z" fill={TJ} stroke="#8a6a3c" strokeWidth="1.4" transform={`rotate(${a} 0 -40)`} />)}</g></g></P>
      {/* A torre à beira da água */}
      <P ano={ano} de={1519}><path d="M520 486v-24h20v-74h-5v-10h9v-7h8v7h10v-7h8v7h10v-7h8v7h9v10h-5v74h28v24z" fill="#efe6d4" /><path d="M536 420h56v6h-56z" fill={PS} /><path d="M553 456v-13a8 8 0 0 1 16 0v13zM558 408v-9a4 4 0 0 1 8 0v9z" fill={M} /><path d="M534 380a7 7 0 0 1 14 0M582 380a7 7 0 0 1 14 0" fill={PS} /></P>
      <P ano={ano} de={1855} ate={1985}><path d="M1288 440v-58l24 14v-14l24 14v-14l24 14v44z" fill="#b5533a" /><path d="M1370 440v-108h15l5 108zM1402 440v-86h13l5 86z" fill="#8f3f2b" /><path d="M1300 412h12v12h-12zM1324 412h12v12h-12zM1348 412h8v12h-8z" fill={AM} /><g className="hp-fumaca"><circle cx="1378" cy="322" r="10" /><circle cx="1394" cy="304" r="14" /><circle cx="1418" cy="286" r="18" /><circle cx="1409" cy="344" r="8" /></g></P>
      <P ano={ano} de={1968} t={0.15}><Predio x={1204} y={446} h={112} f="#e6ebf4" /><Predio x={1252} y={450} h={144} f="#c9d6ee" /><Predio x={1302} y={450} h={98} f="#f4e2c4" /><Predio x={1350} y={452} h={128} f="#dfe7f5" /></P>
      <P ano={ano} de={2012} t={0.3}><g transform="translate(1420 452)">{[0, 1, 2, 3].map((i) => <path key={i} d={`M${i * 40} 0l10-22h28l-10 22z`} fill={A} stroke={B} strokeWidth="1.4" />)}</g></P>
      {/* A frente: campos, árvores e a linha do comboio */}
      <path d="M470 560Q640 470 900 446T1600 452V560z" fill="var(--hp-campo)" />
      <P ano={ano} de={1000} ate={1960}><path d="M960 520q160-54 330-46l-24 40q-130 2-250 40z" fill={AM} opacity="0.9" />{Array.from({ length: 11 }, (_, i) => <path key={i} d={`M${1010 + i * 24} ${532 - i * 2.6}l8-26`} stroke="#d99a08" strokeWidth="3" strokeLinecap="round" />)}</P>
      <Arvore x={1006} y={474} k={1.1} /><Arvore x={1452} y={500} k={1.35} f={V} /><Pinheiro x={1530} y={486} k={1.2} /><Pinheiro x={866} y={476} /><P ano={ano} de={1000} ate={1850}><Arvore x={1238} y={468} k={1.2} f={V} /><Arvore x={1300} y={474} k={0.9} /><Pinheiro x={1376} y={470} k={1.1} /></P>
      <P ano={ano} de={1856}><path d="M560 512Q900 474 1600 484" fill="none" stroke={M} strokeWidth="3.4" /><path d="M560 512Q900 474 1600 484" fill="none" stroke="#7a5a3a" strokeWidth="8" strokeDasharray="3 9" opacity="0.8" /></P>
      <P ano={ano} de={1856} ate={1958} vivo="hp-comboio"><g transform="translate(0 0)"><path d="M0-8h44v-22h18v-10h16v32h14V0H0zM8-30h10v-16H8z" fill={M} /><circle cx="14" cy="2" r="7" fill={C} /><circle cx="36" cy="2" r="7" fill={C} /><circle cx="72" cy="0" r="9" fill={C} /><path d="M-60-30h52v28h-52zM-120-30h52v28h-52z" fill="#8f3f2b" /><path d="M-54-24h10v10h-10zM-38-24h10v10h-10zM-22-24h10v10h-10zM-114-24h10v10h-10zM-98-24h10v10h-10zM-82-24h10v10h-10z" fill={AM} /><g className="hp-vapor"><circle cx="13" cy="-56" r="8" /><circle cx="-2" cy="-68" r="11" /><circle cx="-24" cy="-78" r="14" /></g></g></P>
      <P ano={ano} de={1958} vivo="hp-comboio hp-rapido"><path d="M-170-28H54q28 4 40 28H-170z" fill={B} /><path d="M-170-14H84l8 14H-170z" fill={ano < 1999 ? C : V} /><path d="M58-23q14 2 22 9H58zM-160-23h200v7h-200z" fill={M} /></P>
      <P ano={ano} de={1902}>{[610, 780, 950, 1120, 1290, 1460].map((x, i) => <path key={x} d={`M${x} ${516 - i * 3}v-62M${x - 12} ${462 - i * 3}h24`} stroke="#5c4326" strokeWidth="3.4" />)}<path d="M598 462q85 22 170-3t170-3 170-3 170-3 170-3" fill="none" stroke={M} strokeWidth="1.4" opacity="0.7" /></P>
      <g className="hp-cravos">{Array.from({ length: 34 }, (_, i) => { const x = 700 + ((i * 137) % 860), y = 508 + ((i * 53) % 44); return <g key={i} transform={`translate(${x} ${y})`} style={{ "--i": i } as React.CSSProperties}><path d="M0 0v18" stroke={VE} strokeWidth="2.6" /><path d="M-7-2q7 8 14 0l-2-8-3 3-2-4-3 4-3-3z" fill="#d8232a" /></g>; })}</g>
      {/* O estuário */}
      <path d="M0 470Q300 452 520 484T700 560H0z" fill="var(--hp-mar)" /><path className="hp-ondas" d="M20 500q16-9 32 0t32 0M150 528q16-9 32 0t32 0 32 0M330 506q16-9 32 0t32 0M60 546q16-9 32 0t32 0M430 540q16-9 32 0t32 0 32 0" />
      <P ano={ano} de={1128} ate={1415}><g className="hp-boia" transform="translate(360 508)"><path d="M-30 0h60q-6 14-16 14h-30q-10 0-14-14z" fill="#7a4a24" /><path d="M-2 0v-42l26 34z" fill={TJ} /></g></P>
      <P ano={ano} de={1415} ate={1840} vivo="hp-boia"><Caravela x={330} y={500} k={1.25} /></P><P ano={ano} de={1498} ate={1840} t={0.2} vivo="hp-boia hp-dois"><Caravela x={150} y={486} k={0.82} /></P>
      <P ano={ano} de={1860} ate={1965} vivo="hp-boia"><g transform="translate(300 500)"><path d="M-96-6H96q-10 34-26 34H-74Q-90 26-96-6z" fill={M} /><path d="M-96-6H96l-3 8H-94z" fill={C} /><path d="M-60-30h112v24H-60z" fill={B} /><path d="M-28-66h20v36h-20zM12-66h20v36H12z" fill={C} /><g className="hp-vapor"><circle cx="-18" cy="-78" r="9" /><circle cx="-34" cy="-92" r="13" /><circle cx="22" cy="-78" r="9" /><circle cx="6" cy="-94" r="13" /></g></g></P>
      <P ano={ano} de={1966}><path d="M-20 392H540" stroke="#c8402c" strokeWidth="9" /><path d="M150 500V240M176 500V240M150 300h26M150 262h26M400 500V240M426 500V240M400 300h26M400 262h26" stroke="#c8402c" strokeWidth="8" /><path d="M-20 300Q60 380 163 244 288 480 413 244 480 372 540 388" fill="none" stroke="#c8402c" strokeWidth="4" /><path d={Array.from({ length: 17 }, (_, i) => { const x = 188 + i * 13.2, u = (x - 163) / 250, y = 244 + 4 * u * (1 - u) * 118; return `M${x.toFixed(0)} ${y.toFixed(0)}V390`; }).join("")} stroke="#c8402c" strokeWidth="1.6" /></P>
      <P ano={ano} de={1974} t={0.2} vivo="hp-boia"><g transform="translate(290 516)"><path d="M-70 0H70l-10 20H-58z" fill={AM} /><path d="M-52-22H48V0H-52z" fill={B} /><path d="M-44-16h12v9h-12zM-26-16h12v9h-12zM-8-16H4v9H-8zM10-16h12v9H10zM28-16h12v9H28z" fill={M} /><path d="M-20-34h36v12h-36z" fill={AM} /></g></P>
      {noite && <g className="hp-fogo">{[[650, 440], [700, 424], [752, 420], [800, 398], [860, 330], [912, 396], [966, 388]].map(([x, y], i) => <path key={i} d={`M${x} ${y}q-16-22 0-46 4 12 12 16 2-16 14-26-2 20 8 32 6 16-6 26-14 8-28-2z`} fill={i % 2 ? AM : C} style={{ "--i": i } as React.CSSProperties} />)}</g>}
    </svg>
  );
});
