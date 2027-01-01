"use client";

/**
 * O Natal contratado pelo Estado: um mapa às escuras onde cada concelho acende uma luz do tamanho do que contratou, e uma instalação
 * de luz do lugar escolhido, com um foco por contrato. A fachada, os dias e as listas seguem a mesma época. O país vem época a época num
 * ficheiro à parte e cada concelho no seu, pedidos só quando fazem falta.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { Ambito } from "@/components/contratos/Nivel";
import { Correr } from "@/components/graficos/Correr";
import { Info, Ler } from "@/components/Info";
import { MapaZoom } from "@/components/MapaZoom";
import { Rolo } from "@/components/Rolo";
import { TituloSeccao } from "@/components/TituloSeccao";
import { deLugar } from "@/lib/lugares";
import { euros, porExtenso } from "@/lib/euros";
import { urlBase } from "@/lib/lupaTipos";
import { geometria, type Geometria } from "@/lib/mapaTerritorio";
import { CATEGORIAS_NATAL, type ContratoNatal, type EpocaNatal, type LinhaNatal, type PaisNatal } from "@/lib/natalTipos";
import { ROTULOS_CONCELHOS } from "@/lib/rotulosConcelhos";

import { Cone } from "./Cone";
import { Dias } from "./Dias";
import { Fachada } from "./Fachada";
import { ListaEscolha } from "@/components/ListaEscolha";

const n0 = (v: number) => v.toLocaleString("pt-PT", { maximumFractionDigits: 0, useGrouping: "always" }), certo = (v: number) => (v < 100_000 ? `${n0(v)} €` : euros(v)), qs = (n: number) => `${n0(n)} ${n === 1 ? "contrato" : "contratos"}`;
const DIA = new Intl.DateTimeFormat("pt-PT", { timeZone: "UTC", day: "2-digit", month: "2-digit", year: "numeric" }), dia = (d: string) => DIA.format(new Date(`${d}T12:00:00Z`));
const quem = (e: ContratoNatal[6]) => (e === -1 ? "Pessoa singular" : e === -2 ? "Várias empresas" : e === -3 ? "Fornecedor de outro país" : e);
const curto = (t: string, n: number) => (t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t), LUGARES = new Map(ROTULOS_CONCELHOS.map((r) => [r[0], [r[2], r[3]] as const]));
/** Raio da lâmpada no mapa: a área é proporcional ao valor, com a mesma escala em todas as épocas. */
const raio = (v: number) => Math.min(17, Math.sqrt(v / 1_000_000) * 13);
const NADA: ContratoNatal[] = [];

