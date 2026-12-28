"use client";

/** Casamentos e divórcios: a flor dos meses, as idades, cem pares de alianças, os casamentos entre pessoas do mesmo sexo, a duração e o mapa. */
import { useMemo, useState } from "react";

import { Correr } from "@/components/graficos/Correr";
import { LinhaAnos } from "@/components/graficos/LinhaAnos";
import { MapaPainel, type MedidaMapa } from "@/components/graficos/MapaPainel";
import { Info, Ler } from "@/components/Info";
import { Seletor } from "@/components/Seletor";
import { TituloSeccao } from "@/components/TituloSeccao";
import { type DadosCasamentos, DURACOES } from "@/lib/casamentos";
import { MES, n0, p } from "@/lib/greves";
import { centena } from "@/lib/rendimentos";
import { useAnimadoLista } from "@/lib/useAnimado";
import { useLargura } from "@/lib/useLargura";
import { useVisto } from "@/lib/useVisto";

const TAU = Math.PI * 2, soma = (l: (number | null)[]) => l.reduce<number>((a, b) => a + (b ?? 0), 0), n1 = (v: number) => v.toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** Doze pétalas, uma por mês; a área é o número de casamentos. Ao lado, o total de cada ano. */
export function Flor({ meses, fonte }: { meses: DadosCasamentos["meses"]; fonte: string }) {
  const anos = Object.keys(meses), u = anos.length - 1, aberto = meses[anos[u]].some((v) => v === null), [k, setK] = useState(aberto ? u - 1 : u), [sel, setSel] = useState<number | null>(null), v = meses[anos[k]], max = Math.max(...Object.values(meses).flat().map((x) => x ?? 0)), an = useAnimadoLista(v.map((x) => x ?? 0), 800, true), [ref, visto] = useVisto<HTMLDivElement>(0.2), t = soma(v), mt = Math.max(...anos.map((a) => soma(meses[a]))), ate = v.findLastIndex((x) => x !== null), maior = v.reduce<number>((m, x, i) => ((x ?? 0) > (v[m] ?? 0) ? i : m), 0), R = 208, r0 = 26;
  const petala = (c: number) => { const w = c * 0.27, q = (n: number) => Math.round(n * 10) / 10; return `M0 0C${q(-w * 0.7)} ${q(-c * 0.3)} ${q(-w)} ${q(-c * 0.62)} ${q(-w * 0.92)} ${q(-c * 0.8)}C${q(-w * 0.8)} ${q(-c * 1.01)} ${q(w * 0.8)} ${q(-c * 1.01)} ${q(w * 0.92)} ${q(-c * 0.8)}C${q(w)} ${q(-c * 0.62)} ${q(w * 0.7)} ${q(-c * 0.3)} 0 0Z`; };
  return (
    <section className="pgn-seccao" aria-labelledby="cas-meses">
      <TituloSeccao id="cas-meses" fonte={fonte}>
        Casamentos em cada mês de {anos[k]}
        <Info sobre="esta flor"><Ler>Cada pétala é um mês e a sua área é o número de casamentos. Os círculos cinzentos mostram o tamanho de uma pétala com 2500, 5000 e 10 000 casamentos. As pétalas seguem a ordem dos ponteiros do relógio, com janeiro no cimo. As colunas são o total de casamentos de cada ano. Escolha o ano na barra ou nas colunas.</Ler>Conta os casamentos celebrados em Portugal: até maio de 2010, só entre pessoas de sexo oposto; a partir de junho de 2010, também entre pessoas do mesmo sexo.{aberto ? ` Os meses de ${anos[u]} são preliminares e vão até ${MES[meses[anos[u]].findLastIndex((x) => x !== null)]}.` : ""}</Info>
      </TituloSeccao>
      <div className="pgn-escolhas"><Correr anos={anos} k={k} setK={setK} ms={900} /></div>
      <div className="cas-flor" ref={ref} data-visto={visto ? "" : undefined}>
        <svg viewBox="-250 -250 500 500" role="group" aria-label={`Casamentos em cada mês de ${anos[k]}: ${v.map((x, i) => `${MES[i]}, ${x === null ? "sem dados" : n0(x)}`).join("; ")}`}>
          {[2500, 5000, 10000].map((q) => { const r = r0 + (R - r0) * Math.sqrt(q / max); return <g key={q} className="cas-medida"><circle r={r.toFixed(1)} className="cas-anel" /><text x={(r * Math.cos(-0.26 * Math.PI - 0.26)).toFixed(1)} y={(r * Math.sin(-0.26 * Math.PI - 0.26) + 4).toFixed(1)} textAnchor="middle">{n0(q)}</text></g>; })}
          {v.map((x, i) => { const c = r0 + (R - r0) * Math.sqrt(an[i] / max), g = (i / 12) * 360, a = (i / 12) * TAU - Math.PI / 2; return (
            <g key={i}>
              {x !== null && <g transform={`rotate(${g})`}><path d={petala(c)} className="cas-petala" data-sel={(sel ?? maior) === i || undefined} style={{ "--i": i } as React.CSSProperties} data-dica={`${MES[i]} de ${anos[k]}\n${n0(x)} casamentos`} role="button" tabIndex={0} aria-label={`${MES[i]}: ${n0(x)}`} onClick={() => setSel(sel === i ? null : i)} onKeyDown={(ev) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); setSel(i); } }} /></g>}
              <text x={(Math.cos(a) * 230).toFixed(1)} y={(Math.sin(a) * 230 + 5).toFixed(1)} textAnchor="middle" data-sel={(sel ?? maior) === i || undefined}>{MES[i].slice(0, 3)}</text>
            </g>); })}
          <circle r={r0 - 6} className="cas-miolo" />
        </svg>
        <div>
          <p className="pgn-frase" aria-live="polite">Em {anos[k]}{ate < 11 ? `, até ${MES[ate]},` : ""} houve <b>{n0(t)} casamentos</b>. {sel === null ? <>O mês com mais foi <b>{MES[maior]}</b>, com {n0(v[maior]!)}.</> : v[sel] === null ? <>De {MES[sel]} ainda não há dados.</> : <>Em <b>{MES[sel]}</b> houve {n0(v[sel]!)}, {p((v[sel]! / t) * 100)} do total.</>}</p>
          <div className="cas-anos">{anos.map((a, i) => <button key={a} type="button" aria-pressed={i === k} aria-label={`${a}: ${n0(soma(meses[a]))} casamentos`} onClick={() => setK(i)} style={{ "--h": soma(meses[a]) / mt, "--i": i } as React.CSSProperties} data-meio={i === u && aberto ? "" : undefined} data-dica={`${a}${i === u && aberto ? ` (até ${MES[meses[a].findLastIndex((x) => x !== null)]})` : ""}\n${n0(soma(meses[a]))} casamentos`}><i /></button>)}</div>
          <div className="cas-eixo"><span>{anos[0]}</span><span>{anos[Math.round(u / 2)]}</span><span>{anos[u]}</span></div>
        </div>
      </div>
    </section>
  );
}

