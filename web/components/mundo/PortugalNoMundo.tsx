"use client";

/**
 * Portugal no mundo: o retrato (todos os indicadores, cada um numa faixa com todos os países) e, para o
 * indicador escolhido, o globo ou o mapa, o lugar de Portugal no mundo e em cada grupo de países e a
 * evolução desde 1990 ao lado de outros países (com cada série pedida a /dados/mundo só quando
 * o gráfico se aproxima do ecrã).
 */
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";

import { numero } from "@/lib/formato";
import type { IndicadorLeve } from "@/lib/mundoComum";
import { CPLP, TEMAS_MUNDO } from "@/lib/mundoComum";

import { ComoLer, Info } from "@/components/Info";
import { Bandeira } from "./Bandeira";
import { nome, ordenar, valorCurto, valorTxt } from "./comum";
import { MapaMundo } from "./MapaMundo";
import { useContagem, useFlip } from "./movimento";
import { Retrato } from "./Retrato";
import { TituloSeccao } from "@/components/TituloSeccao";

type Series = Record<string, Record<string, Record<string, number>>>;
const CORES_LINHAS = ["var(--mn-a)", "var(--mn-b)", "var(--mn-c)"];
const NIVEIS = 5;

/** Um limite com as casas que precisa (0,048; 4,8; 4 800). */
const limiteTxt = (c: number) => numero(c, c === 0 ? 0 : Math.min(3, Math.max(0, 1 - Math.floor(Math.log10(Math.abs(c))))));

/** Limites redondos (dois algarismos significativos). */
function redondo(v: number) {
  if (v === 0) return 0;
  const p = 10 ** (Math.floor(Math.log10(Math.abs(v))) - 1);
  return Math.round(v / p) * p;
}

/**
 * Um número que conta até ao valor: fica num componente à parte para só ele se redesenhar a cada
 * imagem da contagem (antes, a página inteira, com o globo e o retrato, redesenhava-se ~50 vezes).
 */
function Contador({ alvo, chave, texto }: { alvo: number; chave: string; texto: (v: number) => string }) {
  const v = useContagem(alvo, chave);
  return <>{texto(v)}</>;
}

/** O globo e o retrato só se redesenham quando mudam os seus dados (não quando o rato passa no gráfico). */
const MapaMundoFixo = memo(MapaMundo);
const RetratoFixo = memo(Retrato);

