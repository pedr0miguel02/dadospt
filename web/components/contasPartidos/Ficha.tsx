"use client";

/** As contas de um partido num ano: de onde veio o dinheiro, para onde foi e o resultado, com a evolução desde 2015. */
import { useMemo } from "react";

import { Correr } from "@/components/graficos/Correr";
import { Info, Ler } from "@/components/Info";
import { ListaPendente } from "@/components/ListaPendente";
import { Rolo } from "@/components/Rolo";
import { SimboloPartido, temSimbolo } from "@/components/SimboloPartido";
import { TituloSeccao } from "@/components/TituloSeccao";
import { type ContaAno, curtoDe, type DadosContasPartidos, DOCUMENTOS, eur, FAMILIAS, familia, GASTOS, ORIGENS, pc, simboloDe, somar, TODOS } from "@/lib/contasPartidos";
import { useAnimadoLista } from "@/lib/useAnimado";
import { useLargura } from "@/lib/useLargura";
import { useVisto } from "@/lib/useVisto";

const ESQ = [...FAMILIAS.flatMap((f) => f.k.map((k) => ({ k: k as string, nome: ORIGENS[k], cor: f.cor as string }))), { k: "-g", nome: "Gastos com valor negativo", cor: "var(--tinta-3)" }, { k: "-res", nome: "Resultado negativo", cor: "var(--agravamento)" }];
const DIR = [...["pessoal", "servicos", "campanhas", "outros", "depreciacoes", "juros"].map((k) => ({ k, nome: GASTOS[k], cor: "var(--tinta-3)" })), { k: "-r", nome: "Rendimentos com valor negativo", cor: "var(--tinta-3)" }, { k: "res", nome: "Resultado positivo", cor: "var(--melhoria)" }];

/** Os dois lados do percurso com a mesma soma: um resultado negativo é o que faltou do lado dos rendimentos. */
function lados(c: ContaAno | null) {
  const neg = (o: Record<string, number>) => -Object.values(o).reduce((t, v) => t + Math.min(0, v), 0);
  if (!c) return { e: ESQ.map(() => 0), d: DIR.map(() => 0) };
  return { e: ESQ.map(({ k }) => (k === "-g" ? neg(c.g) : k === "-res" ? Math.max(0, -c.res) : Math.max(0, c.r[k] ?? 0))), d: DIR.map(({ k }) => (k === "-r" ? neg(c.r) : k === "res" ? Math.max(0, c.res) : Math.max(0, c.g[k] ?? 0))) };
}
/** Os lugares das fitas de um lado: cada uma com a altura do seu valor e, no mínimo, espaço para o nome. */
function arrumar(v: number[], k: number, min: number, H: number) {
  const h = v.map((x) => (x > 0 ? x * k : 0)), slot = h.map((x) => (x > 0 ? Math.max(x + 5, min) : 0)), sobra = (H - slot.reduce((a, b) => a + b, 0)) / Math.max(1, slot.filter(Boolean).length);
  let y = 0; return h.map((x, i) => { const s = slot[i] ? slot[i] + sobra : 0, r = { y: y + (s - x) / 2, h: x, meio: y + s / 2, s }; y += s; return r; });
}

