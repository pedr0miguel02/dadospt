"use client";

/** O jogo online, trimestre a trimestre: o que fica de apostar outra vez, a receita e o imposto, as contas autoexcluídas, em que se aposta e as idades. */
import { useEffect, useRef, useState } from "react";

import { Correr } from "@/components/graficos/Correr";
import { Info, Ler } from "@/components/Info";
import { Rolo } from "@/components/Rolo";
import { Seletor } from "@/components/Seletor";
import { TituloSeccao } from "@/components/TituloSeccao";
import { type AnoJogo, type DadosJogo, eur, nomeT, num, pct } from "@/lib/jogo";
import { useLargura } from "@/lib/useLargura";
import { useVisto } from "@/lib/useVisto";

const FONTE = "SRIJ, Turismo de Portugal, atividade do jogo online";
const VEZES = 60;

/** Cem euros apostados outra vez e outra vez: em média, perde‑se em cada volta a mesma parte. */
function Voltas({ partes, ano }: { partes: AnoJogo[]; ano: number }) {
  const [q, setQ] = useState<"casino" | "desporto">("casino"), [n, setN] = useState(20), p = partes.find((x) => x.id === q)!, [ref, visto] = useVisto<HTMLDivElement>(0.25);
  const resto = (k: number) => 100 * (1 - p.fica / 100) ** k, aqui = resto(n), cor = q === "casino" ? "casino" : "desporto";
  return (
    <section className="jog-seccao" aria-labelledby="jog-voltas">
      <TituloSeccao id="jog-voltas" fonte={`${FONTE}; contas do Lusómetro`}>
        E se apostar outra vez o que sobrou?
        <Info sobre="esta conta"><Ler>Cada barra é o que resta, em média, de 100 euros depois de os apostar mais uma vez. As barras a cor vão até à volta escolhida. Quanto mais depressa descem, mais se perde em cada aposta.</Ler>É uma conta simples: em cada aposta perde‑se a parte que se perdeu, em média, de tudo o que se apostou em {ano}: {eur(partes.find((x) => x.id === "casino")!.fica, 2)} em cada 100 no casino e {eur(partes.find((x) => x.id === "desporto")!.fica, 2)} nas apostas desportivas. Numa aposta sozinha pode perder‑se tudo ou ganhar‑se muito mais; a média só se nota ao fim de muitas. A parte que se perde muda também de jogo para jogo.</Info>
      </TituloSeccao>
      <div className="jog-escolha"><Seletor legenda="Jogo" valor={q} onMudar={(v) => setQ(v as "casino" | "desporto")} opcoes={[{ valor: "casino", rotulo: "Casino" }, { valor: "desporto", rotulo: "Apostas desportivas", curto: "Desporto" }]} /></div>
      <p className="jog-frase" aria-live="polite">Quem apostar 100 euros e voltar a apostar tudo o que sobra, ao fim de <b>{n} {n === 1 ? "vez" : "vezes"}</b> fica, em média, com <b>{eur(aqui, aqui < 10 ? 2 : 0)}</b>.</p>
      <div ref={ref} className="jog-voltas" data-cor={cor} data-visto={visto ? "" : undefined} aria-hidden="true">{Array.from({ length: VEZES + 1 }, (_, k) => <button key={k} type="button" tabIndex={-1} data-ate={k <= n ? "" : undefined} data-sel={k === n ? "" : undefined} onPointerEnter={(e) => { if (e.pointerType === "mouse") setN(Math.max(1, k)); }} onClick={() => setN(Math.max(1, k))} data-dica={k ? `Depois de ${k} ${k === 1 ? "aposta" : "apostas"}: ${eur(resto(k), 2)}` : "No início: 100 €"}><i style={{ height: `${resto(k).toFixed(2)}%`, transitionDelay: visto ? "0ms" : `${k * 12}ms` }} /></button>)}</div>
      <label className="jog-desliza" data-sem-imagem><span>Número de apostas</span><input type="range" className="jog-deslizar" min={1} max={VEZES} value={n} onChange={(e) => setN(Number(e.target.value))} aria-valuetext={`${n} apostas: sobram ${eur(aqui, 2)}`} style={{ "--p": `${(((n - 1) / (VEZES - 1)) * 100).toFixed(2)}%` } as React.CSSProperties} /></label>
    </section>
  );
}