export function PortugalNoMundo({ indicadores, ue, rendimentoElevado }: { indicadores: IndicadorLeve[]; ue: string[]; rendimentoElevado: string[] }) {
  const [id, setId] = useState(indicadores[0]?.id ?? "");
  const [pais, setPais] = useState("");
  const [modo, setModo] = useState<"globo" | "mapa">("globo");
  const [grupo, setGrupo] = useState<"mundo" | "ue" | "cplp" | "rico">("mundo");
  const [tudo, setTudo] = useState(false);
  const [comparar, setComparar] = useState<string[]>(["BR", "ES", "EU"]);
  const [series, setSeries] = useState<Series | null>(null);
  const detalhe = useRef<HTMLElement>(null);
  const escada = useRef<HTMLOListElement>(null);
  const [cursor, setCursor] = useState<string | null>(null);
  const caixaGrafico = useRef<HTMLDivElement>(null);
  const [larguraGrafico, setLarguraGrafico] = useState(760);
  useEffect(() => {
    const el = caixaGrafico.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setLarguraGrafico(Math.max(300, Math.min(760, Math.round(el.clientWidth)))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("indicador");
    if (q && indicadores.some((i) => i.id === q)) setId(q);
  }, [indicadores]);
  // A série de cada indicador só se pede quando o gráfico "Ao longo dos anos" está perto de entrar no ecrã
  const [perto, setPerto] = useState(false);
  useEffect(() => {
    const el = caixaGrafico.current;
    if (!el) return;
    if (!("IntersectionObserver" in window)) { setPerto(true); return; }
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); setPerto(true); } }, { rootMargin: "900px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const temSerie = !!series?.[id];
  useEffect(() => {
    if (!perto || temSerie) return;
    let vivo = true;
    fetch(`/dados/mundo/${id}.json`).then((r) => (r.ok ? r.json() : null)).then((j: Series[string] | null) => { if (vivo && j) setSeries((s) => ({ ...s, [id]: j })); }).catch(() => {});
    return () => { vivo = false; };
  }, [perto, temSerie, id]);
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    if (id === indicadores[0]?.id) q.delete("indicador"); else q.set("indicador", id);
    const nova = `${window.location.pathname}${q.toString() ? `?${q}` : ""}`;
    if (nova !== `${window.location.pathname}${window.location.search}`) window.history.replaceState(null, "", nova);
  }, [id, indicadores]);

  const i = indicadores.find((x) => x.id === id) ?? indicadores[0];
  const escolher = useCallback((novo: string, p?: string) => {
    setId(novo);
    setTudo(false);
    if (p) setPais(p);
    const el = detalhe.current;
    if (el && el.getBoundingClientRect().top > window.innerHeight * 0.6) {
      el.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
    }
  }, []);
  const escolherPais = useCallback((p: string) => setPais(p === "PT" ? "" : p), []);

  const ordem = useMemo(() => ordenar(i, i.pontos), [i]);
  const pt = ordem.find((o) => o.pais === "PT");
  const melhorQue = pt ? ordem.filter((o) => (i.polaridade === "menos_melhor" ? o.valor > pt.valor : o.valor < pt.valor)).length : 0;

  // Cinco grupos de valores com o mesmo número de países, com limites redondos
  const { classe, limites } = useMemo(() => {
    const vs = i.pontos.map((p) => p[1]).sort((a, b) => a - b);
    const cortes = Array.from({ length: NIVEIS - 1 }, (_, k) => redondo(vs[Math.floor(((k + 1) * vs.length) / NIVEIS)]))
      .filter((c, k, xs) => k === 0 || c > xs[k - 1]);
    const m = new Map<string, number>();
    for (const [p, v] of i.pontos) m.set(p, cortes.filter((c) => v >= c).length);
    return { classe: m, limites: cortes };
  }, [i]);

  const dizer = useCallback((p: string) => {
    const o = ordem.find((x) => x.pais === p);
    return `${nome(p)}: ${o ? `${valorTxt(o.valor, i)}, ${o.lugar}.º de ${ordem.length}` : "sem valor"}`;
  }, [ordem, i]);

  // O lugar no grupo escolhido
  const membros = useMemo(() => ({
    mundo: null as Set<string> | null,
    ue: new Set(ue),
    cplp: new Set(CPLP),
    rico: new Set(rendimentoElevado),
  }), [ue, rendimentoElevado]);
  const noGrupo = useMemo(() => {
    const m = membros[grupo];
    return ordenar(i, m ? i.pontos.filter((p) => m.has(p[0])) : i.pontos);
  }, [i, grupo, membros]);
  const ptGrupo = noGrupo.find((o) => o.pais === "PT");
  const linhasEscada = useMemo((): { o?: (typeof noGrupo)[number]; salto?: number }[] => {
    if (tudo || noGrupo.length <= 15) return noGrupo.map((o) => ({ o }));
    const k = noGrupo.findIndex((o) => o.pais === "PT");
    const mostrar = new Set<number>([0, 1, 2, noGrupo.length - 3, noGrupo.length - 2, noGrupo.length - 1]);
    for (let d = -3; d <= 3; d++) if (k + d >= 0 && k + d < noGrupo.length) mostrar.add(k + d);
    const out: { o?: (typeof noGrupo)[number]; salto?: number }[] = [];
    let anterior = -1;
    [...mostrar].sort((a, b) => a - b).forEach((n) => {
      if (n - anterior > 1) out.push({ salto: n - anterior - 1 });
      out.push({ o: noGrupo[n] });
      anterior = n;
    });
    return out;
  }, [noGrupo, tudo]);
  const maxAbs = Math.max(...noGrupo.map((o) => Math.abs(o.valor)), 1e-9);
  const escolhido = pais ? ordem.find((o) => o.pais === pais) : null;
  useFlip(escada, `${i.id}-${grupo}-${tudo}`);
  const naBarra = (lugar: number) => `${(1 - (lugar - 0.5) / ordem.length) * 100}%`;
  const maiorDuelo = escolhido && pt ? Math.max(Math.abs(escolhido.valor), Math.abs(pt.valor), 1e-9) : 1;

  // O gráfico ao longo dos anos
  const opcoesComparar = useMemo(() => {
    const s = series?.[i.id];
    const ks = s ? Object.keys(s).filter((k) => k !== "PT") : [];
    return [...ks.filter((k) => k === "EU" || k === "1W"), ...ks.filter((k) => k !== "EU" && k !== "1W").sort((a, b) => nome(a).localeCompare(nome(b), "pt"))];
  }, [series, i]);
  const linhas = useMemo(() => {
    const s = series?.[i.id];
    if (!s) return null;
    const paises = ["PT", ...comparar.filter((c) => c !== "PT" && s[c])];
    const anos = [...new Set(paises.flatMap((p) => Object.keys(s[p] ?? {})))].sort();
    if (anos.length < 2) return null;
    const vs = paises.flatMap((p) => Object.values(s[p] ?? {}));
    let lo = Math.min(...vs), hi = Math.max(...vs);
    if (lo > 0 && lo < hi * 0.35) lo = 0;
    const bruto = (hi - lo) / 4 || 1;
    const pot = 10 ** Math.floor(Math.log10(bruto));
    const passo = [1, 2, 5, 10].map((m) => m * pot).find((x) => x >= bruto) ?? 10 * pot;
    lo = Math.floor(lo / passo) * passo;
    hi = Math.ceil(hi / passo) * passo;
    const w = larguraGrafico, h = w < 500 ? 240 : 300, e = 54, d = 16, topo = 16, base = h - 28;
    const x = (a: string) => e + ((w - e - d) * (Number(a) - Number(anos[0]))) / (Number(anos.at(-1)) - Number(anos[0]));
    const y = (v: number) => base - ((v - lo) / (hi - lo || 1)) * (base - topo);
    const caminhos = paises.map((p) => {
      const v = s[p] ?? {};
      const pts = anos.filter((a) => v[a] !== undefined);
      let dd = "";
      pts.forEach((a, k) => { dd += `${k && Number(a) - Number(pts[k - 1]) === 1 ? "L" : "M"}${x(a).toFixed(1)},${y(v[a]).toFixed(1)}`; });
      const fim = pts.at(-1);
      return { p, d: dd, fim: fim ? { x: x(fim), y: y(v[fim]) } : null };
    });
    const marcas: number[] = [];
    for (let m = lo; m <= hi + passo / 2; m += passo) marcas.push(Math.round(m / passo) * passo);
    return { w, h, e, d, anos, caminhos, marcas, y, x, ativos: paises.slice(1) };
  }, [series, i, comparar, larguraGrafico]);

  const GRUPOS = [
    { id: "mundo" as const, nome: "Mundo" },
    { id: "ue" as const, nome: "União Europeia" },
    { id: "cplp" as const, nome: "Língua portuguesa" },
    { id: "rico" as const, nome: "Rendimento elevado" },
  ];

  return (
    <div className="mn">
      <section className="mn-seccao" aria-labelledby="mn-retrato-titulo">
        <div className="mn-seccao-cabeca">
          <TituloSeccao id="mn-retrato-titulo" ler={<>Cada faixa é um indicador e cada ponto um país. Para a direita estão os melhores, e o ponto azul é Portugal. As marcas são a média da União Europeia e a do mundo. Toque numa faixa para a abrir.</>}>O retrato de Portugal</TituloSeccao>
          <p>Cada faixa é um indicador e cada ponto um país. Carregue numa faixa para a ver em pormenor.</p>
        </div>
        <RetratoFixo indicadores={indicadores} ativo={i.id} onEscolher={escolher} />
      </section>

      <section className="mn-detalhe" ref={detalhe} aria-labelledby="mn-detalhe-titulo">
        <div className="mn-detalhe-topo">
          <label className="mn-escolher">
            <span>Indicador</span>
            <select value={i.id} onChange={(e) => { setId(e.target.value); setTudo(false); }}>
              {TEMAS_MUNDO.map((t) => (
                <optgroup key={t.id} label={t.nome}>
                  {indicadores.filter((x) => x.tema === t.id).map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}
                </optgroup>
              ))}
            </select>
          </label>
          <div className="mn-modo" role="group" aria-label="Ver como">
            <button type="button" aria-pressed={modo === "globo"} onClick={() => setModo("globo")}>Globo</button>
            <button type="button" aria-pressed={modo === "mapa"} onClick={() => setModo("mapa")}>Mapa</button>
          </div>
        </div>

        <div className="mn-palco">
          <div className="mn-ficha">
            <TituloSeccao base="" id="mn-detalhe-titulo" ler={<>No globo, quanto mais escuro o país, maior o valor. A régua mostra o lugar de Portugal entre todos, e as linhas como mudou desde 1990. Arraste o globo para o rodar.</>}>{i.nome}</TituloSeccao>
            <p className="mn-descricao">{i.descricao}</p>
            {pt && (
              <p className="mn-pt">
                <span><Bandeira pais="PT" largura={22} />Portugal, {pt.ano}</span>
                <strong><Contador alvo={pt.valor} chave={i.id} texto={(v) => numero(v, i.casas)} /></strong>
                <small>{i.unidade}</small>
              </p>
            )}
            {pt && i.notaPt && (
              <p className="mn-nota-pt">
                O {i.notaPt.fonte} estima <a href={i.notaPt.href}>{i.notaPt.valor}</a> {i.notaPt.quando}.
                <Info sobre="a diferença para o INE">{i.notaPt.explicacao}</Info>
              </p>
            )}
            {pt && (
              <div className="mn-lugar" data-pol={i.polaridade}>
                <p className="mn-lugar-n"><b><Contador alvo={pt.lugar} chave={i.id} texto={(v) => `${Math.max(1, Math.round(v))}.º`} /></b> de {ordem.length} países</p>
                <div className="mn-lugar-barra" aria-hidden="true">
                  {escolhido && <span className="mn-lugar-marca mn-lugar-outro" style={{ left: naBarra(escolhido.lugar) }}><Bandeira pais={escolhido.pais} largura={20} redonda /></span>}
                  <span className="mn-lugar-marca" style={{ left: naBarra(pt.lugar) }}><Bandeira pais="PT" largura={26} redonda /></span>
                </div>
                <p className="mn-lugar-pontas" aria-hidden="true"><span>{i.polaridade === "neutra" ? "Mais baixo" : "Pior"}</span><span>{i.polaridade === "neutra" ? "Mais alto" : "Melhor"}</span></p>
                <p className="mn-lugar-txt">
                  {i.polaridade === "neutra"
                    ? `Há ${melhorQue} ${melhorQue === 1 ? "país" : "países"} com um valor mais baixo.`
                    : `Melhor do que ${melhorQue} dos ${ordem.length} países.`}
                </p>
              </div>
            )}
            <dl className="mn-refs">
              {i.ue && <div><dt><Bandeira pais="EU" largura={18} />União Europeia</dt><dd>{valorCurto(i.ue[0], i)}{i.ue[1] !== i.ano ? ` (${i.ue[1]})` : ""}</dd></div>}
              {i.mundo && <div><dt><Bandeira pais="1W" largura={18} />Mundo</dt><dd>{valorCurto(i.mundo[0], i)}{i.mundo[1] !== i.ano ? ` (${i.mundo[1]})` : ""}</dd></div>}
            </dl>
            {escolhido && pt ? (
              <div className="mn-escolhido" role="status" key={`${escolhido.pais}-${i.id}`}>
                <div className="mn-duelo-cabeca">
                  <Bandeira pais={escolhido.pais} largura={46} classe="mn-duelo-bandeira" />
                  <p><strong>{nome(escolhido.pais)}</strong><span>{escolhido.lugar}.º de {ordem.length}{escolhido.ano !== i.ano ? `, valor de ${escolhido.ano}` : ""}</span></p>
                  <button type="button" onClick={() => setPais("")}>Voltar a Portugal</button>
                </div>
                <div className="mn-duelo" aria-label={`${nome(escolhido.pais)}: ${valorTxt(escolhido.valor, i)}; Portugal: ${valorTxt(pt.valor, i)}`}>
                  {[escolhido, pt].map((o, k) => (
                    <div key={o.pais} className="mn-duelo-linha" data-pt={o.pais === "PT" || undefined}>
                      <span className="mn-duelo-nome"><Bandeira pais={o.pais} largura={16} />{nome(o.pais)}</span>
                      <span className="mn-duelo-pista"><i style={{ width: `${Math.max(1.5, (Math.abs(o.valor) / maiorDuelo) * 100)}%`, animationDelay: `${k * 90}ms` }} data-neg={o.valor < 0 || undefined} /></span>
                      <b>{valorCurto(o.valor, i)}</b>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <p className="mn-dica-mapa">{modo === "globo" ? "Arraste o globo para o rodar e carregue num país para ver o valor." : "Carregue num país para ver o valor."}</p>
            )}
          </div>

          <figure className="mn-mapa">
            <MapaMundoFixo classe={classe} pais={pais || "PT"} onPais={escolherPais} modo={modo} dizer={dizer} />
            <figcaption className="mn-legenda-mapa">
              {[0, ...limites].map((c, k) => (
                <span key={k}><i data-c={k} aria-hidden="true" />{k === 0 ? `Menos de ${limiteTxt(limites[0])}` : k === limites.length ? `${limiteTxt(c)} ou mais` : `${limiteTxt(c)} a ${limiteTxt(limites[k])}`}</span>
              ))}
              <span><i data-c="sem" aria-hidden="true" />Sem dados</span>
            </figcaption>
          </figure>
        </div>

        <div className="mn-duas">
          <section aria-labelledby="mn-escada-titulo" className="mn-escada-caixa">
            <h3 id="mn-escada-titulo" className="mn-sub">Onde fica Portugal</h3>
            <div className="mn-grupos" role="group" aria-label="Comparar com">
              {GRUPOS.map((g) => <button key={g.id} type="button" className="chip" aria-pressed={grupo === g.id} onClick={() => { setGrupo(g.id); setTudo(false); }}>{g.nome}</button>)}
            </div>
            {ptGrupo && <p className="mn-escada-resumo"><b>{ptGrupo.lugar}.º</b> de {noGrupo.length}{grupo === "rico" ? " países de rendimento elevado (Banco Mundial)" : grupo === "mundo" ? " países" : grupo === "ue" ? " países da União Europeia" : " países de língua portuguesa"}, {i.polaridade === "neutra" ? "do valor mais alto para o mais baixo" : "do melhor para o pior"}.</p>}
            <ol className="mn-escada" ref={escada}>
              {linhasEscada.map((l, k) => l.o ? (
                <li key={l.o.pais} data-flip={l.o.pais} data-pt={l.o.pais === "PT" || undefined} data-sel={l.o.pais === pais || undefined}>
                  <button type="button" onClick={() => setPais(l.o!.pais === "PT" ? "" : l.o!.pais)}>
                    <span className="mn-escada-n">{l.o.lugar}</span>
                    <span className="mn-escada-nome"><Bandeira pais={l.o.pais} largura={20} /><span>{nome(l.o.pais)}{l.o.ano !== i.ano && <small> {l.o.ano}</small>}</span></span>
                    <span className="mn-escada-pista" aria-hidden="true"><span style={{ width: `${(Math.abs(l.o.valor) / maxAbs) * 100}%` }} data-neg={l.o.valor < 0 || undefined} data-c={classe.get(l.o.pais)} /></span>
                    <span className="mn-escada-valor">{numero(l.o.valor, i.casas)}</span>
                  </button>
                </li>
              ) : (
                <li key={`s${k}`} data-flip={`s${k}-${l.salto}`} className="mn-escada-salto" aria-hidden="true"><span>{l.salto} {l.salto === 1 ? "país" : "países"}</span></li>
              ))}
            </ol>
            {noGrupo.length > 15 && (
              <button type="button" className="mn-ver-tudo" onClick={() => setTudo((t) => !t)}>{tudo ? "Mostrar menos" : `Ver os ${noGrupo.length} países`}</button>
            )}
          </section>

          <section aria-labelledby="mn-tempo-titulo">
            <h3 id="mn-tempo-titulo" className="mn-sub">Ao longo dos anos<ComoLer>A altura de cada linha é o valor de um país em cada ano. A azul está Portugal; pode juntar até três países.</ComoLer></h3>
            <label className="mn-escolher mn-escolher-pequeno">
              <span>Juntar ao gráfico</span>
              <select value="" onChange={(e) => { const p = e.target.value; if (p) setComparar((c) => (c.includes(p) ? c : c.length < 3 ? [...c, p] : [...c.slice(1), p])); }}>
                <option value="">Escolha um país</option>
                {opcoesComparar.filter((p) => !comparar.includes(p)).map((p) => <option key={p} value={p}>{nome(p)}</option>)}
              </select>
            </label>
            <div ref={caixaGrafico} className="mn-linhas-caixa">
            {linhas ? (
              <>
                <svg
                  className="mn-linhas"
                  viewBox={`0 0 ${linhas.w} ${linhas.h}`}
                  role="img"
                  aria-label={`${i.nome}: Portugal${linhas.ativos.length ? `, ${linhas.ativos.map(nome).join(", ")}` : ""}, ${linhas.anos[0]} a ${linhas.anos.at(-1)}`}
                  onPointerMove={(e) => {
                    const r = e.currentTarget.getBoundingClientRect();
                    const x = ((e.clientX - r.left) / r.width) * linhas.w;
                    let melhor = linhas.anos[0], d = Infinity;
                    for (const a of linhas.anos) { const dd = Math.abs(linhas.x(a) - x); if (dd < d) { d = dd; melhor = a; } }
                    setCursor(melhor);
                  }}
                  onPointerLeave={() => setCursor(null)}
                >
                  {linhas.marcas.map((m) => (
                    <g key={m}>
                      <line x1={linhas.e} x2={linhas.w - linhas.d} y1={linhas.y(m)} y2={linhas.y(m)} className="mn-grelha" />
                      <text x={linhas.e - 8} y={linhas.y(m) + 4} textAnchor="end" className="mn-eixo">{numero(m, Number.isInteger(m) ? 0 : Math.abs(m) < 1 ? 2 : 1)}</text>
                    </g>
                  ))}
                  {linhas.anos.filter((a, k) => k === 0 || k === linhas.anos.length - 1 || (Number(a) % (linhas.w < 500 ? 10 : 5) === 0 && Number(linhas.anos.at(-1)) - Number(a) >= 3 && Number(a) - Number(linhas.anos[0]) >= 3)).map((a) => (
                    <text key={a} x={linhas.x(a)} y={linhas.h - 6} textAnchor="middle" className="mn-eixo">{a}</text>
                  ))}
                  {cursor && <line x1={linhas.x(cursor)} x2={linhas.x(cursor)} y1={12} y2={linhas.h - 28} className="mn-cursor" />}
                  {[...linhas.caminhos].reverse().map((c) => {
                    const k = comparar.indexOf(c.p);
                    const v = series?.[i.id]?.[c.p]?.[cursor ?? ""];
                    return (
                      <g key={`${i.id}-${c.p}`} className={c.p === "PT" ? "mn-linha-pt" : "mn-linha"} style={{ "--mn-cor": c.p === "PT" ? "var(--azulejo)" : CORES_LINHAS[k] } as React.CSSProperties}>
                        <path d={c.d} pathLength={1} className="mn-desenhar" />
                        {c.fim && !cursor && <circle cx={c.fim.x} cy={c.fim.y} r={c.p === "PT" ? 5 : 3.5} className="mn-linha-fim" />}
                        {cursor && v !== undefined && <circle cx={linhas.x(cursor)} cy={linhas.y(v)} r={c.p === "PT" ? 5.5 : 4.5} className="mn-linha-ponto" />}
                      </g>
                    );
                  })}
                </svg>
                {cursor && (
                  <div className="mn-linhas-dica" style={{ left: `${(linhas.x(cursor) / linhas.w) * 100}%` }} data-lado={linhas.x(cursor) > linhas.w * 0.6 ? "esq" : undefined}>
                    <strong>{cursor}</strong>
                    {["PT", ...linhas.ativos]
                      .map((p) => ({ p, v: series?.[i.id]?.[p]?.[cursor] }))
                      .filter((x): x is { p: string; v: number } => x.v !== undefined)
                      .sort((a, b) => b.v - a.v)
                      .map(({ p, v }) => (
                        <span key={p} data-pt={p === "PT" || undefined}><Bandeira pais={p} largura={16} />{nome(p)}<b>{valorCurto(v, i)}</b></span>
                      ))}
                  </div>
                )}
              </>
            ) : <div className="mapa-a-carregar" aria-hidden="true" style={{ aspectRatio: "760 / 300" }} />}
            </div>
            <ul className="mn-legenda">
              <li style={{ "--mn-cor": "var(--azulejo)" } as React.CSSProperties}><i aria-hidden="true" /><Bandeira pais="PT" largura={18} />Portugal</li>
              {comparar.map((p, k) => (
                <li key={p} style={{ "--mn-cor": CORES_LINHAS[k] } as React.CSSProperties}>
                  <i aria-hidden="true" /><Bandeira pais={p} largura={18} />{nome(p)}
                  <button type="button" onClick={() => setComparar((c) => c.filter((x) => x !== p))} aria-label={`Tirar ${nome(p)} do gráfico`}>×</button>
                </li>
              ))}
            </ul>
          </section>
        </div>
        <p className="mn-fonte-indicador">Banco Mundial: <a href={i.url} rel="noopener">{i.nome}</a> ({i.id}). Os países com o último valor de um ano diferente do de Portugal têm o ano ao lado.</p>
      </section>
    </div>
  );
}
