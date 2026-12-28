"use client";

/**
 * Os medicamentos: frascos com a despesa de cada ano, blocos com o que se gasta em cada grupo, uma cartela com os genéricos, os preços das
 * embalagens e quem avisa das reações adversas.
 */
import { useMemo, useState } from "react";

import { Correr } from "@/components/graficos/Correr";
import { Info, Ler } from "@/components/Info";
import { Rolo } from "@/components/Rolo";
import { TituloSeccao } from "@/components/TituloSeccao";
import { dispor } from "@/lib/blocos";
import { type DadosMedicamentos, GRUPOS } from "@/lib/medicamentosTipos";
import { useAnimadoLista } from "@/lib/useAnimado";
import { useLargura } from "@/lib/useLargura";

import "@/components/graficos/graficos.css";

const n0 = (v: number) => v.toLocaleString("pt-PT", { maximumFractionDigits: 0, useGrouping: "always" }), n1 = (v: number) => v.toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: 1, maximumFractionDigits: 1 }), eur = (v: number) => `${v.toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;
const M = (v: number) => `${n0(v / 1e6)} M€`;
const MES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const PARTES = [{ nome: "SNS, nos hospitais", cor: "var(--med-1)" }, { nome: "SNS, nas farmácias", cor: "var(--med-2)" }, { nome: "Utentes, nas farmácias", cor: "var(--med-3)" }];

export function Medicamentos({ d, anos, frases }: { d: DadosMedicamentos; anos: { ano: string; v: [number, number, number] }[]; frases: React.ReactNode }) {
  return (
    <div className="med">
      <Frascos d={d} anos={anos} />
      <Grupos g={d.grupos} ultimo={d.meses[d.meses.length - 1]} />
      <Cartela d={d} />
      <Reacoes r={d.reacoes} />
      {frases}
    </div>
  );
}

function Frascos({ d, anos }: { d: DadosMedicamentos; anos: { ano: string; v: [number, number, number] }[] }) {
  const [k, setK] = useState(anos.length - 1), [caixa, W] = useLargura<HTMLDivElement>(1180), estreito = W < 640, A = estreito ? 230 : 300, N = anos.length, passo = W / N, w = Math.min(passo * 0.78, 58), tot = anos.map((a) => a.v[0] + a.v[1] + a.v[2]), max = Math.max(...tot), eu = anos[k], ant = anos[k - 1];
  const m = d.meses.flatMap((x, i) => (x.startsWith(eu.ano) ? [[d.hospitais[i] ?? 0, d.farmaciasSns[i], d.farmaciasUtentes[i]]] : [])), alvo = useMemo(() => m.flat(), [eu.ano]), vm = useAnimadoLista(alvo, 500); // eslint-disable-line react-hooks/exhaustive-deps
  const mt = Math.max(...d.meses.map((_, i) => (d.hospitais[i] ?? 0) + d.farmaciasSns[i] + d.farmaciasUtentes[i])), pm = W / 12, AM = 96;
  return (
    <section aria-labelledby="med-despesa">
      <TituloSeccao id="med-despesa">{`Despesa com medicamentos em ${eu.ano}`}<Info sobre="esta despesa"><Ler>Cada frasco é um ano e a altura é a despesa com medicamentos. As cores distinguem a despesa do SNS nos hospitais, do SNS nas farmácias e dos utentes. Escolha um ano para ver a despesa de cada mês.</Ler>Inclui a despesa dos hospitais do SNS com medicamentos e a despesa nas farmácias com medicamentos comparticipados, separando a parte do SNS e a do utente. Os dados são apenas do continente. Não inclui os medicamentos sem comparticipação, os hospitais privados nem as Regiões Autónomas. Os valores não estão ajustados à inflação.</Info></TituloSeccao>
      <div className="med-topo" aria-live="polite">
        <p className="med-total"><b><Rolo texto={M(tot[k])} sempre /></b>{ant && <span>{tot[k] >= tot[k - 1] ? "mais" : "menos"} {n1(Math.abs(tot[k] / tot[k - 1] - 1) * 100)} % do que em {ant.ano}</span>}</p>
        <ul>{PARTES.map((p, i) => <li key={p.nome}><i style={{ background: p.cor }} /><b>{M(eu.v[i])}</b><span>{p.nome}</span></li>)}</ul>
      </div>
      <div ref={caixa}>
        <svg data-denso className="med-frascos" width={W} height={A + 62} viewBox={`0 0 ${W} ${A + 62}`} role="group" aria-label="Despesa com medicamentos em cada ano">
          {anos.map((a, i) => {
            const h = (tot[i] / max) * A, x = i * passo + (passo - w) / 2, topo = A + 34 - h, r = Math.min(9, w / 4), g = w * 0.56; let y = A + 34;
            return (
              <g key={a.ano} className={`frasco${i === k ? " eleito" : ""}`} data-dica={`${a.ano}: ${M(tot[i])}\n${PARTES.map((p, j) => `${p.nome}: ${M(a.v[j])}`).join("\n")}`} role="button" tabIndex={0} aria-label={`${a.ano}, ${M(tot[i])}`} onClick={() => setK(i)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setK(i); } }}>
                <rect className="alvo" x={i * passo} y={0} width={passo} height={A + 62} />
                <clipPath id={`med-f${a.ano}`}><rect x={x} y={topo} width={w} height={h} rx={r} /></clipPath>
                <rect className="tampa" x={x + (w - g) / 2} y={topo - 22} width={g} height={13} rx={3} /><rect className="gargalo" x={x + (w - g) / 2 + 3} y={topo - 9} width={g - 6} height={12} />
                <g clipPath={`url(#med-f${a.ano})`}>{a.v.map((v, j) => { const q = (v / max) * A; y -= q; return <rect key={j} x={x} y={y} width={w} height={q + 0.5} style={{ fill: PARTES[j].cor }} />; })}<rect className="brilho" x={x + w * 0.12} y={topo} width={w * 0.13} height={h} /></g>
                <text x={x + w / 2} y={A + 54} textAnchor="middle">{estreito ? `’${a.ano.slice(2)}` : a.ano}</text>
              </g>
            );
          })}
        </svg>
        <h3 className="med-sub">Por mês, em {eu.ano}</h3>
        <svg data-denso className="med-meses" width={W} height={AM + 24} viewBox={`0 0 ${W} ${AM + 24}`} role="group" aria-label={`Despesa em cada mês de ${eu.ano}`}>
          {m.map((x, i) => { let y = AM; const s = x[0] + x[1] + x[2]; return <g key={i} data-dica={`${MES[i]} de ${eu.ano}: ${M(s)}\n${PARTES.map((p, j) => `${p.nome}: ${M(x[j])}`).join("\n")}`}><rect className="alvo" x={i * pm} y={0} width={pm} height={AM} />{x.map((_, j) => { const q = (vm[i * 3 + j] / mt) * (AM - 4); y -= q; return <rect key={j} x={i * pm + 2} y={y} width={pm - 4} height={Math.max(0, q)} style={{ fill: PARTES[j].cor }} />; })}<text x={i * pm + pm / 2} y={AM + 17} textAnchor="middle">{estreito ? MES[i][0].toUpperCase() : MES[i].slice(0, 3)}</text></g>; })}
        </svg>
      </div>
    </section>
  );
}

