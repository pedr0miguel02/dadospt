"use client";

/**
 * Os hospitais do SNS, um a um: o escolhido aparece como um edifício com cem janelas, acesas tantas quantas as camas ocupadas em cada
 * cem, com o que fez em cada ano; por baixo, o lugar dele entre todos em cada indicador de acesso, o mapa e a lista. A página abre num
 * hospital à sorte, e o mais perto de quem vê encontra-se com a localização, que só se usa no navegador.
 */
import { useCallback, useEffect, useMemo, useState } from "react";

import { EscolherPais, type OpcaoPais } from "@/components/EscolherPais";
import { Info, Ler } from "@/components/Info";
import { MapaZoom } from "@/components/MapaZoom";
import { Rolo } from "@/components/Rolo";
import { TituloSeccao } from "@/components/TituloSeccao";
import { numero } from "@/lib/formato";
import type { IndicadorHospital, Instituicao } from "@/lib/hospitais";
import type { FichaHospital, MedidaHospital } from "@/lib/hospitaisTipos";
import { caixaDe, LUGARES_PONTOS } from "@/lib/lugaresMapa";
import { MAPA_TEMPO, ponto } from "@/lib/mapaTempo";
import { periodoCurto } from "@/lib/periodos";
import { useLargura } from "@/lib/useLargura";

import "@/app/historias/historias.css";

const REGIOES: Record<string, string> = { LVT: "Lisboa e Vale do Tejo" }, regiao = (r: string) => REGIOES[r] ?? r;
const curto = (n: string) => n.replace(/^Unidade Local de Saúde/, "ULS").replace(/^Instituto Português Oncologia F\. Gentil - /, "IPO ").replace("IPO Centro", "IPO Coimbra").replace(/^IPO (\w+)$/, "IPO de $1").replace("IPO de Porto", "IPO do Porto");
const valorTxt = (v: number, i: IndicadorHospital) => `${numero(v, i.casas)}${i.unidade === "%" ? " %" : ` ${i.unidade}`}`;
const CAIXA = { placeholder: "Escreva ou escolha um hospital", abrir: "Abrir a lista de hospitais", fechar: "Fechar a lista de hospitais", vazio: "Nenhum hospital com esse nome." };
function km(a: [number, number], b: [number, number]) { const r = Math.PI / 180, dlat = (b[0] - a[0]) * r, dlon = (b[1] - a[1]) * r, h = Math.sin(dlat / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dlon / 2) ** 2; return 12742 * Math.asin(Math.sqrt(h)); }

/** Do melhor para o pior (ou do mais alto para o mais baixo), com o lugar (os empates partilham-no) e o grupo de cor. */
function ordenar(l: Instituicao[], i: IndicadorHospital) {
  const menos = i.polaridade === "menos_melhor", xs = l.filter((x) => x.v[i.id] !== undefined).sort((a, b) => (menos ? a.v[i.id] - b.v[i.id] : b.v[i.id] - a.v[i.id]));
  return xs.map((x, k) => ({ x, lugar: 1 + xs.filter((y) => (menos ? y.v[i.id] < x.v[i.id] : y.v[i.id] > x.v[i.id])).length, grupo: Math.min(4, Math.floor((k * 5) / xs.length)) }));
}

