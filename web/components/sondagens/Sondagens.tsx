"use client";

/** A página das sondagens: um painel por partido, todos com a mesma escala, e o boletim da sondagem escolhida. */
import { useEffect, useMemo, useRef, useState } from "react";

import { Correr } from "@/components/graficos/Correr";
import { Info, Ler } from "@/components/Info";
import { SimboloPartido, temSimbolo } from "@/components/SimboloPartido";
import { TituloSeccao } from "@/components/TituloSeccao";
import { enderecoAtual, guardarEndereco } from "@/lib/endereco";
import { corVar, partido } from "@/lib/partidos";
import { casasDe, CURTO, dataCurta, dia, lista, LISTAS, margem, MES3, num, pct, periodo, type Sigla, type Sondagem } from "@/lib/sondagens";
import { useAnimadoLista } from "@/lib/useAnimado";
import { useLargura } from "@/lib/useLargura";

const FONTE = "ERC, depósito de sondagens";
const FORMAS: Record<string, string> = {
  "Pitagórica": "M0-6.4A6.4 6.4 0 1 1 0 6.4A6.4 6.4 0 1 1 0-6.4Z", Aximage: "M-5.6-5.6H5.6V5.6H-5.6Z", Intercampus: "M0-7.4L7.4 0L0 7.4L-7.4 0Z", CESOP: "M0-7L7 5.4H-7Z", "ICS/ISCTE": "M0 7L7-5.4H-7Z",
};
const forma = (e: string) => FORMAS[e] ?? "M-2-6.5H2V-2H6.5V2H2V6.5H-2V2H-6.5V-2H-2Z";
const cor = (p: Sigla) => (p === "OBN" ? "var(--p-outros)" : corVar(LISTAS[p].cor));
/** O espaço do símbolo quando não é quase quadrado. */
const LARGO: Partial<Record<Sigla, number>> = { AD: 52, CDU: 42 };
const MODO: Record<string, string> = { telefone: "Entrevistas por telefone", online: "Questionário na internet a um painel", presencial: "Entrevistas em casa, com voto em urna", "telefone e online": "Entrevistas por telefone e na internet" };

export function Marca({ empresa, oca }: { empresa: string; oca?: boolean }) {
  return <svg className="son-marca" viewBox="-9 -9 18 18" aria-hidden="true" data-oca={oca || undefined}><path d={forma(empresa)} /></svg>;
}

