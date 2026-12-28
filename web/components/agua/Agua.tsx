"use client";

/**
 * A água da torneira: a conta de uma família em cada concelho (o mapa, a fatura e todos os concelhos do mais barato ao mais caro), o que
 * acontece a cada cem litros que entram na rede, se a água é segura, a nota do regulador e quem gere. O concelho escolhido vale para tudo.
 */
import { useEffect, useMemo, useState } from "react";

import { MapaValores } from "@/components/graficos/MapaValores";
import { Info, Ler } from "@/components/Info";
import { Rolo } from "@/components/Rolo";
import { Seletor } from "@/components/Seletor";
import { TituloSeccao } from "@/components/TituloSeccao";
import { enderecoAtual, guardarEndereco } from "@/lib/endereco";
import { type ConcelhoAgua, type DadosAgua, DESTINOS, GESTAO, gestaoDe, type IndicadorAgua, type Ramo, RAMOS, somaRamos } from "@/lib/aguaTipos";
import { deLugar, emLugar } from "@/lib/lugares";
import { useAnimadoLista } from "@/lib/useAnimado";
import { useLargura } from "@/lib/useLargura";

import "@/components/graficos/graficos.css";
import { ListaEscolha } from "@/components/ListaEscolha";

const eur = (v: number) => `${v.toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`, n0 = (v: number) => v.toLocaleString("pt-PT", { maximumFractionDigits: 0, useGrouping: "always" }), n1 = (v: number) => v.toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: 1 }), n2 = (v: number) => v.toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: 2, maximumFractionDigits: 2 });
const TUDO: Ramo[] = ["AA", "AR", "RU"];

export function Agua({ anos, anosSegura, precos, primeiro, nomes, total, segPais, segura1, indicadores, anoInd, comTaxas, frases }: {
  anos: number[]; anosSegura: number[]; precos: Record<string, (number | null)[]>; primeiro: { codigo: string; dados: ConcelhoAgua }; nomes: [string, string][]; total: number[]; segPais: number[]; segura1: Record<string, number | null>; indicadores: IndicadorAgua[]; anoInd: number; comTaxas: number; frases: React.ReactNode;
}) {
  const [d, setD] = useState<DadosAgua | null>(null), [con, setCon] = useState(primeiro.codigo), nome = useMemo(() => new Map(nomes), [nomes]);
  useEffect(() => { fetch("/dados/agua.json").then((r) => r.json()).then(setD).catch(() => {}); }, []);
  useEffect(() => { const c = new URLSearchParams(location.search).get("concelho"); if (c && nome.has(c)) setCon(c); }, [nome]);
  const escolher = (c: string) => { if (!nome.has(c)) return; setCon(c); const u = enderecoAtual(); u.searchParams.set("concelho", c); guardarEndereco(u); };
  const x = d?.concelhos[con] ?? (con === primeiro.codigo ? primeiro.dados : null), n = nome.get(con) ?? "";
  const lugar = <label className="agt-lugar" data-sem-imagem><span>Concelho</span><ListaEscolha rotulo="Concelho" valor={con} onEscolher={escolher} opcoes={nomes.map(([valor, rotulo]) => ({ valor, rotulo }))} /></label>;
  return (
    <div className="agt">
      <Conta anos={anos} precos={precos} x={x} con={con} n={n} nome={nome} escolher={escolher} comTaxas={comTaxas} lugar={lugar} ilhas={con >= "3000"} />
      <Cano x={x} n={n} total={total} ano={anos[anos.length - 1]} lugar={lugar} />
      <Segura anos={anosSegura} pais={segPais} inicial={segura1} d={d} con={con} n={n} nome={nome} escolher={escolher} />
      <Regulador x={x} n={n} indicadores={indicadores} ano={anoInd} lugar={lugar} />
      <Gestao d={d} con={con} nome={nome} ano={anos[anos.length - 1]} u={anos.length - 1} escolher={escolher} />
      {frases}
    </div>
  );
}