/* As cem janelas, por uma ordem que parece ao acaso mas é sempre a mesma */
const JANELAS = Array.from({ length: 100 }, (_, i) => i).sort((a, b) => ((a * 61 + 17) % 101) - ((b * 61 + 17) % 101));
/** Uma ambulância de lado, virada para a direita: caixa alta, cabina, faixa aos quadrados, a estrela, o 112 e as luzes a piscar. O chão é y = 0. */
function Ambulancia() {
  return (
    <g className="ho-ambulancia">
      <ellipse className="sombra" cx={63} cy={1} rx={62} ry={3.5} />
      <path className="luz" d="M58-65h17a3 3 0 0 1 3 3v4H55v-4a3 3 0 0 1 3-3z" />
      <path className="caixa" d="M3-9v-42a8 8 0 0 1 8-8h70a9 9 0 0 1 7.2 3.6L103-35l14 4.6a9 9 0 0 1 6.2 8.5V-9z" />
      <path className="vidro" d="M84-51.5h1.6a4 4 0 0 1 3.2 1.6L98.6-36.5H84a2.5 2.5 0 0 1-2.5-2.5v-10a2.5 2.5 0 0 1 2.5-2.5z" />
      <rect className="amarela" x={3} y={-31} width={120} height={11} />{Array.from({ length: 8 }, (_, i) => <rect key={i} className="azul" x={3 + i * 15} y={i % 2 ? -25.5 : -31} width={7.5} height={5.5} />)}{Array.from({ length: 8 }, (_, i) => <rect key={`b${i}`} className="azul" x={10.5 + i * 15} y={i % 2 ? -31 : -25.5} width={7.5} height={5.5} />)}
      <path className="porta" d="M77-58V-10M47-58V-10M52-15h5" />
      <text x={25} y={-39} textAnchor="middle">112</text>
      <g className="estrela" transform="translate(62 -44)">{[0, 60, 120].map((g) => <rect key={g} x={-2.6} y={-8.5} width={5.2} height={17} rx={0.8} transform={`rotate(${g})`} />)}</g>
      <path className="farol" d="M118.5-20.5h4.5v6h-4.5a2 2 0 0 1-2-2v-2a2 2 0 0 1 2-2z" /><rect className="tras" x={3} y={-20} width={4} height={7} rx={1.5} />
      <path className="para" d="M1-9.5h124a2 2 0 0 1 0 4H1a2 2 0 0 1 0-4z" />
      {[27, 98].map((x) => <g key={x} transform={`translate(${x} -8.5)`}><path className="arco" d="M-13 1.5a13 13 0 0 1 26 0z" /><circle className="pneu" r={9.5} /><circle className="jante" r={4.6} />{[0, 60, 120].map((g) => <path key={g} className="raio" d="M0-4.2V4.2" transform={`rotate(${g})`} />)}</g>)}
    </g>
  );
}

/** O edifício: dez andares de dez janelas; as acesas são as camas ocupadas em cada cem, e as vermelhas as que passam da lotação. */
function Edificio({ ocupacao }: { ocupacao: number | undefined }) {
  const v = ocupacao ?? 0, acesas = new Set(JANELAS.slice(0, Math.round(Math.min(100, v)))), extra = new Set(JANELAS.slice(0, Math.max(0, Math.round(v - 100))));
  return (
    <svg className="ho-edificio" viewBox="0 0 440 470" role="img" aria-label={ocupacao === undefined ? "Sem dados da ocupação das camas" : `${numero(v, 1)} % das camas do internamento ocupadas`}>
      <circle className="ho-lua" cx={410} cy={46} r={24} /><path className="ho-chao" d="M0 456H440" />
      <rect className="ho-ala" x={14} y={302} width={56} height={154} rx={10} /><rect className="ho-ala" x={370} y={262} width={56} height={194} rx={10} />
      {[0, 1, 2, 3].map((k) => <rect key={k} className="ho-alaj" x={30} y={322 + k * 30} width={24} height={14} rx={4} />)}{[0, 1, 2, 3, 4].map((k) => <rect key={k} className="ho-alaj" x={386} y={284 + k * 32} width={24} height={14} rx={4} />)}
      <rect className="ho-torre" x={62} y={74} width={316} height={382} rx={20} />
      <g className="ho-letreiro"><rect x={190} y={12} width={60} height={62} rx={14} /><path d="M207 27v32M233 27v32M207 43h26" /></g>
      {Array.from({ length: 100 }, (_, i) => <rect key={i} className="ho-janela" x={77 + (i % 10) * 29.2} y={92 + Math.floor(i / 10) * 30.5} width={21} height={21} rx={5.5} data-luz={extra.has(i) ? "extra" : acesas.has(i) ? "sim" : undefined} style={{ transitionDelay: `${JANELAS.indexOf(i) * 9}ms` }} />)}
      <path className="ho-porta" d="M190 456v-34a12 12 0 0 1 12-12h36a12 12 0 0 1 12 12v34z" />
      <Ambulancia />
    </svg>
  );
}

