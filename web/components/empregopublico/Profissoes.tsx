"use client";

/** As profissões do Estado numa só régua: cada bola é uma profissão, do tamanho de quem lá trabalha. Muda‑se a medida e as bolas mudam de sítio. A escolhida aparece num crachá. */
import { useEffect, useMemo, useRef, useState } from "react";

import { LinhaAnos } from "@/components/graficos/LinhaAnos";
import { Info } from "@/components/Info";
import { TituloSeccao } from "@/components/TituloSeccao";
import { FAMILIAS, type Carreira } from "@/lib/empregoPublicoTipos";
import { useLargura } from "@/lib/useLargura";
import { useVisto } from "@/lib/useVisto";
import { ListaEscolha } from "@/components/ListaEscolha";

type Medida = "base" | "ganho" | "mulheres" | "mudou";
const n0 = (v: number) => Math.round(v).toLocaleString("pt-PT", { useGrouping: "always" }), pct = (v: number) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(Math.round(v))}\u00a0%`;
const MEDIDAS: Record<Medida, { nome: string; valor: (c: Carreira) => number; texto: (v: number) => string; eixo: number[]; ordem: [string, string] }> = {
  base: { nome: "Salário base", valor: (c) => c.base.at(-1) ?? 0, texto: (v) => `${n0(v)} €`, eixo: [1000, 2000, 3000, 4000, 5000, 6000], ordem: ["salário mais baixo", "salário mais alto"] },
  ganho: { nome: "Com suplementos", valor: (c) => c.ganho.at(-1) ?? 0, texto: (v) => `${n0(v)} €`, eixo: [2000, 4000, 6000, 8000, 10000], ordem: ["salário mais baixo", "salário mais alto"] },
  mulheres: { nome: "Mulheres", valor: (c) => (c.m / (c.h + c.m)) * 100, texto: (v) => `${n0(v)}\u00a0%`, eixo: [0, 25, 50, 75, 100], ordem: ["mais homens", "mais mulheres"] },
  mudou: { nome: "Variação desde 2011", valor: (c) => (c.v.at(-1)! / c.v[0] - 1) * 100, texto: pct, eixo: [-50, 0, 50, 100], ordem: ["diminuição", "aumento"] },
};

/** Encosta as bolas umas às outras, cada uma no seu valor ao comprido e o mais perto possível do meio. */
function enxame(itens: { id: string; x: number; r: number }[], folga: number) {
  const feitas: { id: string; x: number; y: number; r: number }[] = [];
  for (const it of [...itens].sort((a, b) => b.r - a.r)) {
    const perto = feitas.filter((f) => Math.abs(f.x - it.x) < f.r + it.r + folga), sitios = [0];
    for (const f of perto) { const d = Math.sqrt((f.r + it.r + folga) ** 2 - (f.x - it.x) ** 2); sitios.push(f.y - d, f.y + d); }
    const y = sitios.filter((s) => perto.every((f) => Math.hypot(f.x - it.x, f.y - s) >= f.r + it.r + folga - 0.01)).sort((a, b) => Math.abs(a) - Math.abs(b))[0] ?? 0;
    feitas.push({ ...it, y });
  }
  return feitas;
}

export function Profissoes({ carreiras, anos, anosSalario, mediaBase, mediaGanho, minimo, mes, fonte }: { carreiras: Carreira[]; anos: string[]; anosSalario: string[]; mediaBase: number; mediaGanho: number; minimo: number; mes: string; fonte: React.ReactNode }) {
  const [medida, setMedida] = useState<Medida>("base"), [id, setId] = useState("enfermeiros"), [ref, W] = useLargura<HTMLDivElement>(1160), [caixa, visto] = useVisto<HTMLDivElement>(0.2);
  const m = MEDIDAS[medida], c = carreiras.find((x) => x.id === id)!, i = carreiras.indexOf(c), f = FAMILIAS[c.familia];
  const { bolas, H, x, meio, eixo } = useMemo(() => {
    const largo = W >= 760, rmax = largo ? 66 : 35, maior = Math.max(...carreiras.map((q) => q.v.at(-1)!)), r = (q: Carreira) => Math.max(largo ? 7 : 5, rmax * Math.sqrt(q.v.at(-1)! / maior));
    const vals = carreiras.map((q) => m.valor(q)), lo = Math.min(...vals, m.eixo[0]), hi = Math.max(...vals, m.eixo.at(-1)! * (medida === "mulheres" ? 1 : 0.9)), esq = rmax + 2, dir = largo ? 40 : 18;
    const escala = (v: number) => esq + ((v - lo) / (hi - lo)) * (W - esq - dir), l = enxame(carreiras.map((q, k) => ({ id: q.id, x: escala(vals[k]), r: r(q) })), largo ? 2.5 : 1.5);
    const cima = Math.max(...l.map((b) => b.r - b.y)), baixo = Math.max(...l.map((b) => b.y + b.r));
    return { bolas: new Map(l.map((b) => [b.id, b])), H: Math.ceil(cima + baixo + 92), x: escala, meio: cima + 58, eixo: m.eixo.filter((v) => v <= hi) };
  }, [carreiras, W, m, medida]);
  const marcas = medida === "base" ? [[minimo, "Salário mínimo"], [mediaBase, "Média"]] : medida === "ganho" ? [[mediaGanho, "Média"]] : [];
  const cracha = useRef<HTMLDivElement>(null);
  // O crachá abana quando se troca de profissão, como quem o acaba de pendurar
  useEffect(() => { if (!visto || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return; const a = cracha.current?.animate([{ transform: "rotate(7deg)" }, { transform: "rotate(-5deg)" }, { transform: "rotate(3.2deg)" }, { transform: "rotate(-1.8deg)" }, { transform: "rotate(0.8deg)" }, { transform: "rotate(0)" }], { duration: 1500, easing: "ease-in-out" }); return () => a?.cancel(); }, [id, visto]);
  const mulheres = Math.round((c.m / (c.h + c.m)) * 100), base = c.base.at(-1)!, ganho = c.ganho.at(-1)!;
  const salarios = anosSalario.map((a, k) => ({ a, b: c.base[k], g: c.ganho[k] })).filter((q) => q.b !== null);

  return (
    <section className="ep-profissoes" aria-labelledby="ep-profissoes" ref={ref}>
      <TituloSeccao id="ep-profissoes" ler={<>Cada círculo é uma profissão. Quanto mais à direita, maior o salário médio mensal; quanto maior o círculo, mais trabalhadores tem. A cor indica a área. A posição vertical não tem significado. Toque num círculo para ver os dados da profissão.</>}>{carreiras.length} profissões por salário médio</TituloSeccao>
      <p className="ep-abre">Toque num círculo para ver os dados da profissão.<Info sobre="os salários">São médias por mês, antes de impostos, em {mes}. O salário base não inclui os subsídios de férias e de Natal. «Com suplementos» é o ganho médio, que inclui o subsídio de refeição, as horas extra e os outros suplementos regulares. O valor dos diplomatas inclui os abonos dos que estão colocados no estrangeiro.</Info></p>
      <div className="ep-vistas ep-vistas-claras" role="radiogroup" aria-label="Medida" data-sem-imagem="">{(Object.keys(MEDIDAS) as Medida[]).map((k) => <button key={k} type="button" role="radio" aria-checked={k === medida} onClick={() => setMedida(k)}>{MEDIDAS[k].nome}</button>)}</div>
      <div className="ep-regua" ref={caixa} data-visto={visto ? "" : undefined} style={{ height: H }}>
        {eixo.map((v) => <i key={v} className="ep-risco" data-zero={v === 0 && medida === "mudou" ? "" : undefined} style={{ left: x(v) }}><small>{m.texto(v)}</small></i>)}
        {marcas.map(([v, nome], k) => <i key={nome} className="ep-marca" data-alta={k ? undefined : ""} style={{ left: x(v as number) }}><small>{nome}<b>{n0(v as number)} €</b></small></i>)}
        {carreiras.map((q, k) => { const b = bolas.get(q.id)!; return <button key={q.id} type="button" aria-pressed={q.id === id} aria-label={`${q.nome}: ${m.texto(m.valor(q))}, ${n0(q.v.at(-1)!)} pessoas`} data-dica={`${q.nome}: ${m.texto(m.valor(q))}`} onClick={() => setId(q.id)} data-claro={q.familia === "direcao" ? "" : undefined}
          style={{ width: b.r * 2, height: b.r * 2, transform: `translate(${(b.x - b.r).toFixed(1)}px, ${(meio + b.y - b.r).toFixed(1)}px)`, "--c": FAMILIAS[q.familia].cor, "--k": k } as React.CSSProperties}>{b.r > 27 && W >= 760 && <span style={{ fontSize: Math.min(14.5, Math.max(10.5, b.r * 0.235)) }}>{q.nome}</span>}</button>; })}
      </div>
      <p className="ep-sentido"><span>← {m.ordem[0]}</span><span>{m.ordem[1]} →</span></p>
      <ul className="ep-familias">{Object.entries(FAMILIAS).map(([k, q]) => <li key={k}><i style={{ background: q.cor }} />{q.nome}</li>)}</ul>
      <div className="ep-detalhe">
        <div className="ep-gancho"><div className="ep-cracha" ref={cracha} style={{ "--c": f.cor, "--ct": c.familia === "direcao" ? "#0b2257" : "#fff" } as React.CSSProperties} aria-live="polite">
          <i className="ep-fita" aria-hidden="true" /><div className="ep-topo"><span>{f.nome}</span><h3>{c.nome}</h3></div>
          <dl><div data-grande=""><dt>Pessoas</dt><dd>{n0(c.v.at(-1)!)}</dd></div>
            <div><dt>Salário base</dt><dd>{n0(base)} €</dd></div><div><dt>Com suplementos</dt><dd>{n0(ganho)} €</dd></div>
            <div data-larga=""><dt>{mulheres} em cada 100 são mulheres</dt><dd className="ep-cem" aria-hidden="true">{Array.from({ length: 20 }, (_, k) => <svg key={k} viewBox="0 0 24 48" data-m={k < Math.round(mulheres / 5) ? "" : undefined}><use href={k < Math.round(mulheres / 5) ? "#ep-mulher" : "#ep-homem"} /></svg>)}</dd></div></dl>
        </div>
          <div className="ep-trocar" data-sem-imagem=""><button type="button" onClick={() => setId(carreiras[(i + carreiras.length - 1) % carreiras.length].id)} aria-label="Profissão anterior">←</button><ListaEscolha rotulo="Profissão" valor={id} onEscolher={setId} opcoes={[...carreiras].sort((a, b) => a.nome.localeCompare(b.nome, "pt")).map((q) => ({ valor: q.id, rotulo: q.nome }))} /><button type="button" onClick={() => setId(carreiras[(i + 1) % carreiras.length].id)} aria-label="Profissão seguinte">→</button></div>
        </div>
        <div className="ep-linhas">
          <h3>Pessoas desde 2011 <b data-sobe={c.v.at(-1)! >= c.v[0] ? "" : undefined}>{pct((c.v.at(-1)! / c.v[0] - 1) * 100)}</b></h3>
          <LinhaAnos anos={anos} linhas={[{ nome: c.nome, valores: c.v, cor: "var(--azulejo)" }]} formatar={(v) => n0(v)} rotulo={`${c.nome}: pessoas no fim de cada ano, de ${anos[0]} a ${anos.at(-1)}`} altura={210} />
          <h3>Salário base e com suplementos</h3>
          <LinhaAnos anos={salarios.map((q) => q.a)} linhas={[{ nome: "Com suplementos", valores: salarios.map((q) => q.g), cor: "#f2593d" }, { nome: "Salário base", valores: salarios.map((q) => q.b), cor: "var(--azulejo)" }]} formatar={(v) => `${n0(v)} €`} rotulo={`${c.nome}: salário base e ganho médio por mês, em julho de cada ano`} altura={210} area={false} />
        </div>
      </div>
      <p className="org-fonte">{fonte}</p>
    </section>
  );
}
