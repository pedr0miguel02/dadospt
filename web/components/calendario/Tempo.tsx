"use client";

/**
 * O tempo a passar: a hora certa (atualizada de segundo a segundo, só no navegador), a contagem
 * decrescente para um instante e um relógio de ponteiros. Um só temporizador por componente, que
 * para quando o separador fica escondido.
 */
import { useEffect, useState } from "react";

export function useAgora(passoMs = 1000): Date | null {
  const [agora, setAgora] = useState<Date | null>(null);
  useEffect(() => {
    let t = 0;
    const tique = () => {
      setAgora(new Date());
      // Acerta com a mudança de segundo, para os números não saltarem dois de uma vez
      t = window.setTimeout(tique, passoMs - (Date.now() % passoMs) + 5);
    };
    const visivel = () => {
      window.clearTimeout(t);
      if (document.visibilityState === "visible") tique();
    };
    tique();
    document.addEventListener("visibilitychange", visivel);
    return () => {
      window.clearTimeout(t);
      document.removeEventListener("visibilitychange", visivel);
    };
  }, [passoMs]);
  return agora;
}

const dois = (n: number) => String(n).padStart(2, "0");

/** Contagem decrescente: dias, horas, minutos e segundos até `alvo` (milissegundos). */
export function Contagem({ alvo, agora, classe = "" }: { alvo: number; agora: Date | null; classe?: string }) {
  const falta = agora ? Math.max(0, alvo - agora.getTime()) : null;
  const s = falta === null ? null : Math.floor(falta / 1000);
  const partes = s === null
    ? [["--", "dias"], ["--", "horas"], ["--", "min."], ["--", "seg."]]
    : [
      [String(Math.floor(s / 86400)), Math.floor(s / 86400) === 1 ? "dia" : "dias"],
      [dois(Math.floor((s % 86400) / 3600)), "horas"],
      [dois(Math.floor((s % 3600) / 60)), "min."],
      [dois(s % 60), "seg."],
    ];
  const texto = s === null ? "" : `Faltam ${partes[0][0]} ${partes[0][1]}, ${Number(partes[1][0])} horas, ${Number(partes[2][0])} minutos e ${Number(partes[3][0])} segundos.`;
  return (
    <div className={`cal-contagem ${classe}`.trim()}>
      <p className="sr-only">{texto}</p>
      <div className="cal-contagem-partes" aria-hidden="true">
        {partes.map(([n, r], k) => (
          <span key={r} className="cal-contagem-parte" data-segundos={k === 3 || undefined}>
            <span className="cal-contagem-num">{n}</span>
            <span className="cal-contagem-rotulo">{r}</span>
          </span>
        ))}
      </div>
    </div>
  );
}

/** Horas, minutos e segundos de agora num fuso horário. */
export function horaNoFuso(zona: string, agora: Date): { h: number; m: number; s: number; texto: string } {
  const p = new Intl.DateTimeFormat("en-GB", { timeZone: zona, hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" }).formatToParts(agora);
  const v = (t: string) => Number(p.find((x) => x.type === t)?.value ?? 0);
  const h = v("hour"), m = v("minute"), s = v("second");
  return { h, m, s, texto: `${dois(h)}:${dois(m)}` };
}

/** Relógio de ponteiros (decorativo: a hora vai também escrita ao lado). */
export function Relogio({ h, m, s }: { h: number; m: number; s: number }) {
  const ah = ((h % 12) + m / 60) * 30;
  const am = (m + s / 60) * 6;
  const as = s * 6;
  return (
    <svg className="cal-relogio" viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r="46" className="cal-relogio-mostrador" />
      {Array.from({ length: 12 }, (_, k) => (
        <line key={k} x1="50" y1={k % 3 === 0 ? 9 : 11} x2="50" y2="15" className={k % 3 === 0 ? "cal-relogio-marca-forte" : "cal-relogio-marca"} transform={`rotate(${k * 30} 50 50)`} />
      ))}
      <line x1="50" y1="50" x2="50" y2="28" className="cal-relogio-horas" transform={`rotate(${ah} 50 50)`} />
      <line x1="50" y1="54" x2="50" y2="18" className="cal-relogio-minutos" transform={`rotate(${am} 50 50)`} />
      <line x1="50" y1="58" x2="50" y2="14" className="cal-relogio-segundos" transform={`rotate(${as} 50 50)`} />
      <circle cx="50" cy="50" r="2.6" className="cal-relogio-centro" />
    </svg>
  );
}
