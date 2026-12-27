"use client";

/**
 * Cada empresa do Estado é uma bolha, na faixa do seu setor: à direita do zero as que têm lucro (ou capital), à esquerda as que têm prejuízo. O tamanho é o
 * número de trabalhadores. Com o ano ou a medida, as bolhas deslizam para o sítio novo. Arruma-se cada faixa do centro para fora, sem sobreposições.
 */
import { useMemo, useState } from "react";

import { LogoEmpresa } from "@/components/empresas-estado/LogoEmpresa";
import { Correr } from "@/components/graficos/Correr";
import { Info, Ler } from "@/components/Info";
import Link from "@/components/Ligacao";
import { Seletor } from "@/components/Seletor";
import { TituloSeccao } from "@/components/TituloSeccao";
import { type Bolha, escala, type MedidaBolha, MEDIDAS, num, SIGLAS } from "@/lib/empresasEstado";
import { euros, eurosExtenso } from "@/lib/euros";
import { useLargura } from "@/lib/useLargura";
import { useVisto } from "@/lib/useVisto";

const BASE: Record<MedidaBolha, number> = { rl: 1e6, cp: 1e7, vn: 1e6, trab: 20 };
const MARCAS: Record<MedidaBolha, number[]> = { rl: [-1e9, -1e8, -1e7, 0, 1e7, 1e8, 1e9], cp: [-1e10, -1e9, -1e8, 0, 1e8, 1e9, 1e10], vn: [0, 1e7, 1e8, 1e9], trab: [0, 100, 1000, 10000] };
const marca = (v: number, m: MedidaBolha) => (m === "trab" ? num(v) : v === 0 ? "0" : euros(v).replace(/,0+(?= )/, ""));

