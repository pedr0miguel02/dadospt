"use client";

/** O ano corrente em cada dia: cada dia é uma marca, mais escura quanto mais pessoas morreram nele. */
import { useMemo, useState } from "react";

import { Info, Ler } from "@/components/Info";
import { TituloSeccao } from "@/components/TituloSeccao";
import { type DadosEstradas, dataLonga, num } from "@/lib/estradas";

const MES = (m: number) => new Date(Date.UTC(2026, m, 1)).toLocaleDateString("pt-PT", { month: "long", timeZone: "UTC" });
export function Dias({ diario }: Pick<DadosEstradas, "diario">) {
  const ano = diario.ate.slice(0, 4), dias = useMemo(() => new Map(diario.dias.filter((d) => d[0].startsWith(ano) && d[0] <= diario.ate).map((d) => [d[0], d])), [diario, ano]), l = [...dias.values()];
  const [q, setQ] = useState(diario.ate), s = dias.get(q)!, sem = l.filter((d) => d[2] === 0).length, vm = diario.acumulado.VM, anos = vm.map((_, i) => Number(ano) - vm.length + 1 + i), maior = Math.max(...vm);
  return (
    <section className="est-dias" aria-labelledby="est-ano">
      <TituloSeccao id="est-ano">{ano} em cada dia<Info sobre="este calendário"><Ler>Cada quadrado é um dia e a cor indica o número de mortos na estrada: verde para nenhum e vermelho mais escuro para os valores mais altos. Toque num dia para ver os acidentes. As barras comparam o total do ano até hoje com o dos anos anteriores até ao mesmo dia.</Ler>São os registos diários da GNR e da PSP, em todo o país, que a ANSR publica quase todos os dias, ainda sem validação. Incluem apenas as pessoas que morreram no local ou a caminho do hospital, pelo que os números são mais baixos do que os das mortes a 30 dias.</Info></TituloSeccao>
      <div className="est-dias-corpo">
        <div className="est-dias-lado">
          <p className="est-grande"><b>{sem}</b><span>dias sem nenhuma morte na estrada, em {l.length} contados até {dataLonga(diario.ate)}</span></p>
          <div className="est-dia" aria-live="polite"><h3>{dataLonga(q)}</h3><dl><div><dt>Acidentes</dt><dd>{num(s[1])}</dd></div><div><dt>Mortos</dt><dd>{num(s[2])}</dd></div><div><dt>Feridos graves</dt><dd>{num(s[3])}</dd></div><div><dt>Feridos leves</dt><dd>{num(s[4])}</dd></div></dl></div>
          <h3 className="est-mesmo">Mortos até {dataLonga(diario.ate)}</h3>
          <ol className="est-barras">{vm.map((v, i) => <li key={anos[i]} data-sel={i === vm.length - 1 || undefined}><span>{anos[i]}</span><i><em style={{ width: `${((v / maior) * 100).toFixed(1)}%` }} /></i><b>{num(v)}</b></li>)}</ol>
        <p className="est-chave">{[0, 1, 2, 3, 4, 5].map((m) => <span key={m}><i data-m={m} />{m === 0 ? "Sem mortos" : m === 5 ? "5 ou mais" : m}</span>)}</p>
        </div>
        <div className="est-meses">
          {Array.from({ length: 12 }, (_, m) => { const n = new Date(Date.UTC(Number(ano), m + 1, 0)).getUTCDate(), p = (new Date(Date.UTC(Number(ano), m, 1)).getUTCDay() + 6) % 7, soma = l.filter((d) => Number(d[0].slice(5, 7)) === m + 1).reduce((x, d) => x + d[2], 0); return (
            <div key={m}><h3>{MES(m)}<small>{soma ? num(soma) : ""}</small></h3><div>
              {Array.from({ length: n }, (_, i) => { const id = `${ano}-${String(m + 1).padStart(2, "0")}-${String(i + 1).padStart(2, "0")}`, d = dias.get(id); return <button key={i} type="button" disabled={!d} style={i === 0 ? { gridColumnStart: p + 1 } : undefined} data-m={d ? Math.min(5, d[2]) : undefined} aria-pressed={q === id} onClick={() => setQ(id)} data-dica={d ? `${dataLonga(id)}: ${d[2] === 0 ? "nenhum morto" : d[2] === 1 ? "1 morto" : `${d[2]} mortos`} em ${num(d[1])} acidentes` : undefined} aria-label={dataLonga(id)}>{i + 1}</button>; })}
            </div></div>); })}
        </div>
      </div>
    </section>
  );
}
