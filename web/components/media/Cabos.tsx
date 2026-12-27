"use client";

/** Quem detém uma empresa, como um cabo que se divide: cada fio é um proprietário, com a grossura da parte que lhe cabe. Um fio com «+» abre os proprietários dessa entidade. */
import { useMemo, useState } from "react";

import { type EmpresaMin, num, parte, pct } from "@/lib/comunicacaoSocial";

interface Fio { id: string; i: number; nome: string; p: number; w: number; k: "empresa" | "pessoa" | "resto"; vistos: number[] }
const AZUIS = ["#1764f2", "#0b3b9c", "#5f97fb", "#0f8f82", "#7d5fd6", "#38a3d1"], GROSSO = 18;

/** Os proprietários de uma entidade: as empresas, da maior parte para a menor, as pessoas singulares juntas e a parte que ninguém declarou. */
function donos(E: EmpresaMin[], i: number, w: number, id: string, vistos: number[]): Fio[] {
  const d = (E[i]?.d ?? []).filter((q) => q[1] > 0); if (!d.length) return [];
  const pessoas = d.filter((q) => q[0] < 0), soma = d.reduce((s, q) => s + q[1], 0), base = Math.max(100, soma), r: Fio[] = d.filter((q) => q[0] >= 0).sort((a, b) => b[1] - a[1]).map(([k, p]) => ({ id: `${id}.${k}`, i: k, nome: E[k].n, p, w: (w * p) / base, k: "empresa", vistos: [...vistos, i] }));
  if (pessoas.length) { const p = pessoas.reduce((s, q) => s + q[1], 0); r.push({ id: `${id}.p`, i: -1, nome: pessoas.length === 1 ? "Uma pessoa singular" : `${num(pessoas.length)} pessoas singulares`, p, w: (w * p) / base, k: "pessoa", vistos }); }
  if (soma < 99) r.push({ id: `${id}.r`, i: -2, nome: "Outros, não indicados", p: 100 - soma, w: w * (1 - soma / 100), k: "resto", vistos });
  return r;
}
const cor = (f: Fio, n: number) => (f.k === "pessoa" ? "#f5a31b" : f.k === "resto" ? "#9aa5b8" : AZUIS[n % AZUIS.length]);

export function Cabos({ E, raiz }: { E: EmpresaMin[]; raiz: number }) {
  // Abertos ao começar: as entidades que são o único proprietário (a cadeia continua sem se dividir)
  const inicio = useMemo(() => { const s = new Set<string>(); const ver = (f: Fio) => { if (f.i < 0 || f.vistos.includes(f.i)) return; if (f.p >= 99) { s.add(f.id); donos(E, f.i, f.w, f.id, f.vistos).forEach(ver); } }; donos(E, raiz, 100, String(raiz), []).forEach(ver); return s; }, [E, raiz]);
  const [mudados, setMudados] = useState<Set<string>>(new Set()), aberto = (id: string) => inicio.has(id) !== mudados.has(id);
  const mudar = (id: string) => setMudados((s) => { const t = new Set(s); if (t.has(id)) t.delete(id); else t.add(id); return t; });
  let ordem = 0;
  const ramo = (i: number, w: number, id: string, vistos: number[], nivel: number): React.ReactNode => {
    const l = donos(E, i, w, id, vistos); if (!l.length) return null;
    const t = l.map((f) => Math.max(1.6, (f.p / 100) * GROSSO)), x = l.map((_, j) => t.slice(j + 1).reduce((a, b) => a + b, 0));
    return (
      <ul>{l.map((f, j) => {
        const filhos = f.i >= 0 && !f.vistos.includes(f.i) && nivel < 9 && (E[f.i].d ?? []).some((q) => q[1] > 0), a = filhos && aberto(f.id), k = ordem++;
        // Os fios que seguem para baixo, lado a lado, do último para o próximo
        let g = 0; const passam = l.slice(j + 1).map((q, n) => ({ c: cor(q, j + 1 + n), t: t[j + 1 + n] })).reverse().map((q) => { const de = g; g += q.t; return `${q.c} ${de}px ${g}px`; });
        const texto = <><b>{f.nome}</b><strong>{parte(f.p)}</strong>{nivel > 0 && Math.abs(f.w - f.p) > 0.6 && <small>Equivale a {pct(f.w, f.w < 10 ? 1 : 0)} da empresa proprietária</small>}</>;
        return (
          <li key={f.id} data-reto={l.length === 1 && f.p >= 99 ? "" : undefined} style={{ "--x": `${x[j]}px`, "--t": `${t[j]}px`, "--c": cor(f, j), "--k": Math.min(k, 14) } as React.CSSProperties}>
            {passam.length > 0 && <i className="mds-passa" style={{ width: x[j], background: `linear-gradient(90deg, ${passam.join(", ")})` }} />}
            <i className="mds-curva" />
            {filhos ? <button type="button" aria-expanded={a} onClick={() => mudar(f.id)}><u aria-hidden="true" data-a={a ? "" : undefined} />{texto}</button> : <div><u aria-hidden="true" data-fim="" />{texto}</div>}
            {a && ramo(f.i, f.w, f.id, f.vistos, nivel + 1)}
          </li>
        );
      })}</ul>
    );
  };
  return <div className="mds-cabos" data-sem-movimento="" key={raiz}>{ramo(raiz, 100, String(raiz), [], 0)}</div>;
}