/** O que os jogadores perderam em cada trimestre (a receita bruta das casas de jogo), no casino e no desporto, ou o imposto cobrado. */
function Trimestres({ d }: { d: DadosJogo }) {
  const [q, setQ] = useState("receita"), u = d.trimestres.length - 1, [sel, setSel] = useState(u), [caixa, L] = useLargura<HTMLDivElement>(1100), [ref, visto] = useVisto<HTMLDivElement>(0.2);
  const A = L < 560 ? 280 : 340, m = { c: 26, b: 46 }, n = d.trimestres.length, passo = L / n, larg = Math.min(58, passo * 0.72), imp = q === "imposto", topo = Math.max(...(imp ? d.imposto : d.receita.total)) * 1.04, H = A - m.c - m.b, y = (v: number) => (v / topo) * H;
  const total = imp ? d.imposto[sel] : d.receita.total[sel], homo = sel >= 4 ? (total / (imp ? d.imposto[sel - 4] : d.receita.total[sel - 4]) - 1) * 100 : null, anos = [...new Set(d.trimestres.map((t) => t.slice(0, 4)))];
  return (
    <section className="jog-seccao" aria-labelledby="jog-trimestres">
      <TituloSeccao id="jog-trimestres" fonte={FONTE}>
        Quanto se perde em cada trimestre
        <Info sobre="estes valores"><Ler>Cada coluna é um trimestre. A altura é o dinheiro que os jogadores perderam, já descontados os prémios, ou a parte que o Estado cobrou em imposto. A cor separa o que se perdeu no casino e nas apostas desportivas.</Ler>O que os jogadores perdem é o que se apostou menos o que se pagou em prémios. É a receita bruta das casas de jogo, antes de impostos e de custos: não é o lucro delas. Casino junta todos os jogos de fortuna ou azar: máquinas, roleta, banca francesa, blackjack, crash, póquer e bingo. Só conta o jogo autorizado; o ilegal, por definição, não aparece aqui.</Info>
      </TituloSeccao>
      <div className="jog-escolha"><Seletor legenda="Ver" valor={q} onMudar={setQ} opcoes={[{ valor: "receita", rotulo: "Perdas dos jogadores", curto: "Perdas" }, { valor: "imposto", rotulo: "Imposto cobrado", curto: "Imposto" }]} /></div>
      <p className="jog-frase" aria-live="polite">No {nomeT(d.trimestres[sel])} {imp ? "o Estado cobrou" : "os jogadores perderam"} <b>{num(total, 1)} milhões de euros</b>{imp ? " de imposto" : ""}{homo !== null && <>, {homo >= 0 ? "mais" : "menos"} {pct(Math.abs(homo), 1)} do que um ano antes</>}.{!imp && <> Foram {num(d.receita.casino[sel], 1)} no casino e {num(d.receita.desporto[sel], 1)} em apostas desportivas.</>}</p>
      <div ref={ref}><div ref={caixa}><svg viewBox={`0 0 ${L} ${A}`} width={L} height={A} className="jog-colunas" data-visto={visto ? "" : undefined} role="img" aria-label={`${imp ? "Imposto" : "Perdas dos jogadores"} por trimestre, em milhões de euros`}>
        {d.trimestres.map((t, k) => { const x = passo * k + (passo - larg) / 2, c = imp ? 0 : y(d.receita.casino[k]), s = imp ? y(d.imposto[k]) : y(d.receita.desporto[k]), chao = A - m.b, v = imp ? d.imposto[k] : d.receita.total[k]; return (
          <g key={t} data-sel={k === sel ? "" : undefined} style={{ "--k": k } as React.CSSProperties}>
            {!imp && <rect x={x} y={chao - c} width={larg} height={Math.max(0, c)} className="jog-col" data-c="casino" />}
            <rect x={x} y={chao - c - s - (imp ? 0 : 2)} width={larg} height={s} rx={Math.min(6, larg / 4)} className="jog-col" data-c={imp ? "imposto" : "desporto"} />
            {(k === sel || L > 860) && <text x={x + larg / 2} y={chao - c - s - 9} textAnchor="middle" className="jog-valor">{num(v, L > 860 ? 1 : 0)}</text>}
            <text x={x + larg / 2} y={A - 26} textAnchor="middle" className="jog-eixo">{t.slice(6)}{L > 640 ? ".º T" : ""}</text>
            <rect x={passo * k} y={0} width={passo} height={A} fill="transparent" onPointerEnter={() => setSel(k)} onClick={() => setSel(k)} data-dica={imp ? `${nomeT(t)}\nImposto: ${num(d.imposto[k], 1)} milhões de euros` : `${nomeT(t)}\nCasino: ${num(d.receita.casino[k], 1)} M€\nDesporto: ${num(d.receita.desporto[k], 1)} M€\nTotal: ${num(d.receita.total[k], 1)} M€`} />
          </g>); })}
        {anos.map((a) => { const i = d.trimestres.findIndex((t) => t.startsWith(a)), f = d.trimestres.filter((t) => t.startsWith(a)).length; return <g key={a}><line x1={passo * i + 5} x2={passo * (i + f) - 5} y1={A - 19} y2={A - 19} className="jog-ano-l" /><text x={passo * (i + f / 2)} y={A - 3} textAnchor="middle" className="jog-ano">{a}</text></g>; })}
      </svg></div></div>
      {!imp && <ul className="jog-chave"><li><i data-c="casino" />Casino</li><li><i data-c="desporto" />Apostas desportivas</li></ul>}
    </section>
  );
}