/** A idade média ao casar, desde 1970, e a idade de quem casou no último ano. */
export function Idades({ d, fonte }: { d: DadosCasamentos; fonte: string }) {
  const [q, setQ] = useState<"primeiro" | "qualquer">("primeiro"), I = d.idade, s = I[q], u = I.anos.length - 1, [ref, visto] = useVisto<HTMLDivElement>(0.15), X = d.idades, [th, tm] = [soma(X.h), soma(X.m)], m = Math.max(...X.h.map((v) => v / th), ...X.m.map((v) => v / tm)), f = (v: number) => `${n1(v)}\u00a0anos`;
  return (
    <section className="pgn-seccao" aria-labelledby="cas-idades">
      <TituloSeccao id="cas-idades" fonte={fonte}>
        Idade ao casar
        <Info sobre="estes gráficos"><Ler>No gráfico das linhas, cada linha é a idade média ao casar: a azul é a dos homens e a amarela é a das mulheres. Nas barras, cada linha é um grupo de idades: à esquerda, a parte dos homens que casaram com essa idade; à direita, a das mulheres.</Ler>As idades são as dos casamentos entre pessoas de sexo oposto, na data do casamento. A média de todos os casamentos é mais alta do que a do primeiro porque inclui quem se casa outra vez.</Info>
      </TituloSeccao>
      <div className="pgn-escolhas"><Seletor legenda="Idade média" valor={q} onMudar={(v) => setQ(v as "primeiro")} opcoes={[{ valor: "primeiro", rotulo: "No primeiro casamento", curto: "No primeiro" }, { valor: "qualquer", rotulo: "Em todos os casamentos", curto: "Em todos" }]} /></div>
      <p className="pgn-frase" aria-live="polite">Em {I.anos[u]}, a idade média {q === "primeiro" ? "no primeiro casamento" : "ao casar"} era de <b>{f(s.h[u]!)}</b> para os homens e de <b>{f(s.m[u]!)}</b> para as mulheres. Em {I.anos[0]} era de {f(s.h[0]!)} e de {f(s.m[0]!)}.</p>
      <div className="cas-idades">
        <LinhaAnos anos={I.anos.map(String)} altura={330} zero={false} area={false} formatar={f} rotulo="Idade média ao casar" linhas={[{ nome: "Homens", valores: s.h, cor: "var(--cas-h)" }, { nome: "Mulheres", valores: s.m, cor: "var(--cas-m)" }]} />
        <div className="cas-piramide" ref={ref} data-visto={visto ? "" : undefined} role="img" aria-label={X.nomes.map((n, i) => `${n}: homens ${p((X.h[i] / th) * 100, 1)}, mulheres ${p((X.m[i] / tm) * 100, 1)}`).join("; ")}>
          <div className="cab"><b>Homens</b><span>Idade em {d.ano}</span><b>Mulheres</b></div>
          {X.nomes.map((n, i) => ({ n, i })).reverse().map(({ n, i }) => <div key={n} style={{ "--i": 13 - i } as React.CSSProperties} data-dica={`${n} anos\nHomens: ${n0(X.h[i])} (${p((X.h[i] / th) * 100, 1)})\nMulheres: ${n0(X.m[i])} (${p((X.m[i] / tm) * 100, 1)})`}><div data-l=""><em>{p((X.h[i] / th) * 100, 1)}</em><i data-t="h" style={{ "--w": X.h[i] / th / m } as React.CSSProperties} /></div><span>{n}</span><div><i data-t="m" style={{ "--w": X.m[i] / tm / m } as React.CSSProperties} /><em>{p((X.m[i] / tm) * 100, 1)}</em></div></div>)}
        </div>
      </div>
    </section>
  );
}

