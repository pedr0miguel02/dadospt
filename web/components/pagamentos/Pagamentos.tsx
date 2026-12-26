"use client";

/** Os pagamentos ao longo dos anos: a evolução de cada tipo, as compras por cada levantamento, os meses do ano e os cartões ativos. */
import { useMemo, useState } from "react";

import { LinhaAnos } from "@/components/graficos/LinhaAnos";
import { Info, Ler } from "@/components/Info";
import { Seletor } from "@/components/Seletor";
import { TituloSeccao } from "@/components/TituloSeccao";
import { MESES } from "@/lib/obitosTipos";
import { anosCompletos, comprasPorLevantamento, type DadosPagamentos, eur, num, type Operacao, pct, sazonalidade } from "@/lib/pagamentos";
import { useAnimado } from "@/lib/useAnimado";
import { useLargura } from "@/lib/useLargura";
import { useVisto } from "@/lib/useVisto";

const SERIES: { id: Operacao; nome: string; cor: string }[] = [
  { id: "compras", nome: "Compras com cartão", cor: "var(--azulejo)" }, { id: "levantamentos", nome: "Levantamentos", cor: "var(--mpg-coral)" }, { id: "transferencias", nome: "Transferências a crédito", cor: "var(--mpg-amarelo)" },
  { id: "imediatas", nome: "Transferências imediatas", cor: "var(--mpg-verde)" }, { id: "debitos", nome: "Débitos diretos", cor: "var(--mpg-roxo)" },
];

/** Uma faixa por tipo de operação, todas com os mesmos anos e um só cursor. Cada faixa tem a sua escala, desde zero. */
export function Evolucao({ d, fonte }: { d: DadosPagamentos; fonte: string }) {
  const [q, setQ] = useState("q"), t = useMemo(() => SERIES.map((s) => ({ ...s, a: anosCompletos(d, s.id) })), [d]), anos = t[0].a.map((x) => x.ano), [k, setK] = useState(anos.length - 1), [caixa, L] = useLargura<HTMLDivElement>(760), [ref, visto] = useVisto<HTMLDivElement>(0.15);
  const A = 92, valor = (x: { q: number | null; v: number | null }) => (x.q === null || x.v === null ? null : q === "q" ? x.q / 1000 : q === "v" ? x.v / 1000 : (x.v * 1000) / x.q), f = (x: number) => (q === "q" ? `${num(x, x < 10 ? 1 : 0)} milhões` : q === "v" ? `${num(x, 1)} mil M€` : eur(x)), x = (i: number) => 6 + (i / (anos.length - 1)) * (L - 12);
  const mover = (e: React.PointerEvent) => { const b = e.currentTarget.getBoundingClientRect(); setK(Math.max(0, Math.min(anos.length - 1, Math.round(((e.clientX - b.left - 6) / (b.width - 12)) * (anos.length - 1))))); };
  return (
    <section className="mpg-seccao" aria-labelledby="mpg-evolucao">
      <TituloSeccao id="mpg-evolucao" fonte={fonte}>
        Evolução de cada meio de pagamento, desde {anos[0]}
        <Info sobre="este gráfico"><Ler>Cada faixa é um tipo de operação, do primeiro ao último ano. Os valores à esquerda são os do ano escolhido: passe o rato ou toque no gráfico para mudar o ano. Cada faixa tem a sua escala, por isso a altura serve para ver a evolução e não para comparar faixas entre si.</Ler>Inclui apenas os anos com os doze meses publicados. Nem todas as operações têm dados desde {anos[0]}: as transferências imediatas começam em setembro de 2018. Desde o final de 2024, as transferências feitas em caixas automáticas e por MB WAY passaram a contar como transferências imediatas.</Info>
      </TituloSeccao>
      <div className="mpg-escolha"><Seletor legenda="Mostrar" valor={q} onMudar={setQ} opcoes={[{ valor: "q", rotulo: "Número de operações", curto: "Número" }, { valor: "v", rotulo: "Valor total", curto: "Valor" }, { valor: "m", rotulo: "Valor médio" }]} /></div>
      <p className="mpg-frase" aria-live="polite">{q === "q" ? "Número de operações" : q === "v" ? "Valor total, em milhares de milhões de euros," : "Valor médio de cada operação"} em <b>{anos[k]}</b>.</p>
      <div className="mpg-faixas" ref={ref} data-visto={visto ? "" : undefined}>
        {t.map((s, n) => {
          const v = s.a.map(valor), max = Math.max(...v.map((y) => y ?? 0)), y = (z: number) => 8 + (1 - z / max) * (A - 10), prim = v.findIndex((z) => z !== null), dl = v.map((z, i) => (z === null ? "" : `${i === prim ? "M" : "L"}${x(i).toFixed(1)} ${y(z).toFixed(1)}`)).join(""), aqui = v[k];
          return (
            <div key={s.id} className="mpg-faixa" style={{ "--c": s.cor, "--n": n } as React.CSSProperties}>
              <p><span>{s.nome}</span><b>{aqui === null ? "sem dados" : f(aqui)}</b></p>
              <div ref={n ? undefined : caixa}><svg viewBox={`0 0 ${L} ${A}`} height={A} width={L} role="img" aria-label={`${s.nome}, de ${anos[prim]} a ${anos.at(-1)}`} onPointerDown={mover} onPointerMove={(e) => { if (e.pointerType === "mouse" || e.buttons) mover(e); }}>
                <path d={`${dl}L${x(anos.length - 1)} ${A - 2}L${x(prim)} ${A - 2}Z`} className="m" /><path d={dl} className="l" pathLength={1} />
                <line x1={x(k)} x2={x(k)} y1={0} y2={A} className="g" />{aqui !== null && <circle cx={x(k)} cy={y(aqui)} r={6} className="p" />}
              </svg></div>
            </div>
          );
        })}
        <div className="mpg-anos" aria-hidden="true"><i /><p>{anos.map((a, i) => ((anos.length - 1 - i) % (L < 420 ? 8 : 4) === 0 ? <span key={a} style={{ left: `${(x(i) / L) * 100}%` }} data-lim={i === anos.length - 1 ? "fim" : i === 0 ? "ini" : undefined}>{a}</span> : null))}</p></div>
      </div>
    </section>
  );
}