function Percurso({ c, L }: { c: ContaAno; L: number }) {
  const alvo = useMemo(() => { const x = lados(c); return [...x.e, ...x.d]; }, [c]), total = Math.max(1, alvo.slice(0, ESQ.length).reduce((a, b) => a + b, 0));
  // Desliza em percentagem do total, para um partido pequeno se ver tão bem como um grande
  const v = useAnimadoLista(alvo.map((x) => (x / total) * 1000), 650), curto = L < 760, min = curto ? 53 : 45, lista = (o: number, n: number) => v.slice(o, o + n).map((x) => (x > 0.02 ? x : 0));
  const e = lista(0, ESQ.length), d = lista(ESQ.length, DIR.length), nomes = Math.max(e.filter(Boolean).length, d.filter(Boolean).length), H = Math.max(curto ? 430 : 400, nomes * (min + 6));
  const cabe = (k: number) => [e, d].every((l) => l.reduce((t, x) => t + (x ? Math.max(x * k + 5, min) : 0), 0) <= H);
  let a = 0, b = H / 1000; for (let i = 0; i < 24; i++) { const m = (a + b) / 2; if (cabe(m)) a = m; else b = m; }
  const k = a, E = arrumar(e, k, min, H), D = arrumar(d, k, min, H), lado = curto ? 0 : 320, x0 = lado, x1 = L - lado, cx = L / 2, T = 9, alt = 1000 * k, topo = (H - alt) / 2;
  let ye = topo, yd = topo; const S = (xa: number, ya: number, xb: number, yb: number, h: number) => { const m = (xa + xb) / 2; return `M${xa} ${ya}C${m} ${ya} ${m} ${yb} ${xb} ${yb}V${yb + h}C${m} ${yb + h} ${m} ${ya + h} ${xa} ${ya + h}Z`; };
  const fe = E.map((p) => { const y = ye; ye += p.h; return y; }), fd = D.map((p) => { const y = yd; yd += p.h; return y; });
  const rot = (l: typeof E, q: { nome: string; k: string }[], o: number, dir: boolean) => l.map((p, i) => (p.s && alvo[o + i] ? <li key={q[i].k} data-dir={dir || undefined} style={{ top: p.meio }}><b>{eur(q[i].k === "-res" ? -alvo[o + i] : alvo[o + i])}</b><span>{q[i].nome}</span></li> : null));
  return (
    <div className="cdp-percurso" data-sem-movimento="" data-curto={curto || undefined} style={{ height: H }}>
      <svg width={L} height={H} aria-hidden="true">
        <defs><pattern id="cdp-riscas" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="7" height="7" fill="var(--superficie-2)" /><rect width="3" height="7" fill="var(--tinta-3)" /></pattern></defs>
        {E.map((p, i) => p.h > 0 && <path key={ESQ[i].k} className="cdp-fita" d={S(x0 + T, p.y, cx - T / 2, fe[i], p.h)} fill={ESQ[i].cor.includes("riscas") ? "var(--tinta-3)" : ESQ[i].cor} />)}
        {D.map((p, i) => p.h > 0 && <path key={DIR[i].k} className="cdp-fita" d={S(cx + T / 2, fd[i], x1 - T, p.y, p.h)} fill={DIR[i].cor} />)}
        {E.map((p, i) => p.h > 0 && <rect key={ESQ[i].k} x={x0} y={p.y} width={T} height={Math.max(1, p.h)} fill={ESQ[i].cor.includes("riscas") ? "url(#cdp-riscas)" : ESQ[i].cor} data-dica={alvo[i] ? `${ESQ[i].nome}: ${eur(alvo[i])} (${pc(alvo[i], total)})` : undefined} />)}
        {D.map((p, i) => p.h > 0 && <rect key={DIR[i].k} x={x1 - T} y={p.y} width={T} height={Math.max(1, p.h)} fill={DIR[i].cor} />)}
        <rect x={cx - T / 2} y={topo} width={T} height={alt} rx={2} fill="var(--tinta)" />
      </svg>
      <ul>{rot(E, ESQ, 0, false)}{rot(D, DIR, ESQ.length, true)}</ul>
    </div>
  );
}

