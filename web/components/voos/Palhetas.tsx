"use client";

/** Uma linha de painel de palhetas: cada letra vira as folhas do alfabeto até chegar à certa, como nos painéis antigos dos aeroportos. */
import { useEffect, useRef } from "react";

const FOLHAS = " ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789+−%,-";
const semAcento = (c: string) => c.normalize("NFD")[0];

interface Props { texto: string; n: number; atraso?: number; direita?: boolean; classe?: string }
/** Quando muda o número de palhetas (outra largura de ecrã), a linha faz‑se de novo. */
export const Palhetas = (p: Props) => <Linha key={p.n} {...p} />;

function Linha({ texto, n, atraso = 0, direita = false, classe = "" }: Props) {
  const caixa = useRef<HTMLSpanElement>(null), alvo = (direita ? texto.slice(0, n).padStart(n) : texto.slice(0, n).padEnd(n)), primeiro = useRef(alvo);
  useEffect(() => {
    const cels = [...caixa.current!.children] as HTMLElement[]; if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { cels.forEach((c, i) => { c.textContent = alvo[i]; }); return; }
    // Cada palheta dá no máximo doze voltas: chega para se ver virar e não demora
    const fila = cels.map((c, i) => { const de = c.textContent ?? " ", ate = alvo[i]; if (de === ate) return []; const b = Math.max(0, FOLHAS.indexOf(semAcento(ate))), passos = 4 + ((i * 7 + b) % 8); return [...Array.from({ length: passos }, (_, k) => FOLHAS[(b - passos + k + FOLHAS.length * 2) % FOLHAS.length]), ate]; });
    let passo = -Math.round(atraso / 45); const t = setInterval(() => { let vivas = false; if (passo >= 0) cels.forEach((c, i) => { const k = passo - (i >> 1); if (k < 0) { if (fila[i].length) vivas = true; return; } if (k < fila[i].length) { c.textContent = fila[i][k]; c.toggleAttribute("data-vira", k % 2 === 0); vivas = true; } }); else vivas = true; passo++; if (!vivas) clearInterval(t); }, 45);
    return () => { clearInterval(t); cels.forEach((c, i) => { if (c.textContent !== alvo[i] && fila[i].length) c.textContent = alvo[i]; }); };
  }, [alvo, atraso]);
  return <span className={`vo-palhetas ${classe}`} ref={caixa} aria-hidden="true">{[...primeiro.current].map((c, i) => <i key={i} suppressHydrationWarning>{c}</i>)}</span>;
}
