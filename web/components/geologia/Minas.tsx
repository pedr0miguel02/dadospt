"use client";

/**
 * O que se tira do chão: as minas, com os elementos no seu lugar da tabela periódica; as pedreiras, com as rochas em camadas; as minas
 * antigas, uma a uma, pelo estado da recuperação; e as águas minerais, da mais fria à mais quente. Carregar num desenho filtra o mapa ao lado.
 */
import { useMemo, useState } from "react";

import { Info, Ler } from "@/components/Info";
import { TituloSeccao } from "@/components/TituloSeccao";
import { type DadosMinas, ELEMENTOS, type Titulo } from "@/lib/geologiaTipos";
import { useLargura } from "@/lib/useLargura";

import { noMapa, PontosMapa } from "./PontosMapa";

import "@/components/graficos/graficos.css";

const n0 = (v: number) => v.toLocaleString("pt-PT", { maximumFractionDigits: 0, useGrouping: "always" });
const lista = (l: string[]) => (l.length < 2 ? (l[0] ?? "") : `${l.slice(0, -1).join(", ")} e ${l[l.length - 1]}`);

export function Minas({ d, frases }: { d: DadosMinas; frases: React.ReactNode }) {
  return (
    <div className="geo">
      <Metais t={d.titulos} />
      <Pedreiras d={d} />
      <Antigas d={d} />
      <Aguas d={d} />
      {frases}
    </div>
  );
}

const SITUACAO: { id: string; nome: string; cor: string; e: (t: Titulo) => boolean }[] = [
  { id: "vigor", nome: "Concessões em vigor", cor: "var(--geo-mina)", e: (t) => t.t === "concessao" && !t.pedido },
  { id: "pedidas", nome: "Concessões pedidas", cor: "var(--geo-pedido)", e: (t) => t.t !== "prospecao" && (t.pedido || t.t === "experimental") },
  { id: "procura", nome: "Prospeção, pedida ou em curso", cor: "var(--geo-procura)", e: (t) => t.t === "prospecao" },
];
const sitDe = (t: Titulo) => SITUACAO.find((s) => s.e(t))!;
function Metais({ t }: { t: Titulo[] }) {
  const [min, setMin] = useState<string | null>(null), [sel, setSel] = useState<number | null>(null);
  const conta = useMemo(() => { const m = new Map<string, number>(); for (const x of t) for (const s of x.s) m.set(s, (m.get(s) ?? 0) + 1); return m; }, [t]);
  const pontos = useMemo(() => t.map((x) => { const p = x.g.flat(), a = p.map((q) => q[0]), b = p.map((q) => q[1]); return [(Math.min(...a) + Math.max(...a)) / 2, (Math.min(...b) + Math.max(...b)) / 2] as [number, number]; }), [t]);
  const formas = useMemo(() => t.map((x) => x.g.map((an) => `M${an.map(([a, b]) => { const [u, v] = noMapa(a, b); return `${u.toFixed(2)} ${v.toFixed(2)}`; }).join("L")}Z`).join("")), [t]);
  const tem = (x: Titulo) => !min || x.s.includes(min), camadas = useMemo(() => SITUACAO.map((s) => ({ id: s.id, cor: s.cor, r: 7, ix: t.flatMap((x, i) => (s.e(x) && (!min || x.s.includes(min)) ? [i] : [])) })), [t, min]);
  const outros = [...conta].filter(([k]) => !ELEMENTOS[k]).sort((a, b) => b[1] - a[1]), max = Math.max(...Object.keys(ELEMENTOS).map((k) => conta.get(k) ?? 0)), x = sel !== null && tem(t[sel]) ? t[sel] : null, n = t.filter(tem);
  const dica = (i: number) => `${t[i].n}\n${sitDe(t[i]).nome}\n${lista(t[i].s)}${t[i].q ? `\n${t[i].q}` : ""}`;
  const alternar = (k: string) => { setMin(min === k ? null : k); setSel(null); };
  return (
    <section aria-labelledby="geo-minas">
      <TituloSeccao id="geo-minas">{min ? `Minas e pedidos com ${min.toLowerCase()}` : "Minas e zonas de prospeção"}<Info sobre="as minas"><Ler>No mapa, as concessões de exploração em vigor estão a vermelho, os pedidos a laranja e as zonas de prospeção a azul. Ao lado, cada quadrado é um elemento da tabela periódica, com o número de títulos que o incluem: toque num para filtrar o mapa.</Ler>Uma concessão dá o direito de explorar uma mina; a prospeção apenas dá o direito de procurar. Cada título indica as substâncias abrangidas e a maioria abrange várias: um título com lítio pode ser contado também no feldspato e no quartzo. Uma concessão em vigor pode não estar a produzir. As posições são as dos elementos na tabela periódica; «TR» são as terras raras.</Info></TituloSeccao>
      <div className="geo-duas">
        <PontosMapa pontos={pontos} camadas={camadas} rotulo="Mapa das minas" escolhido={sel} aoEscolher={setSel} dica={dica}>
          {t.map((y, i) => tem(y) && <path key={i} className="geo-area" d={formas[i]} data-dica={dica(i)} onClick={() => setSel(i)} style={{ "--c": sitDe(y).cor } as React.CSSProperties} />)}
        </PontosMapa>
        <div>
          <div className="geo-tabela" role="group" aria-label="Elementos explorados ou em prospeção">
            {Object.entries(ELEMENTOS).map(([k, [s, c, l]]) => { const v = conta.get(k) ?? 0; return <button key={k} type="button" aria-pressed={min === k} disabled={!v} onClick={() => alternar(k)} style={{ gridColumn: c, gridRow: l, "--f": v ? 0.16 + 0.84 * Math.sqrt(v / max) : 0 } as React.CSSProperties} data-escuro={v / max > 0.3 || undefined} data-dica={`${k}\n${v ? `${n0(v)} títulos e pedidos` : "Nenhum título"}`} aria-label={`${k}, ${v}`}><b>{s}</b><small>{v}</small></button>; })}
          </div>
          <h3 className="geo-sub">Para cerâmica, vidro e outros usos</h3>
          <div className="geo-rochas">{outros.map(([k, v]) => <button key={k} type="button" aria-pressed={min === k} onClick={() => alternar(k)}><span>{k}</span><b>{v}</b></button>)}</div>
          <ul className="geo-chave">{SITUACAO.map((s) => <li key={s.id}><i style={{ background: s.cor }} />{s.nome}<b>{n0(t.filter((y) => tem(y) && s.e(y)).length)}</b></li>)}</ul>
          <div className="geo-ficha" aria-live="polite">{x ? <><b>{x.n}</b><p>{sitDe(x).nome}{x.a ? `, contrato de ${x.a}` : ""}. {lista(x.s)}.{x.q ? ` ${x.q}.` : ""}</p></> : <p>{min ? <><b>{n0(n.length)}</b> títulos e pedidos incluem {min.toLowerCase()}. Toque num ponto para ver os detalhes, ou novamente no quadrado para ver todos.</> : <>São <b>{n0(t.length)}</b> títulos e pedidos. Escolha um elemento para ver só os títulos que o incluem.</>}</p>}</div>
        </div>
      </div>
    </section>
  );
}