function Evolucao({ d, id, ano, setAno, L }: { d: DadosContasPartidos; id: string; ano: number; setAno: (a: number) => void; L: number }) {
  const l = useMemo(() => d.anos.map((a) => (id === TODOS ? somar(d, a) : (d.partidos.find((p) => p.id === id)?.contas[a] ?? null))), [d, id]), max = Math.max(1, ...l.flatMap((c) => (c ? [FAMILIAS.reduce((t, f) => t + Math.max(0, familia(c, f.k)), 0), c.G] : [])));
  const N = FAMILIAS.length, alvo = l.flatMap((c) => (c ? [...FAMILIAS.map((f) => Math.max(0, familia(c, f.k)) / max), Math.max(0, c.G) / max] : Array(N + 1).fill(0))), v = useAnimadoLista(alvo, 650).map((x) => Math.max(0, x));
  const H = 268, base = 34, h = (H - base - 26) / 2, y0 = 20 + h, passo = L / l.length, w = Math.min(54, passo * 0.66);
  return (
    <svg className="cdp-evolucao" width={L} height={H} role="group" aria-label="Rendimentos e gastos em cada ano">
      {l.map((c, k) => { const x = k * passo + (passo - w) / 2, z = v.slice(k * (N + 1), (k + 1) * (N + 1)); let y = y0 - 1; return (
        <g key={d.anos[k]} data-sel={d.anos[k] === ano || undefined} role="button" tabIndex={c ? 0 : undefined} aria-disabled={c ? undefined : true} aria-label={c ? `${d.anos[k]}: rendimentos ${eur(c.R)}, gastos ${eur(c.G)}` : `${d.anos[k]}: sem contas`} onClick={() => c && setAno(d.anos[k])} onKeyDown={(e) => { if (c && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); setAno(d.anos[k]); } }} data-dica={c ? `${d.anos[k]}\nRendimentos: ${eur(c.R)}\nGastos: ${eur(c.G)}\nResultado: ${eur(c.res)}` : `${d.anos[k]}\nSem contas publicadas`}>
          <rect className="cdp-alvo" x={k * passo} y={0} width={passo} height={H} rx={8} />
          {FAMILIAS.map((f, i) => { const a = z[i] * h; y -= a; return a > 0.2 ? <rect key={f.id} x={x} y={y} width={w} height={a} fill={f.id === "conjunto" ? "url(#cdp-riscas)" : f.cor} /> : null; })}
          <rect x={x} y={y0 + 1} width={w} height={z[N] * h} fill="var(--tinta-3)" />
          {!c && <text className="cdp-sem" x={k * passo + passo / 2} y={y0 + 4}>–</text>}
          <text x={k * passo + passo / 2} y={H - 10}>{passo < 42 ? `’${String(d.anos[k]).slice(2)}` : d.anos[k]}</text>
        </g>); })}
      <line x1={0} x2={L} y1={y0} y2={y0} />
    </svg>
  );
}

