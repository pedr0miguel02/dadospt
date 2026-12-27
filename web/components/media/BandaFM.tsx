"use client";

/** A banda FM do país: um quadrado aceso por cada licença, na sua frequência. O ponteiro percorre as frequências e o mapa mostra os concelhos de cada uma. */
import { useMemo, useState } from "react";

import { Correr } from "@/components/graficos/Correr";
import { MapaValores } from "@/components/graficos/MapaValores";
import { Info, Ler } from "@/components/Info";
import { TituloSeccao } from "@/components/TituloSeccao";
import { chaveOrgao, mhz, num, type Orgao, type Registos } from "@/lib/comunicacaoSocial";
import { useLargura } from "@/lib/useLargura";
import { useVisto } from "@/lib/useVisto";

import { Ficha } from "./Ficha";

const CORES = ["#ffb13d", "#ff6f61", "#5cc8ff", "#8be28b", "#c9a2ff", "#ff9bd2", "#f4ec6a"], DE = 87.5, ATE = 108, f1 = (v: number) => v.toFixed(1).replace(".", ",");

export function BandaFM({ redes, orgaos, E, lugares }: Registos & { redes: Orgao[] }) {
  const [caixa, L] = useLargura<HTMLDivElement>(1080, 240), [k, setK] = useState(0), [sel, setSel] = useState<Orgao | null>(null), [rede, setRede] = useState<Orgao | null>(null), [g, setG] = useState<number | null>(null), [ref, visto] = useVisto<SVGSVGElement>(0.2);
  const est = useMemo(() => (orgaos ?? []).flatMap((o) => { const f = o.t === 1 ? mhz(o.r) : null; return f ? [{ o, f, g: o.o >= 0 ? E[o.o]?.g ?? o.o : -1 }] : []; }), [orgaos, E]);
  const freq = useMemo(() => [...new Set(est.map((e) => e.f))].sort((a, b) => a - b), [est]), f = freq[Math.min(k, freq.length - 1)] ?? DE, aqui = est.filter((e) => e.f === f).sort((a, b) => a.o.n.localeCompare(b.o.n, "pt"));
  // Os grupos com seis licenças ou mais têm cor própria; os outros ficam todos da mesma
  const grandes = useMemo(() => { const m = new Map<number, number>(); est.forEach((e) => e.g >= 0 && m.set(e.g, (m.get(e.g) ?? 0) + 1)); return [...m].filter(([, n]) => n >= 6).sort((a, b) => b[1] - a[1] || E[a[0]].n.localeCompare(E[b[0]].n, "pt")).slice(0, CORES.length); }, [est, E]);
  const cor = (x: number) => { const i = grandes.findIndex(([q]) => q === x); return i < 0 ? "#6d7f9f" : CORES[i]; };
  const passo = L > 900 ? 0.1 : L > 560 ? 0.2 : 0.4, nc = Math.round((ATE - DE) / passo) + 1, lc = (L - 8) / nc, H = L > 560 ? 12 : 8;
  const colunas = useMemo(() => { const m = new Map<number, typeof est>(); [...est].sort((a, b) => (cor(b.g) === "#6d7f9f" ? 0 : 1) - (cor(a.g) === "#6d7f9f" ? 0 : 1) || a.g - b.g).forEach((e) => { const c = Math.floor((e.f - DE) / passo + 1e-6); m.set(c, [...(m.get(c) ?? []), e]); }); return m; }, [est, passo, grandes]); // eslint-disable-line react-hooks/exhaustive-deps
  const altas = Math.max(6, ...[...colunas.values()].map((c) => c.length)), A = altas * H + 40, x = (v: number) => 4 + ((v - DE) / passo + 0.5) * lc;
  const apontar = (e: React.PointerEvent) => { if (!freq.length) return; const b = e.currentTarget.getBoundingClientRect(), v = DE + (((e.clientX - b.left) / b.width) * L - 4) / lc * passo - passo / 2; let m = 0; freq.forEach((q, i) => { if (Math.abs(q - v) < Math.abs(freq[m] - v)) m = i; }); setK(m); setSel(null); };
  const valores = useMemo(() => Object.fromEntries(aqui.flatMap((e) => (e.o.c ? [[e.o.c, 1]] : []))), [aqui]);
  return (
    <section aria-labelledby="radios-na-banda-fm">
      <TituloSeccao id="radios-na-banda-fm" fonte="ERC, registos ativos">
        Rádios na banda FM
        <Info sobre="as rádios"><Ler>Cada quadrado é uma rádio com licença, colocada na sua frequência. Onde há mais quadrados, há mais rádios com frequências próximas. Arraste o ponteiro ou carregue no botão para percorrer as frequências: por baixo aparecem as rádios dessa frequência e o mapa mostra a que concelhos pertencem as licenças.</Ler>A mesma frequência serve para rádios de concelhos afastados. Uma rádio que emite em vários concelhos com licenças diferentes tem um registo por cada uma. Têm cor própria os grupos com seis ou mais licenças, seguindo participações de 50&nbsp;% ou mais. As redes nacionais usam muitas frequências e o registo não as indica: aparecem na lista de cima. A Renascença e a RFM têm no registo só a frequência de Lisboa.</Info>
      </TituloSeccao>
      <ul className="mds-redes" aria-label="Rádios de âmbito nacional, regional e internacional">{redes.map((o) => <li key={chaveOrgao(o)}><button type="button" aria-pressed={rede === o} onClick={() => setRede(rede === o ? null : o)}><b>{o.n}</b><small>{o.a}</small></button></li>)}</ul>
      {rede && <div className="mds-por-baixo"><Ficha key={chaveOrgao(rede)} o={rede} E={E} orgaos={orgaos} lugares={lugares} aoEscolher={setRede} fechar={() => setRede(null)} /></div>}
      <div className="mds-sintonia">
        <div className="mds-mostrador"><p><b>{f1(f)}</b> MHz</p><p>{aqui.length ? <><strong>{num(aqui.length)}</strong> {aqui.length === 1 ? "rádio nesta frequência" : "rádios nesta frequência"}</> : "A carregar os registos"}</p>{freq.length > 0 && <Correr anos={freq.map(f1)} k={Math.min(k, freq.length - 1)} setK={(n) => { setK(n); setSel(null); }} ms={260} rotulo="Frequência em MHz" />}</div>
        <div ref={caixa} className="mds-banda">
          <svg ref={ref} data-sem-movimento="" data-visto={visto || undefined} viewBox={`0 0 ${L} ${A}`} width={L} height={A} role="img" aria-label={`${num(est.length)} rádios na banda FM, por frequência`} onPointerDown={apontar} onPointerMove={(e) => { if (e.buttons) apontar(e); }}>
            {[...colunas].map(([c, l]) => <g key={c} className="mds-coluna" style={{ "--k": c / nc } as React.CSSProperties}>{l.map((e, i) => <rect key={chaveOrgao(e.o)} x={4 + c * lc + lc * 0.09} width={lc * 0.82} y={A - 34 - (i + 1) * H} height={H - 2} rx={1} fill={cor(e.g)} data-aqui={e.f === f || undefined} data-fora={g !== null && e.g !== g ? "" : undefined} />)}</g>)}
            {Array.from({ length: 21 }, (_, i) => 88 + i).map((v) => <g key={v}><path className="mds-risco" d={`M${x(v)} ${A - 28}v${v % 4 ? 6 : 10}`} />{(v % 4 === 0 || (L > 700 && v % 2 === 0)) && <text x={Math.min(L - 12, Math.max(12, x(v)))} y={A - 4} textAnchor="middle">{v}</text>}</g>)}
            <path className="mds-ponteiro" d={`M0 4V${A - 18}`} style={{ transform: `translateX(${x(f).toFixed(1)}px)` }} />
          </svg>
        </div>
        <ul className="mds-legenda">{grandes.map(([i, n], j) => <li key={i}><button type="button" aria-pressed={g === i} onClick={() => setG(g === i ? null : i)}><i style={{ background: CORES[j] }} />{E[i].n}<b>{num(n)}</b></button></li>)}<li><span><i style={{ background: "#6d7f9f" }} />Outros proprietários<b>{num(est.length - grandes.reduce((s, [, n]) => s + n, 0))}</b></span></li></ul>
      </div>
      <div className="mds-tres" data-ficha={sel ? "" : undefined}>
        <MapaValores valores={valores} cor={() => "#f2593d"} dica={(c, v) => (v ? aqui.filter((e) => e.o.c === c).map((e) => e.o.n).join(", ") : "Sem rádio nesta frequência")} rotulo={`Concelhos com rádios em ${f1(f)} MHz`} escolhido={sel?.c ?? null} aoEscolher={(c) => { const e = aqui.find((q) => q.o.c === c); if (e) setSel(e.o); }} />
        <div className="mds-estacoes"><h3>Rádios em {f1(f)} MHz</h3><ul>{aqui.map((e) => <li key={chaveOrgao(e.o)}><button type="button" aria-pressed={sel === e.o} onClick={() => setSel(sel === e.o ? null : e.o)}><i style={{ background: cor(e.g) }} /><b>{e.o.n}</b><span>{e.o.c ? lugares[e.o.c] : "Rede nacional"}</span></button></li>)}</ul></div>
        {sel && <Ficha key={chaveOrgao(sel)} o={sel} E={E} orgaos={orgaos} lugares={lugares} aoEscolher={setSel} fechar={() => setSel(null)} />}
      </div>
    </section>
  );
}