const ANUAIS: [MedidaHospital, string, number][] = [["urgencias", "atendimentos na urgência", 0], ["consultas", "consultas", 0], ["cirurgias", "cirurgias", 0], ["partos", "partos", 0]], MENSAIS: [MedidaHospital, string][] = [["trabalhadores", "trabalhadores"], ["espera", "pessoas em espera por cirurgia"], ["divida", "de dívida vencida a fornecedores"]];
function Barras({ l, nome }: { l: [string, number][]; nome: string }) {
  const [sobre, setSobre] = useState<number | null>(null), max = Math.max(...l.map((x) => x[1])), k = sobre ?? l.length - 1;
  return (
    <li>
      <p><b><Rolo key={sobre === null ? "u" : "s"} texto={numero(l[k][1], 0)} sempre={sobre === null} /></b><span>{nome}<time>{l[k][0]}</time></span></p>
      <div className="ho-barras" onPointerLeave={() => setSobre(null)} aria-hidden="true">{l.map(([a, v], i) => <i key={a} data-k={i === k ? "" : undefined} onPointerEnter={() => setSobre(i)} onPointerDown={() => setSobre(i)}><em style={{ height: `${Math.max(3, (v / max) * 100)}%` }} /></i>)}</div>
    </li>
  );
}
function Linha({ l, nome, euros }: { l: [string, number][]; nome: string; euros?: boolean }) {
  const max = Math.max(...l.map((x) => x[1]), 1), min = euros ? 0 : Math.min(...l.map((x) => x[1])) * 0.92, [sobre, setSobre] = useState<number | null>(null), k = sobre ?? l.length - 1, X = (i: number) => (i / (l.length - 1)) * 200, Y = (v: number) => 58 - ((v - min) / (max - min || 1)) * 52, d = l.map(([, v], i) => `${i ? "L" : "M"}${X(i).toFixed(1)} ${Y(v).toFixed(1)}`).join("");
  return (
    <li>
      <p><b>{euros ? (l[k][1] ? `${numero(l[k][1], l[k][1] < 10 ? 2 : 1)} M€` : "0 €") : numero(l[k][1], 0)}</b><span>{nome}<time>{periodoCurto(l[k][0], "mensal")}</time></span></p>
      {l.length > 2 && <svg viewBox="0 0 200 60" preserveAspectRatio="none" aria-hidden="true" onPointerMove={(e) => { const b = e.currentTarget.getBoundingClientRect(); setSobre(Math.max(0, Math.min(l.length - 1, Math.round(((e.clientX - b.left) / b.width) * (l.length - 1))))); }} onPointerLeave={() => setSobre(null)}><path className="ho-area" d={`${d}L200 60L0 60Z`} /><path className="ho-traco" d={d} vectorEffect="non-scaling-stroke" />{sobre !== null && <path className="ho-guia" d={`M${X(k)} 0V60`} vectorEffect="non-scaling-stroke" />}</svg>}
    </li>
  );
}

