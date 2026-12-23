"use client";

/**
 * Os estrangeiros de cada concelho: o mapa do peso de uma nacionalidade (ou de quantas vezes o número cresceu) e, ao lado, a pilha das
 * nacionalidades do concelho escolhido, ano a ano. Os dados de todos os concelhos pedem-se quando a secção se aproxima do ecrã.
 */
import { useEffect, useMemo, useRef, useState } from "react";

import { BandeiraPais } from "@/components/BandeiraPais";
import { MapaValores } from "@/components/graficos/MapaValores";
import { Info } from "@/components/Info";
import { Rolo } from "@/components/Rolo";
import { Seletor } from "@/components/Seletor";
import { TituloSeccao } from "@/components/TituloSeccao";
import { useAnimadoLista } from "@/lib/useAnimado";
import { useLargura } from "@/lib/useLargura";

import "@/components/graficos/graficos.css";

const n0 = (v: number) => v.toLocaleString("pt-PT", { maximumFractionDigits: 0, useGrouping: "always" }), n1 = (v: number) => v.toLocaleString("pt-PT", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const soma = (l: number[]) => l.reduce((s, v) => s + v, 0);
const PESO = [1, 3, 10, 20, 35, 50], VEZES = [1, 1.5, 2, 3, 5, 8];
const TONS = ["#dfe4f3", "#cbd3ec", "#a3b2dd", "#7389c9", "#4a62b0", "#2c4290", "#15245c"];
const grau = (v: number, l: number[]) => l.filter((x) => v >= x).length;

export function PorConcelho({ anos, nacionalidades, nomesPais, cores, nomes, pais, primeiro }: { anos: number[]; nacionalidades: string[]; nomesPais: Record<string, string>; cores: Record<string, string>; nomes: [string, string][]; pais: number[][]; primeiro: { codigo: string; dados: number[][] } }) {
  const nome = useMemo(() => new Map(nomes), [nomes]), [modo, setModo] = useState<"peso" | "vezes">("peso"), [nac, setNac] = useState("BR"), [con, setCon] = useState(primeiro.codigo), [todos, setTodos] = useState<Record<string, number[][]> | null>(null), [k, setK] = useState(anos.length - 1), [anda, setAnda] = useState(false), u = anos.length - 1, raiz = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = raiz.current; if (!el) return;
    const o = new IntersectionObserver((e) => { if (!e.some((x) => x.isIntersecting)) return; o.disconnect(); fetch("/dados/estrangeiros.json").then((r) => r.json()).then(setTodos).catch(() => {}); }, { rootMargin: "900px" });
    o.observe(el); return () => o.disconnect();
  }, []);
  useEffect(() => { if (!anda) return; if (k >= u) { setAnda(false); return; } const t = setTimeout(() => setK(k + 1), 850); return () => clearTimeout(t); }, [anda, k, u]);
  const ix = nacionalidades.indexOf(nac), l = todos?.[con] ?? (con === primeiro.codigo ? primeiro.dados : null), n = nome.get(con) ?? "";
  const valores = useMemo(() => Object.fromEntries(Object.entries(todos ?? {}).filter(([c]) => c !== "PT").map(([c, x]) => { const t = soma(x[k]), t0 = soma(x[0]); return [c, modo === "peso" ? (t ? (x[k][ix] / t) * 100 : null) : t0 ? t / t0 : null]; })), [todos, k, ix, modo]);
  const lim = modo === "peso" ? PESO : VEZES, un = modo === "peso" ? " %" : "", quem = nomesPais[nac], de = nac === "OUTROS" ? "de outros países" : `com a nacionalidade: ${quem}`;
  return (
    <section ref={raiz} className="mg-seccao mgc" aria-labelledby="mg-concelhos">
      <TituloSeccao id="mg-concelhos">
        {modo === "vezes" ? `Quantas vezes mais do que em ${anos[0]}` : nac === "OUTROS" ? `Onde pesam mais os outros países, em ${anos[k]}` : `Onde pesa mais cada nacionalidade: ${quem}, em ${anos[k]}`}
        <Info sobre="os números por concelho">Estrangeiros com autorização de residência válida a 31 de dezembro, no concelho em que declararam viver. O INE só separa dez nacionalidades por concelho; a Índia, o Nepal, o Bangladeche, a Itália, a França e as restantes estão em «Outros países». Em 2025, a AIMA reviu o total de 2023 de 1 044 606 para 1 304 833, sem o repartir por concelho: estes são os números de antes dessa revisão, e por isso estão abaixo dos do resto da página.</Info>
      </TituloSeccao>
      <div className="mgc-comandos" data-sem-imagem>
        <label><span>Concelho</span><select value={con} onChange={(e) => setCon(e.target.value)}>{nomes.map(([c, m]) => <option key={c} value={c}>{m}</option>)}</select></label>
        <Seletor legenda="Mapa" valor={modo} onMudar={(z) => { setModo(z as "peso" | "vezes"); if (z === "vezes") setK(u); }} opcoes={[{ valor: "peso", rotulo: "Peso de uma nacionalidade" }, { valor: "vezes", rotulo: "Quanto cresceu" }]} />
        {modo === "peso" && <label><span>Nacionalidade</span><select value={nac} onChange={(e) => setNac(e.target.value)}>{nacionalidades.map((c) => <option key={c} value={c}>{nomesPais[c]}</option>)}</select></label>}
      </div>
      <div className="mgc-duas">
        <div>
          <MapaValores valores={valores} cor={(v) => TONS[grau(v, lim)]} rotulo="Mapa dos estrangeiros por concelho" escolhido={con} aoEscolher={(c) => { if (nome.has(c)) setCon(c); }}
            dica={(c, v) => { const x = todos?.[c]; if (!x || v === null) return "Sem estrangeiros registados"; return modo === "peso" ? `${n1(v)} % dos estrangeiros\n${n0(x[k][ix])} ${de}, de ${n0(soma(x[k]))}` : `${n1(v)} vezes o número de ${anos[0]}\n${n0(soma(x[0]))} para ${n0(soma(x[k]))}`; }}
            legenda={<p className="mgc-classes">{TONS.map((c, i) => <span key={c}><i style={{ background: c }} />{i === 0 ? `Menos de ${lim[0]}${un}` : i === lim.length ? `${lim[i - 1]}${un || " vezes"} ou mais` : `${lim[i - 1].toLocaleString("pt-PT")} a ${lim[i].toLocaleString("pt-PT")}`}</span>)}</p>} />
          <div className="mgc-tempo" data-sem-imagem>
            <button type="button" onClick={() => { if (anda) setAnda(false); else { if (k >= u) setK(0); setAnda(true); } }} aria-label={anda ? "Parar" : "Ver os anos a passar"}>{anda ? <svg viewBox="0 0 20 20" aria-hidden="true"><rect x="5" y="4" width="3.6" height="12" rx="1" /><rect x="11.4" y="4" width="3.6" height="12" rx="1" /></svg> : <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M6 3.6v12.8L16.4 10z" /></svg>}</button>
            <input type="range" min={0} max={u} value={k} onChange={(e) => { setAnda(false); setK(Number(e.target.value)); }} aria-label="Ano" aria-valuetext={String(anos[k])} style={{ "--p": `${(k / u) * 100}%` } as React.CSSProperties} /><b>{anos[k]}</b>
          </div>
        </div>
        {l && <Pilha anos={anos} l={l} pais={pais} k={k} setK={(z) => { setAnda(false); setK(z); }} n={n} nacionalidades={nacionalidades} nomesPais={nomesPais} cores={cores} nac={nac} setNac={(c) => { setNac(c); setModo("peso"); }} />}
      </div>
      <p className="mg-nota">Fonte: INE, com os registos da AIMA publicados em 2024.</p>
    </section>
  );
}

