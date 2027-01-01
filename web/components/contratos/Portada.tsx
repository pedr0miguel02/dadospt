/**
 * O começo da página dos contratos: o ano escolhido em grande, com a régua de todos os anos (cada coluna é um ano e carrega-se
 * para o abrir; cabem os que vierem), e as outras cinco páginas de contratos, cada uma com o seu número do dia.
 */
import { IconeTema } from "@/components/IconeTema";
import Link from "@/components/Ligacao";
import { dadosAlteracoes } from "@/lib/alteracoes";
import { dadosConcursos } from "@/lib/concursos";
import { hojeLisboa } from "@/lib/concursosTipos";
import type { AnoContratos, DadosContratos } from "@/lib/contratos";
import { periodos } from "@/lib/limites";
import { dadosLupa } from "@/lib/lupa";
import { dadosNatal, somaEpoca } from "@/lib/natal";
import { dadosRecentes, quantosPorLer } from "@/lib/recentes";

import "./portada.css";
import { porExtenso } from "@/lib/euros";

const NB = "\u00a0";
const n = (x: number) => x.toLocaleString("pt-PT", { useGrouping: "always" }).replace(/\s/g, "\u00a0");
const pc = (a: number, b: number) => `${(b ? (a / b) * 100 : 0).toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: 0 })}${NB}%`;
/** O número e a unidade à parte: [«15,9», «mil milhões de euros»]. */
const partes = (v: number): [string, string] => (v >= 1e9 ? [(v / 1e9).toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: 1, minimumFractionDigits: 1 }), "mil milhões de euros"] : [(v / 1e6).toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: v < 1e8 ? 1 : 0 }), "milhões de euros"]);
const curto = (v: number) => { const [a, u] = partes(v); return `${a}${NB}${u.startsWith("mil ") ? `mil${NB}M€` : "M€"}`; };
const GRUPOS = [
  { chave: "p", nome: "Concurso", cor: "var(--mz-azul)" },
  { chave: "a", nome: "Ajuste direto e consulta prévia", cor: "var(--mz-amarelo)" },
  { chave: "q", nome: "Acordo-quadro", cor: "var(--mz-verde)" },
  { chave: "o", nome: "Outros", cor: "var(--mz-cinza)" },
];
/** A mesma arrumação da análise dos contratos (pipeline/contratos_lupa.py, `grupo`). */
const chaveDoGrupo = (nome: string) => { const t = nome.toLowerCase(); return t.includes("ajuste direto") || t.includes("consulta pr") ? "a" : t.includes("concurso") ? "p" : t.includes("acordo-quadro") ? "q" : "o"; };
const css = (v: Record<string, string | number>) => v as React.CSSProperties;
const DIA = ["D", "S", "T", "Q", "Q", "S", "S"];
const dia = (iso: string) => Number(iso.slice(8));
const MES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