type Parte = [string, number];
/** Cem pares de alianças, com a cor de cada resposta. */
export function Cem({ d, fonte }: { d: DadosCasamentos; fonte: string }) {
  const [q, setQ] = useState("forma"), [ref, visto] = useVisto<HTMLDivElement>(0.15), i = d.forma.anos.indexOf(d.ano), k = d.mesmoSexo.anos.indexOf(d.ano), tot = d.mesmoSexo.total[k];
  const vistas: Record<string, { nome: string; curto: string; partes: Parte[]; nota?: string }> = {
    forma: { nome: "Cerimónia", curto: "Forma", partes: [["Casamento civil", d.forma.civil[i]], ["Casamento católico", d.forma.catolica[i]], ["Outra religião", d.forma.outra[i]]] },
    regime: { nome: "Regime de bens", curto: "Bens", partes: [["Comunhão de adquiridos", d.regime.adquiridos], ["Separação de bens", d.regime.separacao], ["Comunhão geral", d.regime.geral], ["Outro regime", d.regime.outra]] },
    h: { nome: "Homem: antes de casar", curto: "Homem", partes: [["Solteiro", d.antes.h.solteiro], ["Divorciado", d.antes.h.divorciado], ["Viúvo", d.antes.h.viuvo]] },
    m: { nome: "Mulher: antes de casar", curto: "Mulher", partes: [["Solteira", d.antes.m.solteiro], ["Divorciada", d.antes.m.divorciado], ["Viúva", d.antes.m.viuvo]] },
    sexo: { nome: "Casal", curto: "Casal", partes: [["Um homem e uma mulher", tot - d.mesmoSexo.h[k] - d.mesmoSexo.m[k]], ["Duas mulheres", d.mesmoSexo.m[k]], ["Dois homens", d.mesmoSexo.h[k]]] },
  };
  const V = vistas[q], t = V.partes.reduce((s, x) => s + x[1], 0), c = centena(V.partes.map((x) => x[1])), cores = c.flatMap((n, j) => Array<number>(n).fill(j));
  return (
    <section className="pgn-seccao" aria-labelledby="cas-cem">
      <TituloSeccao id="cas-cem" fonte={fonte}>
        Em cada 100 casamentos de {d.ano}
        <Info sobre="as alianças"><Ler>Cada par de alianças é um em cada cem casamentos e a cor é a resposta à pergunta escolhida. Os números ao lado das cores são os exatos.</Ler>Na <b>comunhão de adquiridos</b>, que se aplica a quem não escolhe outro regime, cada pessoa mantém o que já tinha e partilha o que o casal comprar depois. Na <b>comunhão geral</b> partilham tudo. Na <b>separação de bens</b> não partilham nada. A cerimónia, o estado civil e o regime de bens são os dos casamentos entre pessoas de sexo oposto.</Info>
      </TituloSeccao>
      <div className="pgn-escolhas"><Seletor legenda="Mostrar" valor={q} onMudar={setQ} opcoes={Object.entries(vistas).map(([valor, v]) => ({ valor, rotulo: v.nome, curto: v.curto }))} /></div>
      <div className="cas-cem">
        <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true"><symbol id="cas-par" viewBox="0 0 40 28"><circle cx="14" cy="15" r="10" fill="none" strokeWidth="4.4" /><circle cx="26" cy="15" r="10" fill="none" strokeWidth="4.4" /></symbol></svg>
        <div className="cas-pares" ref={ref} data-visto={visto ? "" : undefined} role="img" aria-label={V.partes.map(([n], j) => `${n}: ${c[j]}`).join("; ")}>{cores.map((j, n) => <span key={n} data-c={j} style={{ "--i": n } as React.CSSProperties} data-dica={`${V.partes[j][0]}\n${n0(V.partes[j][1])} casamentos (${p((V.partes[j][1] / t) * 100, 1)})`}><svg><use href="#cas-par" /></svg></span>)}</div>
        <ul className="cas-partes" aria-live="polite">{V.partes.map(([n, v], j) => <li key={n}><i data-c={j} /><b>{p((v / t) * 100, 1)}</b><span>{n}</span><small>{n0(v)} casamentos</small></li>)}</ul>
      </div>
    </section>
  );
}

