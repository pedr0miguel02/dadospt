"use client";

/** Greves: um círculo por mês, uma coluna por ano, um quadrado por aviso conforme se decidiram os serviços mínimos, e as atividades por ordem. */
import { useMemo, useState } from "react";

import { Correr } from "@/components/graficos/Correr";
import { Info, Ler } from "@/components/Info";
import { TituloSeccao } from "@/components/TituloSeccao";
import { type AnoGreve, ATIVIDADES, type DadosGreves, MES, n0, p } from "@/lib/greves";
import { useLargura } from "@/lib/useLargura";
import { useVisto } from "@/lib/useVisto";

const avisos = (n: number) => `${n0(n)} ${n === 1 ? "aviso" : "avisos"}`;

/** O calendário: uma linha por ano, um círculo por mês. A área é o número de avisos. */
export function Calendario({ meses, fonte }: { meses: DadosGreves["meses"]; fonte: string }) {
  const [caixa, L] = useLargura<HTMLDivElement>(1160), [ref, visto] = useVisto<HTMLDivElement>(0.12), maior = meses.reduce((a, b) => (b.avisos > a.avisos ? b : a)), [sel, setSel] = useState(meses.at(-1)!.m), e = meses.find((x) => x.m === sel)!;
  const anos = [...new Set(meses.map((x) => x.m.slice(0, 4)))].reverse(), estreito = L < 640, lado = estreito ? 34 : 60, w = (L - lado) / 12, h = estreito ? 31 : 54, topo = 28, r = (v: number) => Math.sqrt(v / maior.avisos) * (Math.min(w * 0.5, h * 0.5) - 0.8), A = topo + anos.length * h + 6, nome = (m: string) => `${MES[Number(m.slice(5)) - 1]} de ${m.slice(0, 4)}`;
  const iguais = meses.filter((x) => x.m.slice(5) === sel.slice(5)), media = iguais.reduce((s, x) => s + x.avisos, 0) / iguais.length;
  return (
    <section className="pgn-seccao" aria-labelledby="grv-meses">
      <TituloSeccao id="grv-meses" fonte={fonte}>
        Avisos prévios de greve em cada mês
        <Info sobre="este calendário"><Ler>Cada linha é um ano e cada coluna é um mês. Quanto maior o círculo, mais avisos prévios de greve foram entregues nesse mês. Toque num círculo para ver os valores.</Ler>Um aviso prévio é a comunicação obrigatória de uma greve, entregue pelos sindicatos ao empregador e ao Ministério do Trabalho. O número de avisos não é o número de greves nem o de trabalhadores: uma greve pode ter vários avisos, um aviso pode abranger um setor inteiro e uma greve anunciada pode não se realizar.</Info>
      </TituloSeccao>
      <p className="pgn-frase" aria-live="polite">Em {nome(sel)} houve <b>{avisos(e.avisos)}</b> de greve{e.avisos > 0 && <>, {e.see === 0 ? "nenhum" : n0(e.see)} em empresas do Estado</>}. A média dos meses de {MES[Number(sel.slice(5)) - 1]} desde {iguais[0].m.slice(0, 4)} é de {n0(media)}.</p>
      <div ref={ref}><div ref={caixa} className="grv-calendario"><svg viewBox={`0 0 ${L} ${A}`} width={L} height={A} data-visto={visto ? "" : undefined} role="group" aria-label="Avisos prévios de greve em cada mês">
        {MES.map((m, i) => <text key={m} x={lado + (i + 0.5) * w} y={14} textAnchor="middle" data-sel={Number(sel.slice(5)) === i + 1 || undefined}>{estreito ? m[0].toUpperCase() : m.slice(0, 3)}</text>)}
        {anos.map((a, j) => <g key={a}><rect x={0} width={L} y={topo + j * h} height={h} className="grv-fila" data-par={j % 2 ? undefined : ""} /><text x={estreito ? 1 : 10} y={topo + (j + 0.5) * h + 5} className="grv-ano" data-sel={sel.startsWith(a) || undefined}>{estreito ? a.slice(2) : a}</text></g>)}
        {meses.map((x) => { const j = anos.indexOf(x.m.slice(0, 4)), i = Number(x.m.slice(5)) - 1, cx = lado + (i + 0.5) * w, cy = topo + (j + 0.5) * h, R = r(x.avisos); return (
          <g key={x.m} className="grv-mes" data-sel={x.m === sel || undefined} role="button" tabIndex={x.m === sel ? 0 : -1} aria-label={`${nome(x.m)}: ${avisos(x.avisos)}`} aria-pressed={x.m === sel} data-dica={`${nome(x.m)}\n${avisos(x.avisos)}`} onClick={() => setSel(x.m)} onKeyDown={(ev) => { const d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: 12, ArrowDown: -12 }[ev.key]; if (!d) return; const n = meses[meses.indexOf(x) + d]; if (n) { ev.preventDefault(); setSel(n.m); (ev.currentTarget.parentElement?.querySelector(`[data-m="${n.m}"]`) as SVGGElement | null)?.focus(); } }} data-m={x.m}>
            <rect x={cx - w / 2} y={cy - h / 2} width={w} height={h} fill="transparent" /><circle cx={cx} cy={cy} r={R} style={{ "--i": i + j } as React.CSSProperties} />{!estreito && R > 13 && <text x={cx} y={cy + 4.5} textAnchor="middle">{x.avisos}</text>}
          </g>); })}
      </svg></div></div>
    </section>
  );
}

