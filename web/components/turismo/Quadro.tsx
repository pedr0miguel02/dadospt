"use client";

/** O quadro das chegadas: os países de onde vêm mais dormidas, em palhetas que rodam quando se muda de ano. */
import { useEffect, useMemo, useRef, useState } from "react";

import { Correr } from "@/components/graficos/Correr";
import { Info, Ler } from "@/components/Info";
import { Rolo } from "@/components/Rolo";
import { TituloSeccao } from "@/components/TituloSeccao";
import { type DadosTurismo, ESCOLHER_PAIS, grande, num, pct } from "@/lib/turismo";
import { useLargura } from "@/lib/useLargura";

const ALFABETO = " ABCDEFGHIJLMNOPQRSTUVXZÁÉÍÓÚÃÇ0123456789,+-%";
const encaixa = (t: string, n: number, dir = false) => (dir ? t.slice(0, n).padStart(n) : t.slice(0, n).padEnd(n));
export function Quadro({ anos, paises, nacional, total }: Pick<DadosTurismo, "anos" | "paises" | "nacional" | "total">) {
  const [k, setK] = useState(anos.length - 1), [ref, L] = useLargura<HTMLDivElement>(1160), curto = L < 760, fora = useMemo(() => paises.map((p, i) => ({ c: p[0], n: p[1], v: nacional[i] })).filter((p) => p.c !== "PT" && p.c !== "ZZ"), [paises, nacional]);
  const linhas = useMemo(() => [...fora].filter((p) => p.v[k]).sort((a, b) => b.v[k]! - a.v[k]!).slice(0, 12), [fora, k]), pt = paises.findIndex((p) => p[0] === "PT"), estrangeiros = total[k] - (nacional[pt][k] ?? 0);
  const texto = useMemo(() => linhas.map((p, i) => { const v = p.v[k]!, a = k ? p.v[k - 1] : null, dif = a ? (v / a - 1) * 100 : null, sinal = dif === null ? "" : `${dif >= 0 ? "+" : "-"}${Math.abs(dif) >= 1000 ? "999" : num(Math.abs(dif), Math.abs(dif) < 10 ? 1 : 0)}%`;
    return curto ? `${encaixa(p.n.toUpperCase(), 14)} ${encaixa(num(v / 1e6, 2), 5, true)}` : `${encaixa(String(i + 1), 2, true)} ${encaixa(p.n.toUpperCase(), 15)} ${encaixa(num(v).replace(/\u202f/g, " "), 10, true)} ${encaixa(`${num((v / total[k]) * 100, 1)}%`, 5, true)} ${encaixa(sinal, 6, true)}`; }), [linhas, k, curto, total]);
  const tabela = useRef<HTMLDivElement>(null), antes = useRef<string[]>(texto), colunas = curto ? 20 : 42;
  useEffect(() => {
    const cel = tabela.current ? [...tabela.current.querySelectorAll<HTMLElement>("[data-l]")] : [], de = antes.current.join(""), para = texto.join(""); antes.current = texto;
    if (!cel.length || de.length !== para.length || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // Cada palheta roda umas letras antes de parar na certa, as de cima e da esquerda primeiro
    const vira = [...para].flatMap((x, i) => (x === [...de][i] ? [] : [{ i, x, n: 3 + ((i * 7) % 6) + Math.floor(i / colunas), at: ([...de][i] ?? " ") }])); let id = 0, t0 = 0, passo = 0; if (!vira.length) return;
    for (const v of vira) if (cel[v.i]) cel[v.i].textContent = v.at;
    const anda = (t: number) => { if (t - t0 > 42) { t0 = t; passo++; for (const v of vira) { const c = cel[v.i]; if (!c || passo > v.n) continue; c.textContent = passo === v.n ? v.x : ALFABETO[(v.i * 13 + passo * 5) % ALFABETO.length]; c.dataset.roda = String(passo % 2); if (passo === v.n) delete c.dataset.roda; } } if (passo < 26) id = requestAnimationFrame(anda); };
    id = requestAnimationFrame(anda); return () => { cancelAnimationFrame(id); for (const v of vira) { const c = cel[v.i]; if (c) { c.textContent = v.x; delete c.dataset.roda; } } };
  }, [texto, colunas]);
  const vai = (c: string) => { window.dispatchEvent(new CustomEvent(ESCOLHER_PAIS, { detail: c })); document.getElementById("tur-dormem")?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" }); };
  return (
    <section className="tur-heroi" data-fundo="marinho" aria-labelledby="tur-chegadas">
      <TituloSeccao id="tur-chegadas">Chegadas<Info sobre="este quadro"><Ler>É um painel de chegadas: cada linha é um país, com as noites que os turistas de lá dormiram em Portugal, a parte que isso é do total e quanto mudou num ano.</Ler>As dormidas de estrangeiros nos hotéis, no alojamento local com dez ou mais camas e no turismo rural, pelo país onde vivem. Uma dormida é uma pessoa durante uma noite: um casal que fique três noites conta seis. A última coluna compara com o ano anterior. Carregue numa linha para ver onde dorme quem vem desse país.</Info></TituloSeccao>
      <p className="tur-total" aria-live="polite"><b><Rolo texto={num(estrangeiros / 1e6, 1)} sempre /></b><span>milhões de noites dormidas por estrangeiros em {anos[k]}, {pct((estrangeiros / total[k]) * 100)} do total de {grande(total[k])}</span></p>
      <Correr anos={anos} k={k} setK={setK} ms={1700} />
      <div className="tur-quadro" ref={ref}>
        <p className="tur-cabeca" aria-hidden="true">{curto ? <><span style={{ gridColumn: "1 / span 14" }}>País</span><span style={{ gridColumn: "15 / span 6" }}>Milhões</span></> : <><span style={{ gridColumn: "4 / span 15" }}>País onde vivem</span><span style={{ gridColumn: "20 / span 10" }}>Dormidas</span><span style={{ gridColumn: "31 / span 5" }}>Parte</span><span style={{ gridColumn: "36 / span 7" }}>Num ano</span></>}</p>
        <div ref={tabela} style={{ "--c": colunas } as React.CSSProperties}>{linhas.map((p, i) => <button key={i} type="button" className="tur-linha" onClick={() => vai(p.c)} aria-label={`${p.n}: ${num(p.v[k]!)} dormidas em ${anos[k]}`}>{[...texto[i]].map((x, j) => <span key={j} data-l="" data-n={(curto ? j > 14 : j > 18) || undefined} aria-hidden="true">{x}</span>)}</button>)}</div>
      </div>
    </section>
  );
}