/** Casamentos entre pessoas do mesmo sexo, por ano. */
export function MesmoSexo({ m, fonte }: { m: DadosCasamentos["mesmoSexo"]; fonte: string }) {
  const u = m.anos.length - 1, [k, setK] = useState(u), max = Math.max(...m.anos.map((_, i) => m.h[i] + m.m[i])), [ref, visto] = useVisto<HTMLDivElement>(0.2), t = m.h[k] + m.m[k];
  return (
    <section className="pgn-seccao" aria-labelledby="cas-mesmo">
      <TituloSeccao id="cas-mesmo" fonte={fonte}>
        Casamentos entre pessoas do mesmo sexo
        <Info sobre="estas colunas"><Ler>Cada coluna é um ano. A parte azul são os casamentos entre dois homens e a parte amarela são os casamentos entre duas mulheres. O número em cima é a soma.</Ler>Em Portugal são permitidos desde junho de 2010. O primeiro ano completo é 2011.</Info>
      </TituloSeccao>
      <p className="pgn-frase" aria-live="polite">Em {m.anos[k]} houve <b>{n0(t)}</b>: {n0(m.h[k])} entre homens e {n0(m.m[k])} entre mulheres. São {p((t / m.total[k]) * 100, 1)} de todos os casamentos.</p>
      <ul className="pgn-chave"><li><i data-t="h" />Dois homens</li><li><i data-t="m" />Duas mulheres</li></ul>
      <div className="cas-mesmo" ref={ref} data-visto={visto ? "" : undefined}>{m.anos.map((a, i) => <button key={a} type="button" aria-pressed={i === k} aria-label={`${a}: ${n0(m.h[i] + m.m[i])}`} onClick={() => setK(i)} style={{ "--i": i } as React.CSSProperties} data-dica={`${a}\nDois homens: ${n0(m.h[i])}\nDuas mulheres: ${n0(m.m[i])}`}><span><b>{n0(m.h[i] + m.m[i])}</b><i data-t="m" style={{ "--h": m.m[i] / max } as React.CSSProperties} /><i data-t="h" style={{ "--h": m.h[i] / max } as React.CSSProperties} /></span><em>{String(a).slice(2)}</em></button>)}</div>
    </section>
  );
}

