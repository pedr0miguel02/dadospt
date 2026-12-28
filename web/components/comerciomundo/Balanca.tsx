"use client";

/** Uma balança de pratos com caixas de cinco mil milhões de euros: de um lado o que se vende, do outro o que se compra. O ano escolhe‑se no gráfico. */
import { useState } from "react";

import { LinhaAnos } from "@/components/graficos/LinhaAnos";
import { Info } from "@/components/Info";
import { TituloSeccao } from "@/components/TituloSeccao";
import type { Sentido } from "@/lib/comercioMundoTipos";
import { useAnimado } from "@/lib/useAnimado";

const CAIXA = 5000, mm = (v: number) => (v / 1000).toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: 1, maximumFractionDigits: 1 });

function Prato({ x, y, v, cor, fita }: { x: number; y: number; v: number; cor: string; fita: string }) {
  const n = Math.round(v / CAIXA), base = 7, lugares: [number, number][] = [];
  for (let l = 0, resta = n; resta > 0; l++) { const q = Math.min(resta, base - l); for (let i = 0; i < q; i++) lugares.push([(i - (base - l - 1) / 2) * 27, -l * 25]); resta -= q; if (l > 6) break; }
  return <g transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`}><path d="M0 0-104 146M0 0 104 146" className="vc-corrente" /><path d="M-118 146h236c-8 26-46 38-118 38s-110-12-118-38z" className="vc-prato" />
    {lugares.map(([a, b], i) => <g key={i} transform={`translate(${a} ${b + 145})`}><g className="vc-cx" style={{ "--i": i % 7 } as React.CSSProperties}><rect x={-12.5} y={-24} width={25} height={24} rx={1.5} fill={cor} /><rect x={-2.5} y={-24} width={5} height={24} fill={fita} /></g></g>)}</g>;
}

export function Balanca({ anos, total, fonte }: { anos: number[]; total: Record<Sentido, number[]>; fonte: React.ReactNode }) {
  const [k, setK] = useState(anos.length - 1), e = total.exp[k], i = total.imp[k], ang = useAnimado(Math.max(-13, Math.min(13, ((i - e) / (i + e)) * 48)), 900) * (Math.PI / 180), B = 230, dx = Math.cos(ang) * B, dy = Math.sin(ang) * B;
  const cobre = Math.round((e / i) * 100), melhor = anos.reduce((a, _, j) => (total.exp[j] / total.imp[j] > total.exp[a] / total.imp[a] ? j : a), 0), pior = anos.reduce((a, _, j) => (total.exp[j] / total.imp[j] < total.exp[a] / total.imp[a] ? j : a), 0), c = (j: number) => Math.round((total.exp[j] / total.imp[j]) * 100);
  return (
    <section className="vc-balanca" aria-labelledby="vc-balanca">
      <TituloSeccao id="vc-balanca" ler={<>Um prato tem as exportações e o outro as importações, em caixas de 5 mil milhões de euros. O prato com maior valor desce. No gráfico, a distância entre as duas linhas é a diferença em cada ano.</>}>Balança comercial de bens</TituloSeccao>
      <p className="ep-abre vc-abre">Em nenhum ano desde {anos[0]} as exportações de bens foram iguais ou superiores às importações. O valor mais próximo foi o de {anos[melhor]}, com {c(melhor)} euros exportados por cada 100 importados. O mais afastado foi o de {anos[pior]}, com {c(pior)}.<Info sobre="a balança">Os valores incluem apenas bens. Os serviços, como o turismo, não estão incluídos e neles as exportações são superiores às importações. O valor das importações inclui o transporte e o seguro até à fronteira; o das exportações não.</Info></p>
      <div className="vc-pesagem">
        <div><svg viewBox="0 0 720 372" role="img" aria-label={`${anos[k]}: exportações de ${mm(e)} mil milhões de euros e importações de ${mm(i)}`}>
          <path d="M360 62v272M270 344h180c-6-26-40-34-90-34s-84 8-90 34z" className="vc-pe" /><g><path d={`M${360 - dx} ${72 - dy}L${360 + dx} ${72 + dy}`} className="vc-travessa" /><circle cx="360" cy="72" r="13" className="vc-eixo" /></g>
          <Prato x={360 - dx} y={72 - dy} v={e} cor="#c69256" fita="#1764f2" /><Prato x={360 + dx} y={72 + dy} v={i} cor="#c69256" fita="#f2593d" /></svg>
          <dl><div><dt>Exportações</dt><dd>{mm(e)}</dd></div><div><dt>Importações</dt><dd>{mm(i)}</dd></div></dl><p className="vc-unidade">mil milhões de euros em {anos[k]}. Cada caixa são 5 mil milhões.</p></div>
        <div><p className="vc-cobre"><b>{cobre}</b> euros exportados por cada 100 importados em {anos[k]}</p>
          <LinhaAnos anos={anos.map(String)} linhas={[{ nome: "Importações", valores: total.imp.map((v) => v / 1000), cor: "#f2593d" }, { nome: "Exportações", valores: total.exp.map((v) => v / 1000), cor: "var(--azulejo)" }]} formatar={(v) => `${v.toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: 1 })}`} rotulo={`Exportações e importações de bens de Portugal, em milhares de milhões de euros, de ${anos[0]} a ${anos.at(-1)}`} altura={300} ano={k} aoEscolher={setK} area={false} /></div>
      </div>
      <p className="org-fonte">{fonte}</p>
    </section>
  );
}