export function Retrato({ anos, setores, empresas, fonte }: { anos: number[]; setores: [string, string][]; empresas: Bolha[]; fonte: string }) {
  const [med, setMed] = useState<MedidaBolha>("rl"), [k, setK] = useState(anos.length - 1), [sel, setSel] = useState<string | null>(null), [caixa, L] = useLargura<HTMLDivElement>(1160), [ref, visto] = useVisto<HTMLDivElement>(0.1);
  const estreito = L < 720, lado = estreito ? 0 : 212, W = L - lado, margem = 18;
  const des = useMemo(() => {
    const todos = empresas.flatMap((e) => e.v[med]).filter((v): v is number => v !== null).map((v) => escala(v, BASE[med])), lo = Math.min(0, ...todos), hi = Math.max(...todos), dec = (n: number) => Math.round(n * 10) / 10, x = (v: number) => dec(margem + ((escala(v, BASE[med]) - lo) / (hi - lo)) * (W - 2 * margem));
    const mt = Math.max(...empresas.flatMap((e) => e.v.trab).map((v) => v ?? 0)), r = (t: number | null) => dec((estreito ? 3 : 5) + Math.sqrt((t ?? 0) / mt) * (estreito ? 9 : 18));
    /** Para cada ano, a posição de cada bolha. A mais larga coloca-se primeiro; as outras afastam-se do meio da faixa até caberem. */
    const porAno = anos.map((_, i) => {
      const pos = new Map<string, { x: number; y: number; r: number }>(), alt: Record<string, [number, number]> = {};
      for (const [s] of setores) {
        const l = empresas.filter((e) => e.setor === s && e.v[med][i] !== null).map((e) => ({ id: e.id, x: x(e.v[med][i]!), r: r(e.v.trab[i]) })).sort((a, b) => b.r - a.r), postas: { x: number; y: number; r: number }[] = [];
        for (const b of l) {
          b.x = Math.max(b.r + 1, Math.min(W - b.r - 1, b.x));
          const perto = postas.filter((p) => Math.abs(p.x - b.x) < p.r + b.r + 1), cand = [0, ...perto.flatMap((p) => { const d = Math.sqrt(Math.max(0, (p.r + b.r + 1) ** 2 - (p.x - b.x) ** 2)); return [p.y - d, p.y + d]; })].sort((a, c) => Math.abs(a) - Math.abs(c));
          const y = dec(cand.find((c) => perto.every((p) => Math.hypot(p.x - b.x, p.y - c) >= p.r + b.r + 0.8)) ?? 0);
          postas.push({ x: b.x, y, r: b.r }); pos.set(b.id, { x: b.x, y, r: b.r });
        }
        alt[s] = [Math.min(-14, ...postas.map((p) => p.y - p.r)), Math.max(14, ...postas.map((p) => p.y + p.r))];
      }
      return { pos, alt };
    });
    // A altura de cada faixa é a do ano em que precisa de mais espaço, para nada saltar quando se muda de ano
    let y = 26; const faixas = setores.map(([s, nome]) => { const cima = Math.max(...porAno.map((a) => -a.alt[s][0])), baixo = Math.max(...porAno.map((a) => a.alt[s][1])), topo = y + (estreito ? 24 : 6), meio = topo + cima; y = meio + baixo + (estreito ? 8 : 6); return { s, nome, topo: topo - (estreito ? 24 : 6), meio, fim: y }; });
    return { porAno, faixas, A: y + 26, x, lo };
  }, [empresas, setores, anos, med, W, estreito]);
  const { pos } = des.porAno[k], m = MEDIDAS.find((y) => y.id === med)!, e = empresas.find((y) => y.id === sel), valor = e?.v[med][k] ?? null, dizer = (v: number) => (med === "trab" ? `${num(v)} trabalhadores` : eurosExtenso(v)), sinal = med === "rl" || med === "cp";
  const com = empresas.filter((y) => y.v[med][k] !== null), mais = com.filter((y) => y.v[med][k]! > 0).length, menos = com.filter((y) => y.v[med][k]! < 0).length, total = com.reduce((s, y) => s + y.v[med][k]!, 0), sem = empresas.length - com.length;
  const todas = MARCAS[med].filter((v) => v >= 0 || des.lo < 0), escritas = [...todas].sort((a, b) => Number(b === 0) - Number(a === 0) || Math.abs(b) - Math.abs(a)).reduce<number[]>((l, v) => (l.every((w) => Math.abs(des.x(w) - des.x(v)) > 62) ? [...l, v] : l), []);
  /** No telemóvel os círculos são pequenos: o toque escolhe o mais próximo, até 26 pontos de distância. */
  const tocar = (ev: React.MouseEvent<SVGSVGElement>) => { const c = ev.currentTarget.getBoundingClientRect(), px = ((ev.clientX - c.left) / c.width) * L - lado, py = ((ev.clientY - c.top) / c.height) * des.A, [id, d] = [...pos].map(([z, q]) => [z, Math.hypot(q.x - px, des.faixas.find((f) => f.s === empresas.find((y) => y.id === z)!.setor)!.meio + q.y - py) - q.r] as const).sort((a, b) => a[1] - b[1])[0] ?? ["", 99]; setSel(d <= 26 && id !== sel ? id : null); };
  /** Os nomes ao lado dos círculos, nos lugares onde cabem sem tocar noutro círculo nem noutro nome. */
  const x00 = des.x(0), nomes = useMemo(() => des.faixas.flatMap((f) => { const l = empresas.filter((y) => y.setor === f.s && pos.has(y.id)).map((y) => ({ y, p: pos.get(y.id)!, dentro: Boolean(SIGLAS[y.id]) && SIGLAS[y.id].length * 6.6 < pos.get(y.id)!.r * 2 - 5 })).sort((a, b) => b.p.r - a.p.r), postos: { x0: number; x1: number; y: number }[] = []; return l.flatMap(({ y, p, dentro }) => { if (dentro) return []; const t = (estreito && !/^(uls|metro)/.test(y.id) ? (SIGLAS[y.id] ?? y.curto) : y.curto).replace(/^ULS (de |da |do )?/, ""), w = t.length * 6.3 + 4; for (const dir of [1, -1]) { const x0 = dir > 0 ? p.x + p.r + 4 : p.x - p.r - 4 - w, x1 = x0 + w; if (x0 < (estreito ? 2 : f.nome.length * 7.7 + 18 - lado) || x1 > W - 2 || (x0 < x00 + 4 && x1 > x00 - 4)) continue; if (l.some((o) => o.y.id !== y.id && o.p.x + o.p.r > x0 - 2 && o.p.x - o.p.r < x1 + 2 && Math.abs(o.p.y - p.y) < o.p.r + 7)) continue; if (postos.some((o) => o.x0 < x1 + 4 && o.x1 > x0 - 4 && Math.abs(o.y - p.y) < 13)) continue; postos.push({ x0, x1, y: p.y }); return [{ id: y.id, par: des.faixas.indexOf(f) % 2 === 0, t, x: dir > 0 ? x0 : x1, y: f.meio + p.y + 4, fim: dir < 0 }]; } return []; }); }), [des, pos, empresas, W, estreito, x00, lado]);
  return (
    <section className="ees-seccao" aria-labelledby="ees-retrato">
      <TituloSeccao id="ees-retrato" fonte={fonte}>
        {m.nome} de cada empresa em {anos[k]}
        <Info sobre="este gráfico"><Ler>Cada círculo é uma empresa e cada faixa é um setor. {sinal ? `Os círculos azuis, à direita do zero, são as empresas com ${med === "rl" ? "lucro" : "capital próprio positivo"}. Os vermelhos, à esquerda, são as que têm ${med === "rl" ? "prejuízo" : "capital próprio negativo"}.` : "Quanto mais à direita, maior o valor."} O tamanho do círculo é o número de trabalhadores. Cada marca do eixo vale dez vezes a anterior: assim veem‑se as empresas grandes e as pequenas. Toque num círculo para ver o nome e o valor.</Ler>{med === "rl" ? "O resultado líquido é o que sobra (lucro) ou falta (prejuízo) depois de pagas todas as despesas do ano. Nas empresas da saúde, o dinheiro do Orçamento do Estado conta como volume de negócios." : med === "cp" ? "O capital próprio é a diferença entre o que a empresa tem e o que deve. Quando é negativo, deve mais do que tem. As empresas financeiras não têm este valor na fonte." : med === "vn" ? "O volume de negócios é o valor das vendas e dos serviços prestados no ano. Nas empresas da saúde inclui o que o Estado paga pelos cuidados de saúde." : "É o número de trabalhadores no fim do ano. Nos grupos de empresas, inclui as empresas que lhes pertencem."} Em janeiro de 2024 os centros de saúde passaram para as unidades locais de saúde, que ficaram por isso com mais trabalhadores e mais despesa.</Info>
      </TituloSeccao>
      <div className="ees-escolhas"><Seletor legenda="Mostrar" valor={med} onMudar={(v) => setMed(v as MedidaBolha)} opcoes={MEDIDAS.map((y) => ({ valor: y.id, rotulo: y.nome, curto: { rl: "Resultado", cp: "Capital", vn: "Negócios", trab: "Pessoal" }[y.id] }))} /><Correr anos={anos} k={k} setK={setK} ms={1500} /></div>
      <p className="ees-frase" aria-live="polite">{e ? <><LogoEmpresa id={e.id} largura={96} altura={34} area={1700} classe="ees-logo-frase" /><b>{e.curto}</b>: {valor === null ? `sem valor na fonte em ${anos[k]}` : <><b data-n={valor < 0 || undefined}>{dizer(valor)}</b> {sinal ? (med === "rl" ? (valor < 0 ? "de prejuízo" : "de lucro") : "de capital próprio") : med === "vn" ? "de volume de negócios" : ""} em {anos[k]}</>}. <Link href={`/empresas-do-estado/${e.id}`}>Ver a ficha da empresa</Link></> : sinal ? <>Em {anos[k]}, <b>{num(mais)} empresas</b> tiveram {med === "rl" ? "lucro" : "capital próprio positivo"} e <b data-n="">{num(menos)}</b> tiveram {med === "rl" ? "prejuízo" : "capital próprio negativo"}.</> : <>Em {anos[k]}, as {num(com.length)} empresas com valores tinham, no total, <b>{med === "trab" ? `${num(total)} trabalhadores` : `${eurosExtenso(total)} de volume de negócios`}</b>.</>}{sinal && !e && com.length > mais + menos ? ` ${com.length - mais - menos === 1 ? "Uma teve" : `${num(com.length - mais - menos)} tiveram`} ${med === "rl" ? "resultado" : "capital próprio"} igual a zero.` : ""}{sem > 0 && !e ? ` De ${num(sem)} ${sem === 1 ? "empresa" : "empresas"} não há este valor.` : ""}</p>
      <div ref={ref}><div ref={caixa} className="ees-palco">
        <svg viewBox={`0 0 ${L} ${des.A}`} width={L} height={des.A} data-visto={visto ? "" : undefined} role="group" aria-label={`${m.nome} de cada empresa do Estado em ${anos[k]}`} onClick={tocar}>
          {des.faixas.map((f, i) => <g key={f.s}><rect x={0} y={f.topo} width={L} height={f.fim - f.topo} className="ees-faixa" data-par={i % 2 === 0 || undefined} /></g>)}
          <g transform={`translate(${lado} 0)`}>
            {todas.map((v) => { const x = des.x(v); return <g key={v} className="ees-marca" data-zero={v === 0 || undefined}><line x1={x} x2={x} y1={22} y2={des.A - 24} />{escritas.includes(v) && [14, des.A - 6].map((y) => <text key={y} x={Math.max(estreito ? 2 : 10, Math.min(W - 4, x))} y={y} textAnchor={x < 34 ? "start" : x > W - 34 ? "end" : "middle"}>{marca(v, med)}</text>)}</g>; })}
            {empresas.map((y, i) => { const p = pos.get(y.id), f = des.faixas.find((z) => z.s === y.setor)!, v = y.v[med][k]; return p && v !== null ? (
              <g key={y.id} className="ees-bolha" data-n={(sinal && v < 0) || undefined} data-sel={sel === y.id || undefined} data-fora={(sel && sel !== y.id) || undefined} style={{ transform: `translate(${p.x.toFixed(1)}px, ${(f.meio + p.y).toFixed(1)}px)`, "--i": i } as React.CSSProperties} tabIndex={0} role="button" aria-label={`${y.curto}: ${dizer(v)}`} aria-pressed={sel === y.id} data-dica={`${y.curto}\n${dizer(v)}`} onKeyDown={(ev) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); setSel(sel === y.id ? null : y.id); } }}>
                <circle r={p.r} />{SIGLAS[y.id] && SIGLAS[y.id].length * 6.6 < p.r * 2 - 5 && <text textAnchor="middle" y={4}>{SIGLAS[y.id]}</text>}
              </g>) : null; })}
            <g className="ees-nomes" key={`${med}${k}`} data-fora={sel ? "" : undefined}>{nomes.map((n) => <text key={n.id} data-par={n.par || undefined} x={n.x} y={n.y} textAnchor={n.fim ? "end" : "start"}>{n.t}</text>)}</g>
          </g>
          {des.faixas.map((f, i) => <text key={f.s} x={estreito ? 8 : 12} y={estreito ? f.topo + 17 : f.meio + 5} className="ees-setor" data-par={i % 2 === 0 || undefined}>{f.nome}</text>)}
        </svg>
      </div></div>
    </section>
  );
}