function Conta({ anos, precos, x, con, n, nome, escolher, comTaxas, lugar, ilhas }: { anos: number[]; precos: Record<string, (number | null)[]>; x: ConcelhoAgua | null; con: string; n: string; nome: Map<string, string>; escolher: (c: string) => void; comTaxas: number; lugar: React.ReactNode; ilhas: boolean }) {
  const [ver, setVer] = useState("tudo"), quais = useMemo<Ramo[]>(() => (ver === "tudo" ? TUDO : [ver as Ramo]), [ver]), u = anos.length - 1, ano = anos[u];
  const valores = useMemo(() => Object.fromEntries(Object.entries(precos).map(([c, p]) => [c, somaRamos(p, quais)])), [precos, quais]);
  const ordem = useMemo(() => Object.entries(valores).flatMap(([c, v]) => (v === null ? [] : [[c, v] as [string, number]])).sort((a, b) => a[1] - b[1]), [valores]);
  const aqui = valores[con] ?? null, lugarN = ordem.findIndex(([c]) => c === con), p = precos[con] ?? [null, null, null], tudo = somaRamos(p, TUDO), social = x && TUDO.every((r) => x.s[r]) ? TUDO.reduce((s, r) => s + x.s[r]!, 0) : null;
  const limites = ver === "tudo" ? [200, 250, 300, 380] : ver === "AA" ? [100, 130, 160, 200] : ver === "AR" ? [50, 80, 110, 150] : [40, 60, 90, 130], servico = ver === "tudo" ? "água, saneamento e resíduos" : RAMOS.find((r) => r.id === ver)!.nome.toLowerCase();
  return (
    <section aria-labelledby="agt-conta">
      <TituloSeccao id="agt-conta">{`Fatura anual de uma família: ${servico}`}<Info sobre="esta conta"><Ler>Quanto mais escuro o concelho, mais alto o valor pago por ano. A fatura ao lado é a do concelho escolhido, com o valor de cada serviço e a evolução.</Ler>Valor anual pago por uma família com tarifa normal e um consumo de 120 m³ de água (10 m³ por mês), segundo a ERSAR. Inclui a parte fixa, a variável, as taxas e o IVA. Os valores são de {ano}, os últimos publicados, e só existem para o continente.</Info></TituloSeccao>
      <div className="agt-comandos" data-sem-imagem>{lugar}<Seletor legenda="Mostrar" valor={ver} onMudar={setVer} opcoes={[{ valor: "tudo", rotulo: "Tudo" }, ...RAMOS.map((r) => ({ valor: r.id, rotulo: r.curto }))]} /></div>
      <div className="agt-cima">
        <MapaValores continente valores={valores} classe={(c) => { const v = valores[c]; return v == null ? undefined : limites.filter((l) => v >= l).length; }} rotulo={`Encargo anual com ${servico}, em ${ano}`} escolhido={con} aoEscolher={escolher} dica={(_, v) => (v === null ? "Sem valor publicado" : `${eur(v)} por ano`)}
          legenda={<p className="agt-classes"><span>Euros por ano:</span>{["", ...limites].map((_, i) => <span key={i}><i style={{ background: `var(--mapa-${i + 1})` }} />{i === 0 ? `menos de ${limites[0]}` : i === 4 ? `${limites[3]} ou mais` : `${limites[i - 1]} a ${limites[i] - 1}`}</span>)}</p>} />
        <div className="agt-fatura" aria-live="polite">
          <header><span>Fatura de uma família</span><b>{n}</b><small>120 m³ de água, {ano}</small></header>
          {ilhas ? <p className="nada">A ERSAR só publica os valores das entidades do continente.</p> : <>
            <ul>{RAMOS.map((r, i) => <li key={r.id} className={quais.includes(r.id) ? undefined : "fora"}><i style={{ background: r.cor }} /><span>{r.nome}<small>{x?.e[r.id]?.[0]?.[0] ?? "Entidade por indicar"}{(x?.e[r.id]?.filter((e) => e[1] > 0).length ?? 0) > 1 && ` (serve ${x!.e[r.id]![0][1]} % do concelho)`}</small></span><b>{p[i] == null ? "s/d" : eur(p[i]!)}</b></li>)}</ul>
            <p className="soma"><span>Total</span><b>{tudo === null ? "s/d" : <Rolo texto={eur(tudo)} sempre />}</b></p>
            {tudo !== null && <p className="mes"><span>Valor por mês</span><b>{eur(tudo / 12)}</b></p>}
            {social !== null && <p className="mes"><span>Com tarifa social, num ano</span><b>{eur(social)}</b></p>}
            {x && <Historia anos={anos} x={x} comTaxas={comTaxas} />}
          </>}
        </div>
      </div>
      <Fila ordem={ordem} precos={precos} quais={quais} con={con} nome={nome} escolher={escolher} aqui={aqui} lugarN={lugarN} />
    </section>
  );
}

