"use client";

/** Quadrados com a área proporcional ao valor (e a mesma escala em todos os anos), cada um com o seu desenho. */
import { useState } from "react";

import { SeletorPeriodo } from "@/components/SeletorPeriodo";
import { euros } from "@/lib/euros";
import { useAnimado } from "@/lib/useAnimado";

import "./graficos.css";

const DESENHOS: Record<string, string> = {
  "Educação": "M4 22V11l8-5 8 5v11M9 22v-6h6v6M12 6V2.5l4 1.6-4 1.6M7.5 13h.01M16.5 13h.01",
  "Saúde": "M12 21S4 15.8 4 9.8A4.3 4.3 0 0 1 12 7.600a4.3 4.3 0 0 1 8 2.200C20 15.8 12 21 12 21ZM12 10v5M9.5 12.500h5",
  "Cultura": "M4 21h16M5.5 21v-9M10 21v-9M14 21v-9M18.5 21v-9M3 10l9-6.500L21 10z",
  "Ação social": "M8.5 9a2.8 2.8 0 1 0 0-5.6 2.8 2.8 0 0 0 0 5.600ZM16.5 10a2.3 2.3 0 1 0 0-4.6 2.3 2.3 0 0 0 0 4.600ZM3 21v-3.500A5.5 5.5 0 0 1 8.5 12a5.5 5.5 0 0 1 5.5 5.500V21M15.5 13.200a4.5 4.5 0 0 1 5.5 4.400V21",
};
const COR: Record<string, number> = { "Educação": 1, "Saúde": 3, "Ação social": 2, "Cultura": 6 };

function Quadrado({ area, valor, max }: { area: string; valor: number; max: number }) {
  const lado = useAnimado(Math.sqrt(valor / max) * 100);
  return (
    <li className={`gc-${COR[area] ?? 4}`}>
      <span className="arq-caixa" aria-hidden="true">
        <span className="arq-quadrado" style={{ width: `${Math.max(lado, valor ? 2 : 0)}%` }}>
          <svg viewBox="0 0 24 24"><path d={DESENHOS[area] ?? ""} fill="none" stroke="#fff" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" /></svg>
        </span>
      </span>
      <b>{valor ? euros(valor) : "sem verba"}</b><span>{area}</span>
    </li>
  );
}

export function QuadradosFfd({ anos }: { anos: { ano: string; areas: { area: string; valor: number }[] }[] }) {
  const [ano, setAno] = useState(anos[anos.length - 1].ano);
  const atual = anos.find((a) => a.ano === ano) ?? anos[anos.length - 1];
  const max = Math.max(...anos.flatMap((a) => a.areas.map((x) => x.valor)), 1);
  const todas = [...new Set(anos.flatMap((a) => a.areas.map((x) => x.area)))];
  return (
    <div className="arq">
      {anos.length > 1 && <SeletorPeriodo legenda="Ano" opcoes={anos.map((a) => ({ valor: a.ano, rotulo: a.ano }))} valor={atual.ano} onMudar={setAno} />}
      <ul className="arq-lista" aria-live="polite">
        {todas.map((a) => <Quadrado key={a} area={a} valor={atual.areas.find((x) => x.area === a)?.valor ?? 0} max={max} />)}
      </ul>
    </div>
  );
}
