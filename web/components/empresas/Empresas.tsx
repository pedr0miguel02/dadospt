"use client";

/** As empresas ao longo do tempo, por concelho, por atividade e por país. */
import { useMemo, useState } from "react";

import { BandeiraPais } from "@/components/BandeiraPais";
import { MapaValores } from "@/components/graficos/MapaValores";
import { Info, Ler } from "@/components/Info";
import { Seletor } from "@/components/Seletor";
import { TituloSeccao } from "@/components/TituloSeccao";
import { type DadosEmpresas, num, pct, porAno, ultimos12 } from "@/lib/empresas";
import { MESES } from "@/lib/obitosTipos";
import { useLargura } from "@/lib/useLargura";
import { useVisto } from "@/lib/useVisto";
import { ListaEscolha } from "@/components/ListaEscolha";

const nomeMes = (m: string) => `${MESES[+m.slice(5) - 1]} de ${m.slice(0, 4)}`, maiuscula = (t: string) => t.replace(/^./, (c) => c.toUpperCase());

/** As constituídas para cima e as dissolvidas para baixo da mesma linha, por ano ou por mês. */
export function Evolucao({ r, fonte }: { r: DadosEmpresas["registos"]; fonte: string }) {
  const [por, setPor] = useState("ano"), dados = useMemo(() => { if (por === "mes") return r.meses.map((m, i) => ({ t: m, nome: nomeMes(m), c: r.constituidas[i], d: r.dissolvidas[i] })); const c = porAno(r.meses, r.constituidas), d = porAno(r.meses, r.dissolvidas); return c.map((x, i) => ({ t: String(x.ano), nome: String(x.ano), c: x.v, d: d[i].v })); }, [r, por]);
  const [sel, setSel] = useState<number | null>(null), n = dados.length, k = sel !== null && sel < n ? sel : n - 1, x = dados[k], [caixa, L] = useLargura<HTMLDivElement>(1160), [ref, visto] = useVisto<HTMLDivElement>(0.25), A = L < 560 ? 300 : 380, w = L / n, mc = Math.max(...dados.map((y) => y.c)), md = Math.max(...dados.map((y) => y.d)), un = (A - 78) / (mc + md), zero = 26 + mc * un;
  const mover = (e: React.PointerEvent) => { const b = e.currentTarget.getBoundingClientRect(); setSel(Math.max(0, Math.min(n - 1, Math.floor(((e.clientX - b.left) / b.width) * n)))); };
  const mostra = (i: number) => por === "ano" ? (L > 760 || (n - 1 - i) % (L > 460 ? 2 : 4) === 0) : dados[i].t.endsWith("-01") && (L > 760 || (+dados[i].t.slice(0, 4)) % 4 === 0);
  return (
    <section className="emp-seccao" aria-labelledby="emp-evolucao">
      <TituloSeccao id="emp-evolucao" fonte={fonte}>
        Empresas constituídas e dissolvidas, desde {r.meses[0].slice(0, 4)}
        <Info sobre="estes registos"><Ler>As colunas azuis, para cima, são as empresas constituídas. As colunas vermelhas, para baixo, são as empresas dissolvidas. Quando a coluna azul é maior, criaram‑se mais empresas do que as que encerraram.</Ler>São os registos do Ministério da Justiça: sociedades e outras pessoas coletivas. Não incluem os empresários em nome individual nem os trabalhadores independentes. Uma empresa pode deixar de ter atividade muito antes de ser dissolvida no registo.</Info>
      </TituloSeccao>
      <div className="emp-escolhas"><Seletor legenda="Mostrar" valor={por} onMudar={(v) => { setPor(v); setSel(null); }} opcoes={[{ valor: "ano", rotulo: "Por ano" }, { valor: "mes", rotulo: "Por mês" }]} /></div>
      <p className="emp-frase" aria-live="polite">Em {x.nome}: <b>{num(x.c)} constituídas</b> e <b data-t="d">{num(x.d)} dissolvidas</b>, uma diferença de {x.c >= x.d ? "mais" : "menos"} {num(Math.abs(x.c - x.d))}.</p>
      <div ref={ref}><div ref={caixa}><svg viewBox={`0 0 ${L} ${A}`} width={L} height={A} className="emp-colunas" data-visto={visto ? "" : undefined} role="img" aria-label="Empresas constituídas, para cima, e dissolvidas, para baixo" onPointerDown={mover} onPointerMove={(e) => { if (e.pointerType === "mouse" || e.buttons) mover(e); }}>
        {dados.map((y, i) => <g key={y.t} data-sel={i === k || undefined} style={{ "--i": por === "ano" ? i * 6 : i } as React.CSSProperties}>
          <rect className="c" x={i * w + w * 0.1} width={w * 0.8} y={zero - y.c * un} height={y.c * un} rx={Math.min(6, w / 5)} /><rect className="d" x={i * w + w * 0.1} width={w * 0.8} y={zero + 1} height={y.d * un} rx={Math.min(6, w / 5)} />
          {por === "ano" && L > 700 && <><text x={(i + 0.5) * w} y={zero - y.c * un - 7} textAnchor="middle" className="v">{num(y.c / 1000, 1)}</text><text x={(i + 0.5) * w} y={zero + y.d * un + 17} textAnchor="middle" className="v">{num(y.d / 1000, 1)}</text></>}
          {mostra(i) && <text x={por === "ano" ? Math.max(15, Math.min(L - 18, (i + 0.5) * w)) : Math.min(L - 37, i * w)} y={A - 3} textAnchor={por === "ano" ? "middle" : "start"}>{y.t.slice(0, 4)}</text>}
        </g>)}
        <line x1={0} x2={L} y1={zero} y2={zero} />
      </svg></div></div>
      <ul className="emp-chave"><li><i data-t="c" />Constituídas</li><li><i data-t="d" />Dissolvidas</li>{por === "ano" && L > 700 && <li>Valores em milhares</li>}</ul>
    </section>
  );
}