/** Todos os hospitais numa linha, cada um no seu valor; o escolhido em grande. */
function Enxame({ ind, ordem, escolhida, aoEscolher }: { ind: IndicadorHospital; ordem: ReturnType<typeof ordenar>; escolhida: string; aoEscolher: (n: string) => void }) {
  const [caixa, W] = useLargura<HTMLDivElement>(700), R = W < 480 ? 6 : 8, v = ordem.map((o) => o.x.v[ind.id]), a = Math.min(...v), b = Math.max(...v), inv = ind.polaridade === "menos_melhor", x = (n: number) => { const t = (n - a) / (b - a || 1); return R + 6 + (inv ? 1 - t : t) * (W - 2 * R - 12); }, postos: { x: number; y: number }[] = [];
  const eu = ordem.find((o) => o.x.n === escolhida), px = eu ? x(eu.x.v[ind.id]) : 0;
  const pontos = [...ordem].sort((p, q) => x(p.x.v[ind.id]) - x(q.x.v[ind.id])).map((o) => { const X = x(o.x.v[ind.id]); let y = 0; for (let k = 0; ; k++) { y = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (R * 0.75); if (k > 40 || postos.every((p) => (p.x - X) ** 2 + (p.y - y) ** 2 >= (2 * R + 1) ** 2)) break; } postos.push({ x: X, y }); return { o, X, y }; }), A = Math.max(84, 2 * Math.max(...postos.map((p) => Math.abs(p.y))) + 2 * R + 12);
  return (
    <li data-pol={ind.polaridade}>
      <div className="ho-enx-cabeca"><h3>{ind.nome}<Info sobre={ind.nome.toLowerCase()}>{ind.descricao}</Info></h3><p>{eu ? <><b>{valorTxt(eu.x.v[ind.id], ind)}</b> {ind.polaridade === "neutra" ? `${eu.lugar}.º mais alto de ${ordem.length}` : `${eu.lugar}.º melhor de ${ordem.length}`}</> : "Sem dados"}</p></div>
      <div ref={caixa}>
        <svg data-denso width={W} height={A + 22} viewBox={`0 0 ${W} ${A + 22}`} role="group" aria-label={`${ind.nome}: os ${ordem.length} hospitais`}>
          <path className="eixo" d={`M0 ${A / 2}H${W}`} />
          {pontos.map(({ o, X, y }) => { const sel = o.x.n === escolhida; return !sel && <circle key={o.x.n} cx={X} cy={A / 2 + y} r={R} data-g={o.grupo} data-dica={`${curto(o.x.n)}\n${valorTxt(o.x.v[ind.id], ind)}`} onClick={() => aoEscolher(o.x.n)} />; })}
          {eu && <g className="eu" style={{ transform: `translateX(${px}px)` }}><path d={`M0 8V${A - 8}`} /><circle cx={0} cy={A / 2} r={R * 1.75} /></g>}
          <text x={0} y={A + 14}>{valorTxt(inv ? b : a, ind)}</text><text x={W} y={A + 14} textAnchor="end">{valorTxt(inv ? a : b, ind)}</text>
          {ind.polaridade !== "neutra" && W > 420 && <text className="melhor" x={W / 2} y={A + 14} textAnchor="middle">melhor para a direita</text>}
        </svg>
      </div>
    </li>
  );
}

