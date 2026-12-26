"use client";

/** O registo de todos os depósitos desde 2011: um círculo por empresa e ano; carregar num mostra a lista. */
import { useEffect, useState } from "react";

import { dataCurta, num } from "@/lib/sondagens";
import { useVisto } from "@/lib/useVisto";

type Linha = [ano: number, empresa: string, titulo: string, data: string | null, url: string, numero: string];

export function Registo({ anos, linhas }: { anos: number[]; linhas: { e: string; n: number[]; quais?: string[] }[] }) {
  const max = Math.max(...linhas.flatMap((l) => l.n)), [sel, setSel] = useState<[number, number] | null>(null), [dados, setDados] = useState<Linha[] | null>(null), [ref, visto] = useVisto<HTMLDivElement>(0.15);
  useEffect(() => { if (sel && !dados) void fetch("/dados/sondagens-registo.json").then((r) => r.json()).then(setDados).catch(() => setDados([])); }, [sel, dados]);
  const l = sel ? linhas[sel[0]] : null, ano = sel ? anos[sel[1]] : 0, quais = l?.quais ?? (l ? [l.e] : []), itens = sel && dados ? dados.filter((x) => x[0] === ano && quais.includes(x[1])).sort((a, b) => b[5].localeCompare(a[5])) : [];
  return (
    <div className="son-registo" ref={ref} data-visto={visto || undefined} data-sem-movimento="">
      <table style={{ "--n": anos.length } as React.CSSProperties}>
        <thead><tr><th scope="col"><span className="sr-only">Empresa</span></th>{anos.map((a) => <th key={a} scope="col"><span>{String(a).slice(0, 2)}</span>{String(a).slice(2)}</th>)}</tr></thead>
        <tbody>
          {linhas.map((x, i) => (
            <tr key={x.e}><th scope="row">{x.e}</th>{x.n.map((n, k) => <td key={k}>{anos[k] === 2022 ? <span className="son-sem" data-dica="2022: a página da ERC não lista depósitos deste ano">·</span> : n ? <button type="button" aria-label={`${x.e}, ${anos[k]}: ${n} depósitos`} aria-pressed={sel?.[0] === i && sel[1] === k} data-dica={`${x.e}, ${anos[k]}\n${num(n)} ${n === 1 ? "depósito" : "depósitos"}`} onClick={() => setSel(sel?.[0] === i && sel[1] === k ? null : [i, k])} style={{ "--r": Math.sqrt(n / max), "--k": k + i } as React.CSSProperties}><i /></button> : null}</td>)}</tr>
          ))}
        </tbody>
      </table>
      {sel && l && (
        <div className="son-lista" data-sem-imagem="">
          <h3>{l.e}, {ano} <small>{num(l.n[sel[1]])} {l.n[sel[1]] === 1 ? "depósito" : "depósitos"}</small></h3>
          {dados ? <ul>{itens.map((x) => <li key={x[4]}><a href={x[4]}>{x[2]}</a><small>{l.quais ? `${x[1] || "Empresa não indicada"}, ` : ""}{x[3] ? dataCurta(x[3]) : `n.º ${x[5]}`}</small></li>)}</ul> : <p>A carregar a lista.</p>}
        </div>
      )}
    </div>
  );
}