/** Como a conta mudou: três linhas, com uma quebra no ano em que passaram a entrar as taxas e o IVA. */
function Historia({ anos, x, comTaxas }: { anos: number[]; x: ConcelhoAgua; comTaxas: number }) {
  const W = 420, A = 118, max = Math.max(20, ...RAMOS.flatMap((r) => (x.p[r.id] ?? []).map((v) => v ?? 0))) * 1.08, a0 = anos[0], a1 = anos[anos.length - 1], px = (a: number) => 6 + ((a - a0) / (a1 - a0)) * (W - 12), py = (v: number) => 6 + (1 - v / max) * (A - 6), q = px(comTaxas - 0.5);
  const troco = (l: (number | null)[], de: number, ate: number) => l.flatMap((v, i) => (v === null || anos[i] < de || anos[i] > ate ? [] : [`${px(anos[i]).toFixed(1)} ${py(v).toFixed(1)}`]));
  return (
    <figure className="agt-historia">
      <svg data-denso viewBox={`0 0 ${W} ${A + 20}`} role="group" aria-label="Valor de cada serviço em cada ano">
        <line x1={q} x2={q} y1={0} y2={A} className="quebra" /><line x1={0} x2={W} y1={A} y2={A} className="chao" />
        {RAMOS.map((r) => { const l = x.p[r.id] ?? []; return <g key={r.id} style={{ color: r.cor }}>{[troco(l, 0, comTaxas - 1), troco(l, comTaxas, 9999)].map((t, i) => t.length > 1 && <path key={i} d={`M${t.join("L")}`} />)}{l.map((v, i) => v !== null && <circle key={i} cx={px(anos[i])} cy={py(v)} r={3.2} data-dica={`${anos[i]}\n${r.nome}: ${eur(v)}\n${anos[i] >= comTaxas ? "Com taxas e IVA" : "Sem taxas nem IVA"}`} />)}</g>; })}
        <text x={6} y={A + 15}>{a0}</text><text x={W - 6} y={A + 15} textAnchor="end">{a1}</text><text x={q - 5} y={A + 15} textAnchor="end">sem taxas</text>
      </svg>
      <figcaption>Desde {comTaxas}, a ERSAR inclui também as taxas e o IVA: os valores anteriores e posteriores não são comparáveis.</figcaption>
    </figure>
  );
}

function Fila({ ordem, precos, quais, con, nome, escolher, aqui, lugarN }: { ordem: [string, number][]; precos: Record<string, (number | null)[]>; quais: Ramo[]; con: string; nome: Map<string, string>; escolher: (c: string) => void; aqui: number | null; lugarN: number }) {
  const [caixa, W] = useLargura<HTMLDivElement>(1180), A = W < 640 ? 170 : 220, topo = 44, max = ordem[ordem.length - 1]?.[1] ?? 1, l = W / Math.max(1, ordem.length), k = (v: number) => (v / max) * A, xi = (lugarN + 0.5) * l, meio = Math.min(W - 90, Math.max(90, xi));
  return (
    <div className="agt-fila" ref={caixa}>
      <h3>{lugarN >= 0 ? <>{nome.get(con)} é o {lugarN > 0 ? `${n0(lugarN + 1)}.º ` : ""}mais barato de {n0(ordem.length)} concelhos</> : <>Do mais barato ao mais caro, {n0(ordem.length)} concelhos</>}</h3>
      <svg data-denso width={W} height={A + topo + 24} viewBox={`0 0 ${W} ${A + topo + 24}`} role="group" aria-label="Todos os concelhos, do mais barato ao mais caro">
        {ordem.map(([c, v], i) => { let y = topo + A; return <g key={c} className={c === con ? "eleito" : undefined} style={{ transform: `translateX(${i * l}px)` }} data-dica={`${nome.get(c)}\n${eur(v)} por ano`} onClick={() => escolher(c)}><rect className="alvo" width={l} height={A + topo} />{RAMOS.map((r, j) => { if (!quais.includes(r.id)) return null; const h = k(precos[c][j]!); y -= h; return <rect key={r.id} y={y} width={Math.max(0.8, l - (l > 3 ? 0.8 : 0.15))} height={h} fill={r.cor} />; })}</g>; })}
        {aqui !== null && lugarN >= 0 && <g className="marca"><line x1={xi} x2={xi} y1={24} y2={topo + A - k(aqui) - 3} /><text x={meio} y={17} textAnchor="middle">{nome.get(con)}, {eur(aqui)}</text></g>}
        {ordem.length > 0 && <><text x={0} y={topo + A + 18}>{nome.get(ordem[0][0])}, {eur(ordem[0][1])}</text><text x={W} y={topo + A + 18} textAnchor="end">{nome.get(ordem[ordem.length - 1][0])}, {eur(max)}</text></>}
      </svg>
    </div>
  );
}

