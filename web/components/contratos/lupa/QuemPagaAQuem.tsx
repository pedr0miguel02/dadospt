"use client";

/**
 * Quem contrata quem: à esquerda, as entidades com mais valor contratado no ano; à direita, as cinco empresas que mais receberam
 * de cada uma. A espessura da fita é o valor. Passar por uma entidade ou por uma empresa isola as suas fitas.
 */
import { useState } from "react";

import { euros } from "@/lib/euros";
import type { AnoLupa } from "@/lib/lupaTipos";

const [L, XE, XD, LARG] = [1000, 330, 700, 12];

export function QuemPagaAQuem({ fluxos, ano }: { fluxos: AnoLupa["fluxos"]; ano: number }) {
  const [foco, setFoco] = useState<string | null>(null);
  const ents = fluxos.slice(0, 8).map((f) => ({ ...f, soma: f.empresas.reduce((t, e) => t + e.valor, 0) }));
  const empresas: { nome: string; valor: number; de: { ent: string; valor: number }[] }[] = [];
  for (const f of ents) for (const e of f.empresas) {
    const ja = empresas.find((x) => x.nome === e.nome);
    if (ja) { ja.valor += e.valor; ja.de.push({ ent: f.nome, valor: e.valor }); } else empresas.push({ nome: e.nome, valor: e.valor, de: [{ ent: f.nome, valor: e.valor }] });
  }
  const total = ents.reduce((t, e) => t + e.soma, 0), maior = Math.max(...ents.flatMap((e) => e.empresas.map((x) => x.valor)), 1);
  const minimo = 13; // altura mínima de cada empresa, para o nome caber
  const base = Math.max(620, empresas.length * (minimo + 5) + 20);
  const [folgaE, folgaD] = [16, 5];
  const esc = Math.min((base - 20 - folgaE * (ents.length - 1)) / total, (base - 20 - folgaD * (empresas.length - 1) - empresas.length * minimo * 0.55) / total);
  const alturaE = ents.reduce((t, e) => t + Math.max(e.soma * esc + folgaE, 38), 0) - folgaE;
  const alt = empresas.map((e) => Math.max(e.valor * esc, minimo)), alturaD = alt.reduce((a, b) => a + b, 0) + folgaD * (empresas.length - 1);
  // As alturas mínimas podem somar mais do que a base: o desenho cresce, em vez de cortar as pontas
  const H = Math.max(base, alturaE + 28, alturaD + 28);
  let y = (H - alturaE) / 2;
  const esq = new Map(ents.map((e) => { const h = e.soma * esc; const b = { y, h, livre: y }; y += Math.max(h + folgaE, 38); return [e.nome, b]; }));
  y = (H - alturaD) / 2;
  const dir = empresas.map((e, i) => { const b = { e, y, h: alt[i], livre: y + (alt[i] - e.valor * esc) / 2 }; y += alt[i] + folgaD; return b; });
  const fitas = dir.flatMap((d) => d.e.de.map((x) => {
    const a = esq.get(x.ent)!;
    const h = x.valor * esc;
    const [a0, b0] = [a.livre, d.livre];
    a.livre += h; d.livre += h;
    const m = (XE + XD) / 2;
    return { ent: x.ent, emp: d.e.nome, valor: x.valor, cor: (ents.findIndex((e) => e.nome === x.ent) % 6) + 1, d: `M${XE + LARG} ${a0}C${m} ${a0} ${m} ${b0} ${XD} ${b0}V${b0 + h}C${m} ${b0 + h} ${m} ${a0 + h} ${XE + LARG} ${a0 + h}z` };
  }));
  const viva = (f: { ent: string; emp: string }) => !foco || foco === `e:${f.ent}` || foco === `m:${f.emp}`;
  const curto = (t: string) => t.replace(/^Unidade Local de Sa[uú]de\s+(?:d[aeo]s?\s+)?/i, "ULS ").replace(/,?\s*E\.?\s?P\.?\s?E\.?$/i, "");
  const corta = (t: string, m: number) => (t.length > m ? `${t.slice(0, m - 1).trimEnd()}…` : t);
  return (
    <div className="qp">
      <svg className="qp-largo" viewBox={`0 0 ${L} ${H}`} role="img" aria-label={`Principais entidades em ${ano} e empresas contratadas. ${ents.map((e) => `${e.nome}: ${e.empresas.map((x) => `${x.nome} ${euros(x.valor)}`).join(", ")}`).join(". ")}`} onPointerLeave={() => setFoco(null)}>
        {fitas.map((f) => <path key={`${f.ent}${f.emp}`} d={f.d} className={`qp-fita gc-${f.cor}${viva(f) ? "" : " fora"}`} onPointerEnter={() => setFoco(`m:${f.emp}`)}><title>{`${f.ent} → ${f.emp}: ${euros(f.valor)}`}</title></path>)}
        {ents.map((e, i) => { const b = esq.get(e.nome)!; return (
          <g key={e.nome} className={`qp-no gc-${(i % 6) + 1}`} onPointerEnter={() => setFoco(`e:${e.nome}`)}>
            <rect x={0} y={b.y - 6} width={XE} height={Math.max(b.h, 30) + 12} fill="transparent" />
            <rect x={XE} y={b.y} width={LARG} height={b.h} rx={2} className="qp-bloco" />
            <text x={XE - 10} y={b.y + b.h / 2 - 2} textAnchor="end" className="qp-nome">{corta(curto(e.nome), 42)}</text>
            <text x={XE - 10} y={b.y + b.h / 2 + 14} textAnchor="end" className="qp-valor">{euros(e.valor)} no total</text>
          </g>); })}
        {dir.map((b) => { const f = fitas.filter((x) => x.emp === b.e.nome); return (
          <g key={b.e.nome} className={`qp-no gc-${f[0].cor}${f.some(viva) ? "" : " fora"}`} onPointerEnter={() => setFoco(`m:${b.e.nome}`)}>
            <rect x={XD} y={b.y} width={L - XD} height={b.h} fill="transparent" />
            <rect x={XD} y={b.y + (b.h - b.e.valor * esc) / 2} width={LARG} height={Math.max(b.e.valor * esc, 1)} rx={2} className="qp-bloco" />
            <text x={XD + LARG + 8} y={b.y + b.h / 2 + 4} className="qp-empresa">{corta(b.e.nome, 32)} <tspan className="qp-valor">{euros(b.e.valor)}</tspan></text>
          </g>); })}
      </svg>
      <ol className="qp-estreito">
        {ents.map((e, i) => (
          <li key={e.nome} className={`gc-${(i % 6) + 1}`}>
            <p><b>{curto(e.nome)}</b><span>{euros(e.valor)}</span></p>
            <ul>{e.empresas.map((x) => <li key={x.nome}><i style={{ width: `${Math.max(Math.sqrt(x.valor / maior) * 26, 5)}px` }} /><span>{x.nome}</span><b>{euros(x.valor)}</b></li>)}</ul>
          </li>
        ))}
      </ol>
    </div>
  );
}
