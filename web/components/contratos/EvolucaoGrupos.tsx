"use client";

/** Os contratos de cada ano pelo procedimento, em camadas: o valor ou o número, em quantidade ou em peso. */
import { useState } from "react";

import { AreasEmpilhadas, type Camada } from "@/components/graficos/AreasEmpilhadas";
import { Seletor } from "@/components/Seletor";
import { euros, percentagem } from "@/lib/euros";
import { GRUPOS } from "@/lib/lupaTipos";

const n = (x: number) => x.toLocaleString("pt-PT");

export function EvolucaoGrupos({ anos, atual }: { anos: { ano: number; grupos: Record<string, [number, number]> }[]; atual: number }) {
  const [medida, setMedida] = useState<"v" | "n">("v");
  const [peso, setPeso] = useState(false);
  const [k, setK] = useState(Math.max(anos.findIndex((a) => a.ano === atual), 0));
  const [so, setSo] = useState<string | null>(null);
  const q = medida === "v" ? 1 : 0;
  const ordem = ["p", "q", "o", "c", "a"].map((c) => GRUPOS.find((g) => g.chave === c)!);
  const camadas: Camada[] = ordem.map((g) => ({ chave: g.chave, nome: g.nome, cor: g.cor, valores: anos.map((a) => a.grupos[g.chave]?.[q] ?? 0) }));
  const a = anos[k];
  const total = camadas.reduce((t, c) => t + (c.valores[k] ?? 0), 0);
  const fmt = medida === "v" ? euros : n;
  return (
    <div className="eg">
      <div className="aa-topo">
        <Seletor legenda="Medida" valor={medida} opcoes={[{ valor: "v", rotulo: "Valor" }, { valor: "n", rotulo: "Número" }]} onMudar={(v) => setMedida(v as "v" | "n")} />
        <Seletor legenda="Mostrar" valor={peso ? "p" : "t"} opcoes={[{ valor: "t", rotulo: "Total" }, { valor: "p", rotulo: "Em %" }]} onMudar={(v) => setPeso(v === "p")} />
      </div>
      <div className="vg">
        <AreasEmpilhadas anos={anos.map((x) => String(x.ano))} camadas={camadas} atual={k} aoMudar={setK} escolhida={so} aoEscolher={setSo} peso={peso} formatar={fmt} rotulo="Contratos por procedimento" altura={330} passo={2} />
        <div className="vg-lado" aria-live="polite">
          <p className="vg-ano"><b>{a.ano}</b><span>{fmt(total)}{medida === "n" ? " contratos" : ""}</span></p>
          <ul className="cc-legenda">{[...ordem].reverse().map((g) => <li key={g.chave} className={so && so !== g.chave ? "apagada" : undefined}><button type="button" aria-pressed={so === g.chave} onClick={() => setSo(so === g.chave ? null : g.chave)}><span className={`gc-ponto gc-${g.cor}`} /><span>{g.nome}</span><b>{percentagem(((a.grupos[g.chave]?.[q] ?? 0) / Math.max(total, 1)) * 100)}</b></button></li>)}</ul>
        </div>
      </div>
    </div>
  );
}