function Grupos({ g, ultimo }: { g: DadosMedicamentos["grupos"]; ultimo: string }) {
  const cheios = useMemo(() => g.anos.map((a, i) => [a, i] as const).filter(([, i]) => g.meses[i] === 12), [g]), [k, setK] = useState(cheios.length - 1), [ano, ia] = cheios[k], [eleito, setEleito] = useState<string | null>(null), [caixa, W] = useLargura<HTMLDivElement>(1180), H = W < 640 ? 620 : 470;
  // Os grupos muito pequenos juntam-se; a ordem é a do último ano, para os blocos não trocarem de lugar
  const lista = useMemo(() => { const u = cheios[cheios.length - 1][1], grandes = Object.entries(g.valores).filter(([, v]) => v[u] > 6e6), resto = Object.entries(g.valores).filter(([, v]) => v[u] <= 6e6); return [...grandes.map(([n, v]) => ({ id: n, nome: GRUPOS[n]?.nome ?? n, oficial: n, ex: GRUPOS[n]?.ex, cor: GRUPOS[n]?.cor ?? "#5b6670", v })), { id: "resto", nome: "Outros", oficial: "Os grupos mais pequenos", ex: undefined, cor: "#5b6670", v: g.anos.map((_, i) => resto.reduce((s, [, v]) => s + v[i], 0)) }]; }, [g, cheios]);
  const t = lista.reduce((s, x) => s + x.v[ia], 0), tmax = Math.max(...cheios.map(([, i]) => lista.reduce((s, x) => s + x.v[i], 0))), esc = Math.sqrt(t / tmax), w = W * esc, h = H * esc, r = useMemo(() => dispor(lista.map((x) => x.v[ia]), { x: 0, y: 0, w, h }), [lista, ia, w, h]);
  const e = lista.find((x) => x.id === eleito) ?? lista[0], serie = cheios.map(([a, i]) => ({ a, v: e.v[i] })), mx = Math.max(...serie.map((x) => x.v)), LW = Math.min(W, 1180), xa = (a: string) => ((Number(a) - Number(serie[0].a)) / (Number(serie[serie.length - 1].a) - Number(serie[0].a))) * (LW - 16) + 8, ya = (v: number) => 96 - (v / mx) * 78;
  return (
    <section aria-labelledby="med-grupos">
      <TituloSeccao id="med-grupos">{`Despesa do SNS nas farmácias por tipo de medicamento, em ${ano}`}<Info sobre="os grupos"><Ler>Cada retângulo é um grupo de medicamentos e a área é proporcional à despesa do SNS. Escolha um grupo para ver a evolução anual.</Ler>Os grupos são os da classificação farmacoterapêutica do Infarmed, com nomes simplificados. A área de cada bloco é a despesa do SNS nas farmácias do Continente e o tamanho total varia com a despesa do ano. Os medicamentos dispensados nos hospitais, como a maioria dos usados no cancro, não estão incluídos.{g.fora.length > 0 && ` ${g.fora.join(" e ")} não está incluído porque o quadro por grupos publicado no portal não corresponde à despesa total desse ano.`}</Info></TituloSeccao>
      <div ref={caixa}>
        <div className="med-blocos" style={{ height: H }}>
          {lista.map((x, i) => { const q = r[i], g2 = q.w > 92 && q.h > 58, gg = q.w > 190 && q.h > 100; return (
            <button key={x.id} type="button" aria-pressed={x.id === e.id} className={gg ? "grande" : undefined} onClick={() => setEleito(x.id)} style={{ left: q.x, top: q.y, width: Math.max(0, q.w - 3), height: Math.max(0, q.h - 3), background: x.cor, ...(g2 ? {} : { padding: 0 }) }} data-dica={`${x.oficial}\n${M(x.v[ia])} em ${ano}\n${n1((x.v[ia] / t) * 100)} % do total`} aria-label={`${x.nome}: ${M(x.v[ia])}`}>
              {g2 && <><span>{x.nome}</span><b>{M(x.v[ia])}</b>{gg && x.ex && <small>{x.ex}</small>}</>}
            </button>); })}
        </div>
        <Correr anos={cheios.map(([a]) => a)} k={k} setK={setK} />
        <div className="med-serie" aria-live="polite">
          <p><i style={{ background: e.cor }} /><b>{e.nome}</b><span>{M(serie[0].v)} em {serie[0].a}, {M(serie[serie.length - 1].v)} em {serie[serie.length - 1].a}</span></p>
          <svg data-denso width={LW} height={122} viewBox={`0 0 ${LW} 122`} role="group" aria-label={`${e.nome}: despesa em cada ano`}>
            <line x1={0} x2={LW} y1={96} y2={96} /><path className="m" d={`M${xa(serie[0].a)} 96L${serie.map((x) => `${xa(x.a).toFixed(1)} ${ya(x.v).toFixed(1)}`).join("L")}L${xa(serie[serie.length - 1].a)} 96Z`} style={{ fill: e.cor }} /><path className="t" d={`M${serie.map((x) => `${xa(x.a).toFixed(1)} ${ya(x.v).toFixed(1)}`).join("L")}`} style={{ stroke: `color-mix(in srgb, ${e.cor} 76%, var(--tinta))` }} />
            {serie.map((x, i) => <g key={x.a} data-dica={`${x.a}\n${M(x.v)}`} onClick={() => setK(i)}><rect x={xa(x.a) - 20} y={0} width={40} height={100} /><circle cx={xa(x.a)} cy={ya(x.v)} r={x.a === ano ? 6.5 : 4} style={{ fill: e.cor }} />{(W > 640 || (i % 4 === 0 && i < serie.length - 2) || i === serie.length - 1) && <text x={Math.min(LW - 19, Math.max(19, xa(x.a)))} y={115} textAnchor="middle">{x.a}</text>}</g>)}
          </svg>
        </div>
      </div>
      <p className="med-fim">Os dados vão até {MES[Number(ultimo.slice(5)) - 1]} de {ultimo.slice(0, 4)}; o gráfico inclui apenas os anos completos.</p>
    </section>
  );
}