export function AnoEmGrande({ dados, a, camaras }: { dados: DadosContratos; a: AnoContratos; camaras: number }) {
  const i = dados.anos.findIndex((x) => x.ano === a.ano), ultimo = dados.anos[dados.anos.length - 1].ano;
  const href = (ano: number) => (ano === ultimo ? "/contratos" : `/contratos/${ano}`);
  const max = Math.max(...dados.anos.map((x) => x.valor)), [num, unid] = partes(a.valor);
  const doAno = (ano: number) => { const p = dados.anos.find((x) => x.ano === ano)?.procedimentos ?? []; return GRUPOS.map((q) => p.filter((x) => q.chave === chaveDoGrupo(x.nome)).reduce((s, x) => s + x.valor, 0)); };
  const g = doAno(a.ano), total = g.reduce((s, v) => s + v, 0);
  const antes = dados.anos[i - 1]?.ano, depois = dados.anos[i + 1]?.ano;
  return (
    <section className="ctp" aria-labelledby="ctp-ano">
      <div className="ctp-texto">
        <div className="ctp-passo">
          {antes ? <Link href={href(antes)} aria-label={`Ver ${antes}`} scroll={false}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M12.5 4 6.5 10l6 6" /></svg></Link> : <span aria-hidden="true" />}
          <h2 id="ctp-ano">{a.ano}</h2>
          {depois ? <Link href={href(depois)} aria-label={`Ver ${depois}`} scroll={false}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="m7.5 4 6 6-6 6" /></svg></Link> : <span aria-hidden="true" />}
        </div>
        <p className="ctp-valor"><b>{num}</b><span>{unid} em {n(a.n)} contratos</span></p>
        <dl className="ctp-numeros">
          <div><dt>Ajuste direto</dt><dd>{pc(a.ajuste_n, a.n)}</dd><dd>dos contratos e {pc(a.ajuste_valor, a.valor)} do valor</dd></div>
          <div><dt>Câmaras municipais</dt><dd>{curto(camaras)}</dd><dd>{pc(camaras, a.valor)} do valor total</dd></div>
        </dl>
      </div>
      <div className="ctp-lado">
        <nav className="ctp-anos" aria-label="Escolher o ano">
          {dados.anos.map((x, k) => {
            const gs = doAno(x.ano), t = gs.reduce((s, v) => s + v, 0) || 1;
            return (
              <Link key={x.ano} href={href(x.ano)} scroll={false} aria-current={x.ano === a.ano ? "page" : undefined} style={css({ "--h": x.valor / max, "--i": k })} data-dica={`${x.ano}: ${curto(x.valor)}\n${n(x.n)} contratos`}>
                <span className="ctp-coluna"><b>{(x.valor / 1e9).toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: 1, minimumFractionDigits: 1 })}</b><i>{gs.map((v, q) => (v > 0 ? <u key={q} style={{ flexGrow: v / t, background: GRUPOS[q].cor }} /> : null))}</i></span>
                <small><span>{String(x.ano).slice(0, 2)}</span>{String(x.ano).slice(2)}</small>
              </Link>
            );
          })}
        </nav>
        <ul className="ctp-grupos" aria-label={`O valor de ${a.ano}, pela forma de contratar`}>
          {GRUPOS.map((q, k) => <li key={q.nome}><i style={{ background: q.cor }} />{q.nome} <b>{pc(g[k], total)}</b></li>)}
        </ul>
      </div>
    </section>
  );
}

