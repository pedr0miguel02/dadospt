"use client";

/**
 * Os ensaios clínicos: uma cápsula por pedido, empilhadas por ano e pintadas pela fase, por quem pede ou pelo tipo de medicamento; as doenças
 * estudadas; o que cada grupo de medicamentos pesou em cada ano; e os dias que passam até à decisão, numa pista.
 */
import { useMemo, useState } from "react";

import { Info, Ler } from "@/components/Info";
import { Rolo } from "@/components/Rolo";
import { Seletor } from "@/components/Seletor";
import { TituloSeccao } from "@/components/TituloSeccao";
import { AREAS_ENSAIO, type DadosEnsaios, FASES, PROMOTOR, TIPO } from "@/lib/medicamentosTipos";
import { useLargura } from "@/lib/useLargura";

import "@/components/graficos/graficos.css";

const n0 = (v: number) => v.toLocaleString("pt-PT", { maximumFractionDigits: 0, useGrouping: "always" });
type Vista = "fases" | "promotor" | "tipo";
const VISTAS: Record<Vista, { nome: string; explica?: string; cor: string }[]> = { fases: FASES, promotor: PROMOTOR, tipo: TIPO };

export function Ensaios({ d, frases }: { d: DadosEnsaios; frases: React.ReactNode }) {
  const parcial = d.trimestre < 4 ? d.anos[d.anos.length - 1] : null, ate = `até ${["março", "junho", "setembro"][d.trimestre - 1]}`;
  return (
    <div className="ens">
      <Capsulas d={d} parcial={parcial} ate={ate} />
      <Doencas d={d} parcial={parcial} ate={ate} />
      <Dias d={d} parcial={parcial} ate={ate} />
      {frases}
    </div>
  );
}
interface P { d: DadosEnsaios; parcial: number | null; ate: string }

