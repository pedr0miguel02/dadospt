"use client";

/** Onde a frota portuguesa pesca: o globo visto de cima do Atlântico, com um arco para cada zona. */
import { useState } from "react";

import { Correr } from "@/components/graficos/Correr";
import { Info, Ler } from "@/components/Info";
import { TituloSeccao } from "@/components/TituloSeccao";
import { noGlobo, num, toneladas, type Zona } from "@/lib/mar";

const LISBOA = noGlobo(-9.2, 38.7);
export function Zonas({ zonas, anos, globo }: { zonas: Zona[]; anos: number[]; globo: string }) {
  const [k, setK] = useState(anos.length - 1), [sel, setSel] = useState<string | null>(null), max = Math.max(...zonas.flatMap((z) => z.t)), tot = zonas.reduce((s, z) => s + z.t[k], 0), casa = zonas.filter((z) => ["continente", "acores"].includes(z.k)).reduce((s, z) => s + z.t[k], 0);
  const l = [...zonas].sort((a, b) => b.t[k] - a.t[k]);
  return (
    <section className="oce-zonas" data-fundo="marinho" aria-labelledby="oce-zonas">
      <div className="oce-zonas-texto">
        <h2 id="oce-zonas">Zonas de pesca da frota portuguesa<Info rotulo="Como se lê este gráfico"><Ler>Cada círculo no globo é uma zona de pesca e o tamanho é proporcional às toneladas capturadas por barcos portugueses. Arraste o globo para o rodar.</Ler></Info></h2>
        <p>Em {anos[k]}, os barcos portugueses capturaram {toneladas(tot)} no Atlântico e no Índico. <b>{num((casa / tot) * 100)} %</b> teve origem na costa do continente e dos Açores.<Info sobre="as zonas de pesca">Capturas dos barcos com bandeira portuguesa por zona de pesca, segundo o Eurostat, independentemente do porto de descarga. Desde {anos[anos.length - 1] + 1}, os dados de algumas zonas são confidenciais, por terem poucos barcos, e por isso o mapa termina em {anos[anos.length - 1]}. A zona da Madeira faz parte da África ocidental nas estatísticas internacionais. A posição de cada círculo é aproximada: cada zona é muito maior.</Info></p>
        <ol className="oce-zonas-lista">{l.map((z) => <li key={z.k}><button type="button" aria-pressed={sel === z.k} onClick={() => setSel(sel === z.k ? null : z.k)}><span>{z.nome}</span><i><u style={{ width: `${(z.t[k] / max) * 100}%` }} /></i><b>{z.t[k] ? toneladas(z.t[k]) : "0 t"}</b></button></li>)}</ol>
        <Correr anos={anos} k={k} setK={setK} />
      </div>
      <svg viewBox="-206 -206 412 412" className="oce-globo" role="img" aria-label="Globo com as zonas onde a frota portuguesa pesca">
        <defs><radialGradient id="oce-esfera" cx="0.36" cy="0.3" r="0.8"><stop offset="0" stopColor="#3b83f5" /><stop offset="0.6" stopColor="#1a4fbe" /><stop offset="1" stopColor="#102f80" /></radialGradient></defs>
        <circle r="200" fill="url(#oce-esfera)" /><path d={globo} className="oce-continentes" />
        {zonas.map((z) => { const [x, y] = noGlobo(z.lon, z.lat), d = Math.hypot(x - LISBOA[0], y - LISBOA[1]), mx = (x + LISBOA[0]) / 2, my = (y + LISBOA[1]) / 2, r = Math.hypot(mx, my) || 1, f = 1 + (d * 0.42) / r, v = z.t[k], cx = (d < 70 ? mx - 12 : mx * f).toFixed(1), cy = (d < 70 ? my - 14 : my * f).toFixed(1); return (
          <g key={z.k} className="oce-zona" data-apagada={sel && sel !== z.k ? "" : undefined} data-nada={v ? undefined : ""} onClick={() => setSel(sel === z.k ? null : z.k)} data-dica={`${z.nome}\n${v ? toneladas(v) : "Sem capturas"} em ${anos[k]}`}>
            {z.k !== "continente" && <><path d={`M${LISBOA[0]} ${LISBOA[1]}Q${cx} ${cy} ${x} ${y}`} className="oce-arco" style={{ strokeWidth: (0.6 + Math.sqrt(v / max) * 9).toFixed(2) }} /><path d={`M${LISBOA[0]} ${LISBOA[1]}Q${cx} ${cy} ${x} ${y}`} className="oce-corrente" /></>}
            <circle cx={x} cy={y} r={(v ? 2.5 + Math.sqrt(v / max) * 26 : 2.5).toFixed(1)} />
          </g>); })}
        <circle cx={LISBOA[0]} cy={LISBOA[1]} r="2.6" className="oce-lisboa" />
      </svg>
    </section>
  );
}
