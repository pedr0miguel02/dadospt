"use client";

/**
 * Cem lojas numa rua, uma por cada empresa em cem criadas no mesmo ano. À medida que os anos passam, descem os estores das que deixaram de ter
 * atividade. Os números são os da demografia das empresas do Eurostat.
 */
import { useEffect, useRef, useState } from "react";

import { Info, Ler } from "@/components/Info";
import { Rolo } from "@/components/Rolo";
import { Seletor } from "@/components/Seletor";
import { TituloSeccao } from "@/components/TituloSeccao";
import { ATIVIDADES, type DadosEmpresas, num, ORDEM, TOTAL_NACE } from "@/lib/empresas";
import { useVisto } from "@/lib/useVisto";
import { naVistaLarga } from "@/lib/vistaLarga";
import { ListaEscolha } from "@/components/ListaEscolha";

const PAREDES = ["#f4d9c2", "#dfe8f7", "#f7e6a8", "#e7d5ec", "#cfe7dc", "#f3c9bd", "#e6e2d8"], TOLDOS = ["#f2593d", "#2a74ff", "#12a37f", "#ffb400", "#8a5ad6", "#d6336c"];

/** Uma loja: parede, montra, porta, toldo às riscas e o estore, que desce quando fecha. */
function Loja({ i }: { i: number }) {
  const parede = PAREDES[(i * 5 + Math.floor(i / 7)) % PAREDES.length], toldo = TOLDOS[(i * 7 + Math.floor(i / 5)) % TOLDOS.length], porta = i % 2 === 0, alto = [0, 5, 2, 7, 3][(i * 3) % 5], bola = i % 3 === 1;
  return (
    <svg viewBox="0 0 48 62" aria-hidden="true">
      <rect x="1.5" y={8 - alto} width="45" height={54 + alto} rx="2" fill={parede} />
      <rect x="1.5" y={8 - alto} width="45" height="4" rx="1.5" fill="#1c2944" opacity=".2" />
      <rect className="emp-vidro" x={porta ? 5 : 19} y="29" width="24" height="24" rx="1.5" />
      <rect x={porta ? 32 : 5} y="29" width="11" height="33" rx="1.5" fill="#24365e" /><rect className="emp-vidro" x={porta ? 34 : 7} y="32" width="7" height="14" rx="1" />
      {[0, 1, 2].map((k) => <rect key={k} x={(porta ? 8 : 22) + k * 6.4} y={bola ? 45 : 43} width="4.4" height={bola ? 8 : 10} rx={bola ? 2.2 : 0.8} fill={TOLDOS[(i + k * 2 + 1) % TOLDOS.length]} />)}
      <g className="emp-estore"><rect x="3.500" y="26" width="41" height="36" fill="#8794ad" /><path d="M3.500 31h41M3.500 36h41M3.500 41h41M3.500 46h41M3.500 51h41M3.500 56h41" stroke="#6b7893" strokeWidth="1.500" /></g>
      <g className="emp-toldo"><path d="M3 18h42l2 9H1z" fill="#fff" />{[0, 1, 2, 3].map((k) => <path key={k} d={`M${3 + k * 12} 18h6l${(k - 1.5) * 0.35} 9h-6.300z`} fill={toldo} />)}<path d="M1 27a3 3 0 0 0 5.750 0 3 3 0 0 0 5.750 0 3 3 0 0 0 5.750 0 3 3 0 0 0 5.750 0 3 3 0 0 0 5.750 0 3 3 0 0 0 5.750 0 3 3 0 0 0 5.750 0 3 3 0 0 0 5.750 0z" fill={toldo} /></g>
    </svg>
  );
}

export function Rua({ s }: { s: DadosEmpresas["sobrevivencia"] }) {
  const u = s.setores[TOTAL_NACE].length, [at, setAt] = useState(TOTAL_NACE), [ano, setAno] = useState(u), [ref, visto] = useVisto<HTMLDivElement>(0.25), correu = useRef(false);
  useEffect(() => {
    if (!visto || correu.current) return;
    correu.current = true;
    if (naVistaLarga() || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    setAno(0); const ts = Array.from({ length: u }, (_, k) => setTimeout(() => setAno(k + 1), 900 + k * 1300)); return () => { ts.forEach(clearTimeout); setAno(u); };
  }, [visto, u]);
  const v = [100, ...s.setores[at]], abertas = Math.round(v[ano]), nome = ATIVIDADES.find(([k]) => k === at)![1], fechadas = new Set(ORDEM.slice(abertas));
  return (
    <section className="emp-seccao" aria-labelledby="emp-rua">
      <TituloSeccao id="emp-rua" fonte="Eurostat, demografia das empresas">
        Sobrevivência das empresas criadas em {s.nascidas}
        <Info sobre="esta rua"><Ler>Cada loja representa uma em cada cem empresas criadas em {s.nascidas}. Quando o estore desce, a empresa deixou de ter atividade. Escolha quantos anos passaram e a atividade económica.</Ler>São as empresas que continuavam ativas em cada ano, com faturação ou trabalhadores. Inclui também os empresários em nome individual e os trabalhadores independentes, o que explica uma parte dos encerramentos. Não inclui a agricultura, a administração pública e as associações. Os dados mais recentes são de {s.ultimo}.</Info>
      </TituloSeccao>
      <div className="emp-escolhas"><Seletor legenda="Tempo passado" valor={String(ano)} onMudar={(x) => setAno(+x)} opcoes={v.map((_, k) => ({ valor: String(k), rotulo: k === 0 ? "Na criação" : k === 1 ? "1 ano" : `${k} anos` }))} /><label className="emp-lista">Atividade<ListaEscolha rotulo="Atividade" valor={at} onEscolher={setAt} opcoes={ATIVIDADES.filter(([k]) => s.setores[k]).map(([valor, rotulo]) => ({ valor, rotulo }))} /></label></div>
      <div className="emp-cena" ref={ref}>
        <p className="emp-conta" aria-live="polite"><b><Rolo texto={String(abertas)} sempre /></b><span>em cada 100 empresas criadas em {s.nascidas} {ano === 0 ? "estavam ativas no ano da criação" : `continuavam ativas em ${s.nascidas + ano}`}<small>{nome}{at !== TOTAL_NACE && ano > 0 && `. No total das atividades: ${num(s.setores[TOTAL_NACE][ano - 1], 0)}`}</small></span></p>
        <div className="emp-rua" role="img" aria-label={`${abertas} lojas abertas e ${100 - abertas} fechadas`}>{Array.from({ length: 100 }, (_, i) => <i key={i} data-fechada={fechadas.has(i) || undefined} style={{ "--i": ORDEM.indexOf(i) } as React.CSSProperties}><Loja i={i} /></i>)}</div>
      </div>
    </section>
  );
}