function Capsulas({ d, parcial, ate }: P) {
  const [vista, setVista] = useState<Vista>("fases"), [k, setK] = useState(d.anos.length - (parcial ? 2 : 1)), [caixa, W] = useLargura<HTMLDivElement>(1180), estreito = W < 640, N = d.anos.length, passo = W / N, por = estreito ? 3 : 5, cw = (passo * 0.84) / por, ch = estreito ? 3.6 : 6.2, max = Math.max(...d.anos.map((a) => d.porAno[a].submetidos)), H = Math.ceil(max / por) * ch + 24, a = d.anos[k], x = d.porAno[a], cat = VISTAS[vista];
  // As cápsulas não mudam de sítio: só de cor, com a mesma ordem dentro de cada ano
  const pos = useMemo(() => d.anos.flatMap((ano, i) => Array.from({ length: d.porAno[ano].submetidos }, (_, j) => ({ i, j, x: i * passo + passo * 0.08 + (j % por) * cw, y: H - (Math.floor(j / por) + 1) * ch }))), [d, passo, por, cw, ch, H]);
  const limites = useMemo(() => d.anos.map((ano) => { let s = 0; return d.porAno[ano][vista].map((v) => (s += v)); }), [d, vista]);
  return (
    <section aria-labelledby="ens-pedidos">
      <TituloSeccao id="ens-pedidos">{`${n0(x.submetidos)} ensaios pedidos em ${a}${a === parcial ? `, ${ate}` : ""}`}<Info sobre="os pedidos"><Ler>Cada cápsula é um ensaio pedido e cada coluna é um ano. A cor indica a fase do ensaio, da primeira administração a pessoas até aos estudos depois da comercialização. Os botões mudam o significado da cor.</Ler>Cada cápsula é um pedido ao Infarmed para fazer um ensaio clínico com medicamentos em Portugal. Nem todos se realizam: alguns são recusados e outros são cancelados pelo promotor. Os autorizados num ano podem ter sido pedidos no ano anterior. Desde 2022 aplica-se o regulamento europeu, em que um só pedido serve para vários países; o ano de 2022 junta os pedidos do regime antigo com os do novo.</Info></TituloSeccao>
      <div className="ens-comandos" data-sem-imagem><Seletor legenda="Cor por" valor={vista} onMudar={(v) => setVista(v as Vista)} opcoes={[{ valor: "fases", rotulo: "Fase" }, { valor: "promotor", rotulo: "Promotor" }, { valor: "tipo", rotulo: "Tipo de medicamento" }]} /></div>
      <div className="ens-topo" aria-live="polite">
        <ul>{cat.map((c, i) => <li key={c.nome}><i style={{ background: c.cor }} /><b><Rolo texto={n0(x[vista][i])} sempre /></b><span>{c.nome}{c.explica && <small>{c.explica}</small>}</span></li>)}</ul>
      </div>
      <div ref={caixa}>
        <svg data-denso className="ens-caps" width={W} height={H + 44} viewBox={`0 0 ${W} ${H + 44}`} role="group" aria-label="Ensaios clínicos pedidos em cada ano">
          <g className="caps">{pos.map((p) => { const c = limites[p.i].findIndex((l) => p.j < l); return <rect key={`${p.i}-${p.j}`} x={p.x} y={p.y} width={cw - 1.4} height={ch - 1.4} rx={(ch - 1.4) / 2} style={{ fill: cat[c < 0 ? cat.length - 1 : c].cor }} className={p.i === k ? undefined : "outra"} />; })}</g>
          {d.anos.map((ano, i) => { const q = d.porAno[ano], topo = H - Math.ceil(q.submetidos / por) * ch; return <g key={ano} className={`ano${i === k ? " eleito" : ""}`} role="button" tabIndex={0} aria-label={`${ano}: ${q.submetidos} pedidos`} onClick={() => setK(i)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setK(i); } }} data-dica={`${ano}${ano === parcial ? `, ${ate}` : ""}\n${n0(q.submetidos)} pedidos, ${n0(q.autorizados)} autorizados\n${cat.map((c, j) => `${c.nome.split(",")[0]}: ${q[vista][j]}`).join("\n")}`}><rect x={i * passo} y={0} width={passo} height={H + 44} />{(passo >= 38 || i === k || i % (estreito ? 4 : 2) === 0) && !(passo < 38 && i !== k && Math.abs(i - k) < 2) && <text x={Math.max(19, (i + 0.5) * passo)} y={H + 18} textAnchor="middle">{ano}</text>}{(!estreito || i === k) && <text className="n" x={(i + 0.5) * passo} y={topo - 6 < 12 ? 12 : topo - 6} textAnchor="middle">{q.submetidos}</text>}{ano === parcial && !estreito && <text className="p" x={W} y={H + 36} textAnchor="end">{ate}</text>}</g>; })}
        </svg>
      </div>
      <p className="ens-nota"><b>{n0(x.autorizados)}</b> ensaios autorizados em {a}{a === parcial ? `, ${ate}` : ""}.{x.paises ? <> Dos pedidos{x.paises[0] + x.paises[1] < x.submetidos ? " feitos pelo regulamento europeu" : ""}, <b>{n0(x.paises[0])}</b> eram só para Portugal e <b>{n0(x.paises[1])}</b> para vários países.</> : null}</p>
    </section>
  );
}