/** Um partido: cada sondagem é um ponto, com a margem de erro desse valor. */
function Painel({ p, l, eleito, visivel, sel, aoEscolher, pontos, ativo }: { p: Sigla; l: Sondagem[]; eleito: number; visivel: (s: Sondagem) => boolean; sel: string; aoEscolher: (n: string, p: Sigla) => void; pontos: number; ativo: boolean }) {
  const [caixa, L] = useLargura<HTMLDivElement>(260, 130), com = l.filter((s) => s.v[p] !== undefined);
  const lim = useMemo(() => { const v = com.flatMap((s) => { const m = margem(s.v[p]!, s.pessoas); return [s.v[p]! - m, s.v[p]! + m]; }); return [Math.max(0, Math.floor(Math.min(...v, eleito) - 0.6)), Math.ceil(Math.max(...v, eleito) + 0.6)]; }, [com, p, eleito]);
  const m = { c: 6, b: 24, e: 30, d: 12 }, H = m.c + m.b + (lim[1] - lim[0]) * pontos, x0 = dia("2025-05-18"), x1 = dia(l[l.length - 1].campo[1]);
  const X = (d: string) => m.e + 6 + ((dia(d) - x0) / (x1 - x0)) * (L - m.e - m.d - 12), Y = (v: number) => m.c + (lim[1] - v) * pontos, passo = lim[1] - lim[0] > 16 ? 5 : lim[1] - lim[0] > 8 ? 4 : 2;
  const linhas = Array.from({ length: Math.floor(lim[1] / passo) - Math.ceil(lim[0] / passo) + 1 }, (_, k) => (Math.ceil(lim[0] / passo) + k) * passo), a = l.find((x) => x.n === sel);
  const meses = ["2025-07-01", "2025-10-01", "2026-01-01", "2026-04-01", "2026-07-01", "2026-10-01", "2027-01-01", "2027-04-01", "2027-07-01"].filter((d) => dia(d) < x1 - 8);
  const mover = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect(), px = ((e.clientX - r.left) / r.width) * L, py = ((e.clientY - r.top) / r.height) * H;
    const perto = com.filter(visivel).map((q) => ({ q, d: Math.hypot(X(q.campo[1]) - px, (Y(q.v[p]!) - py) * 0.7) })).sort((u, v) => u.d - v.d)[0];
    if (perto && perto.d < 46) aoEscolher(perto.q.n, p);
  };
  return (
    <figure className="son-painel" data-p={p} style={{ "--c": cor(p) } as React.CSSProperties}>
      <figcaption>{temSimbolo(p) && <SimboloPartido sigla={p} largura={LARGO[p] ?? 24} altura={22} />}<b>{CURTO[p]}</b><span>{p === "OBN" ? "Brancos e nulos incluídos" : LISTAS[p].nome.replace(/ \(.*/, "")}</span><strong>{a?.v[p] === undefined ? (a?.menos1?.includes(p) ? "<1" : "–") : num(a.v[p]!, casasDe(a))}</strong></figcaption>
      <div ref={caixa} className="son-tela">
        {ativo && a?.v[p] !== undefined && (() => { const x = X(a.campo[1]), y = Y(a.v[p]!), baixo = y < 74; return <p className="son-balao" data-baixo={baixo || undefined} style={{ left: Math.min(Math.max(x, 80), L - 80), top: baixo ? y + 14 : y - 14, "--seta": `${x - Math.min(Math.max(x, 80), L - 80)}px` } as React.CSSProperties}><b>{pct(a.v[p]!, casasDe(a))}</b>{a.e}, {dataCurta(a.campo[1])}</p>; })()}
        <svg viewBox={`0 0 ${L} ${H}`} width={L} height={H} role="img" aria-label={`${LISTAS[p].nome}: resultados de ${com.length} sondagens, entre ${pct(Math.min(...com.map((q) => q.v[p]!)))} e ${pct(Math.max(...com.map((q) => q.v[p]!)))}`} onPointerMove={mover} onPointerDown={mover}>
          {linhas.map((v) => <g key={v}><line x1={m.e} x2={L - m.d} y1={Y(v)} y2={Y(v)} className="son-grade" /><text x={m.e - 7} y={Y(v) + 4.5} textAnchor="end" className="son-eixo">{v}</text></g>)}
          {meses.map((d, k) => <g key={d}><line x1={X(d)} x2={X(d)} y1={H - m.b} y2={H - m.b + 5} className="son-traco" />{(k % 2 === 1 && (L > 190 || k % 4 === 1) || L > 330) && <text x={X(d)} y={H - 6} textAnchor="middle" className="son-eixo">{MES3[Number(d.slice(5, 7)) - 1]}{d.slice(5, 7) === "01" ? ` ${d.slice(0, 4)}` : ""}</text>}</g>)}
          <line x1={m.e} x2={L - m.d} y1={Y(eleito)} y2={Y(eleito)} className="son-eleicao" />
          {a && <line x1={X(a.campo[1])} x2={X(a.campo[1])} y1={m.c} y2={H - m.b} className="son-guia" />}
          {com.map((q) => { const v = q.v[p]!, e = margem(v, q.pessoas), x = X(q.campo[1]); return (
            <g key={q.n} className="son-ponto" data-fora={visivel(q) ? undefined : ""} data-sel={q.n === sel ? "" : undefined} data-oca={q.distribuidos ? undefined : ""}>
              <line x1={x} x2={x} y1={Y(v + e)} y2={Y(Math.max(lim[0], v - e))} /><path d={forma(q.e)} transform={`translate(${x.toFixed(1)} ${Y(v).toFixed(1)}) scale(${q.n === sel ? 1.25 : L < 300 ? 0.62 : 0.72})`} />
            </g>); })}
        </svg>
      </div>
    </figure>
  );
}

