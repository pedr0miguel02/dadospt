"use client";

/** De cada cem concursos (ou consultas prévias), quantos tiveram um, dois, três… concorrentes: cem quadrados para o ano escolhido e a evolução ao lado. */
import { useState } from "react";

import { AreasEmpilhadas, type Camada } from "@/components/graficos/AreasEmpilhadas";
import { cemPartes } from "@/lib/desenho";
import { percentagem } from "@/lib/euros";

export interface AnoConcursos { ano: number; valores: number[]; concursos: number }
const n = (x: number) => x.toLocaleString("pt-PT", { useGrouping: "always" });
const NOMES = {
  concursos: { faixas: ["Um só concorrente", "Dois", "Três", "Quatro ou cinco", "Seis ou mais"], de100: "concursos públicos", uma: "um só concorrente", rotulo: "Concursos públicos pelo número de concorrentes", nota: "concursos com a lista de concorrentes registada" },
  consultas: { faixas: ["Uma só resposta", "Duas", "Três", "Quatro ou cinco", "Seis ou mais"], de100: "consultas prévias", uma: "uma só resposta", rotulo: "Consultas prévias pelo número de respostas", nota: "consultas prévias com a lista de respostas registada" },
};
const FAIXAS: { nome: string; de: number; ate: number; cor: number }[] = [
  { nome: "Um só concorrente", de: 1, ate: 1, cor: 3 }, { nome: "Dois", de: 2, ate: 2, cor: 5 }, { nome: "Três", de: 3, ate: 3, cor: 4 },
  { nome: "Quatro ou cinco", de: 4, ate: 5, cor: 2 }, { nome: "Seis ou mais", de: 6, ate: 10, cor: 1 },
];

export function Concorrentes({ anos, tipo = "concursos" }: { anos: AnoConcursos[]; tipo?: keyof typeof NOMES }) {
  const t = NOMES[tipo];
  const [k, setK] = useState(anos.length - 1);
  const [so, setSo] = useState<string | null>(null);
  const faixa = (a: AnoConcursos, f: (typeof FAIXAS)[number]) => a.valores.slice(f.de - 1, f.ate).reduce((s, v) => s + v, 0);
  const camadas: Camada[] = FAIXAS.map((f, i) => ({ chave: String(f.de), nome: t.faixas[i], cor: f.cor, valores: anos.map((a) => faixa(a, f)) }));
  const a = anos[k];
  const total = a.valores.reduce((s, v) => s + v, 0);
  const cem = cemPartes(FAIXAS.map((f) => faixa(a, f)));
  const quadrados = FAIXAS.flatMap((f, i) => Array.from({ length: cem[i] }, () => f.cor));
  return (
    <div className="cc">
      <div className="cc-cem">
        <p className="cc-frase" aria-live="polite">Em <b>{a.ano}</b>, de cada 100 {t.de100}, <b>{cem[0]}</b> tiveram {t.uma}.</p>
        <div className="cc-grelha" aria-hidden="true">{quadrados.map((c, i) => <i key={i} className={`gc-${c}`} />)}</div>
        <ul className="cc-legenda">
          {FAIXAS.map((f, i) => <li key={f.nome} className={so && so !== String(f.de) ? "apagada" : undefined}><button type="button" aria-pressed={so === String(f.de)} onClick={() => setSo(so === String(f.de) ? null : String(f.de))}><span className={`gc-ponto gc-${f.cor}`} /><span>{t.faixas[i]}</span><b>{percentagem((faixa(a, f) / Math.max(total, 1)) * 100)}</b></button></li>)}
        </ul>
      </div>
      <div className="cc-anos">
        <AreasEmpilhadas anos={anos.map((x) => String(x.ano))} camadas={camadas} atual={k} aoMudar={setK} escolhida={so} aoEscolher={setSo} peso formatar={n} rotulo={t.rotulo} altura={360} passo={2} />
        <p className="cc-nota">{n(total)} {t.nota} em {a.ano}{a.concursos > 0 && <>, de {n(a.concursos)}</>}.</p>
      </div>
    </div>
  );
}
