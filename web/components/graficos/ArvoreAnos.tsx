"use client";

/**
 * Um todo e as suas partes num mapa de árvore, ano a ano: a área de cada retângulo é o peso da parte. Mudar de ano faz os
 * retângulos crescerem ou encolherem. A cor de cada parte é sempre a mesma.
 */
import { Cabe } from "@/components/Cabe";
import { useState } from "react";

import { Seletor } from "@/components/Seletor";
import { mapaArvore } from "@/lib/desenho";
import { euros, percentagem } from "@/lib/euros";

import "./graficos.css";

export interface ParteArvore { chave: string; nome: string; cor: number; texto?: string }
export interface AnoArvore { ano: number; valores: Record<string, [number, number]> }
const n = (x: number) => x.toLocaleString("pt-PT", { useGrouping: "always" });

export function ArvoreAnos({ partes, anos, unidade = "contratos", rotulo, medidas = true, proporcao = 1.9, max = 18 }: {
  partes: ParteArvore[];
  anos: AnoArvore[];
  unidade?: string;
  rotulo: string;
  /** Deixa escolher entre o valor e o número. */
  medidas?: boolean;
  proporcao?: number;
  /** Quantas partes se desenham; as outras juntam-se. */
  max?: number;
}) {
  const [k, setK] = useState(anos.length - 1);
  const [medida, setMedida] = useState<"v" | "n">("v");
  const [ativa, setAtiva] = useState<string | null>(null);
  const a = anos[k];
  const q = medida === "v" ? 1 : 0;
  const todas = partes.flatMap((p) => { const v = a.valores[p.chave]; return v && v[q] > 0 ? [{ ...p, valor: v[q], v }] : []; }).sort((x, y) => y.valor - x.valor);
  const resto = todas.slice(max - 1);
  const itens = todas.length > max ? [...todas.slice(0, max - 1), { chave: "resto", nome: `Outras ${resto.length}`, cor: 0, texto: undefined, valor: resto.reduce((t, x) => t + x.valor, 0), v: resto.reduce<[number, number]>((t, x) => [t[0] + x.v[0], t[1] + x.v[1]], [0, 0]) }] : todas;
  const total = itens.reduce((t, i) => t + i.valor, 0);
  const rs = mapaArvore(itens, 100 * proporcao, 100);
  const m = itens.find((i) => i.chave === ativa);
  return (
    <div className="aa">
      <div className="aa-topo" data-sem-imagem="">
        {medidas && <Seletor legenda="Medida" valor={medida} opcoes={[{ valor: "v", rotulo: "Valor" }, { valor: "n", rotulo: "Número" }]} onMudar={(v) => setMedida(v as "v" | "n")} />}
        <label className="aa-ano"><span>Ano</span><input type="range" min={0} max={anos.length - 1} value={k} onChange={(e) => setK(Number(e.target.value))} aria-valuetext={String(a.ano)} /><b>{a.ano}</b></label>
      </div>
      <p className="mc-quadro" aria-live="polite">
        {m ? <><b>{m.nome}</b><span>{euros(m.v[1])} em {n(m.v[0])} {unidade}, {percentagem((m.valor / total) * 100)} do {medida === "v" ? "valor" : "número"}{m.texto ? `: ${m.texto}` : ""}</span></> : <span>{medida === "v" ? euros(total) : `${n(total)} ${unidade}`} em {a.ano}. Passe o rato ou toque num retângulo para ver os detalhes.</span>}
      </p>
      <div className="aa-mapa" style={{ aspectRatio: proporcao }} role="group" aria-label={`${rotulo}, ${a.ano}`} onPointerLeave={() => setAtiva(null)}>
        {rs.map((r) => (
          <div key={r.item.chave} role="img" tabIndex={0} aria-label={`${r.item.nome}: ${euros(r.item.v[1])}, ${n(r.item.v[0])} ${unidade}`} className={`aa-ret gc-${r.item.cor}${r.item.chave === ativa ? " ativo" : ""}`} style={{ left: `${r.x / proporcao}%`, top: `${r.y}%`, width: `${r.l / proporcao}%`, height: `${r.a}%` }} onPointerEnter={() => setAtiva(r.item.chave)} onPointerDown={() => setAtiva(r.item.chave)} onFocus={() => setAtiva(r.item.chave)}>
            <Cabe fim><i>{r.item.nome}</i><b>{percentagem((r.item.valor / total) * 100)}</b></Cabe>
          </div>
        ))}
      </div>
    </div>
  );
}