/** Um levantamento e as compras feitas no mesmo período: a nota de um lado, os cartões do outro. */
export function CartoesPorNota({ d, fonte }: { d: DadosPagamentos; fonte: string }) {
  const t = useMemo(() => comprasPorLevantamento(d), [d]), [k, setK] = useState(t.length - 1), [ref, visto] = useVisto<HTMLDivElement>(0.3), n = useAnimado(visto ? t[k].n : 0), max = Math.ceil(Math.max(...t.map((x) => x.n)));
  return (
    <section className="mpg-seccao" aria-labelledby="mpg-nota">
      <TituloSeccao id="mpg-nota" fonte={`${fonte}; contas do Lusómetro`}>
        Compras com cartão por cada levantamento
        <Info sobre="esta relação"><Ler>A nota representa um levantamento em numerário. Cada cartão a cores representa uma compra com cartão feita no mesmo ano. O último cartão pode estar preenchido apenas parcialmente.</Ler>É o número de compras com cartão dividido pelo número de levantamentos, em cada ano. Não mede quantas compras são pagas em dinheiro, porque esses pagamentos não ficam registados.</Info>
      </TituloSeccao>
      <p className="mpg-frase" aria-live="polite">Em {t[k].ano} fizeram‑se <b>{num(t[k].n, 1)} compras com cartão</b> por cada levantamento em numerário.</p>
      <div className="mpg-relacao" ref={ref}>
        <svg viewBox="0 0 180 96" className="mpg-notas" role="img" aria-label="Uma nota: um levantamento"><rect x={1} y={1} width={178} height={94} rx={9} /><rect x={10} y={10} width={160} height={76} rx={5} className="b" /><circle cx={90} cy={48} r={25} className="c" /><path d="M103 38a16 16 0 1 0 0 20M78 45h17M78 52h17" className="e" /><circle cx={28} cy={26} r={6} className="p" /><circle cx={152} cy={70} r={6} className="p" /></svg>
        <span className="mpg-igual">{num(t[k].n, 1)}</span>
        <ul className="mpg-baralho" aria-hidden="true">{Array.from({ length: max }, (_, i) => <li key={i} style={{ "--f": Math.max(0, Math.min(1, n - i)), "--i": i } as React.CSSProperties}><svg viewBox="0 0 96 60"><rect width={96} height={60} rx={8} className="fundo" /><g className="cheio"><rect width={96} height={60} rx={8} /><rect x={10} y={18} width={17} height={13} rx={3} className="chip" /><path d="M10 44h34M52 44h16" /></g></svg></li>)}</ul>
      </div>
      <label className="mpg-desliza" data-sem-imagem><span>{t[0].ano}</span><input type="range" min={0} max={t.length - 1} value={k} onChange={(e) => setK(+e.target.value)} aria-label="Ano" aria-valuetext={`${t[k].ano}: ${num(t[k].n, 1)} compras por levantamento`} style={{ "--p": `${(k / (t.length - 1)) * 100}%` } as React.CSSProperties} /><span>{t.at(-1)!.ano}</span></label>
    </section>
  );
}

const QUAIS: { id: Operacao; nome: string; curto: string }[] = [
  { id: "compras", nome: "Compras com cartão", curto: "Compras" }, { id: "levantamentos", nome: "Levantamentos", curto: "Levantamentos" }, { id: "comprasEstrangeiros", nome: "Compras com cartões estrangeiros", curto: "Cartões estrangeiros" },
];
const LIMITES = [80, 92, 100, 108, 125], cl = (v: number) => { const k = LIMITES.findIndex((x) => v < x); return k < 0 ? 5 : k; };
const difer = (v: number) => (Math.abs(v - 100) < 0.5 ? "igual à média do ano" : `${pct(Math.abs(v - 100), 0)} ${v > 100 ? "acima" : "abaixo"} da média do ano`);

