"use client";

/** O que se faz e o que fica por fazer: em cada ano, as cirurgias programadas para cima e, na mesma escala, quem ficou à espera para baixo. */
import { useState } from "react";

import { Info, Ler } from "@/components/Info";
import { Rolo } from "@/components/Rolo";
import { TituloSeccao } from "@/components/TituloSeccao";
import { mesLongo, mesNome, num } from "@/lib/espera";
import { useLargura } from "@/lib/useLargura";

export interface AnoBalanca { a: number; m: number; feitas: number; lista: number; quando: string }
export function Balanca({ anos }: { anos: AnoBalanca[] }) {
  const [k, setK] = useState(anos.length - 1), [ref, L] = useLargura<HTMLDivElement>(1160), curto = L < 700, s = anos[k];
  const cima = curto ? 190 : 270, maiorF = Math.max(...anos.map((a) => a.feitas)), esc = cima / maiorF, baixo = Math.max(...anos.map((a) => a.lista)) * esc, faixa = curto ? 26 : 34, H = cima + faixa + baixo + 8, p = L / anos.length, w = Math.min(64, p - (curto ? 4 : 12));
  return (
    <section className="esp-balanca" aria-labelledby="esp-anos">
      <TituloSeccao id="esp-anos">Cirurgias realizadas e inscritos em lista de espera<Info sobre="as contas de cada ano"><Ler>As colunas para cima são as cirurgias programadas realizadas em cada ano nos hospitais do SNS, sem as urgentes. As colunas para baixo são as pessoas inscritas para cirurgia no fim do ano, na mesma escala. O último ano ainda não está completo e aparece a tracejado.</Ler></Info></TituloSeccao>
      <div className="esp-balanca-topo" aria-live="polite">
        <p><b><Rolo texto={num(s.feitas)} sempre /></b><span><i />cirurgias programadas {s.m < 12 ? `de janeiro a ${mesNome(s.m)} de ${s.a}` : `em ${s.a}`}</span></p>
        <p><b><Rolo texto={num(s.lista)} sempre /></b><span><i data-fora />pessoas em espera em {mesLongo(s.quando)}</span></p>
      </div>
      <div ref={ref} className="esp-balanca-caixa">
        <svg width={L} height={H} role="group" aria-label="Cirurgias programadas e inscritos em espera, por ano">
          {anos.map((a, i) => { const x = i * p + (p - w) / 2; return (
            <g key={a.a} className="esp-ano" data-sel={i === k || undefined} data-parte={a.m < 12 || undefined} role="button" tabIndex={0} aria-label={String(a.a)} onClick={() => setK(i)} onPointerEnter={(e) => { if (e.pointerType === "mouse") setK(i); }} onFocus={() => setK(i)}>
              <rect x={i * p} y={0} width={p} height={H} fill="transparent" />
              <rect className="esp-b1" x={x} y={cima - a.feitas * esc} width={w} height={a.feitas * esc} rx={Math.min(10, w / 4)} style={{ animationDelay: `${i * 45}ms` }} />
              <text x={i * p + p / 2} y={cima + faixa / 2} textAnchor="middle" dominantBaseline="central">{curto ? `’${String(a.a).slice(2)}` : a.a}</text>
              <rect className="esp-b2" x={x} y={cima + faixa} width={w} height={a.lista * esc} rx={Math.min(10, w / 4)} style={{ animationDelay: `${i * 45 + 200}ms` }} />
            </g>); })}
        </svg>
      </div>
    </section>
  );
}