const ROCHAS = [{ nome: "Mármore", cor: "#c98f97" }, { nome: "Areia", cor: "#dcb44c" }, { nome: "Argila", cor: "#b5552f" }, { nome: "Outras", cor: "#5d7a68" }, { nome: "Calcário", cor: "#b9a37e" }, { nome: "Granito", cor: "#64748b" }];
const SIT: Record<string, string> = { Pedreira: "Licenciada", PedreiraNaoAdaptada: "Licença antiga, por adaptar", Pedido: "Pedida", AutorizacaoProvisoria: "Autorização provisória", Caducada: "Caducada" };
function Pedreiras({ d }: { d: DadosMinas }) {
  const [so, setSo] = useState<string | null>(null), grupo = (p: DadosMinas["pedreiras"][number]) => { const r = d.rochas[p[2]].replace(" dolomítico", ""); return ROCHAS.some((x) => x.nome === r) ? r : "Outras"; };
  const g = useMemo(() => d.pedreiras.map(grupo), [d]); // eslint-disable-line react-hooks/exhaustive-deps
  const pontos = useMemo(() => d.pedreiras.map((p) => [p[0], p[1]] as [number, number]), [d]), camadas = useMemo(() => [...ROCHAS].reverse().filter((r) => !so || r.nome === so).map((r) => ({ id: r.nome, cor: r.cor, r: 4.6, ix: g.flatMap((x, i) => (x === r.nome ? [i] : [])) })), [g, so]);
  const [caixa, W] = useLargura<HTMLDivElement>(560), H = 460, total = d.pedreiras.length, minimo = 40, livres = H - minimo * ROCHAS.length;
  let y = 14;
  const cam = ROCHAS.map((r, k) => { const v = g.filter((x) => x === r.nome).length, h = minimo + (v / total) * livres, y0 = y; y += h; return { ...r, v, h, y0, k }; });
  // A linha de cima de cada camada ondula como um corte do terreno
  const onda = (k: number, x: number) => Math.sin(x / 74 + k * 1.9) * 5.5 + Math.sin(x / 31 + k * 3.1) * 2.6;
  const linha = (k: number, y0: number, volta = false) => { const l = Array.from({ length: 41 }, (_, i) => (i * W) / 40).map((x) => `${x.toFixed(1)} ${(y0 + onda(k, x)).toFixed(1)}`); return (volta ? l.reverse() : l).join("L"); };
  const uso = d.pedreiras.filter((p, i) => !so || g[i] === so), orn = uso.filter((p) => p[3] === 0).length, ped = uso.filter((p) => p[4] === "Pedido").length;
  return (
    <section aria-labelledby="geo-pedreiras">
      <TituloSeccao id="geo-pedreiras">{so ? `As pedreiras de ${so === "Outras" ? "outras rochas" : so.toLowerCase()}` : "Pedreiras por tipo de rocha"}<Info sobre="as pedreiras"><Ler>Cada camada é um tipo de rocha e a espessura é proporcional ao número de pedreiras. No mapa, cada ponto é uma pedreira, com a cor da camada. Toque numa camada para ver só essas.</Ler>São as pedreiras do cadastro da Direção-Geral de Energia e Geologia. As mais pequenas, licenciadas apenas pelas câmaras, podem não estar incluídas. A ordem das camadas não corresponde à do subsolo. Quando uma pedreira tem mais de um tipo de rocha, é considerado o primeiro.</Info></TituloSeccao>
      <div className="geo-duas troca">
        <PontosMapa pontos={pontos} camadas={camadas} rotulo="Mapa das pedreiras" dica={(i) => { const p = d.pedreiras[i]; return `${p[5] || "Pedreira"}\n${d.rochas[p[2]]}, ${["rocha ornamental", "uso industrial", "uso ornamental e industrial"][p[3]]}\n${SIT[p[4]] ?? p[4]}${p[7] ? `\n${p[7]}` : ""}${p[6] ? `\n${p[6]}` : ""}`; }} />
        <div>
          <div ref={caixa}>
            <svg data-denso className="geo-corte" width={W} height={H + 16} viewBox={`0 0 ${W} ${H + 16}`} role="group" aria-label="Pedreiras por rocha">
              <clipPath id="geo-canto"><rect x={0} y={0} width={W} height={H + 14} rx={16} /></clipPath>
              <g clipPath="url(#geo-canto)">{cam.map((c, i) => { const y1 = i < cam.length - 1 ? cam[i + 1].y0 : H + 40; return (
                <g key={c.nome} role="button" tabIndex={0} aria-pressed={so === c.nome} aria-label={`${c.nome}: ${c.v}`} className={so && so !== c.nome ? "fora" : undefined} onClick={() => setSo(so === c.nome ? null : c.nome)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setSo(so === c.nome ? null : c.nome); } }} data-dica={`${c.nome === "Outras" ? "Xisto, saibro, ardósia, basalto, gesso e outras" : c.nome}\n${n0(c.v)} pedreiras`}>
                  <path d={`M${linha(c.k, c.y0)}L${linha(c.k + 1, y1, true)}Z`} style={{ fill: c.cor }} />
                  {Array.from({ length: Math.round((W * c.h) / 2100) }, (_, j) => { const a = (j * 0.618 * W * 1.7 + c.k * 60) % W, b = c.y0 + 14 + ((j * 47 + c.k * 13) % Math.max(8, c.h - 24)); return <ellipse key={j} cx={a} cy={b} rx={c.nome === "Granito" ? 2.4 : c.nome === "Areia" ? 1.1 : 7} ry={c.nome === "Granito" ? 1.8 : c.nome === "Areia" ? 1.1 : 0.9} />; })}
                  <text x={20} y={c.y0 + c.h / 2 + 8}>{c.nome === "Outras" ? "Outras rochas" : c.nome}</text><text className="n" x={W - 20} y={c.y0 + c.h / 2 + 9} textAnchor="end">{n0(c.v)}</text>
                </g>); })}</g>
            </svg>
          </div>
          <p className="geo-ficha"><b>{n0(uso.length)}</b> pedreiras{so && so !== "Outras" ? ` de ${so.toLowerCase()}` : ""}: {n0(orn)} para rocha ornamental, em chapa ou em bloco, e {n0(uso.length - orn)} sobretudo para construção e indústria. {n0(ped)} são pedidos ainda sem licença.</p>
        </div>
      </div>
    </section>
  );
}