/** Quanto duraram os casamentos que acabaram em divórcio: a área de cada barra é o número de divórcios. */
export function Duracao({ d, fonte }: { d: DadosCasamentos; fonte: string }) {
  const t = soma(d.duracao), [k, setK] = useState(0), [caixa, L] = useLargura<HTMLDivElement>(560), [ref, visto] = useVisto<HTMLDivElement>(0.2), A = 270, topo = 12, base = 30, alt = d.duracao.map((v, i) => v / (DURACOES[i][2] - DURACOES[i][1])), m = Math.max(...alt), x = (a: number) => (a / 40) * L, y = (v: number) => topo + (1 - v / m) * (A - topo - base), f = d.fim, u = f.anos.length - 1, div = (f.divorcio[u] / (f.divorcio[u] + f.morte[u])) * 100;
  const media = useMemo(() => { let s = 0; for (let i = 0; i < d.duracao.length; i++) { if (s + d.duracao[i] >= t / 2) { const [, a, b] = DURACOES[i]; return a + ((t / 2 - s) / d.duracao[i]) * (b - a); } s += d.duracao[i]; } return 0; }, [d.duracao, t]);
  return (
    <section className="pgn-seccao" aria-labelledby="cas-duracao">
      <TituloSeccao id="cas-duracao" fonte={fonte}>
        Duração dos casamentos que acabaram em divórcio em {d.anoDivorcios}
        <Info sobre="este gráfico"><Ler>O eixo de baixo é a duração do casamento, em anos. A área de cada barra é o número de divórcios: as barras até aos dez anos são de um ano cada e as seguintes são de cinco anos, por isso são mais largas. Toque numa barra para ver o número.</Ler>A última barra junta todos os casamentos com 30 ou mais anos. São os casamentos entre pessoas de sexo oposto. Metade dos divórcios foi de casamentos com menos de {n0(Math.ceil(media))} anos.</Info>
      </TituloSeccao>
      <p className="pgn-frase" aria-live="polite">Duração de <b>{DURACOES[k][0]}</b>: {n0(d.duracao[k])} divórcios, {p((d.duracao[k] / t) * 100, 1)} do total. Em {f.anos[u]}, de cada 100 casamentos que acabaram, {n0(div)} acabaram em divórcio e {n0(100 - div)} pela morte de uma das pessoas.</p>
      <div ref={ref}><div ref={caixa}><svg viewBox={`0 0 ${L} ${A}`} width={L} height={A} className="cas-duracao" data-visto={visto ? "" : undefined} role="group" aria-label="Divórcios pela duração do casamento">
        {d.duracao.map((v, i) => { const [n, a, b] = DURACOES[i]; return <rect key={n} x={x(a) + 1} width={x(b) - x(a) - 2} y={y(alt[i])} height={A - base - y(alt[i])} rx={4} data-sel={i === k || undefined} style={{ "--i": i } as React.CSSProperties} data-dica={`${n}\n${n0(v)} divórcios (${p((v / t) * 100, 1)})`} role="button" tabIndex={0} aria-label={`${n}: ${n0(v)} divórcios`} aria-pressed={i === k} onClick={() => setK(i)} onKeyDown={(ev) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); setK(i); } }} />; })}
        <line x1={0} x2={L} y1={A - base} y2={A - base} />
        {(L < 480 ? [0, 10, 20, 30] : [0, 5, 10, 15, 20, 25, 30]).map((a) => <text key={a} x={x(a)} y={A - 9} textAnchor={a ? "middle" : "start"}>{a === 30 ? "30 ou mais" : a === 0 ? "0 anos" : a}</text>)}
      </svg></div></div>
    </section>
  );
}