export function Ficha({ d, ano, setAno, id, escolher, cores }: { d: DadosContasPartidos; ano: number; setAno: (a: number) => void; id: string; escolher: (id: string) => void; cores: Record<string, string> }) {
  const [ref, L] = useLargura<HTMLDivElement>(1160, 280), [caixa, visto] = useVisto<HTMLDivElement>(0.1), p = d.partidos.find((x) => x.id === id), c = useMemo(() => (p ? (p.contas[ano] ?? null) : somar(d, ano)), [d, p, ano]);
  const l = [...d.partidos].filter((x) => Object.keys(x.contas).length).sort((a, b) => a.nome.replace(/^\(/, "").localeCompare(b.nome.replace(/^\(/, ""), "pt")), quantos = d.partidos.filter((x) => x.contas[ano]).length, titulo = p ? p.nome : "Todos os partidos", cor = c?.cor;
  const corrigido = cor && c ? [cor[0] !== null && Math.abs(cor[0] - c.R) > 1 ? `rendimentos de ${eur(cor[0])}` : "", cor[1] !== null && Math.abs(cor[1] - c.res) > 1 ? `resultado de ${eur(cor[1])}` : "", cor[2] !== null && c.bl && Math.abs(cor[2] - c.bl[0]) > 1 ? `ativo de ${eur(cor[2])}` : ""].filter(Boolean) : [];
  return (
    <section className="cdp-seccao" aria-labelledby="contas-do-partido">
      <TituloSeccao id="contas-do-partido" fonte="Entidade das Contas e Financiamentos Políticos">
        Rendimentos, gastos e resultado de cada partido
        <Info sobre="as contas de cada partido"><Ler>À esquerda está a origem do dinheiro e à direita o destino. A largura de cada fita corresponde ao valor. Quando os gastos são maiores do que os rendimentos, a diferença aparece à esquerda como resultado negativo. No gráfico por ano, as colunas para cima são os rendimentos, com as cores da origem, e as colunas cinzentas para baixo são os gastos. Escolha uma coluna para ver esse ano.</Ler>«Todos os partidos» é a soma das contas publicadas nesse ano. As transferências do partido para campanhas são dinheiro do próprio partido, que os documentos escrevem dos dois lados. Os outros rendimentos de campanha incluem donativos, angariação de fundos e o valor dos bens emprestados para a campanha. Os fornecimentos e serviços externos incluem, por exemplo, rendas, deslocações, publicidade e honorários.</Info>
      </TituloSeccao>
      <div className="cdp-comandos">
        <ListaPendente rotulo="Partido" valor={id} onMudar={escolher} procurar opcoes={[{ valor: TODOS, rotulo: "Todos os partidos" }, ...l.map((x) => ({ valor: x.id, rotulo: x.nome, detalhe: x.sigla }))]} />
        <Correr anos={d.anos} k={d.anos.indexOf(ano)} setK={(k) => setAno(d.anos[k])} ms={1500} />
      </div>
      <div className="cdp-ficha" ref={caixa} data-visto={visto || undefined} style={{ "--c": p ? (cores[p.id] ?? "var(--tinta)") : "var(--tinta)" } as React.CSSProperties}>
        <header>
          <h3>{p && temSimbolo(simboloDe(p)) && <SimboloPartido sigla={simboloDe(p)} largura={76} altura={44} />}<span>{titulo}<small>{p ? (curtoDe(p) === p.nome ? `Contas de ${ano}` : `${curtoDe(p)}, contas de ${ano}`) : `${quantos} partidos com contas publicadas de ${ano}`}</small></span></h3>
          {c && <dl><div><dt>Rendimentos</dt><dd><Rolo texto={eur(c.R)} sempre /></dd></div><div><dt>Gastos</dt><dd><Rolo texto={eur(c.G)} sempre /></dd></div><div data-sinal={c.res < 0 ? "-" : "+"}><dt>Resultado</dt><dd><Rolo texto={eur(c.res)} sempre /></dd></div>{c.bl && <><div><dt>Ativo</dt><dd><Rolo texto={eur(c.bl[0])} sempre /></dd></div><div><dt>Passivo</dt><dd><Rolo texto={eur(c.bl[2])} sempre /></dd></div>{c.bl[3] > 0 && <div><dt>Empréstimos</dt><dd><Rolo texto={eur(c.bl[3])} sempre /></dd></div>}</>}</dl>}
        </header>
        <div ref={ref}>{c ? <Percurso c={c} L={L} /> : <p className="cdp-vazio">{p?.entrega[ano]?.[0] === "n" ? `O partido não entregou as contas de ${ano}.` : `Não há contas publicadas de ${ano}.`}</p>}</div>
        {c && (c.nota || corrigido.length > 0 || c.doc) && <p className="cdp-nota">{c.nota && <>{c.nota} </>}{corrigido.length > 0 && <>Nas contas de {ano + 1}, o partido corrigiu os valores de {ano}: {corrigido.join(", ").replace(/, ([^,]*)$/, " e $1")}. </>}{c.doc && <a href={DOCUMENTOS + c.doc} target="_blank" rel="noopener">Documento com as contas</a>}</p>}
        <h4>Rendimentos e gastos por ano</h4>
        <Evolucao d={d} id={id} ano={ano} setAno={setAno} L={L} />
      </div>
    </section>
  );
}