const ESTADOS = [{ id: "Acompanhamento Pós-Intervenção", nome: "Recuperadas, em acompanhamento", cor: "var(--geo-verde)" }, { id: "Intervenção em Curso", nome: "Com obras em curso", cor: "var(--geo-sol)" }, { id: "Por Intervencionar", nome: "Por recuperar", cor: "var(--geo-alerta)" }];
const MINERIO: Record<string, string> = { Radioativos: "Urânio e rádio", "Estanho e Volfrâmio": "Estanho e volfrâmio", "Metais Básicos": "Cobre, chumbo e zinco", "Ferro e Manganês": "Ferro e manganês", Polimetálicos: "Vários metais", Asbestos: "Amianto" };
function Antigas({ d }: { d: DadosMinas }) {
  const [so, setSo] = useState<string | null>(null), tipos = useMemo(() => { const m = new Map<string, number[]>(); d.antigas.forEach((a, i) => m.set(a[4], [...(m.get(a[4]) ?? []), i])); return [...m].sort((a, b) => b[1].length - a[1].length); }, [d]), ordem = (i: number) => ESTADOS.findIndex((e) => e.id === d.antigas[i][3]);
  const pontos = useMemo(() => d.antigas.map((a) => [a[0], a[1]] as [number, number]), [d]), camadas = useMemo(() => ESTADOS.map((e) => ({ id: e.id, cor: e.cor, r: 7.5, ix: d.antigas.flatMap((a, i) => (a[3] === e.id && (!so || a[4] === so) ? [i] : [])) })), [d, so]);
  const dica = (i: number) => { const a = d.antigas[i]; return `${a[2]}\n${ESTADOS.find((e) => e.id === a[3])?.nome ?? a[3]}\n${MINERIO[a[4]] ?? a[4]}${a[7] ? `, ${a[7]}` : ""}${a[6] ? `\n${a[6].toLocaleString("pt-PT", { useGrouping: "always" })} hectares` : ""}`; };
  return (
    <section aria-labelledby="geo-antigas">
      <TituloSeccao id="geo-antigas">Recuperação ambiental de minas antigas<Info sobre="a recuperação"><Ler>Cada quadrado é uma mina encerrada e cada linha é o tipo de minério extraído. O verde indica as recuperadas, o amarelo as que têm obras em curso e o vermelho as que estão por recuperar. Os pontos do mapa têm as mesmas cores.</Ler>São áreas mineiras degradadas: minas encerradas que deixaram escombreiras, lamas ou água contaminada e que estão no programa público de recuperação ambiental. «Recuperadas» significa que as obras terminaram e que a área continua a ser acompanhada.</Info></TituloSeccao>
      <div className="geo-duas">
        <PontosMapa pontos={pontos} camadas={camadas} rotulo="Mapa das minas antigas" dica={dica} />
        <div>
          <ol className="geo-antigas">{tipos.map(([t, l]) => <li key={t} className={so && so !== t ? "fora" : undefined}><button type="button" aria-pressed={so === t} onClick={() => setSo(so === t ? null : t)}><span>{MINERIO[t] ?? t}</span><b>{l.length}</b></button><div>{[...l].sort((a, b) => ordem(a) - ordem(b)).map((i) => <i key={i} style={{ background: ESTADOS[ordem(i)]?.cor }} data-dica={dica(i)} />)}</div></li>)}</ol>
          <ul className="geo-chave">{ESTADOS.map((e) => <li key={e.id}><i style={{ background: e.cor }} />{e.nome}<b>{n0(d.antigas.filter((a) => a[3] === e.id && (!so || a[4] === so)).length)}</b></li>)}</ul>
          <p className="geo-ficha">Cada quadrado é uma mina. Além destas, há <b>{n0(d.uranio.length)}</b> áreas com urânio que o Estado mantém reservadas, a maior parte nos distritos da Guarda, de Viseu e de Portalegre.</p>
        </div>
      </div>
    </section>
  );
}