/** Uma coluna por ano, com a parte das empresas do Estado em baixo. */
export function PorAno({ anos, fonte }: { anos: AnoGreve[]; fonte: string }) {
  const u = anos.at(-1)!, [k, setK] = useState(anos.length - (u.ate ? 2 : 1)), [ref, visto] = useVisto<HTMLDivElement>(0.2), m = Math.max(...anos.map((a) => a.avisos)), e = anos[k];
  return (
    <section className="pgn-seccao" aria-labelledby="grv-anos">
      <TituloSeccao id="grv-anos" fonte={fonte}>
        Avisos prévios de greve em cada ano
        <Info sobre="estas colunas"><Ler>Cada coluna é um ano e a altura é o número de avisos. A parte escura são os avisos em empresas do Estado; até 2011 a fonte só publica o total, a cinzento.{u.ate ? ` A coluna de ${u.ano} vai até ${MES[u.ate - 1]}.` : ""}</Ler>Até 2009, os totais incluem os avisos dirigidos à administração pública, que depois deixaram de ser contados. Os anos até 2009 não são, por isso, diretamente comparáveis com os seguintes.</Info>
      </TituloSeccao>
      <p className="pgn-frase" aria-live="polite">Em {e.ano}{e.ate ? `, até ${MES[e.ate - 1]},` : ""} houve <b>{avisos(e.avisos)}</b> prévios de greve{e.see !== undefined && <>: {n0(e.see)} em empresas do Estado ({p((e.see / e.avisos) * 100)}) e {n0(e.avisos - e.see)} nas outras</>}.</p>
      <div className="grv-anos" ref={ref} data-visto={visto ? "" : undefined}>{anos.map((a, i) => <button key={a.ano} type="button" aria-pressed={i === k} aria-label={`${a.ano}: ${avisos(a.avisos)}`} onClick={() => setK(i)} style={{ "--i": i, "--h": a.avisos / m, "--s": (a.see ?? 0) / a.avisos } as React.CSSProperties} data-antes={a.see === undefined || undefined} data-meio={a.ate ? "" : undefined} data-dica={`${a.ano}${a.ate ? `, até ${MES[a.ate - 1]}` : ""}\n${avisos(a.avisos)}${a.see !== undefined ? `\nEmpresas do Estado: ${n0(a.see)}` : ""}`}><span><b>{n0(a.avisos)}</b><i><u /></i></span><em><span>{String(a.ano).slice(0, 2)}</span>{String(a.ano).slice(2)}</em></button>)}</div>
      <ul className="pgn-chave grv-chave"><li><i data-t="s" />Empresas do Estado</li><li><i data-t="o" />Outras empresas</li><li><i data-t="a" />Total, sem separação (até 2011)</li></ul>
    </section>
  );
}

