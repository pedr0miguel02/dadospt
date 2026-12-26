"use client";

/** As contas da ERS em seis ampulhetas: a areia que já caiu é a parte das pessoas que passou do prazo. */
import { useEffect, useRef, useState } from "react";

import { Info, Ler } from "@/components/Info";
import { TituloSeccao } from "@/components/TituloSeccao";
import { DOENCAS, ERS, num, pct } from "@/lib/espera";

/** Meia ampulheta com 40 de altura: a largura à altura h (0 no gargalo). */
const largura = (h: number) => 3 + 27 * Math.sqrt(Math.min(1, h / 34));
function forma(de: number, ate: number, cima: boolean) {
  const n = 14, e: string[] = [], d: string[] = [];
  for (let i = 0; i <= n; i++) { const h = de + ((ate - de) * i) / n, y = cima ? 60 - h : 60 + h, w = largura(h); e.push(`${(40 - w).toFixed(1)} ${y.toFixed(1)}`); d.unshift(`${(40 + w).toFixed(1)} ${y.toFixed(1)}`); }
  return `M${e.join("L")}L${d.join("L")}Z`;
}
/** A altura que deixa a parte `p` da área da meia ampulheta abaixo dela. */
function altura(p: number, H = 46) { let s = 0; const N = 200, a: number[] = []; for (let i = 0; i < N; i++) { s += largura(((i + 0.5) / N) * H); a.push(s); } const q = a.findIndex((v) => v >= p * s); return ((q < 0 ? N : q + 1) / N) * H; }

function Ampulheta({ fora, visto }: { fora: number; visto: boolean }) {
  const [p, setP] = useState(0);
  useEffect(() => {
    if (!visto) return; if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setP(fora); return; }
    let id = 0; const t0 = performance.now(), anda = (t: number) => { const k = Math.min(1, (t - t0) / 1900); setP(fora * (1 - (1 - k) ** 2)); if (k < 1) id = requestAnimationFrame(anda); };
    id = requestAnimationFrame(anda); return () => cancelAnimationFrame(id);
  }, [visto, fora]);
  const q = p / 100, cima = altura(1 - q), baixo = 46 - altura(1 - q);
  return (
    <svg viewBox="0 0 80 120" className="esp-ampulheta" aria-hidden="true">
      <path className="esp-vidro" d={`${forma(0, 46, true)}${forma(0, 46, false)}`} />
      <path className="esp-areia" d={forma(0, cima, true)} />
      {q > 0 && <><path className="esp-areia-fora" d={forma(46 - baixo, 46, false)} /><path className="esp-fio" d="M40 60V104" /></>}
      <path className="esp-tampa" d="M6 8h68v6H6zM6 106h68v6H6z" />
    </svg>
  );
}
export function Ampulhetas() {
  const ref = useRef<HTMLDivElement>(null), [visto, setVisto] = useState(false);
  useEffect(() => { const el = ref.current; if (!el) return; const o = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setVisto(true); o.disconnect(); } }, { threshold: 0.25 }); o.observe(el); return () => o.disconnect(); }, []);
  return (
    <section className="esp-areias" aria-labelledby="esp-doencas">
      <TituloSeccao id="esp-doencas" fonte="Entidade Reguladora da Saúde">Espera por tipo de cuidado<Info sobre="estas contas"><Ler>Em cada ampulheta, a areia na parte de baixo é a percentagem de pessoas com o prazo ultrapassado.</Ler>São os dados da Entidade Reguladora da Saúde a {ERS.quando}, publicadas em novembro de 2026. Incluem os hospitais públicos e os privados e sociais com acordo com o SNS. A parte fora do prazo é calculada apenas entre as pessoas com uma das prioridades da lei em vigor desde 2 de abril: na consulta de cancro eram 3 080 pessoas e na de cardiologia 4 685, porque as outras ainda estavam inscritas com a prioridade antiga. Nas cirurgias, a ERS não inclui na percentagem as pessoas que receberam um vale para cirurgia noutro hospital e não o utilizaram.</Info></TituloSeccao>
      <p className="esp-entrada">A areia na parte de baixo representa as pessoas com o prazo ultrapassado. A {ERS.quando}, <b>{num(ERS.consultas)}</b> esperavam pela primeira consulta num hospital.</p>
      <div className="esp-seis" ref={ref}>
        {(["consulta", "cirurgia"] as const).map((c) => (
          <div key={c}><h3>{c === "consulta" ? "Em espera pela primeira consulta" : "Em espera por cirurgia"}</h3><ul>
            {DOENCAS.map((d) => { const v = ERS.valores.find((o) => o.c === c && o.d === d.k)!; return <li key={d.k}><Ampulheta fora={v.fora} visto={visto} /><strong>{pct(v.fora, v.fora % 1 ? 1 : 0)}</strong><b>{d.n}</b><span>{num(v.n)} em espera</span></li>; })}
          </ul></div>
        ))}
      </div>
    </section>
  );
}