const ATC: Record<string, string> = { "Antineoplásicos e Imunomoduladores": "Cancro e imunidade", "Sistema Nervoso Central": "Sistema nervoso", "Sistema Cardio-Vascular": "Coração e circulação", "Anti-Infecciosos": "Infeções", "Gastrointestinal e Metabolico": "Digestão e metabolismo", "Sangue e Hematopoiéticos": "Sangue", "Sistema Respiratório": "Respiração", "Orgão dos Sentidos": "Olhos e ouvidos", "Sistema Musculo Esquelético": "Ossos e músculos", "Sistema Genito-Urinário e Hormonas Sexuais": "Aparelho genital e urinário", "Sistema Endócrino": "Hormonas", Dermatológicos: "Pele", Vários: "Vários" };
function Doencas({ d, parcial, ate }: P) {
  const anos = d.anos.slice(-2).filter((a) => Object.values(d.areas).some((v) => v[a])), [ano, setAno] = useState(String(anos[0])), l = Object.entries(d.areas).map(([k, v]) => ({ k, nome: AREAS_ENSAIO[k] ?? k, v: v[ano] ?? 0 })).filter((x) => x.v > 0).sort((a, b) => b.v - a.v), sem = l.filter((x) => x.nome.startsWith("Sem ")), com = l.filter((x) => !x.nome.startsWith("Sem ")), resto = com.slice(11), linhas = [...com.slice(0, 11), ...(resto.length ? [{ k: resto.map((x) => `${x.nome}: ${x.v}`).join("\n"), nome: `Outras ${resto.length} áreas`, v: resto.reduce((s, x) => s + x.v, 0) }] : []), ...sem], max = l[0].v;
  const [caixa, W] = useLargura<HTMLDivElement>(560), g = useMemo(() => Object.entries(d.atc).filter(([k]) => ATC[k]).map(([k, v]) => ({ nome: ATC[k], v, t: Object.values(v).reduce((s, z) => s + z, 0) })).sort((a, b) => b.t - a.t).slice(0, 11), [d]), as = Object.keys(d.atc[Object.keys(d.atc)[0]]), rot = Math.min(170, Math.max(152, W * 0.36)), cw = (W - rot - 6) / as.length, lin = 30, mx = Math.max(...g.flatMap((x) => Object.values(x.v)));
  return (
    <section aria-labelledby="ens-doencas">
      <TituloSeccao id="ens-doencas">Doenças em estudo<Info sobre="as doenças"><Ler>À esquerda, cada barra é uma área de doença e cada traço é um ensaio. À direita, cada coluna é um ano e cada linha um tipo de medicamento: quanto maior o círculo, mais ensaios.</Ler>Até 2022 o Infarmed classificava os ensaios pelo tipo de medicamento e desde 2025 classifica-os pela doença; não publicou nenhuma das duas repartições para 2023 e 2024. Um ensaio relativo a mais de uma doença é contado em todas. «Sem doença definida» são os que medem como o corpo absorve o medicamento, quase sempre em pessoas saudáveis.</Info></TituloSeccao>
      <div className="ens-duas">
        <div>
          <div className="ens-comandos" data-sem-imagem><Seletor legenda="Ano" valor={ano} onMudar={setAno} opcoes={anos.map((a) => ({ valor: String(a), rotulo: a === parcial ? `${a}, ${ate}` : String(a) }))} /></div>
          <h3 className="ens-sub">Pela doença, em {ano}{Number(ano) === parcial ? `, ${ate}` : ""}</h3>
          <ol className="ens-areas">{linhas.map((x) => <li key={x.nome} data-dica={x.nome.startsWith("Outras ") ? x.k : `${x.k}\n${n0(x.v)} ensaios`}><span>{x.nome}</span><i style={{ "--n": x.v, "--m": max } as React.CSSProperties} /><b>{x.v}</b></li>)}</ol>
        </div>
        <div ref={caixa}>
          <h3 className="ens-sub">Pelo tipo de medicamento, de {as[0]} a {as[as.length - 1]}</h3>
          <svg data-denso className="ens-calor" width={W} height={g.length * lin + 24} viewBox={`0 0 ${W} ${g.length * lin + 24}`} role="group" aria-label="Ensaios por tipo de medicamento em cada ano">
            {g.map((x, i) => <g key={x.nome}><text x={0} y={i * lin + 20}>{x.nome}</text>{as.map((a, j) => { const r = Math.sqrt(x.v[a] / mx) * Math.min(lin * 0.78, cw * 0.98) * 0.6; return <g key={a} data-dica={`${x.nome}, ${a}\n${x.v[a]} ensaios`}><rect className="alvo" x={rot + j * cw} y={i * lin} width={cw} height={lin} /><circle cx={rot + (j + 0.5) * cw} cy={i * lin + lin / 2} r={r} /></g>; })}</g>)}
            {as.map((a, j) => (j === 0 || j === as.length - 1 || (j % 4 === 0 && j < as.length - 2)) && <text key={a} x={rot + (j + 0.5) * cw} y={g.length * lin + 18} textAnchor={j === as.length - 1 ? "end" : "middle"} dx={j === as.length - 1 ? cw / 2 + 6 : 0}>{a}</text>)}
          </svg>
        </div>
      </div>
    </section>
  );
}