/** Cada concelho: as constituídas por mil habitantes, ou a diferença entre as que se constituíram e as que se dissolveram. */
export function PorConcelho({ r, nomes, pop, fonte }: { r: DadosEmpresas["registos"]; nomes: Record<string, string>; pop: Record<string, number>; fonte: string }) {
  const [q, setQ] = useState("taxa"), t = useMemo(() => Object.entries(r.concelhos).map(([c, [a, b]]) => { const cria = ultimos12(a), diz = ultimos12(b); return { c, nome: nomes[c] ?? c, cria, diz, taxa: pop[c] ? (cria / pop[c]) * 1000 : 0, saldo: cria - diz }; }), [r, nomes, pop]);
  const [sel, setSel] = useState(() => t.reduce((a, b) => (b.cria > a.cria ? b : a)).c), x = t.find((y) => y.c === sel)!, valor = (y: (typeof t)[number]) => (q === "taxa" ? y.taxa : q === "numero" ? y.cria : y.diz ? y.cria / y.diz : y.cria ? 9 : 0), ord = [...t].sort((a, b) => valor(b) - valor(a)), lugar = ord.findIndex((y) => y.c === sel) + 1, serie = r.concelhos[sel], anos = porAno(r.mesesConcelhos, serie[0]), anosD = porAno(r.mesesConcelhos, serie[1]);
  const LIM = q === "taxa" ? [2, 3, 4, 5.5] : q === "numero" ? [20, 60, 150, 500] : [1.5, 2.5, 3.5, 5], f = (v: number) => (q === "taxa" ? num(v, 1) : q === "numero" ? num(v) : num(v, 1)), classe = (c: string) => LIM.filter((l) => valor(t.find((y) => y.c === c)!) >= l).length, periodo = `${nomeMes(r.mesesConcelhos.at(-12)!)} a ${nomeMes(r.mesesConcelhos.at(-1)!)}`;
  const un = q === "taxa" ? "por mil habitantes" : q === "numero" ? "empresas constituídas" : "constituídas por cada dissolvida";
  return (
    <section className="emp-seccao" aria-labelledby="emp-mapa">
      <TituloSeccao id="emp-mapa" fonte={fonte}>
        Criação de empresas em cada concelho
        <Info sobre="este mapa"><Ler>Quanto mais escuro o concelho, mais alto o valor escolhido: empresas constituídas por mil habitantes, número de empresas constituídas ou número de constituições por cada dissolução. Toque num concelho para ver os seus números.</Ler>São os últimos doze meses publicados, de {periodo}. O concelho é o da sede da empresa, que pode não ser o do local onde trabalha.</Info>
      </TituloSeccao>
      <div className="emp-escolhas"><Seletor legenda="Mostrar" valor={q} onMudar={setQ} opcoes={[{ valor: "taxa", rotulo: "Por mil habitantes" }, { valor: "numero", rotulo: "Número" }, { valor: "saldo", rotulo: "Por cada dissolvida" }]} /></div>
      <div className="emp-lado">
        <MapaValores valores={Object.fromEntries(t.map((y) => [y.c, valor(y)]))} classe={classe} escolhido={sel} aoEscolher={(c) => { if (r.concelhos[c]) setSel(c); }} rotulo="Empresas constituídas em cada concelho" dica={(c, v) => { const y = t.find((z) => z.c === c); return v === null || !y ? "Sem dados" : `${f(v)} ${un}\nConstituídas: ${num(y.cria)}\nDissolvidas: ${num(y.diz)}`; }}
          legenda={<ul className="emp-classes">{["Menos de " + f(LIM[0]), ...LIM.slice(0, -1).map((l, i) => `${f(l)} a ${f(LIM[i + 1])}`), `${f(LIM[3])} ou mais`].map((l, i) => <li key={l}><i className={`mapa-${i + 1}`} />{l}</li>)}</ul>} />
        <div className="emp-terra">
          <label className="emp-lista" data-sem-imagem="">Concelho<ListaEscolha rotulo="Concelho" valor={sel} onEscolher={setSel} opcoes={[...t].sort((a, b) => a.nome.localeCompare(b.nome, "pt")).map((y) => ({ valor: y.c, rotulo: y.nome }))} /></label>
          <p className="emp-frase" aria-live="polite">Em {x.nome} constituíram‑se <b>{num(x.cria)} empresas</b> e dissolveram‑se <b data-t="d">{num(x.diz)}</b>, de {periodo}. São {num(x.taxa, 1)} constituídas por mil habitantes. É o {num(lugar)}.º dos {t.length} concelhos neste indicador.</p>
          <ul className="emp-anos">{anos.map((a, i) => { const m = Math.max(...anos.map((z) => z.v), ...anosD.map((z) => z.v), 1); return <li key={a.ano}><span>{a.ano}</span><div><i data-t="c" style={{ "--w": a.v / m } as React.CSSProperties} /><b>{num(a.v)}</b></div><div><i data-t="d" style={{ "--w": anosD[i].v / m } as React.CSSProperties} /><b>{num(anosD[i].v)}</b></div></li>; })}</ul>
          <ol className="emp-ordem">{ord.slice(0, 8).map((y, i) => <li key={y.c}><button type="button" aria-pressed={y.c === sel} onClick={() => setSel(y.c)}><span>{i + 1}</span>{y.nome}<b>{f(valor(y))}</b></button></li>)}</ol>
        </div>
      </div>
    </section>
  );
}

