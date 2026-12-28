"use client";

/**
 * O efeito previsto do frio e do calor extremos na mortalidade: o frio pende da linha como gelo e o calor sobe dela, dia a dia, nos últimos
 * doze meses ou num período de outubro a setembro. Por baixo, na mesma escala de tempo, os óbitos registados.
 */
import { useMemo, useState } from "react";

import { Info, Ler } from "@/components/Info";
import { Seletor } from "@/components/Seletor";
import { TituloSeccao } from "@/components/TituloSeccao";
import { dataDoNumero, type Diaria, mediaDaSemana, MESES, numeroDoDia, porExtenso } from "@/lib/obitosTipos";
import { useLargura } from "@/lib/useLargura";
import { useVisto } from "@/lib/useVisto";

/** Os limiares do INSA para a mortalidade por todas as causas (relatório da época de inverno 2021/22): efeito provável e muito provável. */
const LIMIARES = { lisboa: [0.82, 1.49], porto: [1, 1.56] };
const ind = (v: number) => v.toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: 2, maximumFractionDigits: 2 }), n0 = (v: number) => Math.round(v).toLocaleString("pt-PT", { useGrouping: "always" });
const em = (d: Diaria, n: number) => d.valores[n - numeroDoDia(d.desde)] ?? null;

export function FrioCalor({ frio, calor, obitos, hoje }: { frio: Record<"lisboa" | "porto", Diaria>; calor: Diaria; obitos: Diaria; hoje: string }) {
  const agora = numeroDoDia(hoje), epocaAtual = +hoje.slice(5, 7) >= 10 ? +hoje.slice(0, 4) : +hoje.slice(0, 4) - 1, epocas = Array.from({ length: epocaAtual - 2018 }, (_, i) => 2019 + i).reverse();
  const [cidade, setCidade] = useState<"lisboa" | "porto">("lisboa"), [ep, setEp] = useState(0), [sel, setSel] = useState(agora), [caixa, L] = useLargura<HTMLDivElement>(1160), [aqui, visto] = useVisto<HTMLDivElement>(0.3);
  // 0 = os últimos doze meses, até ao último dia previsto; os outros são períodos de outubro a setembro
  const fim = numeroDoDia(frio.lisboa.desde) + frio.lisboa.valores.length, fimCalor = numeroDoDia(calor.desde) + calor.valores.length, prim = dataDoNumero(agora).slice(0, 7), a0 = +prim.slice(0, 4), m0 = +prim.slice(5);
  const n0dia = ep ? numeroDoDia(`${ep}-10-01`) : numeroDoDia(`${m0 === 12 ? a0 : a0 - 1}-${String(m0 === 12 ? 1 : m0 + 1).padStart(2, "0")}-01`), total = (ep ? numeroDoDia(`${ep + 1}-10-01`) : Math.max(fim, fimCalor, agora + 1)) - n0dia, junta = L < 560 ? 3 : L < 900 ? 2 : 1, media = useMemo(() => mediaDaSemana(obitos.valores), [obitos]), o0 = numeroDoDia(obitos.desde);
  const limiar = LIMIARES[cidade], un = L < 560 ? 66 : 84, eixo = 16 + un * 1.7, AO = 118, W = L - 48, x = (i: number) => (i / total) * W, alt = (v: number) => Math.min(v, 1.7) * un;
  const grupos = useMemo(() => Array.from({ length: Math.ceil(total / junta) }, (_, g) => {
    const dias = Array.from({ length: junta }, (_, k) => n0dia + g * junta + k).filter((d) => d < n0dia + total), mais = (d: Diaria) => dias.reduce<number | null>((m, k) => { const v = em(d, k); return v === null ? m : Math.max(m ?? 0, v); }, null);
    return { i: g * junta, dias, frio: mais(frio[cidade]), calor: mais(calor) };
  }), [total, junta, n0dia, frio, calor, cidade]);
  const fundo = grupos.reduce((m, g) => Math.max(m, g.frio ?? 0), 0), A = eixo + un * Math.max(1.12, fundo) + 34;
  const s = Math.min(n0dia + total - 1, Math.max(n0dia, sel)), f = em(frio[cidade], s), q = em(calor, s), ob = media[s - o0] ?? null, largo = x(junta) * 0.94;
  const yo = (v: number) => 10 + (1 - (Math.min(760, v) - 200) / 560) * (AO - 34);
  const linha = useMemo(() => { let d = "", solto = true; for (let i = 0; i < total; i++) { const v = media[n0dia + i - o0]; if (v === null || v === undefined) { solto = true; continue; } d += `${solto ? "M" : "L"}${x(i).toFixed(1)} ${yo(v).toFixed(1)}`; solto = false; } return d; }, [media, n0dia, total, o0, W]); // eslint-disable-line react-hooks/exhaustive-deps
  const mover = (e: React.PointerEvent<SVGSVGElement>) => { const b = e.currentTarget.getBoundingClientRect(); setSel(n0dia + Math.min(total - 1, Math.max(0, Math.floor((((e.clientX - b.left) / b.width) * L) / W * total)))); };
  const meses = Array.from({ length: total }, (_, i) => i).filter((i) => dataDoNumero(n0dia + i).endsWith("-01")).map((i) => ({ n: MESES[+dataDoNumero(n0dia + i).slice(5, 7) - 1].slice(0, 3), i })).filter((m) => total - m.i > 12);
  return (
    <section className="mrt-seccao" aria-labelledby="mrt-extremos">
      <TituloSeccao id="mrt-extremos" fonte="SNS, Portal da Transparência (índices FRIESA e ÍCARO, INSA; certificados de óbito, DGS)">
        Efeito previsto do frio e do calor na mortalidade
        <Info sobre="estes índices"><Ler>As barras para baixo são o frio e as barras para cima são o calor. Quanto maior a barra, maior o risco que o modelo associa à temperatura desse dia. Sem barra, o modelo não prevê efeito. A linha em baixo mostra os óbitos registados no mesmo período, em média de sete dias.</Ler>O Instituto Nacional de Saúde Doutor Ricardo Jorge (INSA) calcula os dois índices: o FRIESA, para o frio, nos distritos de Lisboa e do Porto, de novembro a março; o ÍCARO, para o calor, em Portugal continental, de maio a setembro. Cada índice compara os óbitos previstos pelo modelo com os esperados sem temperaturas extremas: 0 significa nenhum efeito e 0,50 significa mais 50&nbsp;% de óbitos previstos. É uma previsão estatística e não uma contagem. Segundo o INSA, o efeito do frio é provável a partir de 0,82 em Lisboa e de 1,00 no Porto, e muito provável a partir de 1,49 e de 1,56. As barras mais claras são dias futuros, calculados com a previsão do tempo. Os óbitos registados incluem todas as causas, como a COVID‑19 em 2020 e 2021.</Info>
      </TituloSeccao>
      <div className="mrt-escolhas"><Seletor legenda="Frio em" valor={cidade} onMudar={(v) => setCidade(v as "lisboa" | "porto")} opcoes={[{ valor: "lisboa", rotulo: "Lisboa" }, { valor: "porto", rotulo: "Porto" }]} /><Seletor legenda="Período" valor={String(ep)} onMudar={(v) => { setEp(+v); setSel(+v === 0 || +v === epocaAtual ? agora : numeroDoDia(`${+v + 1}-01-15`)); }} opcoes={[{ valor: "0", rotulo: "Últimos 12 meses" }, ...epocas.map((a) => ({ valor: String(a), rotulo: `${a}/${String(a + 1).slice(2)}` }))]} /></div>
      <p className="mrt-dia" aria-live="polite">{porExtenso(dataDoNumero(s)).replace(/^./, (c) => c.toUpperCase())}{s > agora ? " (previsão)" : ""}: {f !== null ? <>o índice do frio no distrito {cidade === "lisboa" ? "de Lisboa" : "do Porto"} {s < agora ? "foi" : "é"} <b>{ind(f)}</b>, um efeito {f >= limiar[1] ? "muito provável" : f >= limiar[0] ? "provável" : "pouco provável"} na mortalidade</> : q !== null ? <>o índice do calor em Portugal continental {s < agora ? "foi" : "é"} <b>{ind(q)}</b></> : <>sem índice publicado</>}{ob !== null ? <>; registaram‑se em média {n0(ob)} óbitos por dia nessa semana.</> : "."}</p>
      <div ref={aqui}><div ref={caixa} className="mrt-extremos" data-visto={visto ? "" : undefined}>
        <svg viewBox={`0 0 ${L} ${A + AO}`} width={L} height={A + AO} role="img" aria-label={`Índices do frio e do calor, de ${porExtenso(dataDoNumero(n0dia))} a ${porExtenso(dataDoNumero(n0dia + total - 1))}`} onPointerDown={mover} onPointerMove={(e) => { if (e.pointerType === "mouse" || e.buttons) mover(e); }}>
          <defs><linearGradient id="mrt-gelo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="var(--mrt-gelo-1)" /><stop offset="1" stopColor="var(--mrt-gelo-2)" /></linearGradient><linearGradient id="mrt-brasa" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stopColor="var(--mrt-brasa-1)" /><stop offset="1" stopColor="var(--mrt-brasa-2)" /></linearGradient></defs>
          {meses.map((m) => <g key={m.i}><line x1={x(m.i)} x2={x(m.i)} y1={14} y2={A + AO - 24} className="mrt-grelha" /><text x={x(m.i) + 5} y={A + AO - 6} className="mrt-eixo">{L < 560 ? m.n.slice(0, 1) : m.n}</text></g>)}
          {grupos.map((g) => { const cx = x(g.i) + x(junta) / 2, prev = g.dias[0] > agora || undefined; return <g key={g.i} data-prev={prev} style={{ "--i": g.i } as React.CSSProperties}>
            {g.frio !== null && g.frio > 0.004 && <path className="mrt-gelo" d={`M${(cx - largo / 2).toFixed(2)} ${eixo}h${largo.toFixed(2)}L${(cx + largo * 0.12).toFixed(2)} ${(eixo + alt(g.frio)).toFixed(1)}h${(-largo * 0.24).toFixed(2)}Z`} />}
            {g.calor !== null && g.calor > 0.004 && <path className="mrt-brasa" d={`M${(cx - largo / 2).toFixed(2)} ${eixo}h${largo.toFixed(2)}L${(cx + largo * 0.12).toFixed(2)} ${(eixo - alt(g.calor)).toFixed(1)}h${(-largo * 0.24).toFixed(2)}Z`} />}
          </g>; })}
          {[1.5, 1, 0.5, -0.5, -1].map((v) => { const y = eixo - Math.sign(v) * alt(Math.abs(v)); return <g key={v}><line x1={0} x2={W} y1={y} y2={y} className="mrt-grelha" /><text x={L} y={y} dominantBaseline="middle" textAnchor="end" className="mrt-eixo">{Math.abs(v).toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: 1 })}</text></g>; })}
          <line x1={0} x2={W} y1={eixo + limiar[0] * un} y2={eixo + limiar[0] * un} className="mrt-limiar" /><text x={W / 2} y={eixo + limiar[0] * un + 17} textAnchor="middle" className="mrt-lado">Efeito provável do frio a partir de {limiar[0].toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: 2 })}</text>
          <line x1={0} x2={W} y1={eixo} y2={eixo} className="mrt-zero" />
          <text x={2} y={eixo - 10} className="mrt-lado">Calor</text><text x={2} y={eixo + 20} className="mrt-lado">Frio</text>
          <g transform={`translate(0 ${A})`}><text x={2} y={2} className="mrt-lado">Óbitos por dia</text><path d={linha} className="mrt-atual" />{[300, 500].map((v) => <g key={v}><line x1={0} x2={W} y1={yo(v)} y2={yo(v)} className="mrt-grelha" /><text x={L} y={yo(v)} dominantBaseline="middle" textAnchor="end" className="mrt-eixo">{v}</text></g>)}{ob !== null && <circle cx={x(s - n0dia)} cy={yo(ob)} r={5.5} className="mrt-ponto" />}</g>
          <line x1={x(s - n0dia + 0.5)} x2={x(s - n0dia + 0.5)} y1={10} y2={A + AO - 24} className="mrt-guia" />
        </svg>
      </div></div>
    </section>
  );
}