/** As cinco páginas de contratos, com o número de cada uma. */
export async function PortasContratos() {
  const r = await dadosRecentes(), c = dadosConcursos(), al = dadosAlteracoes(), lu = dadosLupa(), na = await dadosNatal();
  const hoje = hojeLisboa(), abertos = c?.abertos.filter((x) => x.l >= hoje) ?? [];
  const tipos = [["o", "Obras", "var(--mz-azul)"], ["b", "Bens", "var(--mz-coral)"], ["s", "Serviços", "var(--mz-verde)"], ["", "Outros", "var(--mz-cinza)"]].map(([t, nome, cor]) => ({ nome, cor, n: abertos.filter((x) => (t ? x.t === t : !"obs".includes(x.t))).length })).filter((t) => t.n > 0);
  const maxDia = Math.max(...(r?.dias.map((d) => d[1]) ?? [1])), nDias = r?.dias.reduce((s, d) => s + d[1], 0) ?? 0, vDias = r?.dias.reduce((s, d) => s + d[2], 0) ?? 0;
  const ultima = lu?.anos.findLast((a) => periodos(a)[0].bens.reduce((t, x) => t + x, 0) >= 5000), escada = ultima && periodos(ultima)[0], teto = (escada?.limite.bens ?? 20000) / 1000, desde = teto - 15, hist = escada?.bens.slice(desde, teto + 5) ?? [], maxH = Math.max(...hist, 1);
  const epoca = na ? na.epocas[na.epocas.length - 1] : 0, natal = na ? somaEpoca(na.totais[na.totais.length - 1]) : [0, 0];
  const d = al?.doze, dMax = d ? Math.max(d.sobe, d.igual, d.desce) : 1;
  const de = r?.dias[0]?.[0] ?? "", ate = r?.dias[r.dias.length - 1]?.[0] ?? "";
  const periodo = de.slice(0, 7) === ate.slice(0, 7) ? `de ${dia(de)} a ${dia(ate)} de ${MES[Number(ate.slice(5, 7)) - 1]}` : `de ${dia(de)} de ${MES[Number(de.slice(5, 7)) - 1]} a ${dia(ate)} de ${MES[Number(ate.slice(5, 7)) - 1]}`;
  return (
    <nav className="ctq" aria-label="Outras páginas sobre contratos" data-sem-imagem="">
      {c && (
        <Link href="/contratos/concursos" className="ctq-largo">
          <header><IconeTema tema="concursos" tamanho={54} /><h2>Concursos abertos</h2></header>
          <p><b>{n(abertos.length)}</b> concursos que ainda aceitam propostas, com a entidade, o objeto, o prazo e o preço base.</p>
          <div className="ctq-tipos" aria-hidden="true">{tipos.map((t) => <span key={t.nome} style={css({ "--c": t.cor, flexGrow: t.n })}><i /><em>{t.nome}</em><strong>{n(t.n)}</strong></span>)}</div>
        </Link>
      )}
      {r && (
        <Link href="/contratos/recentes" className="ctq-largo">
          <header><IconeTema tema="recentes" tamanho={54} /><h2>Contratos recentes</h2></header>
          <p><b>{n(nDias)}</b> contratos publicados {periodo}, no valor de {curto(vDias)}{quantosPorLer(r) ? ", com alguns dias por acabar de ler" : ""}.</p>
          <div className="ctq-dias" aria-hidden="true">{r.dias.map((x, k) => <span key={x[0]} style={css({ "--h": x[1] / maxDia, "--i": k })}><i /><small>{DIA[new Date(`${x[0]}T12:00:00Z`).getUTCDay()]}</small></span>)}</div>
        </Link>
      )}
      {d && (
        <Link href="/contratos/alteracoes">
          <header><IconeTema tema="alteracoes" tamanho={54} /><h2>Alterações a contratos</h2></header>
          <p><b>{porExtenso(curto(d.mais))}</b> acrescentados aos contratos com alteração de preço nos últimos 12 meses.</p>
          <div className="ctq-setas" aria-hidden="true">{([["Subiram", d.sobe, "var(--mz-coral)"], ["Iguais", d.igual, "var(--mz-cinza)"], ["Desceram", d.desce, "var(--mz-verde)"]] as const).map(([t, v, cor]) => <span key={t}><em>{t}</em><i style={css({ "--w": v / dMax, "--c": cor })} /><strong>{n(v)}</strong></span>)}</div>
        </Link>
      )}
      {ultima && escada && (
        <Link href="/contratos/lupa">
          <header><IconeTema tema="lupa" tamanho={54} /><h2>Análise de contratos</h2></header>
          <p><b>{n(escada.bens[teto - 1] ?? 0)}</b> ajustes diretos de {ultima.ano}{escada.nota && ", até setembro,"} tiveram um valor entre {teto - 1} e {teto} mil euros, próximo do limite legal.</p>
          <div className="ctq-hist" aria-hidden="true">{hist.map((v, k) => <i key={k} style={css({ "--h": v / maxH, "--i": k })} data-limite={k + desde === teto - 1 || undefined} />)}</div>
        </Link>
      )}
      {na && (
        <Link href="/contratos/natal" className="ctq-natal">
          <header><IconeTema tema="natal" tamanho={54} /><h2>Contratos de Natal</h2></header>
          <p><b>{porExtenso(curto(natal[1]))}</b> em {n(natal[0])} contratos de iluminações, festas e cabazes para o Natal de {epoca}.</p>
          <svg className="ctq-luzes" viewBox="0 0 320 70" aria-hidden="true"><path d="M0 8C50 52 110 52 160 18S270 48 320 12" />{Array.from({ length: 17 }, (_, k) => { const t = (k + 0.5) / 17, x = t * 320, y = t < 0.5 ? 8 * (1 - t * 2) ** 3 + 156 * (1 - t * 2) ** 2 * t * 2 + 156 * (1 - t * 2) * (t * 2) ** 2 + 18 * (t * 2) ** 3 : (() => { const q = t * 2 - 1; return 18 * (1 - q) ** 3 - 48 * (1 - q) ** 2 * q + 144 * (1 - q) * q * q + 12 * q ** 3; })(); return <circle key={k} cx={Math.round(x * 10) / 10} cy={Math.round((y + 6) * 10) / 10} r={k % 3 === 0 ? 4.6 : 3.2} style={css({ "--i": k })} />; })}</svg>
        </Link>
      )}
    </nav>
  );
}