const PAGA = 0;
function Cano({ x, n, total, ano, lugar }: { x: ConcelhoAgua | null; n: string; total: number[]; ano: number; lugar: React.ReactNode }) {
  const [onde, setOnde] = useState<"aqui" | "pais">("aqui"), tem = !!x?.b, pais = onde === "pais" || !tem, alvo = pais ? total : x!.b!, v = useAnimadoLista(alvo, 700), [caixa, W] = useLargura<HTMLDivElement>(1180);
  return (
    <section aria-labelledby="agt-cano">
      <TituloSeccao id="agt-cano">{`Destino de cada cem litros que entram na rede${pais ? ", no continente" : `, ${emLugar(n)}`}`}<Info sobre="este desenho"><Ler>O tubo representa cem litros de água que entram na rede. A água que chega à torneira é a que é cobrada; a que sai pelos tubos de baixo perde‑se ou não é cobrada. A espessura do tubo é proporcional à quantidade de água.</Ler>São os balanços hídricos que cada entidade gestora entrega à ERSAR, relativas a {ano}, convertidos em litros por cada cem. {!pais && x!.partilha > 1 && <>Entidades gestoras da água {emLugar(n)} serve {x!.partilha} concelhos: os números são do conjunto. </>}Quando a entidade não mede tudo, parte destes valores é estimada por ela.</Info></TituloSeccao>
      <div className="agt-comandos" data-sem-imagem>{lugar}<Seletor legenda="Ver" valor={pais ? "pais" : "aqui"} onMudar={(z) => setOnde(z as "aqui" | "pais")} opcoes={[{ valor: "aqui", rotulo: n, desligado: !tem, ajuda: tem ? undefined : "Esta entidade não entregou as contas completas" }, { valor: "pais", rotulo: "Continente" }]} /></div>
      {!tem && onde === "aqui" && <p className="agt-aviso">Não há contas completas {emLugar(n)}. Mostra-se o conjunto do continente.</p>}
      <div ref={caixa} className="agt-cano">{W < 900 ? <CanoAlto v={v} W={W} /> : <CanoLargo v={v} W={W} />}</div>
    </section>
  );
}
const ORDEM = [1, 2, 3, 4];
/** O cano deitado: as perdas saem por baixo, em curvas da mesma grossura, e o cano vai ficando mais fino. */
function CanoLargo({ v, W }: { v: number[]; W: number }) {
  const T = 150, y0 = 34, R = 16, H = 392, saida = W - 250, passo = (saida - 150) / 4;
  let fundo = y0 + T;
  return (
    <svg data-denso width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Destino de cem litros de água">
      <text x={0} y={18} className="rot">Entram 100 litros</text>
      <rect x={0} y={y0} width={saida + 30} height={(v[PAGA] / 100) * T} fill={DESTINOS[PAGA].cor} />
      {ORDEM.map((i, k) => {
        const t = Math.max(0.6, (v[i] / 100) * T), x = 96 + k * passo, yb = fundo, yt = yb - t, x1 = x + R, y1 = yb + R, fim = 262; fundo = yt;
        return (
          <g key={i} data-dica={`${n1(v[i])} litros em cada cem\n${DESTINOS[i].nome}`}>
            <path d={`M0 ${yt}H${x}A${R + t} ${R + t} 0 0 1 ${x1 + t} ${y1}V${fim}H${x1}V${y1}A${R} ${R} 0 0 0 ${x} ${yb}H0Z`} fill={DESTINOS[i].cor} />
            {v[i] >= 0.05 && [0, 1, 2].map((g) => <circle key={g} className="gota" cx={x1 + t / 2 + (g - 1) * Math.min(6, t / 4)} cy={fim + 5} r={Math.min(4, 1.6 + t / 14)} fill={DESTINOS[i].cor} style={{ animationDelay: `${g * 0.55 + k * 0.2}s` }} />)}
            <text x={x1} y={fim + 50} className="num">{n1(v[i])}</text>
            <foreignObject x={x1} y={fim + 56} width={passo - 18} height={74}><p>{DESTINOS[i].nome}</p></foreignObject>
          </g>
        );
      })}
      <Torneira x={saida + 30} y={y0} t={(v[PAGA] / 100) * T} />
      <text x={saida + 92} y={y0 + 42} className="num grande">{n1(v[PAGA])}</text>
      <foreignObject x={saida + 92} y={y0 + 52} width={W - saida - 92} height={76}><p>{DESTINOS[PAGA].nome}</p></foreignObject>
    </svg>
  );
}
function Torneira({ x, y, t }: { x: number; y: number; t: number }) {
  const g = 26, h = Math.max(t, g + 2), f = y + h + 14;
  return (
    <g>
      <path d={`M${x - 1} ${y}C${x + 16} ${y} ${x + 14} ${y + 4} ${x + 26} ${y + 4}h2a26 26 0 0 1 26 26V${f}h-${g}V${y + 36}a6 6 0 0 0-6-6C${x + 14} ${y + 30} ${x + 14} ${y + t} ${x - 1} ${y + t}Z`} fill={DESTINOS[PAGA].cor} />
      <rect x={x + 24} y={f} width={34} height={7} rx={2} fill={DESTINOS[PAGA].cor} />
      {[0, 1, 2].map((k) => <circle key={k} className="gota" cx={x + 41} cy={f + 14} r={4} fill={DESTINOS[PAGA].cor} style={{ animationDelay: `${k * 0.5}s` }} />)}
    </g>
  );
}
/** No telemóvel, o cano desce e as perdas saem para o lado. */
function CanoAlto({ v, W }: { v: number[]; W: number }) {
  const T = Math.min(120, W * 0.34), passo = 92, y0 = 30, R = 12, H = y0 + 40 + passo * 4 + 96, tx = T + 46;
  let lado = T;
  return (
    <svg data-denso width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Destino de cem litros de água">
      <text x={0} y={18} className="rot">Entram 100 litros</text>
      <rect x={0} y={y0} width={(v[PAGA] / 100) * T} height={H - y0 - 34} fill={DESTINOS[PAGA].cor} />
      {ORDEM.map((i, k) => {
        const t = Math.max(0.6, (v[i] / 100) * T), y = y0 + 26 + k * passo, xb = lado, xt = xb - t; lado = xt;
        return (
          <g key={i} data-dica={`${n1(v[i])} litros em cada cem\n${DESTINOS[i].nome}`}>
            <path d={`M${xt} ${y0}V${y}A${R + t} ${R + t} 0 0 0 ${xb + R} ${y + R + t}H${tx - 8}V${y + R}H${xb + R}A${R} ${R} 0 0 1 ${xb} ${y}V${y0}Z`} fill={DESTINOS[i].cor} />
            <text x={tx} y={y + R + 18} className="num">{n1(v[i])}</text>
            <foreignObject x={tx} y={y + R + 22} width={W - tx} height={58}><p>{DESTINOS[i].nome}</p></foreignObject>
          </g>
        );
      })}
      {[0, 1, 2].map((g) => <circle key={g} className="gota" cx={(v[PAGA] / 100) * T * (0.25 + g * 0.25)} cy={H - 30} r={3.6} fill={DESTINOS[PAGA].cor} style={{ animationDelay: `${g * 0.5}s` }} />)}
      <text x={tx} y={H - 74} className="num grande">{n1(v[PAGA])}</text>
      <foreignObject x={tx} y={H - 68} width={W - tx} height={60}><p>{DESTINOS[PAGA].nome}</p></foreignObject>
    </svg>
  );
}

