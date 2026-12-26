"use client";

/**
 * Portugal em todos os indicadores europeus que têm um lado melhor: cada ponto é um indicador, à direita quando Portugal está entre os
 * melhores e à esquerda quando está entre os piores. Um botão leva os pontos ao lugar onde estavam há dez anos.
 */
import { useMemo, useState } from "react";

import { IconeTema } from "@/components/IconeTema";
import { Seletor } from "@/components/Seletor";
import { enxame } from "@/lib/desenho";
import type { PontoRetrato } from "@/lib/retratoEuropaTipos";
import { TEMAS } from "@/lib/temas";

import "@/components/graficos/graficos.css";

const L = 1000, R = 11;
const DA_EUROPA = TEMAS.map((t) => ({ id: t.id, nome: t.id === "europa" ? "Nível de vida e preços" : t.nome, icone: t.id }));
export function Retrato({ pontos, temas = DA_EUROPA, mundo = false }: {
  pontos: PontoRetrato[]; temas?: { id: string; nome: string; icone: string }[];
  /** Os indicadores do mundo abrem-se pelo endereço (/mundo?indicador=…); os da Europa, na própria página. */
  mundo?: boolean;
}) {
  const comAntes = pontos.some((p) => p.antes);
  const [antes, setAntes] = useState(false);
  const [ativo, setAtivo] = useState<PontoRetrato | null>(null);
  const x = (l: { lugar: number; de: number }) => 24 + (1 - (l.lugar - 1) / (l.de - 1)) * (L - 48);
  const linhas = useMemo(() => temas.map((t) => ({ t, ps: pontos.filter((p) => p.tema === t.id) })).filter((l) => l.ps.length).map((l) => {
    const y1 = enxame(l.ps.map((p) => ({ x: x(p), r: R })), 1.5);
    const y0 = enxame(l.ps.map((p) => ({ x: x(p.antes ?? p), r: R })), 1.5);
    const alto = Math.max(...y1.map(Math.abs), ...y0.map(Math.abs)) + R + 7;
    return { ...l, y1, y0, alto };
  }), [pontos, temas]);
  const cor = (l: { lugar: number; de: number }) => { const q = (l.lugar - 1) / (l.de - 1); return q <= 0.25 ? "bom" : q >= 0.75 ? "mau" : "meio"; };
  const a = ativo;
  return (
    <div className="ret">
      <div className="ret-topo">
        {comAntes && <div data-sem-imagem=""><Seletor legenda="Ver" valor={antes ? "antes" : "agora"} opcoes={[{ valor: "agora", rotulo: "Hoje" }, { valor: "antes", rotulo: "Há dez anos" }]} onMudar={(v) => setAntes(v === "antes")} /></div>}
        <p className="ret-leitura" aria-live="polite">{a ? <><b>{a.nome}</b>: {a.lugar}.º lugar em {a.de}{a.antes && a.antes.lugar !== a.lugar && <>, era o {a.antes.lugar}.º em {a.antes.de} há dez anos</>}{a.antes && a.antes.lugar === a.lugar && <>, a mesma posição de há dez anos</>}</> : "Passe o rato ou toque num ponto para ver o indicador."}</p>
      </div>
      <div className="ret-eixo" aria-hidden="true"><span>Entre os piores</span><span>Posição intermédia</span><span>Entre os melhores</span></div>
      <ul>
        {linhas.map((l) => (
          <li key={l.t.id}>
            <p><IconeTema tema={l.t.icone} tamanho={18} />{l.t.nome}</p>
            <svg viewBox={`0 ${-l.alto} ${L} ${2 * l.alto}`} role="group" aria-label={l.t.nome}>
              <line x1={0} x2={L} y1={0} y2={0} className="ret-linha" /><line x1={L / 2} x2={L / 2} y1={-l.alto} y2={l.alto} className="ret-meio" />
              {l.ps.map((p, i) => {
                const onde = antes ? p.antes : p;
                return (
                  <a key={p.slug} href={mundo ? `/mundo?indicador=${encodeURIComponent(p.slug)}` : `#${p.slug}`} className={`ret-ponto ${onde ? cor(onde) : "sem"}${a?.slug === p.slug ? " ativo" : ""}`} style={{ transform: `translate(${x(onde ?? p).toFixed(1)}px, ${(antes ? l.y0 : l.y1)[i].toFixed(1)}px)` }} aria-label={`${p.nome}: ${onde ? `${onde.lugar}.º lugar em ${onde.de}` : "sem valor há dez anos"}`}
                    onPointerEnter={() => setAtivo(p)} onFocus={() => setAtivo(p)} onClick={(e) => { if (mundo) return; e.preventDefault(); window.dispatchEvent(new CustomEvent("europa-indicador", { detail: p.slug })); }}>
                    <circle r={R} />
                  </a>
                );
              })}
            </svg>
          </li>
        ))}
      </ul>
    </div>
  );
}