function Cartela({ d }: { d: DadosMedicamentos }) {
  const g = d.genericos, p = d.precos, [k, setK] = useState(g.anos.length - 1), q = g.quota.Continente[k], cheias = Math.round(q), regioes = Object.keys(g.quota).filter((r) => r !== "Continente").sort((a, b) => g.quota[b][k] - g.quota[a][k]);
  const [caixa, W] = useLargura<HTMLDivElement>(560), A = 210, max = Math.max(...p.medio) * 1.12, x = (i: number) => 6 + (i / (p.anos.length - 1)) * (W - 74), y = (v: number) => A - (v / max) * (A - 14), u = p.anos.length - 1, j = Math.min(k, u);
  const linha = (l: number[]) => `M${l.map((v, i) => `${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join("L")}`;
  return (
    <section aria-labelledby="med-genericos">
      <TituloSeccao id="med-genericos">{`Em cada cem unidades vendidas, ${cheias} são genéricos, em ${g.anos[k]}`}<Info sobre="os genéricos e os preços"><Ler>Os cem comprimidos representam as unidades vendidas: os verdes são genéricos e os cinzentos são os restantes. As linhas comparam o preço médio de todas as embalagens com o dos genéricos. As barras mostram a percentagem de genéricos em cada região.</Ler>São consideradas as unidades de medicamentos comparticipados dispensados nas farmácias do continente: comprimidos, cápsulas, ampolas e outras. O preço médio é o valor de venda ao público de todas as embalagens, dividido pelo número delas, e inclui a parte do SNS e a do utente. A diferença de preço resulta também de os genéricos corresponderem a medicamentos mais antigos.</Info></TituloSeccao>
      <div className="med-gen">
        <div>
          <svg data-denso className="med-cartela" viewBox="0 0 560 300" role="img" aria-label={`${cheias} em cada cem unidades são genéricos`}>
            <rect className="folha" x={0} y={0} width={560} height={300} rx={18} />
            {Array.from({ length: 100 }, (_, i) => { const c = i % 20, l = Math.floor(i / 20), cx = 27 + c * 26.6, cy = 42 + l * 54; return <g key={i}><rect className={i < cheias ? "gen" : "marca"} x={cx - 9.5} y={cy - 21} width={19} height={42} rx={9.5} style={{ transitionDelay: `${i * 5}ms` }} /><rect className="luz" x={cx - 5.5} y={cy - 15} width={4} height={20} rx={2} /></g>; })}
          </svg>
          <p className="med-chave"><span><i style={{ background: "var(--med-2)" }} />Genéricos</span><span><i style={{ background: "var(--med-vazio)" }} />Outros medicamentos</span></p>
          <Correr anos={g.anos} k={k} setK={setK} />
          <ol className="med-regioes">{regioes.map((r) => <li key={r} data-dica={`${r}\n${n1(g.quota[r][k])} % em ${g.anos[k]}\n${n1(g.quota[r][0])} % em ${g.anos[0]}`}><span>{r}</span><i><em style={{ width: `${g.quota[r][k]}%` }} /></i><b>{n1(g.quota[r][k])} %</b></li>)}</ol>
        </div>
        <div ref={caixa}>
          <h3 className="med-sub">Preço médio de uma embalagem em {p.anos[j]}</h3>
          <div className="med-precos" aria-live="polite"><p><b><Rolo texto={eur(p.medio[j])} sempre /></b><span>todos os medicamentos</span></p><p className="g"><b><Rolo texto={eur(p.generico[j])} sempre /></b><span>apenas genéricos</span></p></div>
          <svg data-denso className="med-linhas" width={W} height={A + 24} viewBox={`0 0 ${W} ${A + 24}`} role="group" aria-label="Preço médio por embalagem em cada ano">
            <line x1={0} x2={W} y1={A} y2={A} /><path className="t" d={linha(p.medio)} /><path className="g" d={linha(p.generico)} />
            <text className="fim" x={x(u) + 10} y={y(p.medio[u]) + 5}>{eur(p.medio[u])}</text><text className="fim g" x={x(u) + 10} y={y(p.generico[u]) + 5}>{eur(p.generico[u])}</text>
            {p.anos.map((a, i) => <g key={a} data-dica={`${a}\nTodos: ${eur(p.medio[i])}\nGenéricos: ${eur(p.generico[i])}\n${n0(p.embalagens[i] / 1e6)} milhões de embalagens`} onClick={() => setK(i)}><rect x={x(i) - 18} y={0} width={36} height={A} /><circle cx={x(i)} cy={y(p.medio[i])} r={i === j ? 6 : 3.4} /><circle className="g" cx={x(i)} cy={y(p.generico[i])} r={i === j ? 6 : 3.4} />{(i === 0 || i === u) && <text x={x(i)} y={A + 18} textAnchor={i ? "end" : "start"}>{a}</text>}</g>)}
          </svg>
        </div>
      </div>
    </section>
  );
}

const QUEM = [{ nome: "Profissionais de saúde", cor: "var(--med-2)" }, { nome: "Utentes", cor: "var(--med-3)" }, { nome: "Indústria farmacêutica", cor: "var(--med-1)" }];
function Reacoes({ r }: { r: DadosMedicamentos["reacoes"] }) {
  const l = Object.entries(r).map(([a, [t, ...v]]) => ({ a, t, v })), [caixa, W] = useLargura<HTMLDivElement>(1180), max = Math.max(...l.map((x) => x.t)), H = W < 640 ? 40 : 34, esq = 54, dir = 76, larg = (v: number) => (v / max) * (W - esq - dir);
  return (
    <section aria-labelledby="med-reacoes">
      <TituloSeccao id="med-reacoes">{`Notificações de reações adversas`}<Info sobre="estas notificações"><Ler>Cada barra é um ano e o comprimento é o número de notificações recebidas. As cores indicam a origem: profissionais de saúde, utentes ou indústria farmacêutica.</Ler>São suspeitas de reações adversas enviadas ao Sistema Nacional de Farmacovigilância. Uma notificação não prova que o medicamento tenha causado o problema, e a mesma pessoa pode dar origem a mais de uma. Qualquer pessoa pode notificar no Portal RAM do Infarmed. As da indústria incluem casos descritos na literatura científica. Desde novembro de 2017, a indústria comunica também as reações não graves, o que fez subir os números.</Info></TituloSeccao>
      <div ref={caixa}>
        <svg data-denso className="med-reac" width={W} height={l.length * H + 4} viewBox={`0 0 ${W} ${l.length * H + 4}`} role="group" aria-label="Notificações de suspeitas de reações adversas em cada ano">
          {l.map((x, i) => { let e = esq; return <g key={x.a} data-dica={`${x.a}: ${n0(x.t)} notificações\n${QUEM.map((q, j) => `${q.nome}: ${n0(x.v[j])}`).join("\n")}`}><rect className="alvo" x={0} y={i * H} width={W} height={H} /><text x={0} y={i * H + H / 2 + 5}>{x.a}</text>{x.v.map((v, j) => { const w = larg(v), z = e; e += w; return <rect key={j} className="b" x={z} y={i * H + 5} width={Math.max(0, w - 1.5)} height={H - 10} rx={3} style={{ fill: QUEM[j].cor, animationDelay: `${i * 50}ms` }} />; })}<text className="n" x={e + 8} y={i * H + H / 2 + 5}>{n0(x.t)}</text></g>; })}
        </svg>
        <p className="med-chave">{QUEM.map((q) => <span key={q.nome}><i style={{ background: q.cor }} />{q.nome}</span>)}</p>
        <p className="med-fim">Em 2021, 24 885 das 39 267 notificações foram sobre as vacinas contra a COVID-19.</p>
        <p className="med-fim">Fonte: Infarmed, relatórios anuais do Sistema Nacional de Farmacovigilância.</p>
      </div>
    </section>
  );
}
