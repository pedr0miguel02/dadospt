"use client";

/** De cada cem concursos, quantos tiveram um, dois, três… concorrentes: cem quadrados para o ano escolhido e a evolução ao lado. */
import { useState } from "react";

import { AreasEmpilhadas, type Camada } from "@/components/graficos/AreasEmpilhadas";
import { cemPartes } from "@/lib/desenho";
import { percentagem } from "@/lib/euros";

export interface AnoConcursos { ano: number; valores: number[]; concursos: number }
const n = (x: number) => x.toLocaleString("pt-PT", { useGrouping: "always" });
const FAIXAS: { nome: string; de: number; ate: number; cor: number }[] = [
  { nome: "Um só concorrente", de: 1, ate: 1, cor: 3 }, { nome: "Dois", de: 2, ate: 2, cor: 5 }, { nome: "Três", de: 3, ate: 3, cor: 4 },
  { nome: "Quatro ou cinco", de: 4, ate: 5, cor: 2 }, { nome: "Seis ou mais", de: 6, ate: 10, cor: 1 },
];

export function Concorrentes({ anos }: { anos: AnoConcursos[] }) {
  const [k, setK] = useState(anos.length - 1);
  const [so, setSo] = useState<string | null>(null);
  const faixa = (a: AnoConcursos, f: (typeof FAIXAS)[number]) => a.valores.slice(f.de - 1, f.ate).reduce((t, v) => t + v, 0);
  const camadas: Camada[] = FAIXAS.map((f) => ({ chave: String(f.de), nome: f.nome, cor: f.cor, valores: anos.map((a) => faixa(a, f)) }));
  const a = anos[k];
  const total = a.valores.reduce((t, v) => t + v, 0);
  const cem = cemPartes(FAIXAS.map((f) => faixa(a, f)));
  const quadrados = FAIXAS.flatMap((f, i) => Array.from({ length: cem[i] }, () => f.cor));
  return (
    <div className="cc">
      <div className="cc-cem">
        <p className="cc-frase" aria-live="polite">Em <b>{a.ano}</b>, de cada 100 concursos públicos, <b>{cem[0]}</b> tiveram um só concorrente.</p>
        <div className="cc-grelha" aria-hidden="true">{quadrados.map((c, i) => <i key={i} className={`gc-${c}`} />)}</div>
        <ul className="cc-legenda">
          {FAIXAS.map((f, i) => <li key={f.nome} className={so && so !== String(f.de) ? "apagada" : undefined}><button type="button" aria-pressed={so === String(f.de)} onClick={() => setSo(so === String(f.de) ? null : String(f.de))}><span className={`gc-ponto gc-${f.cor}`} /><span>{f.nome}</span><b>{percentagem((faixa(a, f) / Math.max(total, 1)) * 100)}</b></button></li>)}
        </ul>
      </div>
      <div className="cc-anos">
        <AreasEmpilhadas anos={anos.map((x) => String(x.ano))} camadas={camadas} atual={k} aoMudar={setK} escolhida={so} aoEscolher={setSo} peso formatar={n} rotulo="Concursos públicos pelo número de concorrentes" altura={360} passo={2} />
        <p className="cc-nota">{n(total)} concursos com a lista de concorrentes registada em {a.ano}, de {n(a.concursos)}.</p>
      </div>
    </div>
  );
}