function Dias({ d, parcial, ate }: P) {
  const l = d.anos.filter((a) => d.porAno[a].dias), [caixa, W] = useLargura<HTMLDivElement>(1180), H = 27, esq = 54, max = 125, x = (v: number) => esq + (v / max) * (W - esq - 12);
  return (
    <section aria-labelledby="ens-dias">
      <TituloSeccao id="ens-dias">Tempo de decisão dos pedidos<Info sobre="estes tempos"><Ler>Cada linha é um ano e o círculo indica o número médio de dias: quanto mais à direita, mais tempo. A linha a tracejado é o prazo legal.</Ler>São dias de calendário, em média. Até 2022, é o tempo de decisão do Infarmed. Desde 2023, com o regulamento europeu, vai do pedido até à autorização e inclui a avaliação conjunta com os outros países e o tempo que o promotor leva a responder; por isso, os dois períodos não são diretamente comparáveis. O prazo do regulamento é de 106 dias. Nos ensaios só para Portugal não contam, desde 2024, as respostas do promotor nem alguns medicamentos mais complexos.</Info></TituloSeccao>
      <div ref={caixa}>
        <svg data-denso className="ens-pista" width={W} height={l.length * H + 40} viewBox={`0 0 ${W} ${l.length * H + 40}`} role="group" aria-label="Dias até à decisão em cada ano">
          {[0, 30, 60, 90, 120].map((v) => <g key={v}><line x1={x(v)} x2={x(v)} y1={0} y2={l.length * H} /><text x={x(v)} y={l.length * H + 18} textAnchor="middle">{v}{v === 120 && W > 640 ? " dias" : ""}</text></g>)}
          <line className="prazo" x1={x(106)} x2={x(106)} y1={l.indexOf(2023) * H} y2={l.length * H} /><text className="prazo" x={x(106)} y={l.length * H + 36} textAnchor="middle">prazo: 106</text>
          {l.map((a, i) => { const q = d.porAno[a], novo = a >= 2023, y = i * H + H / 2; return <g key={a} className={novo ? "novo" : "antigo"} data-dica={`${a}${a === parcial ? `, ${ate}` : ""}\n${q.dias} dias em média${q.diasPortugal ? `\n${q.diasPortugal} dias nos que são só para Portugal` : ""}`}><rect className="alvo" x={0} y={i * H} width={W} height={H} /><text x={0} y={y + 5}>{a}</text><rect className="via" x={x(0)} y={y - 4} width={x(q.dias!) - x(0)} height={8} rx={4} style={{ animationDelay: `${i * 40}ms` }} /><circle cx={x(q.dias!)} cy={y} r={8.5} />{q.diasPortugal && <circle className="pt" cx={x(q.diasPortugal)} cy={y} r={6.5} />}<text className="n" x={novo && x(q.dias!) + 10 < x(106) && x(q.dias!) + 42 > x(106) ? x(106) + 7 : x(q.dias!) + 15} y={y + 5}>{q.dias}</text>{q.diasPortugal && <text className="d" x={x(q.diasPortugal) + 11} y={y - 6}>{q.diasPortugal}</text>}</g>; })}
        </svg>
        <p className="ens-chave"><span><i className="a" />Decisão do Infarmed, no regime antigo</span><span><i className="b" />Do pedido à autorização, com o regulamento europeu</span><span><i className="c" />Apenas os ensaios realizados só em Portugal</span></p>
      </div>
    </section>
  );
}