const LIMITES = [99.5, 99, 98.5, 94.5];
function Segura({ anos, pais, inicial, d, con, n, nome, escolher }: { anos: number[]; pais: number[]; inicial: Record<string, number | null>; d: DadosAgua | null; con: string; n: string; nome: Map<string, string>; escolher: (c: string) => void }) {
  const [k, setK] = useState(anos.length - 1), [anda, setAnda] = useState(false), [caixa, W] = useLargura<HTMLDivElement>(560);
  useEffect(() => { if (!anda) return; if (k >= anos.length - 1) { setAnda(false); return; } const t = setTimeout(() => setK(k + 1), 850); return () => clearTimeout(t); }, [anda, k, anos.length]);
  const valores = d ? Object.fromEntries(Object.entries(d.segura).map(([c, l]) => [c, l[k]])) : inicial, serie = d?.segura[con] ?? null, aqui = valores[con] ?? null, classe = (v: number) => LIMITES.filter((l) => v < l).length;
  const A = 330, piso = 80, x = (i: number) => 34 + (i / (anos.length - 1)) * (W - 54), y = (v: number) => 12 + ((100 - Math.max(piso, v)) / (100 - piso)) * (A - 12), linha = (l: (number | null)[]) => l.map((v, i) => (v === null ? "" : `${i && l[i - 1] !== null ? "L" : "M"}${x(i).toFixed(1)} ${y(v).toFixed(1)}`)).join("");
  const abaixo = Object.values(valores).filter((v) => v != null && v < 98.5).length;
  return (
    <section aria-labelledby="agt-segura">
      <TituloSeccao id="agt-segura">{`Água controlada e de boa qualidade, em ${anos[k]}`}<Info sobre="a água segura"><Ler>No mapa, quanto mais escuro o concelho, maior a percentagem de água segura. No gráfico, cada linha é um concelho: a vermelha é a do escolhido, a tracejada a do país, e as mais baixas são as que tiveram mais problemas.</Ler>É a percentagem de água analisada como a lei exige e que cumpre os limites legais. Combina dois elementos: a percentagem das análises obrigatórias realizadas e a percentagem das que cumpriram os limites. Para o regulador, a qualidade é boa a partir de 98,5 % e insatisfatória abaixo de 94,5 %. Os valores das ilhas vêm das entidades reguladoras das regiões autónomas.</Info></TituloSeccao>
      <div className="agt-duas">
        <div>
          <MapaValores valores={valores} classe={(c) => { const v = valores[c]; return v == null ? undefined : classe(v); }} rotulo={`Água segura em cada concelho, em ${anos[k]}`} escolhido={con} aoEscolher={escolher} dica={(_, v) => (v === null ? "Sem valor publicado" : `${n2(v)} % de água segura em ${anos[k]}`)}
            legenda={<p className="agt-classes"><span>Percentagem:</span>{["", ...LIMITES].map((_, i) => <span key={i}><i style={{ background: `var(--mapa-${i + 1})` }} />{i === 0 ? "99,5 ou mais" : i === 4 ? "menos de 94,5" : `${n1(LIMITES[i])} a ${n1(LIMITES[i - 1])}`}</span>)}</p>} />
          <div className="agt-tempo" data-sem-imagem>
            <button type="button" disabled={!d} onClick={() => { if (anda) setAnda(false); else { if (k >= anos.length - 1) setK(0); setAnda(true); } }} aria-label={anda ? "Parar" : "Ver a evolução"}>{anda ? <svg viewBox="0 0 20 20" aria-hidden="true"><rect x="5" y="4" width="3.6" height="12" rx="1" /><rect x="11.4" y="4" width="3.6" height="12" rx="1" /></svg> : <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M6 3.6v12.8L16.4 10z" /></svg>}</button>
            <input type="range" disabled={!d} min={0} max={anos.length - 1} value={k} onChange={(e) => { setAnda(false); setK(Number(e.target.value)); }} aria-label="Ano" aria-valuetext={String(anos[k])} style={{ "--p": `${(k / (anos.length - 1)) * 100}%` } as React.CSSProperties} />
            <b>{anos[k]}</b>
          </div>
        </div>
        <div>
          <p className="agt-grande"><b>{aqui === null ? "s/d" : <Rolo texto={`${n2(aqui)} %`} sempre />}</b><span>{emLugar(n)}, em comparação com {n2(pais[k])} % no país.<small>{abaixo === 0 ? "Nenhum concelho ficou" : abaixo === 1 ? "Um concelho ficou" : `${abaixo} concelhos ficaram`} abaixo de 98,5 %.</small></span></p>
          <div ref={caixa} className="agt-linhas">
            <svg data-denso width={W} height={A + 24} viewBox={`0 0 ${W} ${A + 24}`} role="group" aria-label="Uma linha por concelho">
              {[100, 95, 90, 85, 80].map((v) => <g key={v} className="eixo"><line x1={34} x2={W} y1={y(v)} y2={y(v)} /><text x={28} y={y(v) + 4} textAnchor="end">{v}</text></g>)}
              {d && Object.entries(d.segura).map(([c, l]) => <path key={c} className="uma" d={linha(l)} data-dica={`${nome.get(c)}\n${n2(l[anos.length - 1] ?? 0)} % em ${anos[anos.length - 1]}`} onClick={() => escolher(c)} />)}
              <path className="pais" d={linha(pais)} />{serie && <path className="aqui" d={linha(serie)} />}
              {serie?.map((v, i) => v !== null && <circle key={i} className={i === k ? "eleito" : undefined} cx={x(i)} cy={y(v)} r={i === k ? 6 : 3} data-dica={`${anos[i]}\n${n}: ${n2(v)} %\nPaís: ${n2(pais[i])} %`} onClick={() => setK(i)} />)}
              {anos.map((a, i) => (i % 2 === 0 || W > 520) && <text key={a} x={x(i)} y={A + 19} textAnchor="middle">{a}</text>)}
            </svg>
          </div>
          <p className="agt-chave"><span><i />{n}</span><span><i className="p" />País</span><span><i className="u" />Cada um dos outros concelhos</span></p>
        </div>
      </div>
    </section>
  );
}

const CLASSES = [{ k: 3, nome: "Boa", c: "boa" }, { k: 2, nome: "Mediana", c: "media" }, { k: 1, nome: "Insatisfatória", c: "ma" }];
function Regulador({ x, n, indicadores, ano, lugar }: { x: ConcelhoAgua | null; n: string; indicadores: IndicadorAgua[]; ano: number; lugar: React.ReactNode }) {
  const conta = (r: Ramo, k: number) => indicadores.filter((i) => i.ramo === r && x?.v[i.codigo]?.[1] === k).length;
  return (
    <section aria-labelledby="agt-regulador">
      <TituloSeccao id="agt-regulador">{`Avaliação do regulador ${emLugar(n)}, em ${ano}`}<Info sobre="as notas"><Ler>Cada linha é um aspeto avaliado pelo regulador. O círculo é a avaliação do concelho: verde é boa, amarelo é mediana e vermelho é insatisfatória. A barra mostra a distribuição das avaliações dos outros concelhos.</Ler>A ERSAR compara cada indicador com valores de referência e classifica o serviço como bom, mediano ou insatisfatório. A avaliação é da entidade gestora, que pode servir vários concelhos. A barra ao lado mostra a distribuição de todos os concelhos do continente. Passe o rato sobre um indicador para ler a definição.</Info></TituloSeccao>
      <div className="agt-comandos" data-sem-imagem>{lugar}</div>
      {!x ? <p className="agt-aviso">A ERSAR só avalia os serviços do continente.</p> : (
        <div className="agt-notas">{RAMOS.map((r) => (
          <div key={r.id}>
            <h3><i style={{ background: r.cor }} />{r.nome}</h3>
            <p className="agt-soma">{CLASSES.map((c) => { const q = conta(r.id, c.k); return q > 0 && <span key={c.k}><i className={c.c} />{q} {c.k === 3 ? (q === 1 ? "boa" : "boas") : c.k === 2 ? (q === 1 ? "mediana" : "medianas") : (q === 1 ? "insatisfatória" : "insatisfatórias")}</span>; })}</p>
            <ul>{indicadores.filter((i) => i.ramo === r.id && x.v[i.codigo]).map((i) => { const [v, k] = x.v[i.codigo], t = i.classes.reduce((a, b) => a + b, 0) || 1, c = CLASSES.find((z) => z.k === k); return (
              <li key={i.codigo} data-dica={`${i.oficial}\n${i.nota || ""}`.slice(0, 420)}><i className={`luz ${c?.c ?? "sem"}`} role="img" aria-label={c?.nome ?? "Sem classificação"} /><span>{i.nome}<small>{n2(v).replace(/,00$|(,\d)0$/, "$1")} {i.unidade}</small></span>
                <span className="pais" aria-hidden="true" data-dica={`Nos concelhos do continente\nBoa: ${i.classes[2]}\nMediana: ${i.classes[1]}\nInsatisfatória: ${i.classes[0]}`}>{CLASSES.map((z) => <em key={z.k} className={z.c} style={{ width: `${(i.classes[z.k - 1] / t) * 100}%` }} />)}</span></li>); })}</ul>
          </div>))}
          <p className="agt-luzes">{CLASSES.map((c) => <span key={c.k}><i className={c.c} />{c.nome}</span>)}</p>
        </div>
      )}
    </section>
  );
}

function Gestao({ d, con, nome, ano, u, escolher }: { d: DadosAgua | null; con: string; nome: Map<string, string>; ano: number; u: number; escolher: (c: string) => void }) {
  const [caixa, W] = useLargura<HTMLDivElement>(1180), estreito = W < 700, esq = estreito ? 0 : 270, R = estreito ? 4 : 5, max = 300, largo = estreito ? 8 : 4;
  const filas = useMemo(() => {
    if (!d) return [];
    const x = (v: number) => esq + 8 + (Math.min(v, max) / max) * (W - esq - 20);
    return GESTAO.map((g) => {
      const l = Object.entries(d.concelhos).flatMap(([c, k]) => { const v = k.p.AA?.[u]; return gestaoDe(k.g) === g.id && v != null ? [{ c, v }] : []; }).sort((a, b) => a.v - b.v), postos: { c: string; v: number; x: number; n: number }[] = [];
      // Empilham-se por intervalos de preço iguais, do mais barato para o mais caro
      const altura = new Map<number, number>();
      for (const p of l) { const b = Math.floor(p.v / largo), n = altura.get(b) ?? 0; altura.set(b, n + 1); postos.push({ ...p, x: x((b + 0.5) * largo), n }); }
      return { g, postos, alto: Math.max(1, ...altura.values()) };
    }).filter((f) => f.postos.length);
  }, [d, W, esq, u, largo]);
  const cab = estreito ? 24 : 0;
  let y = 0;
  const H = filas.reduce((s, f) => s + cab + f.alto * (R * 2 + 1) + 34, 0) + 24;
  return (
    <section aria-labelledby="agt-gestao">
      <TituloSeccao id="agt-gestao">{`Modelo de gestão e preço da água, em ${ano}`}<Info sobre="esta comparação"><Ler>Cada ponto é um concelho e cada linha é um modelo de gestão da água. Quanto mais à direita, mais alto o valor pago por ano. Os pontos empilhados são concelhos com preços próximos.</Ler>Cada ponto é um concelho, na posição do valor que uma família paga por ano só pela água (120 m³, com taxas e IVA), em colunas de {largo} em {largo} euros. Os modelos de gestão são os que a ERSAR regista. O preço depende também do relevo, da distância às origens, da dimensão da rede e da parte paga pelo orçamento municipal. A diferença entre modelos não demonstra, por si só, que um é melhor do que outro.</Info></TituloSeccao>
      <div ref={caixa} className="agt-gestao" style={{ minHeight: d ? undefined : 380 }}>
        {d && <svg data-denso width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Concelhos por modelo de gestão e por preço">
          {[0, 50, 100, 150, 200, 250].map((v) => { const px = esq + 8 + (v / max) * (W - esq - 20); return <g key={v} className="eixo"><line x1={px} x2={px} y1={0} y2={H - 22} /><text x={px} y={H - 5} textAnchor="middle">{v} €</text></g>; })}
          {filas.map((f) => {
            const a = f.alto * (R * 2 + 1), base = y + cab + a + 8; y += cab + a + 34;
            return <g key={f.g.id}><text x={0} y={estreito ? base - a - 14 : base - a / 2 - 2} className="nome">{f.g.nome}</text>{!estreito && <text x={0} y={base - a / 2 + 16} className="q">{f.postos.length} concelhos</text>}<line className="chao" x1={esq} x2={W} y1={base + 1} y2={base + 1} />
              {f.postos.map((p) => <circle key={p.c} cx={p.x} cy={base - R - p.n * (R * 2 + 1)} r={p.c === con ? R + 2.5 : R} className={p.c === con ? "eleito" : undefined} data-dica={`${nome.get(p.c)}\n${eur(p.v)} por ano\n${d.concelhos[p.c].e.AA?.[0]?.[0] ?? ""}`} onClick={() => escolher(p.c)} />)}</g>;
          })}
        </svg>}
      </div>
      {d?.concelhos[con]?.p.AA?.[u] != null && <p className="agt-aviso">O ponto assinalado é o {deLugar(nome.get(con)!)}: {eur(d.concelhos[con].p.AA![u]!)}.</p>}
    </section>
  );
}
