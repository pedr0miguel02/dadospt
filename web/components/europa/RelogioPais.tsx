"use client";

/**
 * A hora na capital, agora (o relógio do navegador com o fuso da capital): em números e num mostrador, com o
 * nome do fuso e a diferença para Lisboa. Em Portugal, a hora dos Açores ao lado.
 */
import { useEffect, useState } from "react";

function desvio(fuso: string, d: Date): number {
  // Minutos de diferença para UTC, a partir da hora local escrita nesse fuso
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: fuso, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(d).map((x) => [x.type, x.value]));
  const local = Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day), Number(p.hour), Number(p.minute));
  return Math.round((local - Math.floor(d.getTime() / 60000) * 60000) / 60000);
}

const hhmm = (fuso: string, d: Date) => new Intl.DateTimeFormat("pt-PT", { timeZone: fuso, hour: "2-digit", minute: "2-digit" }).format(d);

function Mostrador({ fuso, agora }: { fuso: string; agora: Date | null }) {
  const [h, m] = agora ? hhmm(fuso, agora).split(":").map(Number) : [10, 10];
  const am = (m / 60) * 360;
  const ah = ((h % 12) / 12) * 360 + (m / 60) * 30;
  return (
    <svg className="cur-mostrador" viewBox="-50 -50 100 100" aria-hidden="true">
      <circle className="cur-mostrador-face" r="46" />
      {Array.from({ length: 12 }, (_, k) => (
        <line key={k} className={k % 3 === 0 ? "cur-mostrador-hora" : "cur-mostrador-marca"} x1="0" y1={k % 3 === 0 ? -37 : -39} x2="0" y2="-43" transform={`rotate(${k * 30})`} />
      ))}
      <line className="cur-ponteiro-h" x1="0" y1="5" x2="0" y2="-22" style={{ transform: `rotate(${ah}deg)` }} />
      <line className="cur-ponteiro-m" x1="0" y1="7" x2="0" y2="-34" style={{ transform: `rotate(${am}deg)` }} />
      <circle className="cur-mostrador-centro" r="3" />
    </svg>
  );
}

export function RelogioPais({ fuso, capital, nomeFuso, acores = false }: { fuso: string; capital: string; nomeFuso: string; acores?: boolean }) {
  const [agora, setAgora] = useState<Date | null>(null);
  useEffect(() => {
    setAgora(new Date());
    const t = setInterval(() => setAgora(new Date()), 15000);
    return () => clearInterval(t);
  }, []);
  const hora = agora ? hhmm(fuso, agora) : "--:--";
  const dia = agora ? new Intl.DateTimeFormat("pt-PT", { timeZone: fuso, weekday: "long", day: "numeric", month: "long" }).format(agora) : "";
  const dif = agora ? (desvio(fuso, agora) - desvio("Europe/Lisbon", agora)) / 60 : 0;
  const utc = agora ? desvio(fuso, agora) / 60 : null;
  const texto = acores
    ? agora ? `Nos Açores, menos uma hora: ${hhmm("Atlantic/Azores", agora)}. Na Madeira, a mesma do continente.` : " "
    : agora ? (dif === 0 ? "A mesma hora de Lisboa." : `${dif > 0 ? "Mais" : "Menos"} ${Math.abs(dif)} ${Math.abs(dif) === 1 ? "hora" : "horas"} do que em Lisboa.`) : " ";
  return (
    <div className="cur-relogio">
      <div className="cur-relogio-topo">
        <p className="cur-relogio-hora">{hora}</p>
        <Mostrador fuso={fuso} agora={agora} />
      </div>
      <p className="cur-relogio-onde">em {capital}{dia ? `, ${dia}` : ""}</p>
      <p className="cur-nota">{texto}</p>
      <p className="cur-nota cur-fuso">{nomeFuso}{utc !== null ? ` (UTC${utc >= 0 ? "+" : "−"}${Math.abs(utc)} agora)` : ""}</p>
    </div>
  );
}