/** A sondagem escolhida, como um boletim de voto: um quadrado por partido, com a percentagem dentro. */
function Boletim({ s, ordem, donos }: { s: Sondagem; ordem: Sigla[]; donos: Record<string, string> }) {
  const v = useAnimadoLista(ordem.map((p) => s.v[p] ?? 0), 520), c = casasDe(s), quem = [...new Set(s.cliente.flatMap((x) => (donos[x] ? [donos[x]] : [])))];
  return (
    <article className="son-boletim" aria-live="polite">
      <header><Marca empresa={s.e} oca={!s.distribuidos} /><div><h3>{s.e}</h3><p>{periodo(s.campo)}</p></div></header>
      <ol>
        {ordem.map((p, k) => { const x = s.v[p], e = x === undefined ? 0 : margem(x, s.pessoas); return (
          <li key={p} style={{ "--c": LISTAS[p].cor === "outros" ? "#7d868e" : partido(LISTAS[p].cor).claro } as React.CSSProperties} data-dica={x === undefined ? undefined : `${LISTAS[p].nome}\n${pct(x, c)}\nCom a margem de erro: ${num(Math.max(0, x - e), 1)} a ${pct(x + e)}`}>
            <span className="son-simbolo">{temSimbolo(p) && <SimboloPartido sigla={p} largura={38} altura={30} />}</span><span className="son-nome">{LISTAS[p].nome.replace(/ \(PSD.*/, "")}</span><b>{CURTO[p] === "Outros" ? "" : CURTO[p]}</b>
            <i aria-hidden="true"><u style={{ width: `${(v[k] / 40) * 100}%` }} />{x !== undefined && <s style={{ left: `${(Math.max(0, x - e) / 40) * 100}%`, width: `${((x + e - Math.max(0, x - e)) / 40) * 100}%` }} />}</i>
            <strong>{x === undefined ? (s.menos1?.includes(p) ? "<1" : "–") : num(v[k], c)}</strong>
          </li>); })}
      </ol>
      <dl>
        <div data-largo=""><dt>Encomendada por</dt><dd>{lista(s.cliente)}{quem.length > 0 && <small>Propriedade: {lista(quem)}</small>}</dd></div>
        <div><dt>Pessoas inquiridas</dt><dd>{num(s.pessoas)}</dd></div>
        <div><dt>Margem de erro máxima</dt><dd>{num(s.erro, Number.isInteger(s.erro) ? 0 : 2)}&nbsp;pontos</dd></div>
        <div><dt>Taxa de resposta</dt><dd>{pct(s.resposta)}</dd></div>
        <div><dt>Indecisos</dt><dd>{s.ns === null ? "Não indicado" : pct(s.ns, Number.isInteger(s.ns) ? 0 : 1)}{!s.distribuidos && <small>Incluídos na conta: os partidos somam menos de 100.</small>}{s.nv ? <small>Mais {pct(s.nv)} que não votaria.</small> : null}</dd></div>
        <div data-largo=""><dt>Recolha</dt><dd>{MODO[s.modo] ?? s.modo}</dd></div>
      </dl>
      <a href={s.u}>Depósito n.º {s.n} na ERC</a>
    </article>
  );
}

export function Sondagens({ l, ordem, eleicao, donos, porLer }: { l: Sondagem[]; ordem: Sigla[]; eleicao: Record<Sigla, number>; donos: Record<string, string>; porLer: { e: string; t: string; u: string }[] }) {
  const empresas = useMemo(() => Object.entries(l.reduce<Record<string, number>>((m, s) => ({ ...m, [s.e]: (m[s.e] ?? 0) + 1 }), {})).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "pt")), [l]);
  const [emp, setEmp] = useState<string | null>(null), [sel, setSel] = useState(l[l.length - 1].n), [tudo, setTudo] = useState(false), [ativo, setAtivo] = useState<Sigla | null>(null), topo = useRef<HTMLDivElement>(null);
  const vis = useMemo(() => l.filter((s) => !emp || s.e === emp), [l, emp]), s = l.find((x) => x.n === sel)!, k = Math.max(0, vis.findIndex((x) => x.n === sel));
  useEffect(() => { const n = new URLSearchParams(location.search).get("sondagem"); if (n && l.some((x) => x.n === n)) setSel(n); }, [l]);
  const escolher = (n: string) => { setSel(n); const u = enderecoAtual(); u.searchParams.set("sondagem", n); guardarEndereco(u); };
  const mudarEmpresa = (e: string | null) => { setEmp(e); if (e && s.e !== e) escolher(l.filter((x) => x.e === e).at(-1)!.n); };
  const tabela = [...vis].reverse();
  return (
    <>
      <section className="son-principal" aria-labelledby="son-partidos">
        <TituloSeccao id="son-partidos" fonte={FONTE}>
          Intenção de voto em eleições legislativas
          <Info sobre="as sondagens">
            <Ler>Cada marca é o resultado de um partido numa sondagem, colocada no último dia das entrevistas. A linha vertical de cada marca é a margem de erro desse valor. A linha tracejada é o resultado da eleição de 18 de maio de 2025. Todos os painéis têm a mesma escala: um ponto percentual ocupa a mesma altura em todos.</Ler>
            Estão incluídas todas as sondagens nacionais depositadas na ERC depois dessa eleição que perguntam o voto em legislativas. Não se calculam médias nem previsões. Os partidos estão pela ordem do número de deputados eleitos em 2025.
            {" "}A margem de erro é a de 95&nbsp;%, calculada para cada valor pela fórmula da amostra aleatória simples, a mesma da margem máxima indicada nas fichas técnicas. Só mede o acaso da escolha das pessoas, não outros erros.
            {" "}As marcas vazias são de sondagens que não distribuem os indecisos pelos partidos: os valores ficam mais baixos. Quando a fonte não indica o PAN, este está somado aos outros partidos.
          </Info>
        </TituloSeccao>
        <div className="son-empresas" role="group" aria-label="Empresa de sondagens">
          <button type="button" aria-pressed={!emp} onClick={() => mudarEmpresa(null)}>Todas <small>{l.length}</small></button>
          {empresas.map(([e, n]) => <button key={e} type="button" aria-pressed={emp === e} onClick={() => mudarEmpresa(emp === e ? null : e)}><Marca empresa={e} oca={l.filter((x) => x.e === e).every((x) => !x.distribuidos)} />{e} <small>{n}</small></button>)}
        </div>
        <div className="son-corpo" ref={topo}>
          <div className="son-lado">
            <div className="son-folha"><Boletim s={s} ordem={ordem} donos={donos} /></div>
            <div className="son-urna"><Correr anos={vis.map((x) => dataCurta(x.campo[1]))} k={k} setK={(i) => escolher(vis[i].n)} ms={820} rotulo="Sondagem" /></div>
          </div>
          <div className="son-paineis">
            {ordem.map((p) => <Painel key={p} p={p} l={l} eleito={eleicao[p]} visivel={(x) => !emp || x.e === emp} sel={sel} ativo={ativo === p} aoEscolher={(n, q) => { setAtivo(q); if (n !== sel) escolher(n); }} pontos={13.6} />)}
            <ul className="son-chave"><li><svg viewBox="0 0 34 12" aria-hidden="true"><path d="M0 6h34" className="son-eleicao" /></svg>Resultado da eleição de 18 de maio de 2025</li><li><svg viewBox="0 0 34 12" aria-hidden="true"><path d="M17 0v12" stroke="currentColor" strokeWidth="2" opacity="0.4" /><circle cx="17" cy="6" r="3.6" fill="currentColor" /></svg>Resultado e margem de erro</li><li><Marca empresa="Intercampus" oca />Indecisos incluídos na conta</li></ul>
          </div>
        </div>
        {porLer.length > 0 && <p className="son-nota">Depositadas há pouco tempo e ainda sem os resultados nesta página: {porLer.map((x, i) => <span key={x.u}>{i ? ", " : ""}<a href={x.u}>{x.e}, «{x.t}»</a></span>)}.</p>}
      </section>

      <section className="son-seccao" aria-labelledby="son-tabela">
        <TituloSeccao id="son-tabela" fonte={FONTE}>
          Resultados de cada sondagem
          <Info sobre="a tabela"><Ler>Uma linha por sondagem, da mais recente para a mais antiga, com as percentagens tal como a empresa as publicou. Escolha uma linha para ver a ficha completa.</Ler>«Indec.» são as pessoas indecisas ou que não responderam. Um asterisco indica que os indecisos estão incluídos na conta e que as percentagens dos partidos não somam 100.</Info>
        </TituloSeccao>
        <div className="son-tabela" tabIndex={0} role="region" aria-label="Resultados de cada sondagem">
          <table>
            <thead><tr><th scope="col">Fim da recolha</th><th scope="col" className="son-larga">Empresa</th>{ordem.map((p) => <th key={p} scope="col" style={{ "--c": cor(p) } as React.CSSProperties}>{temSimbolo(p) && <SimboloPartido sigla={p} largura={LARGO[p] ?? 24} altura={20} />}<span>{CURTO[p]}</span></th>)}<th scope="col">Indec.</th><th scope="col">Inquiridos</th></tr></thead>
            <tbody>
              {(tudo ? tabela : tabela.slice(0, 12)).map((x) => { const c = casasDe(x); return (
                <tr key={x.n} data-sel={x.n === sel ? "" : undefined} onClick={() => { escolher(x.n); topo.current?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" }); }}>
                  <th scope="row"><button type="button">{dataCurta(x.campo[1])}</button><small className="son-estreita">{x.e}{x.distribuidos ? "" : "\u00a0*"}</small></th><td className="son-larga">{x.e}{x.distribuidos ? "" : "\u00a0*"}</td>
                  {ordem.map((p) => <td key={p}>{x.v[p] === undefined ? (x.menos1?.includes(p) ? "<1" : "–") : num(x.v[p]!, c)}</td>)}
                  <td>{x.ns === null ? "–" : num(x.ns, Number.isInteger(x.ns) ? 0 : 1)}</td><td>{num(x.pessoas)}</td>
                </tr>); })}
            </tbody>
          </table>
        </div>
        {tabela.length > 12 && <button type="button" className="son-mais" data-sem-imagem="" onClick={() => setTudo(!tudo)}>{tudo ? "Mostrar só as últimas 12" : `Mostrar as ${tabela.length} sondagens`}</button>}
      </section>
    </>
  );
}
