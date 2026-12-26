"use client";

/** Quem morreu na estrada em autocarros vistos de cima: um por mês, com um lugar por pessoa. Nas outras contas, os autocarros têm 52 lugares e juntam-se por veículo, idade, estrada ou acidente. */
import { useMemo, useState } from "react";

import { Correr } from "@/components/graficos/Correr";
import { Info, Ler } from "@/components/Info";
import { Rolo } from "@/components/Rolo";
import { Seletor } from "@/components/Seletor";
import { TituloSeccao } from "@/components/TituloSeccao";
import { type DadosEstradas, GRUPOS, num, pct } from "@/lib/estradas";
import { useLargura } from "@/lib/useLargura";

const LUGARES = 52, f1 = (v: number) => Math.round(v * 10) / 10;
interface Monte { n: number; nome: string; curto?: string }
export function Autocarros({ anos, dims }: Pick<DadosEstradas, "anos" | "dims">) {
  const [k, setK] = useState(anos.length - 1), [g, setG] = useState(-1), [ref, L] = useLargura<HTMLDivElement>(1160), curto = L < 700, porMes = g < 0;
  const { montes, total } = useMemo(() => {
    const a = String(anos[k]), total = (dims.nat.v[a].M as number[]).reduce((s, v) => s + v, 0);
    if (g < 0) return { total, montes: dims.mes.n.map((nome, i): Monte => ({ nome, curto: nome.slice(0, 3), n: dims.mes.v[a].M![i] ?? 0 })) };
    // Os valores em segredo estatístico não se deduzem: juntam-se todos num só grupo
    const G = GRUPOS[g], v = dims[G.k].v[a].M!, sabe: Monte[] = v.flatMap((n, i) => (n === null ? [] : [{ n, nome: G.nomes[i] }])), resto = v.flatMap((n, i) => (n === null ? [G.nomes[i]] : []));
    if (resto.length) sabe.push({ n: total - sabe.reduce((s, o) => s + o.n, 0), nome: resto.join(" ou ").replace("Sem informação", "sem informação") });
    return { total, montes: sabe.filter((o) => o.n > 0) };
  }, [dims, anos, k, g]);
  // As medidas de um autocarro: a faixa, a carroçaria, quatro lugares por fila com um corredor ao meio
  const porLinha = curto ? 6 : 12, F = porMes ? L / porLinha : curto ? 55 : 76, B = Math.min(porMes ? 70 : 60, F * (curto ? 0.8 : 0.74)), folga = B * 0.1, corredor = B * 0.13, s = (B - 2 * folga - corredor) / 4, passo = s * 1.2, frente = B * 0.4, tras = B * 0.12;
  const comprido = (n: number) => frente + Math.ceil(n / 4) * passo + tras;
  const { postos, faixas, H } = useMemo(() => {
    const cap = porMes ? 1e6 : LUGARES, legenda = porMes ? 58 : curto ? 92 : 84, quantos = (n: number) => Math.ceil(n / cap), larg = (n: number) => (porMes ? F : Math.max(quantos(n) * F, curto ? 86 : 116)), vao = porMes ? 0 : curto ? 6 : 26, linhas: number[][] = []; let l: number[] = [], w = 0;
    montes.forEach((o, i) => { const a = larg(o.n) + (l.length ? vao : 0); if (l.length && (porMes ? l.length === porLinha : w + a > L)) { linhas.push(l); l = []; w = 0; } l.push(i); w += larg(o.n) + (l.length > 1 ? vao : 0); }); if (l.length) linhas.push(l);
    // Por mês, o espaço é o do mês mais comprido de todos os anos, para nada saltar quando o ano muda
    const topo = porMes ? Math.max(...anos.flatMap((a) => dims.mes.v[String(a)].M!.map((v) => v ?? 0))) : LUGARES, alto = comprido(topo) + 14, postos: { x: number; w: number; y: number }[] = [], faixas: { x: number; y: number; h: number }[] = []; let y = 0;
    for (const f of linhas) {
      const soma = f.reduce((t, i) => t + larg(montes[i].n), 0), sobra = porMes || f.length < 2 ? (porMes ? 0 : Math.max(0, (L - soma) / 2)) : Math.min(curto ? 40 : 90, (L - soma) / (f.length - 1)); let x = porMes ? 0 : f.length < 2 ? sobra : Math.max(0, (L - soma - sobra * (f.length - 1)) / 2);
      f.forEach((i, j) => { postos[i] = { x, w: larg(montes[i].n), y: y + alto }; x += larg(montes[i].n) + sobra; if (j < f.length - 1) faixas.push({ x: x - sobra / 2, y, h: alto }); });
      y += alto + legenda;
    }
    return { postos, faixas, H: y };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [montes, porMes, L, curto, F]);
  const pior = montes.reduce((p, o) => (o.n > p.n ? o : p));
  return (
    <section className="est-heroi" data-fundo="marinho" aria-labelledby="est-autocarros">
      <TituloSeccao id="est-autocarros">Mortes na estrada em cada mês<Info sobre="estas contas"><Ler>Cada autocarro representa um mês, ou outro grupo escolhido nos botões, e cada lugar ocupado é uma pessoa que morreu na estrada. O comprimento é proporcional ao número de mortes.</Ler>Cada lugar é uma pessoa que morreu num acidente de viação, no local ou nos 30 dias seguintes, em todo o país. É a definição usada pela União Europeia para comparar países. Os autocarros servem apenas para representar a quantidade: não significa que as pessoas viajassem num autocarro. Por segredo estatístico, a ANSR não divulga alguns números pequenos: esses grupos aparecem juntos.</Info></TituloSeccao>
      <p className="est-total" aria-live="polite"><b><Rolo texto={num(total)} sempre /></b><span>pessoas morreram nas estradas portuguesas em {anos[k]}. São {num(total / 12)} por mês, o equivalente à lotação de um autocarro.</span></p>
      <div className="est-comandos"><Seletor legenda="Agrupar por" valor={String(g)} onMudar={(v) => setG(Number(v))} opcoes={[{ valor: "-1", rotulo: "Mês" }, ...GRUPOS.map((o, i) => ({ valor: String(i), rotulo: o.n, curto: o.curto }))]} /><Correr anos={anos} k={k} setK={setK} ms={1900} /></div>
      <div className="est-estrada" ref={ref} style={{ height: H, "--s": `${f1(s)}px` } as React.CSSProperties}><div key={g}>
        {faixas.map((f, i) => <i key={i} className="est-risca" style={{ left: f1(f.x), top: f.y, height: f.h }} />)}
        {montes.map((o, i) => { const p = postos[i], cap = porMes ? o.n : LUGARES, q = Math.ceil(o.n / Math.max(1, cap)); return (
          <div key={i} className="est-monte" style={{ transform: `translate(${f1(p.x)}px, ${f1(p.y)}px)`, width: f1(p.w), "--i": i } as React.CSSProperties} data-dica={`${o.nome}: ${num(o.n)} pessoas\n${pct((o.n / total) * 100)} do total de ${anos[k]}`}>
            {Array.from({ length: q }, (_, b) => { const n = Math.min(cap, o.n - b * cap); return (
              <span key={b} className="est-bus" style={{ left: f1((p.w - q * F) / 2 + b * F + (F - B) / 2), width: f1(B), height: f1(comprido(n)), padding: `${f1(frente)}px ${f1(folga)}px 0`, borderRadius: `${f1(B * 0.26)}px ${f1(B * 0.26)}px ${f1(B * 0.14)}px ${f1(B * 0.14)}px`, "--b": b } as React.CSSProperties}>
                <u style={{ height: f1(frente * 0.56), inset: `${f1(B * 0.07)}px ${f1(B * 0.09)}px auto` }} />
                <span style={{ gridTemplateColumns: `repeat(2, ${f1(s)}px) ${f1(corredor)}px repeat(2, ${f1(s)}px)`, gridAutoRows: `${f1(passo)}px` }}>{Array.from({ length: n }, (_, j) => <i key={j} style={{ gridColumn: [1, 2, 4, 5][j % 4] }} />)}</span>
              </span>); })}
            <p><b>{num(o.n)}</b>{curto && o.curto ? o.curto : o.nome}{!porMes && <small>{pct((o.n / total) * 100)}</small>}</p>
          </div>); })}
      </div></div>
      <p className="est-pior">{porMes ? <>{pior.nome} foi o mês com mais mortes, {num(pior.n)}. O comprimento do autocarro é proporcional ao número de mortes.</> : <>Cada autocarro representa {LUGARES} pessoas.</>}</p>
    </section>
  );
}
