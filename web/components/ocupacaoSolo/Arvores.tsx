"use client";

/** As florestas por espécie: a copa de cada árvore tem a área em proporção com os hectares, e o tracejado é a área na primeira edição. */
import { useMemo, useState } from "react";

import { Correr } from "@/components/graficos/Correr";
import { Info, Ler } from "@/components/Info";
import { Seletor } from "@/components/Seletor";
import { TituloSeccao } from "@/components/TituloSeccao";
import { ARVORES, ha, type IdSerie, pct, type Serie, sinal } from "@/lib/ocupacaoSolo";
import { useAnimadoLista } from "@/lib/useAnimado";
import { useLargura } from "@/lib/useLargura";
import { useVisto } from "@/lib/useVisto";

import { SERIES } from "./OcupacaoSolo";

/** Cada copa: o contorno num quadrado de 100 por 100, a parte do quadrado que ele ocupa (`f`, medida no contorno) e a largura a dividir pela altura (`r`). */
const oval = "M50 0C80 0 100 24 100 52S79 100 50 100 0 80 0 52 20 0 50 0Z", COPAS = {
  alta: { d: "M50 0C72 6 92 30 96 56C99 80 80 100 50 100S1 80 4 56C8 30 28 6 50 0Z", f: 0.691, r: 0.6 },
  larga: { d: "M50 0C74 0 86 10 90 22C99 30 102 56 96 72C90 92 70 100 50 100S10 92 4 72C-2 56 1 30 10 22C14 10 26 0 50 0Z", f: 0.802, r: 1.3 },
  redonda: { d: oval, f: 0.7955, r: 1.02 },
  "guarda-sol": { d: "M50 0C84 0 100 40 100 66C100 88 88 96 74 90C66 100 34 100 26 90C12 96 0 88 0 66C0 40 16 0 50 0Z", f: 0.7746, r: 1.75 },
  cone: { d: "M50 0C58 8 66 24 72 34C70 36 68 36 67 36C76 48 84 60 88 68C85 70 83 70 81 70C88 80 96 88 100 96C80 101 20 101 0 96C4 88 12 80 19 70C17 70 15 70 12 68C16 60 24 48 33 36C32 36 30 36 28 34C34 24 42 8 50 0Z", f: 0.5225, r: 0.72 },
} as const;