const TIPOS = [["acordos", "Acordo entre as partes"], ["ces", "Tribunal arbitral"], ["despachos", "Despacho do Governo"]] as const;
/** Um quadrado por aviso; os que tiveram serviços mínimos ficam à frente, com a cor de quem os decidiu. */
export function Minimos({ anos, fonte }: { anos: AnoGreve[]; fonte: string }) {
  const l = anos.filter((a) => a.minimos !== undefined), [k, setK] = useState(l.length - 1), e = l[k], [caixa, L] = useLargura<HTMLDivElement>(1160), [ref, visto] = useVisto<HTMLDivElement>(0.1), max = Math.max(...l.map((a) => a.avisos)), filas = L < 640 ? 30 : L < 1000 ? 26 : 20, passo = L / Math.ceil(max / filas), A = filas * passo, q = passo * 0.8, sem = e.avisos - e.minimos!;
  const formas = useMemo(() => { let n = 0; const d = (q2: number) => { let s = ""; for (let j = 0; j < q2; j++, n++) { s += `M${(Math.floor(n / filas) * passo).toFixed(1)} ${((n % filas) * passo).toFixed(1)}h${q.toFixed(1)}v${q.toFixed(1)}h-${q.toFixed(1)}z`; } return s; }; return [...TIPOS.map(([t]) => [t, d(e[t]!)] as const), ["nada", d(sem)] as const]; }, [e, filas, passo, q, sem]);
  return (
    <section className="pgn-seccao" aria-labelledby="grv-minimos">
      <TituloSeccao id="grv-minimos" fonte={fonte}>
        Serviços mínimos nas greves de {e.ano}
        <Info sobre="os serviços mínimos"><Ler>Cada quadrado é um aviso prévio de greve. Os quadrados de cor são os avisos em que foi preciso definir serviços mínimos, e a cor diz como foram definidos. Os cinzentos são os outros avisos.</Ler>Nos setores que respondem a necessidades essenciais, como a saúde, os transportes ou a energia, uma greve tem de manter serviços mínimos. Se não estiverem no contrato coletivo, a DGERT chama as partes para um acordo. Sem acordo, decide um tribunal arbitral do Conselho Económico e Social, nas empresas do Estado, ou o Governo, por despacho, nas outras.{e.ano === 2020 ? " Em 2020, três despachos definiram os serviços mínimos de 28 avisos ao mesmo tempo." : ""}</Info>
      </TituloSeccao>
      <div className="pgn-escolhas"><Correr anos={l.map((a) => a.ano)} k={k} setK={setK} ms={1200} /></div>
      <p className="pgn-frase" aria-live="polite">Em {e.ano}{e.ate ? `, até ${MES[e.ate - 1]},` : ""} foram definidos serviços mínimos em <b>{n0(e.minimos!)}</b> dos {n0(e.avisos)} avisos prévios ({p((e.minimos! / e.avisos) * 100)}).</p>
      <ul className="grv-tipos">{TIPOS.map(([t, n]) => <li key={t}><i data-t={t} /><b>{n0(e[t]!)}</b><span>{n}</span></li>)}<li><i data-t="nada" /><b>{n0(sem)}</b><span>Sem definição de serviços mínimos</span></li></ul>
      <div ref={ref}><div ref={caixa} style={{ minHeight: A }}><svg viewBox={`0 0 ${L} ${A}`} width={L} height={A} className="grv-quadrados" key={e.ano} data-visto={visto ? "" : undefined} role="img" aria-label={`${avisos(e.avisos)}: ${TIPOS.map(([t, n]) => `${n}, ${n0(e[t]!)}`).join("; ")}; sem definição de serviços mínimos, ${n0(sem)}`}>{formas.map(([t, d], i) => <path key={t} d={d} data-t={t} style={{ "--i": i } as React.CSSProperties} data-dica={t === "nada" ? `Sem definição de serviços mínimos\n${avisos(sem)}` : `${TIPOS.find((x) => x[0] === t)![1]}\n${avisos(e[t]!)}`} />)}</svg></div></div>
    </section>
  );
}

/** As atividades por ordem; quando o ano muda, as barras trocam de lugar. */
export function Atividades({ setores, anos, fonte }: { setores: DadosGreves["setores"]; anos: AnoGreve[]; fonte: string }) {
  const [k, setK] = useState(setores.length - 1), [caixa, L] = useLargura<HTMLDivElement>(1160), [ref, visto] = useVisto<HTMLDivElement>(0.1), e = setores[k], letras = Object.keys(ATIVIDADES).filter((x) => setores.some((s) => (s.v[x] ?? 0) >= 1)), ord = [...letras].sort((a, b) => (e.v[b] ?? 0) - (e.v[a] ?? 0)), m = Math.max(...setores.flatMap((s) => Object.values(s.v))), h = L < 340 ? 72 : L < 640 ? 60 : 40, total = anos.find((a) => a.ano === e.ano)!.avisos, [a, b, c] = ord;
  return (
    <section className="pgn-seccao" aria-labelledby="grv-atividades">
      <TituloSeccao id="grv-atividades" fonte={fonte}>
        Avisos prévios por atividade em {e.ano}
        <Info sobre="as atividades"><Ler>Cada barra é uma atividade económica e o comprimento é a parte dos avisos prévios que lhe foram dirigidos. As atividades estão por ordem, da que teve mais avisos para a que teve menos. Mudando o ano, as barras trocam de lugar.</Ler>As percentagens são as dos relatórios da DGERT, arredondadas na fonte em alguns anos. As de 2023 e as do ano em curso resultam dos relatórios de cada trimestre. A grande maioria dos avisos da função pública não passa pela DGERT e não está aqui. As atividades com menos de 1 % em todos os anos não aparecem.</Info>
      </TituloSeccao>
      <div className="pgn-escolhas"><Correr anos={setores.map((s) => s.ano)} k={k} setK={setK} ms={1800} /></div>
      <p className="pgn-frase" aria-live="polite">Em {e.ano}{e.ate && e.ate < 12 ? `, até ${MES[e.ate - 1]},` : ""} as atividades com mais avisos foram <b>{ATIVIDADES[a].toLowerCase()}</b> ({p(e.v[a], 1)}), {ATIVIDADES[b].toLowerCase()} ({p(e.v[b], 1)}) e {ATIVIDADES[c].toLowerCase()} ({p(e.v[c], 1)}).</p>
      <div ref={ref}><div ref={caixa} className="grv-atividades" data-visto={visto ? "" : undefined} style={{ height: letras.length * h }}>{letras.map((x) => { const i = ord.indexOf(x), v = e.v[x] ?? 0; return <div key={x} style={{ transform: `translateY(${i * h}px)`, height: h, "--w": v / m, "--i": i } as React.CSSProperties} data-dica={`${ATIVIDADES[x]}\n${p(v, 1)} dos avisos\nCerca de ${n0((v / 100) * total)}`}><span>{ATIVIDADES[x]}</span><div><i data-1={i < 3 || undefined} /><b>{p(v, v ? 1 : 0)}</b></div></div>; })}</div></div>
    </section>
  );
}