const QUIMICA: Record<string, { nome: string; cor: string }> = { Sulfurea: { nome: "Sulfúrea", cor: "#c79a1e" }, Bicarbonatada: { nome: "Bicarbonatada", cor: "#2f7fc1" }, Gasocarbonica: { nome: "Gasocarbónica", cor: "#c0504d" }, Hipossalina: { nome: "Hipossalina", cor: "#5fa8a0" }, Cloretada: { nome: "Cloretada", cor: "#7a5aa6" }, Sulfatada: { nome: "Sulfatada", cor: "#6d7680" } };
function Aguas({ d }: { d: DadosMinas }) {
  const l = useMemo(() => d.aguas.map((a, i) => ({ a, i })).filter((x) => x.a[3] !== null).sort((p, q) => p.a[3]! - q.a[3]!), [d]), [so, setSo] = useState<string | null>(null), [sel, setSel] = useState<number | null>(null);
  const pontos = useMemo(() => d.aguas.map((a) => [a[0], a[1]] as [number, number]), [d]), quais = Object.keys(QUIMICA).filter((q) => d.aguas.some((a) => a[4] === q)), camadas = useMemo(() => Object.entries(QUIMICA).map(([q, x]) => ({ id: q, cor: x.cor, r: 9, ix: d.aguas.flatMap((a, i) => (a[4] === q && (!so || so === q) ? [i] : [])) })), [d, so]);
  const [caixa, W] = useLargura<HTMLDivElement>(560), A = 330, T = 80, y = (v: number) => A - (v / T) * (A - 16), p = (W - 34) / l.length, dica = (a: DadosMinas["aguas"][number]) => `${a[2]}\n${a[3] !== null ? `${a[3]} °C, ` : ""}${QUIMICA[a[4]]?.nome.toLowerCase() ?? a[4]}\n${a[5]}`, x = sel !== null ? d.aguas[sel] : null, topo = [...l].reverse().slice(0, 4).map((z) => z.i);
  return (
    <section aria-labelledby="geo-aguas">
      <TituloSeccao id="geo-aguas">Águas minerais por temperatura<Info sobre="as águas minerais"><Ler>Cada haste é uma nascente e a altura é a temperatura da água na nascente, da mais fria, à esquerda, à mais quente, à direita. A cor é o tipo de água. Os mesmos pontos estão no mapa.</Ler>São as concessões de água mineral natural: algumas destinam-se a engarrafamento, outras a termas, e algumas aproveitam também o calor. A temperatura é medida à saída da nascente. As águas sulfúreas têm cheiro a enxofre e as gasocarbónicas têm gás natural.</Info></TituloSeccao>
      <div className="geo-duas troca">
        <PontosMapa pontos={pontos} camadas={camadas} rotulo="Mapa das águas minerais" dica={(i) => dica(d.aguas[i])} escolhido={sel} aoEscolher={setSel} />
        <div>
          <div ref={caixa}>
            <svg data-denso className="geo-termo" width={W} height={A + 12} viewBox={`0 0 ${W} ${A + 12}`} role="group" aria-label="Temperatura das águas minerais">
              {[20, 37, 60].map((t) => <g key={t}><line x1={34} x2={W} y1={y(t)} y2={y(t)} /><text x={0} y={y(t) + 4}>{t} °C</text></g>)}
              {l.map(({ a, i }, k) => { const cx = 34 + p * (k + 0.5), cor = QUIMICA[a[4]]?.cor ?? "#888"; return <g key={i} className={so && so !== a[4] ? "fora" : i === sel ? "eleita" : undefined} data-dica={dica(a)} onClick={() => setSel(i)}><rect className="alvo" x={34 + p * k} y={0} width={p} height={A} /><path d={`M${cx} ${A}V${y(a[3]!)}`} style={{ stroke: cor, strokeWidth: Math.max(1.6, p * 0.42) }} /><circle cx={cx} cy={y(a[3]!)} r={Math.max(2.6, Math.min(6, p * 0.62))} style={{ fill: cor }} />{topo.includes(i) && W > 460 && <text className="nome halo" x={cx - 10} y={y(a[3]!) + 4} textAnchor="end">{a[2].replace(/^(Caldas de |Termas de )/, "")}, {a[3]} °C</text>}</g>; })}
            </svg>
          </div>
          <div className="geo-rochas agua">{quais.map((q) => <button key={q} type="button" aria-pressed={so === q} onClick={() => setSo(so === q ? null : q)}><i style={{ background: QUIMICA[q].cor }} /><span>{QUIMICA[q].nome}</span><b>{d.aguas.filter((a) => a[4] === q).length}</b></button>)}</div>
          <div className="geo-ficha" aria-live="polite">{x ? <><b>{x[2]}</b><p>{x[3] !== null ? `${x[3]} °C, ` : ""}{QUIMICA[x[4]]?.nome.toLowerCase()}. {x[5]}.{x[6] !== "Concedido" ? " Sem concessão atribuída." : ""}</p></> : <p>A linha dos 37 °C corresponde à temperatura do corpo humano. <b>{n0(l.filter((z) => z.a[3]! >= 37).length)}</b> destas águas têm essa temperatura ou superior.</p>}</div>
        </div>
      </div>
    </section>
  );
}