/** Cada porta fechada são dez mil contas cujo dono pediu para não o deixarem jogar. */
function Portas({ d }: { d: DadosJogo }) {
  const u = d.trimestres.length - 1, [k, setK] = useState(u), v = d.autoexcluidos[k], n = Math.round(v / 10), max = Math.round(Math.max(...d.autoexcluidos) / 10), [ref, visto] = useVisto<HTMLDivElement>(0.3), jaAndou = useRef(false);
  // Quando a secção aparece, as portas fecham-se uma vez, do primeiro trimestre até hoje
  useEffect(() => {
    if (!visto || jaAndou.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    jaAndou.current = true; let i = 0; setK(0);
    const t = setInterval(() => { i += 1; setK(i); if (i >= u) clearInterval(t); }, 170);
    return () => clearInterval(t);
  }, [visto, u]);
  return (
    <section className="jog-portas" aria-labelledby="jog-fora">
      <TituloSeccao id="jog-fora" fonte={FONTE}>
        Quem pediu para não o deixarem jogar
        <Info sobre="a autoexclusão"><Ler>Cada porta fechada são dez mil contas de pessoas que pediram para ficar impedidas de jogar. Arraste o trimestre, ou deixe‑o andar, para ver as portas a fechar.</Ler>Qualquer pessoa pode pedir ao regulador, ou a cada sítio, para ficar impedida de jogar, por um prazo ou sem prazo. Contam‑se contas e não pessoas: quem tem conta em três sítios e pede para sair de todos conta três vezes.</Info>
      </TituloSeccao>
      <Correr anos={d.trimestres.map((t) => `${t.slice(6)}.º T ${t.slice(0, 4)}`)} k={k} setK={setK} ms={520} rotulo="Trimestre" />
      <div className="jog-portas-corpo" ref={ref}>
        <p className="jog-grande" aria-live="polite"><b><Rolo texto={num(v, 1)} sempre /></b><span>mil contas autoexcluídas no fim do {nomeT(d.trimestres[k])}: {num((v / d.contas[k]) * 100, 1)} por cada 100 contas abertas.</span></p>
        <div className="jog-parede" role="img" aria-label={`${n} portas fechadas, cada uma com dez mil contas`}>{Array.from({ length: max }, (_, i) => <svg key={i} viewBox="0 0 30 46" data-fechada={i < n ? "" : undefined} style={{ "--i": i } as React.CSSProperties} aria-hidden="true"><path d="M2 45V4a3 3 0 0 1 3-3h20a3 3 0 0 1 3 3v41z" className="jog-vao" /><g className="jog-folha"><path d="M3.5 44.5V5a2.5 2.5 0 0 1 2.5-2.5h18a2.5 2.5 0 0 1 2.5 2.5v39.5z" /><path d="M8 8h14v12H8zM8 25h14v14H8z" className="jog-almofada" /><circle cx={23.2} cy={23.5} r={1.7} className="jog-macaneta" /></g></svg>)}</div>
      </div>
      <p className="jog-ajuda">Para quem precisa de ajuda, ou quer ajudar alguém, a <a href="https://www.icad.pt/Page/Index/21">Linha 1414</a> é anónima, gratuita e confidencial: dias úteis, das 10 às 18 horas. A autoexclusão pede‑se no <a href="https://www.srij.turismodeportugal.pt/">site do regulador</a> e vale em todos os sítios autorizados.</p>
    </section>
  );
}

/** Em que se aposta: duas barras de cem por cento. */
function EmQue({ d }: { d: DadosJogo }) {
  const l = [["Nas apostas desportivas", d.modalidades.partes, "desporto"], ["No casino", d.jogos.partes, "casino"]] as const;
  return (
    <section className="jog-seccao" aria-labelledby="jog-que">
      <TituloSeccao id="jog-que" fonte={FONTE} ler={<>Cada barra é todo o dinheiro apostado, no desporto ou no casino. Quanto mais larga a parte, mais dinheiro foi para esse jogo.</>}>Em que se aposta</TituloSeccao>
      <div className="jog-que">{l.map(([n, p, c]) => <div key={n}><h3>{n}</h3><div className="jog-barra" data-c={c}>{p.map(([x, v], i) => <i key={x} style={{ width: `${v}%`, "--i": i } as React.CSSProperties} data-dica={`${x}: ${pct(v, 1)}`} />)}</div><ul>{p.map(([x, v], i) => <li key={x}><i data-c={c} style={{ "--i": i } as React.CSSProperties} />{x}<b>{pct(v, 1)}</b></li>)}</ul></div>)}</div>
      <p className="jog-nota">Partes do dinheiro apostado no {nomeT(d.modalidades.trimestre)}.</p>
    </section>
  );
}

/** As idades: à esquerda todas as contas, à direita as que se abriram no trimestre. */
function Idades({ d }: { d: DadosJogo }) {
  const i = d.idades, max = Math.max(...i.novas, ...i.todas);
  return (
    <section className="jog-seccao" aria-labelledby="jog-idades">
      <TituloSeccao id="jog-idades" fonte={FONTE}>
        De que idades são as contas
        <Info sobre="as idades"><Ler>Cada linha é um grupo de idades. Para a esquerda, a parte que tem de todas as contas; para a direita, a parte das que se abriram nesse trimestre. Se a barra da direita é maior, esse grupo está a crescer.</Ler>Valores do {nomeT(i.trimestre)}. A parte dos 45 aos 54 anos é o que falta aos outros grupos para 100. A mesma pessoa pode ter conta em vários sítios e conta em cada um. Só se pode jogar a partir dos 18 anos.</Info>
      </TituloSeccao>
      <div className="jog-idades"><p><span>Todas as contas</span><span /><span>Contas novas</span></p>{i.grupos.map((g, k) => <div key={g} data-dica={`${g} anos\nTodas as contas: ${pct(i.todas[k], 1)}\nContas novas: ${pct(i.novas[k], 1)}`}><span className="jog-lado" data-l=""><b>{pct(i.todas[k], 1)}</b><i style={{ "--v": (i.todas[k] / max).toFixed(3) } as React.CSSProperties} /></span><em>{g}</em><span className="jog-lado"><i style={{ "--v": (i.novas[k] / max).toFixed(3) } as React.CSSProperties} /><b>{pct(i.novas[k], 1)}</b></span></div>)}</div>
    </section>
  );
}

export function Jogo({ d, partes }: { d: DadosJogo; partes: AnoJogo[] }) {
  return <><Voltas partes={partes} ano={d.apostado.ano} /><Trimestres d={d} /><Portas d={d} /><div className="jog-dupla"><EmQue d={d} /><Idades d={d} /></div></>;
}
