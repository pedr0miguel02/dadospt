"use client";

/**
 * A maquete de um edifício a três dimensões (lib/maquete.ts): cresce do chão quando chega, dá uma volta devagar e roda com o dedo, com
 * balanço ao largar. Só se desenha quando está à vista e algo muda. Sem WebGL 2, ou enquanto não carrega, fica o recorte do edifício.
 */
import { useEffect, useRef, useState } from "react";

import { edificio, type IdEdificio } from "@/lib/edificios";
import type { Sede } from "@/lib/organizacoesTipos";
import { criarDesenhador, type DadosMaquete, type Desenhador } from "@/lib/maquete";
import dados from "@/lib/maquetes.json";

const MAQUETES = dados as unknown as Record<string, DadosMaquete>;
/** Uma volta inteira, sozinha, em segundos. */
const VOLTA = 48;

export function Maquete({ id }: { id: IdEdificio }) { return <MaqueteDe alvo={edificio(id)} />; }

export function MaqueteDe({ alvo: e }: { alvo: Sede }) {
  const caixa = useRef<HTMLDivElement>(null), tela = useRef<HTMLCanvasElement>(null), trocar = useRef<(id: string) => void>(() => {}), [pronta, setPronta] = useState<string | null>(null), [semGL, setSemGL] = useState(false), [tocou, setTocou] = useState(false), id = e.id, inicial = useRef(id), todos = useRef(new Map<string, Sede>());
  todos.current.set(id, e);
  useEffect(() => {
    const cx = caixa.current, c = tela.current; if (!cx || !c) return;
    const quieto = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let d: Desenhador | null = null, morto = false, quadro = 0, visivel = false, sujo = true, atual: string | null = null, pedido = inicial.current, sobe = 0, desce = false, az = 0, vel = 0, volta = 0, antes = 0, arrasto: { x: number; t: number } | null = null;
    const medir = () => { const r = Math.min(2, window.devicePixelRatio || 1); d?.medir(cx.clientWidth * r, cx.clientHeight * r); sujo = true; acordar(); };
    const vistaDe = (id: string) => todos.current.get(id)!.vista;
    const mostrar = (id: string) => { atual = id; desce = false; sobe = quieto ? 1 : 0.02; const v = vistaDe(id); az = v.az - (quieto ? 0 : 50); vel = 0; volta = quieto ? 0 : 360; sujo = true; setPronta(id); acordar(); };
    const passo = (agora: number) => {
      quadro = 0; if (!visivel || !d || !atual) { antes = 0; return; }
      const dt = antes ? Math.min(0.05, (agora - antes) / 1000) : 0.016; antes = agora; let mexe = false;
      if (desce) { sobe = Math.max(0.02, sobe - dt * 3.6); mexe = true; if (sobe <= 0.02) { desce = false; d.desenhar(atual, { az, el: vistaDe(atual).el, perto: vistaDe(atual).perto }, { sobe, solAz: vistaDe(atual).sol }); atual = null; carregar(); return; } }
      else if (sobe < 1) { sobe = Math.min(1, sobe + (1.004 - sobe) * dt * 3.4); if (sobe > 0.997) sobe = 1; mexe = true; }
      if (!arrasto && Math.abs(vel) > 0.6) { az += vel * dt; vel *= Math.pow(0.05, dt); mexe = true; }
      else if (!arrasto && volta > 0) { const a = Math.min(volta, (360 / VOLTA) * dt * (1 + 5 * (1 - sobe)) * Math.min(1, volta / 20 + 0.08)); az += a; volta -= a; mexe = true; }
      if (mexe || sujo) { sujo = false; const v = vistaDe(atual); d.desenhar(atual, { az, el: v.el, perto: v.perto }, { sobe, solAz: v.sol }); cx.setAttribute("aria-valuenow", String(Math.round(((az % 360) + 360) % 360))); }
      if (mexe) quadro = requestAnimationFrame(passo); else antes = 0;
    };
    const acordar = () => { if (visivel && !quadro) quadro = requestAnimationFrame(passo); };
    const carregar = () => { const id = pedido; if (!d) return; d.carregar(id, MAQUETES[id]).then(() => { if (!morto && id === pedido) mostrar(id); }, () => { if (!morto) setSemGL(true); }); };
    trocar.current = (id) => { if (id === pedido && (atual === id || !atual)) return; pedido = id; if (!d) return; d.carregar(id, MAQUETES[id]).catch(() => {}); if (atual && !quieto) { desce = true; acordar(); } else carregar(); };
    const io = new IntersectionObserver(([x]) => { visivel = x.isIntersecting; if (visivel && !d && !morto) { d = criarDesenhador(c); if (!d) { setSemGL(true); io.disconnect(); return; } medir(); carregar(); } sujo = true; acordar(); }, { threshold: 0.05 }); io.observe(cx);
    const ro = new ResizeObserver(medir); ro.observe(cx);
    const GRAUS = 0.42;
    const baixo = (x: PointerEvent) => { if (x.button) return; arrasto = { x: x.clientX, t: x.timeStamp }; vel = 0; volta = 0; cx.setPointerCapture(x.pointerId); setTocou(true); };
    const move = (x: PointerEvent) => { if (!arrasto) return; const dx = x.clientX - arrasto.x, dt = Math.max(8, x.timeStamp - arrasto.t); az -= dx * GRAUS; vel = vel * 0.6 + ((-dx * GRAUS) / dt) * 1000 * 0.4; arrasto = { x: x.clientX, t: x.timeStamp }; sujo = true; acordar(); };
    const larga = (x: PointerEvent) => { if (!arrasto) return; if (x.timeStamp - arrasto.t > 90 || quieto) vel = 0; vel = Math.max(-420, Math.min(420, vel)); arrasto = null; acordar(); };
    const tecla = (x: KeyboardEvent) => { const k = x.key === "ArrowRight" ? 1 : x.key === "ArrowLeft" ? -1 : 0; if (!k) return; x.preventDefault(); volta = 0; if (quieto) az += 15 * k; else vel = 80 * k; sujo = true; setTocou(true); acordar(); };
    cx.addEventListener("pointerdown", baixo); cx.addEventListener("pointermove", move); cx.addEventListener("pointerup", larga); cx.addEventListener("pointercancel", larga); cx.addEventListener("keydown", tecla);
    return () => { morto = true; cancelAnimationFrame(quadro); io.disconnect(); ro.disconnect(); cx.removeEventListener("pointerdown", baixo); cx.removeEventListener("pointermove", move); cx.removeEventListener("pointerup", larga); cx.removeEventListener("pointercancel", larga); cx.removeEventListener("keydown", tecla); d?.largar(); };
  }, []);
  useEffect(() => { trocar.current(id); }, [id]);
  return (
    <div className="edf-maquete" ref={caixa} role="slider" tabIndex={0} aria-label={`Rodar a maquete: ${e.nome}`} aria-valuemin={0} aria-valuemax={359} aria-valuenow={0} data-sem-movimento="" data-pronta={pronta ? "" : undefined}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {(!pronta || semGL) && <img src={`/maquetes/${id}-recorte.webp`} width={e.recorte[0]} height={e.recorte[1]} alt="" />}
      <canvas ref={tela} hidden={semGL} />
      {!semGL && <span className="edf-gira" data-tocou={tocou || undefined} data-sem-imagem="" aria-hidden="true"><svg viewBox="0 0 48 24"><path d="M4 12c0 5 9 8 20 8s20-3 20-8-9-8-20-8M30 0l-7 4 6 6" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></svg>Arraste para rodar</span>}
    </div>
  );
}