/** Cada setor: constituídas, dissolvidas e insolventes nos últimos doze meses. */
export function PorSetor({ d, fonte }: { d: DadosEmpresas; fonte: string }) {
  const [ref, visto] = useVisto<HTMLUListElement>(0.15), t = d.registos.setores.map((s) => ({ id: s.id, nome: s.nome, c: ultimos12(s.constituidas), d: ultimos12(s.dissolvidas), i: d.insolvencias.setores[s.id] ?? 0 })).filter((s) => s.c > 60).sort((a, b) => b.c - a.c), m = Math.max(...t.map((s) => Math.max(s.c, s.d)));
  return (
    <section className="emp-seccao" aria-labelledby="emp-setores">
      <TituloSeccao id="emp-setores" fonte={fonte}>
        Empresas por atividade, nos últimos doze meses
        <Info sobre="as atividades"><Ler>Em cada atividade, a barra azul são as empresas constituídas e a barra vermelha as dissolvidas. A coluna da direita são as insolvências decretadas nos últimos quatro trimestres publicados.</Ler>A atividade é a declarada no registo, segundo a Classificação Portuguesa das Atividades Económicas (CAE). Uma insolvência é uma decisão do tribunal quando a empresa não consegue pagar as dívidas: nem todas terminam em encerramento.</Info>
      </TituloSeccao>
      <ul className="emp-setores" ref={ref} data-visto={visto ? "" : undefined}><li className="cab" aria-hidden="true"><span>Atividade</span><span>Constituídas e dissolvidas</span><span>Insolvências</span></li>{t.map((s, i) => <li key={s.id} style={{ "--i": i } as React.CSSProperties}><span>{s.nome}</span><div><p><i data-t="c" style={{ "--w": s.c / m } as React.CSSProperties} /><b>{num(s.c)}</b></p><p><i data-t="d" style={{ "--w": s.d / m } as React.CSSProperties} /><b>{num(s.d)}</b></p></div><em><b>{num(s.i)}</b><small>insolvências</small></em></li>)}</ul>
    </section>
  );
}