function Pilha({ anos, l, pais, k, setK, n, nacionalidades, nomesPais, cores, nac, setNac }: { anos: number[]; l: number[][]; pais: number[][]; k: number; setK: (k: number) => void; n: string; nacionalidades: string[]; nomesPais: Record<string, string>; cores: Record<string, string>; nac: string; setNac: (c: string) => void }) {
  const N = nacionalidades.length, u = anos.length - 1, [caixa, W] = useLargura<HTMLDivElement>(560), A = 300, t = soma(l[k]), tp = soma(pais[k]);
  // De baixo para cima: os outros países, e depois as nacionalidades da menor para a maior no último ano
  const ordem = useMemo(() => [N - 1, ...Array.from({ length: N - 1 }, (_, i) => i).sort((a, b) => l[u][a] - l[u][b])], [l, N, u]), alvo = useMemo(() => l.flat(), [l]), v = useAnimadoLista(alvo, 600), tot = anos.map((_, a) => { let s = 0; for (let i = 0; i < N; i++) s += v[a * N + i]; return s; }), max = Math.max(...tot, 1) * 1.06, x = (a: number) => (a / u) * W, y = (z: number) => A - (z / max) * (A - 10);
  const base = anos.map(() => 0), camadas = ordem.map((i) => { const de = [...base]; anos.forEach((_, a) => { base[a] += v[a * N + i]; }); return { i, d: `M${anos.map((_, a) => `${x(a).toFixed(1)} ${y(base[a]).toFixed(1)}`).join("L")}L${anos.map((_, a) => u - a).map((a) => `${x(a).toFixed(1)} ${y(de[a]).toFixed(1)}`).join("L")}Z` }; });
  const lista = Array.from({ length: N }, (_, i) => i).sort((a, b) => l[k][b] - l[k][a]);
  return (
    <div className="mgc-lado" aria-live="polite">
      <h3>{n}</h3>
      <p className="mgc-grande"><b><Rolo texto={n0(t)} sempre /></b><span>estrangeiros com residência no fim de {anos[k]}</span></p>
      <div ref={caixa}>
        <svg data-denso className="mgc-pilha" width={W} height={A + 24} viewBox={`0 0 ${W} ${A + 24}`} role="group" aria-label={`Estrangeiros em ${n} por nacionalidade, de ${anos[0]} a ${anos[u]}`}>
          {camadas.map((c) => <path key={c.i} d={c.d} style={{ fill: cores[nacionalidades[c.i]] }} className={nacionalidades[c.i] === nac ? "eleita" : undefined} />)}
          <line x1={x(k)} x2={x(k)} y1={0} y2={A} className="cursor" />
          {anos.map((a, i) => <rect key={a} x={i === 0 ? 0 : (x(i - 1) + x(i)) / 2} width={(i === 0 || i === u ? 0.5 : 1) * (W / u)} y={0} height={A} className="alvo" onClick={() => setK(i)} data-dica={`${a}\n${n0(soma(l[i]))} estrangeiros\n${[...lista].sort((p, q) => l[i][q] - l[i][p]).slice(0, 4).map((q) => `${nomesPais[nacionalidades[q]]}: ${n0(l[i][q])}`).join("\n")}`} />)}
          <text x={0} y={A + 18}>{anos[0]}</text><text x={W} y={A + 18} textAnchor="end">{anos[u]}</text>
        </svg>
      </div>
      <ul>{lista.map((i) => { const c = nacionalidades[i], p = t ? (l[k][i] / t) * 100 : 0; return <li key={c}><button type="button" aria-pressed={c === nac} onClick={() => setNac(c)} data-dica={`${nomesPais[c]}\n${n1(p)} % dos estrangeiros do concelho\nNo país: ${n1((pais[k][i] / tp) * 100)} %`}><i style={{ background: cores[c] }} />{c !== "OUTROS" && <BandeiraPais pais={c} largura={22} />}<span>{nomesPais[c]}</span><b>{n0(l[k][i])}</b></button></li>; })}</ul>
    </div>
  );
}