export function Arvores({ s, serie, trocar }: { s: Serie; serie: IdSerie; trocar: (x: string) => void }) {
  const [k0, setK] = useState(s.anos.length - 1), k = Math.min(k0, s.anos.length - 1), [ref, L] = useLargura<HTMLDivElement>(1160, 280), [caixa, visto] = useVisto<HTMLDivElement>(0.12);
  // Cada espécie com a área em cada ano; as que não estão na primeira edição começam na seguinte
  const l = useMemo(() => ARVORES.filter((a) => a[serie]).map((a) => { const v = s.anos.map((y) => s.detalhe[y][a[serie]!] ?? null), i = v.findIndex((x) => x !== null); return { ...a, v, i, max: Math.max(...v.map((x) => x ?? 0)) }; }).sort((a, b) => b.max - a.max), [s, serie]);
  const curto = L < 640, minimo = curto ? 84 : 92, filas = curto ? 3 : L < 900 ? 2 : 1, dim = (a: (typeof l)[number], v: number, S: number) => { const c = COPAS[a.copa], area = v / 1e6 / c.f; return { w: Math.sqrt(area * c.r) * S, h: Math.sqrt(area / c.r) * S }; };
  const plano = useMemo(() => {
    const arrumar = (S: number) => { const f: { a: (typeof l)[number]; x: number; w: number }[][] = [[]]; let x = 0; for (const a of l) { const w = Math.max(minimo, dim(a, a.max, S).w + (curto ? 12 : 18)); if (x + w > L && f.at(-1)!.length) { f.push([]); x = 0; } f.at(-1)!.push({ a, x, w }); x += w; } return f; };
    let a = 40, b = curto ? 190 : 400; for (let i = 0; i < 26; i++) { const m = (a + b) / 2; if (arrumar(m).length <= filas) a = m; else b = m; }
    const S = a, f = arrumar(S); let y = 0;
    return { S, filas: f.map((r) => { const sobra = (L - r.reduce((t, o) => t + o.w, 0)) / r.length, alto = Math.max(...r.map((o) => dim(o.a, o.a.max, S).h * 1.24)) + 12, c = y + alto; let x = 0; const itens = r.map((o) => { const w = o.w + sobra, cx = x + w / 2; x += w; return { a: o.a, cx, w }; }); y = c + 92; return { chao: c, itens }; }), H: y };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [l, L]);
  const vis = useAnimadoLista(l.map((a) => (visto ? (a.v[k] ?? 0) : 0)), 800, true);
  return (
    <section className="oso-seccao" aria-labelledby="florestas-por-especie">
      <TituloSeccao id="florestas-por-especie" fonte="Direção‑Geral do Território, Carta de Uso e Ocupação do Solo">
        Área de floresta por espécie em {s.anos[k]}
        <Info sobre="a floresta por espécie"><Ler>A área da copa de cada árvore é proporcional aos hectares ocupados por florestas dessa espécie. O tracejado é a área na primeira carta da série em que a espécie aparece. Se a copa passa para fora do tracejado, a área aumentou. Mova a barra dos anos para ver outra edição.</Ler>Cada floresta conta na espécie que domina. Os sobreiros e as azinheiras dos montados, com cultivo ou pasto por baixo, contam nas superfícies agroflorestais e não estão aqui. Na série de 1995 a 2018, as espécies invasoras são sobretudo acácias, e só estão separadas desde 2007. O desenho das árvores é ilustrativo.</Info>
      </TituloSeccao>
      <div className="oso-comandos"><Seletor legenda="Série de cartas" valor={serie} onMudar={(x) => { trocar(x); setK(99); }} opcoes={SERIES} /><Correr anos={s.anos} k={k} setK={setK} ms={1500} /></div>
      <div className="oso-arvores" data-sem-movimento="" ref={ref}><div ref={caixa}>
        <svg width={L} height={plano.H} role="group" aria-label={`Hectares de floresta por espécie em ${s.anos[k]}`}>
          {plano.filas.map((f, n) => <line key={n} x1={0} x2={L} y1={f.chao} y2={f.chao} />)}
          {plano.filas.flatMap((f) => f.itens.map(({ a, cx }) => { const j = l.indexOf(a), v = Math.max(0, vis[j] ?? 0), m = dim(a, v, plano.S), g = dim(a, a.v[a.i]!, plano.S), tronco = Math.max(5, m.h * 0.24), d = COPAS[a.copa].d, atual = a.v[k], dif = atual !== null && k > a.i ? ((atual - a.v[a.i]!) / a.v[a.i]!) * 100 : null; const lugar = (q: { w: number; h: number }, base: number) => `translate(${cx - q.w / 2} ${f.chao - base - q.h}) scale(${q.w / 100} ${q.h / 100})`; return (
            <g key={a.id} data-dica={atual === null ? `${a.nome}\nSem valor separado em ${s.anos[k]}` : `${a.nome}, ${s.anos[k]}\n${ha(atual)} hectares${dif === null ? "" : `\n${sinal(dif, pct(dif))} desde ${s.anos[a.i]}`}`}>
              {atual !== null && <><rect x={cx - Math.max(1.5, m.w * 0.035)} y={f.chao - tronco - m.h * 0.3} width={Math.max(3, m.w * 0.07)} height={tronco + m.h * 0.3} fill="#7a5534" /><path d={d} transform={lugar(m, tronco)} fill={a.cor} /></>}
              {k !== a.i && atual !== null && <path className="oso-sombra" d={d} transform={lugar(g, tronco + (m.h - g.h) / 2)} />}
              <text x={cx} y={f.chao + 20} className="oso-nome">{a.nome.split(" ").map((t, n) => <tspan key={n} x={cx} dy={n ? 16 : 0}>{t}{" "}</tspan>)}</text><text x={cx} y={f.chao + 55}>{atual === null ? "sem valor" : `${ha(atual)}\u00a0ha`}</text>{dif !== null && <text x={cx} y={f.chao + 72}>{sinal(dif, pct(dif))}</text>}
            </g>); }))}
        </svg>
      </div></div>
    </section>
  );
}