/** Os meses de cada ano comparados com o mês médio do mesmo ano. */
export function MesesDoAno({ d, fonte }: { d: DadosPagamentos; fonte: string }) {
  const [op, setOp] = useState<Operacao>("compras"), l = useMemo(() => sazonalidade(d, op), [d, op]), [sel, setSel] = useState<[number, number]>([l.length - 1, 11]), [ref, visto] = useVisto<HTMLDivElement>(0.15), a = l[Math.min(sel[0], l.length - 1)], v = a.v[sel[1]]!;
  return (
    <section className="mpg-seccao" aria-labelledby="mpg-meses">
      <TituloSeccao id="mpg-meses" fonte={`${fonte}; contas do Lusómetro`}>
        Pagamentos ao longo do ano
        <Info sobre="este mapa de cores"><Ler>Cada linha é um ano e cada coluna é um mês. A cor compara o número de operações por dia desse mês com a média do mesmo ano: quanto mais escura, mais operações do que o habitual. Toque num quadrado para ver a diferença.</Ler>A comparação é feita por dia, para que os meses mais curtos não pareçam ter menos operações. Em 2020 e 2021, as restrições da pandemia de COVID‑19 alteraram a distribuição ao longo do ano.</Info>
      </TituloSeccao>
      <div className="mpg-escolha"><Seletor legenda="Operação" valor={op} onMudar={(x) => setOp(x as Operacao)} opcoes={QUAIS.map((x) => ({ valor: x.id, rotulo: x.nome, curto: x.curto }))} /></div>
      <p className="mpg-frase" aria-live="polite">{MESES[sel[1]].replace(/^./, (c) => c.toUpperCase())} de {a.ano}: <b>{difer(v)}</b>.</p>
      <div className="mpg-grelha" ref={ref} data-visto={visto ? "" : undefined} role="group" aria-label={`${QUAIS.find((x) => x.id === op)!.nome} por mês, em relação à média de cada ano`}>
        <span />{MESES.map((m) => <span key={m} className="mpg-cab"><i>{m.slice(0, 1)}</i><b>{m.slice(0, 3)}</b></span>)}
        {[...l].reverse().map((x) => { const k = l.indexOf(x); return [<span key={x.ano} className="mpg-ano">{x.ano}</span>, ...x.v.map((y, j) => <button key={`${x.ano}${j}`} type="button" tabIndex={-1} aria-label={`${MESES[j]} de ${x.ano}: ${difer(y!)}`} data-c={cl(y!)} data-sel={(k === sel[0] && j === sel[1]) || undefined} style={{ "--d": j * 26 + (l.length - k) * 14 } as React.CSSProperties} onPointerEnter={(e) => { if (e.pointerType === "mouse") setSel([k, j]); }} onClick={() => setSel([k, j])} data-dica={`${MESES[j].replace(/^./, (c) => c.toUpperCase())} de ${x.ano}\n${difer(y!)}`} />)]; })}
      </div>
      <ul className="mpg-classes" aria-label="Diferença para a média do ano">{["20 % ou mais abaixo", "8 a 20 % abaixo", "até 8 % abaixo", "até 8 % acima", "8 a 25 % acima", "25 % ou mais acima"].map((t, k) => <li key={t}><i data-c={k} />{t.replaceAll(" %", "\u00a0%")}</li>)}</ul>
    </section>
  );
}

export function CartoesAtivos({ d, fonte }: { d: DadosPagamentos; fonte: string }) {
  const c = d.cartoes, linhas = [{ nome: "Cartões ativos", cor: "var(--azulejo)", valores: c.total.map((x) => x / 1000) }, { nome: "Com função de débito", cor: "var(--mpg-verde)", valores: c.debito.map((x) => x / 1000) }, { nome: "Com função de crédito", cor: "var(--mpg-coral)", valores: c.credito.map((x) => x / 1000) }];
  return (
    <section className="mpg-seccao" aria-labelledby="mpg-cartoes">
      <TituloSeccao id="mpg-cartoes" fonte={fonte}>
        Cartões de pagamento ativos
        <Info sobre="estes números"><Ler>Cada linha mostra os cartões ativos no final de cada ano, em milhões.</Ler>Um cartão com função de débito e de crédito conta nas duas linhas, e por isso a soma das duas é superior ao total. Nos dados até 2012, cada cartão está contado numa só função: é essa mudança que explica a subida dos cartões de débito em 2013.</Info>
      </TituloSeccao>
      <LinhaAnos anos={c.anos.map(String)} linhas={linhas} altura={280} formatar={(x) => `${num(x, x % 1 ? 1 : 0)} milhões`} rotulo="Cartões ativos no final de cada ano" />
    </section>
  );
}