export function Hospitais({ indicadores, instituicoes }: { indicadores: IndicadorHospital[]; instituicoes: Instituicao[] }) {
  const [id, setId] = useState(indicadores[0].id), [escolhida, setEscolhida] = useState(instituicoes[0].n), [onde, setOnde] = useState<[number, number] | null>(null), [aLocalizar, setALocalizar] = useState(false), [aviso, setAviso] = useState(""), [fichas, setFichas] = useState<Map<string, FichaHospital["m"]> | null>(null);
  const i = indicadores.find((x) => x.id === id) ?? indicadores[0], sorte = useCallback(() => setEscolhida((e) => { const l = instituicoes.filter((x) => x.n !== e); return l[Math.floor(Math.random() * l.length)].n; }), [instituicoes]);
  useEffect(() => { sorte(); let vivo = true; fetch("/dados/hospitais.json").then((r) => r.json()).then((d: FichaHospital[]) => { if (vivo) setFichas(new Map(d.map((x) => [x.n, x.m]))); }).catch(() => {}); return () => { vivo = false; }; }, [sorte]);
  const ordens = useMemo(() => Object.fromEntries(indicadores.map((ind) => [ind.id, ordenar(instituicoes, ind)])), [indicadores, instituicoes]), ordem = ordens[i.id], grupo = useMemo(() => new Map(ordem.map((o) => [o.x.n, o.grupo])), [ordem]);
  const perto = useMemo(() => (onde ? instituicoes.map((x) => ({ x, d: km(onde, [x.lat, x.lon]) })).sort((a, b) => a.d - b.d).slice(0, 4) : []), [onde, instituicoes]), max = Math.max(...ordem.map((o) => o.x.v[i.id]), 1);
  const opcoes: OpcaoPais[] = useMemo(() => [...instituicoes].sort((a, b) => a.n.localeCompare(b.n, "pt")).map((x) => ({ valor: x.n, rotulo: curto(x.n), grupo: regiao(x.r) })), [instituicoes]);
  const localizar = () => {
    if (!navigator.geolocation) { setAviso("Este navegador não disponibiliza a localização."); return; }
    setALocalizar(true); setAviso("");
    navigator.geolocation.getCurrentPosition((p) => { const o: [number, number] = [p.coords.latitude, p.coords.longitude]; setOnde(o); const mais = [...instituicoes].sort((a, b) => km(o, [a.lat, a.lon]) - km(o, [b.lat, b.lon]))[0]; if (mais) setEscolhida(mais.n); setALocalizar(false); }, () => { setAviso("Não foi possível obter a localização. Escolha um hospital na lista."); setALocalizar(false); }, { timeout: 10000, maximumAge: 300000 });
  };
  const inst = instituicoes.find((x) => x.n === escolhida) ?? instituicoes[0], m = fichas?.get(inst.n), ondeXY = onde ? ponto("11", onde[0], onde[1]) : null, eu = ponto("11", inst.lat, inst.lon);
  const foco = useMemo(() => (onde ? caixaDe([ponto("11", onde[0], onde[1]), ...perto.slice(0, 2).map((p) => ponto("11", p.x.lat, p.x.lon))]) : null), [onde, perto]);
  // No mapa, a área de cada ponto é a dos atendimentos na urgência no último ano (os IPO não têm urgência)
  const tamanho = useMemo(() => { const v = new Map(instituicoes.map((x) => [x.n, fichas?.get(x.n)?.urgencias?.at(-1)?.[1] ?? 0])), t = Math.max(...v.values(), 1); return (n: string) => 4 + 9 * Math.sqrt((v.get(n) ?? 0) / t); }, [fichas, instituicoes]);

  return (
    <div className="ho" data-pol={i.polaridade}>
      <div className="ho-palco" data-fundo="marinho">
        <div className="ho-escolha" data-sem-imagem>
          <EscolherPais opcoes={opcoes} valor={escolhida} onEscolher={(v) => { if (v) setEscolhida(v); }} rotulo="Hospital ou unidade local de saúde" textos={CAIXA} classe="escolher-coluna" />
          <button type="button" onClick={localizar} disabled={aLocalizar}><svg width="19" height="19" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="3.2" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3" /><circle cx="12" cy="12" r="7.5" /></svg>{aLocalizar ? "A localizar…" : "O mais perto de mim"}</button>
          <button type="button" onClick={sorte}><svg width="19" height="19" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h3.5c5 0 6 12 11 12H21M3 18h3.5c1.8 0 3-1.5 4-3.4M13.5 9.2C14.5 7.3 15.7 6 17.5 6H21M18 3l3 3-3 3M18 15l3 3-3 3" /></svg>Outro</button>
          {aviso && <p>{aviso}</p>}
          {perto.length > 0 && <div className="ho-perto" role="group" aria-label="Mais próximos">{perto.map((p) => <button key={p.x.n} type="button" aria-pressed={p.x.n === escolhida} onClick={() => setEscolhida(p.x.n)}>{curto(p.x.n)}<small>{numero(p.d, p.d < 10 ? 1 : 0)} km</small></button>)}</div>}
        </div>
        <div className="ho-nome" key={inst.n}><h2>{curto(inst.n)}</h2><p>{regiao(inst.r)}{onde ? `, a ${numero(km(onde, [inst.lat, inst.lon]), 0)} km de si` : ""}</p></div>
        <figure className="ho-camas">
          <Edificio ocupacao={inst.v.ocupacao} />
          <figcaption>{inst.v.ocupacao !== undefined ? <><b><Rolo texto={numero(inst.v.ocupacao, 0)} sempre /> em cada 100</b> camas do internamento ocupadas, em média. Cada janela acesa representa uma cama.{inst.v.ocupacao > 100 && " As vermelhas estão acima da lotação."}</> : "Sem dados da ocupação."}</figcaption>
        </figure>
        <ul className="ho-numeros" key={`n${inst.n}${m ? 1 : 0}`}>
          {m ? <>{ANUAIS.map(([k, nome]) => m[k] && <Barras key={k} l={m[k]!} nome={nome} />)}{MENSAIS.map(([k, nome]) => m[k] && <Linha key={k} l={m[k]!} nome={nome} euros={k === "divida"} />)}</> : Array.from({ length: 6 }, (_, k) => <li key={k} className="ho-espera" />)}
        </ul>
      </div>

      <section className="ho-lugares" aria-labelledby="ho-lugares">
        <TituloSeccao id="ho-lugares">{curto(inst.n)} entre os {instituicoes.length}<Info sobre="os pontos"><Ler>Cada ponto é um hospital e o preto é o escolhido. Quanto mais à direita, melhor o resultado: o vermelho corresponde aos piores e o verde aos melhores. A ocupação não é classificada como boa ou má.</Ler>Cada ponto é um hospital ou unidade local de saúde, posicionado pelo seu valor. As cores dividem os hospitais em cinco grupos do mesmo tamanho, do melhor para o pior ou, na ocupação, do mais alto para o mais baixo.</Info></TituloSeccao>
        <ul>{indicadores.map((ind) => <Enxame key={ind.id} ind={ind} ordem={ordens[ind.id]} escolhida={inst.n} aoEscolher={setEscolhida} />)}</ul>
      </section>

      <section className="ho-pais" aria-labelledby="ho-pais">
        <TituloSeccao id="ho-pais" ler={<>No mapa, a cor indica se o hospital está entre os melhores, a verde, ou os piores, a vermelho. A lista apresenta todos por ordem e o comprimento da barra é o valor. Escolha o indicador nos botões.</>}>Comparação de todos os hospitais</TituloSeccao>
        <div className="hs-chips" role="group" aria-label="Indicador" data-sem-imagem>{indicadores.map((x) => <button key={x.id} type="button" className="chip" aria-pressed={x.id === i.id} onClick={() => setId(x.id)}>{x.nome}</button>)}</div>
        <div className="ho-dois">
          <figure className="hs-mapa">
            <MapaZoom vista={[292, 12, 340, 616]} max={10} foco={foco} lugares={LUGARES_PONTOS} role="img" aria-label={`${i.nome} em ${ordem.length} hospitais e unidades locais de saúde do SNS`}>
              <path className="hs-terra" d={MAPA_TEMPO.continente.d} />
              {ondeXY && <line x1={ondeXY[0]} y1={ondeXY[1]} x2={eu[0]} y2={eu[1]} className="hs-linha" />}
              {[...ordem].sort((a, b) => tamanho(b.x.n) - tamanho(a.x.n)).map(({ x }) => { const [cx, cy] = ponto("11", x.lat, x.lon); return <circle key={x.n} cx={cx} cy={cy} r={tamanho(x.n)} data-g={grupo.get(x.n)} data-sel={x.n === inst.n ? "" : undefined} data-dica={`${curto(x.n)}\n${i.nome}: ${valorTxt(x.v[i.id], i)}`} onClick={() => setEscolhida(x.n)} />; })}
              <circle cx={eu[0]} cy={eu[1]} r={tamanho(inst.n) + 4} className="hs-aura" />
              {ondeXY && <circle cx={ondeXY[0]} cy={ondeXY[1]} r={5} className="hs-eu" />}
            </MapaZoom>
            <figcaption><span className="hs-legenda"><i data-g="0" />{i.polaridade === "neutra" ? "Mais alto" : "Melhor"}<i data-g="1" /><i data-g="2" /><i data-g="3" /><i data-g="4" />{i.polaridade === "neutra" ? "Mais baixo" : "Pior"}</span><span>A área do ponto é proporcional aos atendimentos na urgência.</span></figcaption>
          </figure>
          <ol className="ho-lista">
            {ordem.map(({ x, lugar, grupo: g }) => <li key={x.n}><button type="button" aria-pressed={x.n === inst.n} onClick={() => setEscolhida(x.n)}><i data-g={g} style={{ width: `${(x.v[i.id] / max) * 100}%` }} /><small>{lugar}</small><span>{curto(x.n)}</span><b>{valorTxt(x.v[i.id], i)}</b></button></li>)}
          </ol>
        </div>
      </section>
    </div>
  );
}