export function Mapa({ d, pop, nomes, fonte }: { d: DadosCasamentos; pop: Record<string, number>; nomes: Record<string, string>; fonte: string }) {
  const c = Object.entries(d.concelhos), T = soma(Object.values(pop)), taxa = (j: number) => Object.fromEntries(c.map(([k, v]) => [k, [v[j] === null || !pop[k] ? null : (v[j]! / pop[k]) * 1000]])), dir = (j: number) => Object.fromEntries(c.map(([k, v]) => [k, [v[j]]]));
  const medidas: MedidaMapa[] = [
    { id: "cas", nome: "Casamentos", curto: "Casamentos", titulo: "Casamentos por mil habitantes", anos: [d.ano], v: taxa(0), pais: [(soma(c.map((x) => x[1][0])) / T) * 1000], casas: 1, nota: "Conta‑se o concelho onde o casamento foi registado, que pode não ser o da residência do casal. Os concelhos pequenos variam muito de ano para ano." },
    { id: "cat", nome: "Católicos", curto: "Católicos", titulo: "Casamentos católicos em cada 100", anos: [d.ano], v: dir(1), pais: [d.catolicosResidentes], casas: 1, un: "%", nota: "É a parte dos casamentos celebrados pela Igreja Católica, contada no concelho onde o casal ficou a viver, nos casamentos entre pessoas de sexo oposto." },
    { id: "div", nome: "Divórcios", curto: "Divórcios", titulo: "Divórcios por mil habitantes", anos: [d.anoDivorcios], v: dir(3), pais: [(d.divorcios.total.at(-1)! / T) * 1000], casas: 1, nota: "Conta‑se o concelho da última residência do casal." },
  ];
  return <MapaPainel id="cas-mapa" medidas={medidas} nomes={nomes} fonte={fonte} frase={(m, n, v, a, k) => { const x = d.concelhos[k]; return m.id === "cat" ? <>Dos casais que se casaram em {a} e ficaram a viver em {n}, <b>{v}</b> casaram pela Igreja Católica.</> : m.id === "div" ? <>Em {a}, houve {n0(x[2]!)} divórcios de casais de {n}: <b>{v}</b> por mil habitantes.</> : <>Em {a}, registaram‑se {n0(x[0]!)} casamentos em {n}: <b>{v}</b> por mil habitantes.</>; }} />;
}