/** As insolvências de cada trimestre e, ao lado, a sobrevivência nos países da União. */
export function Insolvencias({ d, fonte }: { d: DadosEmpresas["insolvencias"]; fonte: string }) {
  const u = d.numero.length - 1, [k, setK] = useState(u), [caixa, L] = useLargura<HTMLDivElement>(1160), [ref, visto] = useVisto<HTMLDivElement>(0.25), A = 220, w = L / d.numero.length, m = Math.max(...d.numero) * 1.16, y = (v: number) => (v / m) * (A - 26), nome = (t: string) => `${t.slice(6)}.º trimestre de ${t.slice(0, 4)}`, h = k >= 4 ? d.numero[k - 4] : null;
  const mover = (e: React.PointerEvent) => { const b = e.currentTarget.getBoundingClientRect(); setK(Math.max(0, Math.min(u, Math.floor(((e.clientX - b.left) / b.width) * d.numero.length)))); };
  return (
    <section className="emp-seccao" aria-labelledby="emp-insolvencias">
      <TituloSeccao id="emp-insolvencias" fonte={fonte}>
        Insolvências decretadas, desde {d.trimestres[0].slice(0, 4)}
        <Info sobre="as insolvências"><Ler>Cada coluna é um trimestre e a altura é o número de insolvências de empresas e outras pessoas coletivas decretadas pelos tribunais. Toque numa coluna para ver o valor.</Ler>Não inclui as insolvências de pessoas singulares.</Info>
      </TituloSeccao>
      <p className="emp-frase" aria-live="polite">No {nome(d.trimestres[k])} foram decretadas <b>{num(d.numero[k])} insolvências</b>{h ? <>, {d.numero[k] >= h ? "mais" : "menos"} {pct(Math.abs(d.numero[k] / h - 1) * 100)} do que no mesmo trimestre do ano anterior</> : null}.</p>
      <div ref={ref}><div ref={caixa}><svg viewBox={`0 0 ${L} ${A}`} width={L} height={A} className="emp-colunas" data-visto={visto ? "" : undefined} role="img" aria-label="Insolvências decretadas em cada trimestre" onPointerDown={mover} onPointerMove={(e) => { if (e.pointerType === "mouse" || e.buttons) mover(e); }}>
        {d.numero.map((v, i) => <g key={d.trimestres[i]} data-sel={i === k || undefined} style={{ "--i": i * 2 } as React.CSSProperties}><rect className="c" data-roxo="" x={i * w + w * 0.1} width={w * 0.8} y={A - 24 - y(v)} height={y(v)} rx={Math.min(5, w / 5)} />{(i === k || v === Math.max(...d.numero)) && <text className="v" x={Math.max(18, Math.min(L - 18, (i + 0.5) * w))} y={A - 24 - y(Math.max(...d.numero.filter((_, j) => Math.abs(j - i) * w < 26))) - 7} textAnchor="middle">{num(v)}</text>}{d.trimestres[i].endsWith("1") && (L > 620 || +d.trimestres[i].slice(0, 4) % 2 === 0) && <text x={Math.min(L - 37, i * w + 3)} y={A - 5}>{d.trimestres[i].slice(0, 4)}</text>}</g>)}
      </svg></div></div>
    </section>
  );
}

export function NaEuropa({ s, nomes }: { s: DadosEmpresas["sobrevivencia"]; nomes: Record<string, string> }) {
  const t = Object.entries(s.paises).filter(([c]) => c !== "EU27_2020").sort((a, b) => b[1] - a[1]), ue = s.paises.EU27_2020 ?? null, [ref, visto] = useVisto<HTMLUListElement>(0.15), anos = s.ultimo - s.nascidas, lugar = t.findIndex(([c]) => c === "PT") + 1, max = Math.ceil(t[0][1] / 10) * 10;
  return (
    <section className="emp-seccao" aria-labelledby="emp-europa">
      <TituloSeccao id="emp-europa" fonte="Eurostat, demografia das empresas">
        Sobrevivência das empresas nos países da União Europeia
        <Info sobre="esta comparação"><Ler>Cada linha é um país. O número é a percentagem das empresas criadas em {s.nascidas} que continuavam ativas em {s.ultimo}, {anos} anos depois. {ue !== null && "O traço vertical é a média da União Europeia."}</Ler>As regras de registo variam entre os países. Onde os trabalhadores independentes contam como empresas, como em Portugal, há mais encerramentos nos primeiros anos.</Info>
      </TituloSeccao>
      <p className="emp-frase">Em Portugal continuavam ativas <b>{pct(s.paises.PT, 0)}</b> das empresas criadas {anos} anos antes{ue !== null && <>, em comparação com {pct(ue, 0)} na média da União Europeia</>}. Portugal está no {lugar}.º lugar entre {t.length} países com dados.</p>
      <ul className="emp-paises" ref={ref} data-visto={visto ? "" : undefined} style={{ "--ue": ue !== null ? ue / max : 0 } as React.CSSProperties}>{t.map(([c, v], i) => <li key={c} data-pt={c === "PT" || undefined} style={{ "--w": v / max, "--i": i } as React.CSSProperties}><BandeiraPais pais={c} largura={24} /><span>{nomes[c] ?? c}</span><div><i />{ue !== null && <u />}</div><b>{pct(v, 0)}</b></li>)}</ul>
      {ue !== null && <p className="emp-traco"><i aria-hidden="true" />Média da União Europeia: {pct(ue, 0)}</p>}
    </section>
  );
}