export function Natal({ epocas, totais, inicial, desde, nomes, dias, comDia, ate }: { epocas: number[]; totais: [number, number][][]; inicial: EpocaNatal; desde: PaisNatal["desde"]; nomes: [string, string, string][]; dias: Record<string, [number, number]>; comDia: number; ate: string }) {
  const u = epocas.length - 1, [k, setK] = useState(u), [lugar, setLugar] = useState("PT"), [cat, setCat] = useState<number | null>(null), [eleito, setEleito] = useState<string | null>(null), [pais, setPais] = useState<PaisNatal["epocas"] | null>(null), [geo, setGeo] = useState<Geometria | null>(null), [fichas, setFichas] = useState<Record<string, ContratoNatal[]>>({}), [quantos, setQuantos] = useState(6);
  const nome = useMemo(() => new Map(nomes.map((x) => [x[0], x[1]])), [nomes]), slug = nomes.find((x) => x[0] === lugar)?.[2], ano = epocas[k], e = pais?.[ano] ?? (k === u ? inicial : null);
  useEffect(() => { let vivo = true; void geometria("concelho", null, false).then((g) => { if (vivo) setGeo(g); }); fetch("/dados/natal/pais.json").then((r) => r.json()).then((d: PaisNatal) => { if (vivo) setPais(d.epocas); }).catch(() => {}); return () => { vivo = false; }; }, []);
  useEffect(() => { if (lugar === "PT" || fichas[lugar]) return; let vivo = true; fetch(`/dados/natal/${lugar}.json`).then((r) => (r.ok ? r.json() : [])).then((d: ContratoNatal[]) => { if (vivo) setFichas((f) => ({ ...f, [lugar]: d })); }).catch(() => {}); return () => { vivo = false; }; }, [lugar, fichas]);
  // No telemóvel, o valor e a árvore ficam por baixo do mapa: depois de se tocar num concelho, a página desce o preciso para se verem
  const resultado = useRef<HTMLDivElement>(null), mostrar = useRef(false);
  useEffect(() => {
    if (!mostrar.current) return;
    mostrar.current = false;
    const falta = (resultado.current?.getBoundingClientRect().bottom ?? 0) + 150 - window.innerHeight;
    if (falta > 0 && matchMedia("(max-width: 860px)").matches) window.scrollBy({ top: falta, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, [lugar]);
  const escolher = useCallback((c: string) => { mostrar.current = true; setLugar((l) => (l === c ? "PT" : c)); setEleito(null); setQuantos(6); }, []), epoca = useCallback((i: number) => { setK(i); setEleito(null); setQuantos(6); }, []);

  const contratos = useMemo(() => (lugar === "PT" ? e?.maiores ?? NADA : (fichas[lugar] ?? NADA).filter((c) => c[2] === ano)), [lugar, e, fichas, ano]);
  const porCat = useMemo(() => (lugar === "PT" ? totais[k] : CATEGORIAS_NATAL.map((_, i) => contratos.reduce((s, c) => (c[3] === i ? [s[0] + 1, s[1] + c[4]] : s), [0, 0]) as [number, number])), [lugar, totais, k, contratos]);
  const espera = lugar !== "PT" && !fichas[lugar], [qt, vt] = espera ? e?.mapa[lugar] ?? [0, 0] : porCat.reduce((s, x) => [s[0] + x[0], s[1] + x[1]], [0, 0]), naArvore = useMemo(() => contratos.slice(0, 70), [contratos]), ficha = eleito ? contratos.find((c) => c[0] === eleito) : null;
  const lista = useMemo(() => (cat === null ? contratos : contratos.filter((c) => c[3] === cat)), [contratos, cat]), sitio = lugar === "PT" ? "Portugal" : nome.get(lugar) ?? "";
  const semSitio = useMemo(() => { const t = totais[k].reduce((s, x) => [s[0] + x[0], s[1] + x[1]], [0, 0]); return e ? Object.values(e.mapa).reduce((s, x) => [s[0] - x[0], s[1] - x[1]], t) : [0, 0]; }, [totais, k, e]);
  const dica = useCallback((c: ContratoNatal) => `${certo(c[4])}\n${curto(c[7] || CATEGORIAS_NATAL[c[3]].nome, 90)}\n${c[5]}\n${quem(c[6])}`, []);

  return (
    <>
      <section className="parlamento-seccao nat-aceso" aria-labelledby="nat-mapa">
        <TituloSeccao id="nat-mapa">
          Contratos de Natal de {ano}, por concelho
          <Info sobre="o mapa e as luzes"><Ler>No mapa, cada luz é um concelho: quanto maior, maior o valor. Na árvore, cada luz é um contrato e a cor indica o tipo de despesa. Mova a barra para ver outros anos.</Ler>No mapa, a área de cada luz é proporcional ao valor dos contratos de Natal executados no concelho, com a mesma escala em todas as épocas. No cone, cada foco é um contrato: a cor indica o tipo de despesa e a área é proporcional ao valor. Na vista do país mostram‑se os 70 maiores de cada época. O concelho é o do local de execução que a entidade registou ou, quando uma câmara não o registou, o dessa câmara. Os outros contratos sem concelho, ou com vários, só contam no país. Valores sem IVA.</Info>
        </TituloSeccao>
        <Ambito nivel={lugar === "PT" ? "pais" : "concelho"}>{lugar === "PT" ? "Todo o país, todas as entidades públicas" : `Só o concelho ${deLugar(sitio)}, todas as entidades públicas`}</Ambito>
        <div className="nat-noite">
          <label className="nat-onde" data-sem-imagem><span>Onde</span><ListaEscolha rotulo="Onde" valor={lugar} onEscolher={(v) => { setLugar(v); setEleito(null); setQuantos(6); }} opcoes={[{ valor: "PT", rotulo: "Todo o país" }, ...nomes.map(([valor, rotulo]) => ({ valor, rotulo }))]} /></label>
          <div className="nat-numeros" aria-live="polite" ref={resultado}>
            <h3>{sitio}</h3>
            <p className="nat-valor"><b><Rolo texto={certo(vt)} sempre /></b><span>em {qs(qt)} para o Natal de {ano}{k === u ? `, publicados até ${dia(ate)}` : ""}</span></p>
          </div>
          <div className="nat-epocas"><Correr anos={epocas} k={k} setK={epoca} ms={1100} rotulo="Natal de" /></div>
          <div className="nat-mapa">
            {geo ? (
              <MapaZoom vista={geo.vista} max={9} role="group" aria-label={`O valor dos contratos do Natal de ${ano} em cada concelho`}>
                <defs><radialGradient id="nat-luz"><stop offset="0" stopColor="#fff0c8" stopOpacity={0.9} /><stop offset="0.3" stopColor="#ffd98a" stopOpacity={0.5} /><stop offset="0.6" stopColor="#ffc46b" stopOpacity={0.13} /><stop offset="1" stopColor="#ffb14f" stopOpacity={0} /></radialGradient></defs>
                {geo.caixas.map((c) => <rect key={c.codigo} className="mapa-caixa" x={c.caixa[0]} y={c.caixa[1]} width={c.caixa[2]} height={c.caixa[3]} rx={6} aria-hidden="true" />)}
                {geo.formas.map((f) => { const x = e?.mapa[f.codigo]; return <path key={f.codigo} d={f.d} fillRule="evenodd" className={`nat-terra${f.codigo === lugar ? " eleita" : ""}`} data-dica={`${f.nome}\n${x ? `${certo(x[1])}\n${qs(x[0])}` : "Sem contratos de Natal nesta época"}`} onClick={() => escolher(f.codigo)} />; })}
                <g className="nat-lampadas">
                  {geo.formas.map((f, i) => { const p = LUGARES.get(f.codigo), v = e?.mapa[f.codigo]?.[1] ?? 0; return p && <g key={f.codigo} style={{ transform: `translate(${p[0]}px, ${p[1]}px) scale(${v ? Math.max(raio(v), 0.7) : 0})` }}><circle r={2.2} fill="url(#nat-luz)" className="nat-halo" style={{ animationDelay: `${(i % 11) * 0.37}s` }} /><circle r={0.5} className="nat-lampada" /></g>; })}
                </g>
              </MapaZoom>
            ) : <div className="nat-espera" />}
            {semSitio[0] > 0 && <p className="nat-semsitio">Fora do mapa, sem concelho no registo: {porExtenso(certo(semSitio[1]))}, em {qs(semSitio[0])}.</p>}
          </div>
          <div className="nat-centro">
            <Cone espera={espera || !e} contratos={naArvore} cat={cat} eleito={eleito} aoEscolher={(id) => setEleito((x) => (x === id ? null : id))} dica={dica} rotulo={`Os contratos de Natal em luzes: ${sitio}, ${ano}`} />
            <p className="nat-ficha" data-vazia={ficha ? undefined : ""}>
              {ficha ? <><Luz c={ficha[3]} /><span><a href={urlBase(ficha[0])} rel="noopener">{ficha[7] || "Contrato com uma pessoa singular"}</a><small>{ficha[5]} contratou {quem(ficha[6])}, {dia(ficha[1])}</small></span><b>{certo(ficha[4])}</b></>
                : <span>{contratos.length ? <>Cada luz é um contrato{lugar === "PT" ? " dos 70 maiores" : contratos.length > 70 ? " dos 70 maiores do concelho" : ""}. O maior: {porExtenso(certo(contratos[0][4]))}.</> : espera ? "" : "Escolha outra época ou outro concelho."}</span>}
            </p>
          </div>
          <ul className="nat-tipos">
            {CATEGORIAS_NATAL.map((c, i) => <li key={c.id}><button type="button" aria-pressed={cat === i} className={cat !== null && cat !== i ? "fora" : undefined} onClick={() => { setCat(cat === i ? null : i); setEleito(null); setQuantos(6); }} data-dica={`${c.nome}\n${certo(porCat[i][1])}, em ${qs(porCat[i][0])}\n${vt ? ((porCat[i][1] / vt) * 100).toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: 1 }) : 0} % do valor`}><Luz c={i} /><span>{c.nome}</span><b>{certo(porCat[i][1])}</b><i style={{ "--p": vt ? porCat[i][1] / vt : 0, background: c.cor } as React.CSSProperties} /></button></li>)}
          </ul>
        </div>
        {lista.length > 0 && (
          <div className="nat-lista" data-sem-imagem>
            <h3>{cat === null ? "Maiores contratos" : CATEGORIAS_NATAL[cat].nome}<span>{sitio}, Natal de {ano}</span></h3>
            <ol>{lista.slice(0, quantos).map((c) => <li key={c[0]} className={c[0] === eleito ? "eleito" : undefined}><Luz c={c[3]} /><div><a href={urlBase(c[0])} rel="noopener">{c[7] || `${CATEGORIAS_NATAL[c[3]].nome}: contrato com uma pessoa singular`}</a><p>{c[5]}<svg viewBox="0 0 16 10" width="16" height="10" role="img" aria-label="contratou"><path d="M0 5h13M9.5 1.5 13 5l-3.5 3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>{quem(c[6])}</p></div><b>{certo(c[4])}</b></li>)}</ol>
            {lista.length > quantos && <button type="button" onClick={() => setQuantos(quantos + 16)}>Mostrar mais {n0(Math.min(16, lista.length - quantos))}</button>}
            {slug && <p className="nat-camara"><a href={`/concelhos/${slug}#contratos-da-camara`}>Contratos da Câmara Municipal {deLugar(sitio)}, um a um</a></p>}
          </div>
        )}
      </section>

      <Fachada epocas={epocas} totais={totais} k={k} setK={epoca} cat={cat} setCat={setCat} />
      <Dias dias={dias} comDia={comDia} />
      <Listas ano={ano} e={e ?? inicial} desde={desde} />
    </>
  );
}

/** O ponto de luz de cada tipo de despesa. */
const Luz = ({ c }: { c: number }) => <i className="nat-luz" style={{ "--c": CATEGORIAS_NATAL[c].cor } as React.CSSProperties} aria-hidden="true" />;

function Listas({ ano, e, desde }: { ano: number; e: EpocaNatal; desde: PaisNatal["desde"] }) {
  const [tudo, setTudo] = useState(false), d = tudo ? desde : e;
  const coluna = (titulo: string, l: LinhaNatal[], empresas: boolean) => {
    const max = l[0]?.[1] ?? 1;
    return (
      <div>
        <h3>{titulo}</h3>
        <ol className={empresas ? "empresas" : undefined}>{l.slice(0, 10).map(([n, v, q, z], i) => <li key={n} data-dica={`${n}\n${certo(v)}\n${qs(q)}${z ? ` com ${n0(z)} ${z === 1 ? "entidade" : "entidades"}` : ""}`}><span className="nat-nome">{n}</span><b>{certo(v)}</b><i><em style={{ width: `${(v / max) * 100}%`, transitionDelay: `${i * 30}ms` }} /></i><small>{qs(q)}{z ? `, ${n0(z)} ${z === 1 ? "entidade" : "entidades"}` : ""}</small></li>)}</ol>
      </div>
    );
  };
  return (
    <section className="parlamento-seccao" aria-labelledby="nat-quem">
      <TituloSeccao id="nat-quem">
        Principais entidades e empresas, {tudo ? "desde 2012" : `em ${ano}`}
        <Info sobre="as listas"><Ler>À esquerda estão as entidades com mais despesa e à direita as empresas com mais valor contratado. O comprimento da barra é proporcional ao valor.</Ler>Soma do valor contratual de cada entidade e de cada empresa, sem IVA. Um contrato para vários anos conta inteiro no primeiro. Os contratos com pessoas singulares, com fornecedores de outros países e com várias empresas ao mesmo tempo não entram na lista das empresas.</Info>
      </TituloSeccao>
      <Ambito nivel="pais" />
      <div className="nat-escolha" role="group" aria-label="Período" data-sem-imagem><button type="button" aria-pressed={!tudo} onClick={() => setTudo(false)}>Natal de {ano}</button><button type="button" aria-pressed={tudo} onClick={() => setTudo(true)}>Desde 2012</button></div>
      <div className="nat-listas">{coluna("Entidades com mais despesa", d.entidades, false)}{coluna("Empresas com mais valor contratado", d.empresas, true)}</div>
      <p className="parlamento-nota">Fonte: IMPIC, Portal BASE.</p>
    </section>
  );
}
