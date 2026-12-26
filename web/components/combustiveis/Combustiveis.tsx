"use client";

/**
 * Os combustíveis posto a posto: um mapa com o preço de cada posto (para o combustível escolhido),
 * os mais baratos perto de quem está a ver (a localização só se usa no navegador) ou num concelho,
 * e os mais baratos do país. Os preços e as datas são os da DGEG, sem contas.
 */
import { useEffect, useMemo, useState } from "react";

import { EscolherPais, type OpcaoPais } from "@/components/EscolherPais";
import { MapaZoom } from "@/components/MapaZoom";
import "@/components/graficos/graficos.css";
import type { Posto } from "@/lib/combustiveis";
import { numero } from "@/lib/formato";
import { caixaDe, caixaEm, LUGARES_PONTOS } from "@/lib/lugaresMapa";
import { MAPA_TEMPO, ponto } from "@/lib/mapaTempo";
import { CampoEscolha, PainelFiltros } from "@/components/filtros/Filtros";
import { TituloSeccao } from "@/components/TituloSeccao";

import { FitasPostos } from "./FitasPostos";

export interface ConcelhoComb { codigo: string; nome: string; slug: string; distrito: string }

const CAIXA = { placeholder: "Escreva ou escolha um concelho", abrir: "Abrir a lista de concelhos", fechar: "Fechar a lista de concelhos", vazio: "Nenhum concelho com esse nome." };
const MESES = ["jan.", "fev.", "mar.", "abr.", "maio", "jun.", "jul.", "ago.", "set.", "out.", "nov.", "dez."];
const RAIO_KM = 15;
const KM_POR_UNIDADE = 0.96; // no desenho do continente (lib/mapaTempo.ts)

/** "2026-12-12 09:05" → "12 dez., 09:05" */
export function quando(t: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?: (\d{2}:\d{2}))?/.exec(t);
  if (!m) return t;
  return `${Number(m[3])} ${MESES[Number(m[2]) - 1]}${m[4] ? `, ${m[4]}` : ""}`;
}
const euros = (v: number) => `${numero(v, 3)} €`;
function km(a: [number, number], b: [number, number]) {
  const r = Math.PI / 180;
  const dlat = (b[0] - a[0]) * r, dlon = (b[1] - a[1]) * r;
  const h = Math.sin(dlat / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dlon / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

/* Os algarismos do mostrador, em sete segmentos (a b c d e f g), como nos totens dos postos. */
const SEG: Record<string, string> = { "0": "abcdef", "1": "bc", "2": "abged", "3": "abgcd", "4": "fgbc", "5": "afgcd", "6": "afgedc", "7": "abc", "8": "abcdefg", "9": "abcdfg", "-": "g" };
const hz = (y: number) => `1.6,${y} 2.6,${y - 1} 7.4,${y - 1} 8.4,${y} 7.4,${y + 1} 2.6,${y + 1}`;
const vt = (x: number, y1: number, y2: number) => `${x},${y1} ${x + 1},${y1 + 1} ${x + 1},${y2 - 1} ${x},${y2} ${x - 1},${y2 - 1} ${x - 1},${y1 + 1}`;
const FORMAS: Record<string, string> = { a: hz(1), g: hz(9), d: hz(17), f: vt(1, 1.6, 8.4), b: vt(9, 1.6, 8.4), e: vt(1, 9.6, 16.4), c: vt(9, 9.6, 16.4) };
export function Segmentos({ texto, rotulo }: { texto: string; rotulo: string }) {
  let x = 1;
  const partes: React.ReactNode[] = [];
  for (const [k, ch] of [...texto].entries()) {
    if (ch === "," || ch === ".") { partes.push(<circle key={k} cx={x + 0.6} cy={17} r={1.15} className="ligado" />); x += 3.4; continue; }
    const acesos = SEG[ch] ?? "";
    partes.push(
      <g key={k} transform={`translate(${x} 0) skewX(-7) translate(2 0)`}>
        {Object.entries(FORMAS).map(([seg, pts]) => <polygon key={seg} points={pts} className={acesos.includes(seg) ? "ligado" : "apagado"} />)}
      </g>,
    );
    x += 11.6;
  }
  return <svg className="cb-segmentos" viewBox={`0 0 ${x + 1} 18`} role="img" aria-label={rotulo}>{partes}</svg>;
}

/** Quantos postos a cada cêntimo de preço; os extremos (1 % de cada lado) juntam-se na primeira e na última barra. */
function Histograma({ precos, realce, classe, ambito }: { precos: number[]; realce: number[]; classe: (v: number) => number; ambito: { curto: string; grupo: string } }) {
  const [sobre, setSobre] = useState<number | null>(null);
  const caixas = useMemo(() => {
    if (precos.length < 2) return null;
    const v = [...precos].sort((a, b) => a - b);
    const lo = Math.floor(v[Math.floor(0.01 * (v.length - 1))] * 100);
    const hi = Math.floor(v[Math.ceil(0.99 * (v.length - 1))] * 100);
    const n = hi - lo + 1;
    const conta = new Array(n).fill(0), contaR = new Array(n).fill(0);
    const idx = (p: number) => Math.min(n - 1, Math.max(0, Math.floor(p * 100 + 1e-6) - lo));
    for (const p of precos) conta[idx(p)]++;
    for (const p of realce) contaR[idx(p)]++;
    return { lo, n, conta, contaR, max: Math.max(...conta), maxR: Math.max(1, ...contaR), primeiro: v[0], ultimo: v[v.length - 1] };
  }, [precos, realce]);
  if (!caixas) return null;
  const { lo, n, conta, contaR, max, maxR } = caixas;
  const c = (i: number) => (lo + i) / 100;
  const legenda = (i: number) => {
    const base = i === 0 && caixas.primeiro < c(0) ? `a ${numero(c(1) - 0.001, 3)} € ou menos` : i === n - 1 && caixas.ultimo >= c(n) ? `a ${numero(c(i), 3)} € ou mais` : `entre ${numero(c(i), 3)} e ${numero(c(i) + 0.009, 3)} €`;
    return `${numero(conta[i], 0)} ${conta[i] === 1 ? "posto" : "postos"} ${base}${realce.length ? `; ${contaR[i]} ${ambito.curto}` : ""}`;
  };
  return (
    <figure className="cb-hist">
      <figcaption className="cb-hist-cabeca">
        <strong>Número de postos por preço</strong>
        <span aria-live="polite">{sobre !== null ? legenda(sobre) : realce.length ? `As barras escuras são os ${numero(realce.length, 0)} postos ${ambito.grupo}; as de cor, todos os do continente.` : "Cada barra corresponde a um cêntimo. Passe o rato ou toque numa barra."}</span>
      </figcaption>
      <div className="cb-hist-barras" data-realce={realce.length > 0 || undefined} onPointerLeave={() => setSobre(null)}>
        {conta.map((k, i) => (
          <div key={i} className="cb-hist-coluna" data-ativa={sobre === i || undefined} onPointerEnter={() => setSobre(i)} onClick={() => setSobre(i)} title={legenda(i)}>
            <span className="cb-hist-barra" data-c={classe(c(i) + 0.005)} style={{ height: `${(k / max) * 100}%` }} />
            {contaR[i] > 0 && <span className="cb-hist-realce" style={{ height: `${(contaR[i] / maxR) * 92}%` }} />}
          </div>
        ))}
      </div>
      <div className="cb-hist-eixo" aria-hidden="true">
        {conta.map((_, i) => (lo + i) % 5 === 0 ? <span key={i} style={{ left: `${((i + 0.5) / n) * 100}%` }}>{numero(c(i), 2)}</span> : null)}
      </div>
      <p className="cb-hist-pe">Do mais barato, a {numero(caixas.primeiro, 3)}&nbsp;€, ao mais caro, a {numero(caixas.ultimo, 3)}&nbsp;€ por litro.</p>
    </figure>
  );
}

function Lista({ postos, comb, distancia, nomeComb }: { postos: (Posto & { d?: number })[]; comb: string; distancia?: boolean; nomeComb: string }) {
  if (!postos.length) return <p className="cb-vazio">Nenhum posto com {nomeComb.toLowerCase()} aqui.</p>;
  return (
    <ol className="cb-lista">
      {postos.map((p, k) => (
        <li key={p.id}>
          <span className="cb-lugar">{k + 1}</span>
          <div className="cb-posto">
            <strong>{p.n}</strong>
            <span>{[p.m, p.mor, p.loc].filter(Boolean).join(", ")}</span>
            <span className="cb-quando">
              <span>Atualizado a {quando(p.p[comb][1])}</span>
              {distancia && p.d !== undefined && <span>{numero(p.d, 1)} km</span>}
              <a href={`https://www.openstreetmap.org/?mlat=${p.lat}&mlon=${p.lon}#map=17/${p.lat}/${p.lon}`} rel="noopener">Ver no mapa</a>
            </span>
          </div>
          <span className="cb-preco">{numero(p.p[comb][0], 3)}<small> €/l</small></span>
        </li>
      ))}
    </ol>
  );
}

export function Combustiveis({ nomes, ordem, concelhos, resumo }: { nomes: Record<string, string>; ordem: string[]; concelhos: ConcelhoComb[]; resumo: Record<string, { n: number; min: number }> }) {
  const [comb, setComb] = useState(ordem[0]);
  const [postos, setPostos] = useState<Posto[] | null>(null);
  const [erro, setErro] = useState(false);
  const [onde, setOnde] = useState<[number, number] | null>(null);
  const [aLocalizar, setALocalizar] = useState(false);
  const [semLocal, setSemLocal] = useState("");
  const [slug, setSlug] = useState("");
  const [sobre, setSobre] = useState<number | null>(null);
  const [marca, setMarca] = useState("");
  const [quantos, setQuantos] = useState(10);

  useEffect(() => {
    fetch("/dados/combustiveis.json").then((r) => (r.ok ? r.json() : Promise.reject())).then((j: { postos: Posto[] }) => setPostos(j.postos)).catch(() => setErro(true));
    const q = new URLSearchParams(window.location.search);
    const c = q.get("combustivel");
    if (c && ordem.includes(c)) setComb(c);
    const s = q.get("concelho");
    if (s && concelhos.some((x) => x.slug === s)) setSlug(s);
  }, [ordem, concelhos]);
  useEffect(() => {
    const q = new URLSearchParams();
    if (comb !== ordem[0]) q.set("combustivel", comb);
    if (slug) q.set("concelho", slug);
    const nova = `${window.location.pathname}${q.toString() ? `?${q}` : ""}`;
    if (nova !== `${window.location.pathname}${window.location.search}`) window.history.replaceState(null, "", nova);
  }, [comb, slug, ordem]);

  const todosComEste = useMemo(() => (postos ?? []).filter((p) => p.p[comb]), [postos, comb]);
  const comEste = useMemo(() => (marca ? todosComEste.filter((p) => p.m === marca) : todosComEste), [todosComEste, marca]);
  // As marcas com postos do combustível escolhido, com o número de postos
  const marcas = useMemo(() => {
    const m = new Map<string, number>();
    for (const p of postos ?? []) if (p.p[comb] && p.m) m.set(p.m, (m.get(p.m) ?? 0) + 1);
    return [...m].sort((a, b) => a[0].localeCompare(b[0], "pt"));
  }, [postos, comb]);
  // Cinco grupos com o mesmo número de postos, do mais barato ao mais caro (só para as cores)
  const cortes = useMemo(() => {
    const v = todosComEste.map((p) => p.p[comb][0]).sort((a, b) => a - b);
    return [0.2, 0.4, 0.6, 0.8].map((q) => v[Math.floor(q * (v.length - 1))] ?? 0);
  }, [todosComEste, comb]);
  const classe = (v: number) => cortes.filter((c) => v > c).length;
  const pontos = useMemo(() => comEste.map((p) => { const [x, y] = ponto("11", p.lat, p.lon); return { p, x, y }; }), [comEste]);

  const concelho = concelhos.find((c) => c.slug === slug);
  const lista = useMemo(() => {
    if (onde) {
      return comEste.map((p) => ({ ...p, d: km(onde, [p.lat, p.lon]) })).filter((p) => p.d <= RAIO_KM)
        .sort((a, b) => a.p[comb][0] - b.p[comb][0] || a.d - b.d).slice(0, 25);
    }
    if (concelho) return comEste.filter((p) => p.c === concelho.codigo).sort((a, b) => a.p[comb][0] - b.p[comb][0]);
    return [...comEste].sort((a, b) => a.p[comb][0] - b.p[comb][0]).slice(0, quantos);
  }, [onde, concelho, comEste, comb, quantos]);

  // O que está no âmbito (perto de mim, um concelho ou o país): o mais barato e quantos postos, por combustível
  const noAmbito = useMemo(() => {
    if (!postos) return null;
    const dentro = onde ? postos.filter((p) => km(onde, [p.lat, p.lon]) <= RAIO_KM) : concelho ? postos.filter((p) => p.c === concelho.codigo) : postos;
    const daMarca = marca ? dentro.filter((p) => p.m === marca) : dentro;
    return Object.fromEntries(ordem.map((k) => {
      const v = daMarca.filter((p) => p.p[k]).map((p) => p.p[k][0]);
      return [k, { n: v.length, min: v.length ? Math.min(...v) : null }];
    })) as Record<string, { n: number; min: number | null }>;
  }, [postos, onde, concelho, ordem, marca]);
  // Sem preposições antes do nome do concelho ("no Porto", "em Lisboa", "na Amadora"): o nome fica à parte
  const ambito = onde
    ? { totem: `O mais barato até ${RAIO_KM} km de si`, curto: `até ${RAIO_KM} km de si`, grupo: `${marca ? `da marca ${marca} ` : ""}até ${RAIO_KM} km de si` }
    : concelho
      ? { totem: `${concelho.nome}: o mais barato`, curto: "no concelho escolhido", grupo: `${marca ? `da marca ${marca} ` : ""}do concelho escolhido (${concelho.nome})` }
      : { totem: marca ? `${marca}: o mais barato` : "O mais barato do continente", curto: marca ? `da marca ${marca}` : "", grupo: marca ? `da marca ${marca}` : "" };
  const precosRealce = useMemo(() => (onde || concelho ? (onde ? comEste.filter((p) => km(onde, [p.lat, p.lon]) <= RAIO_KM) : comEste.filter((p) => p.c === concelho!.codigo)).map((p) => p.p[comb][0]) : marca ? comEste.map((p) => p.p[comb][0]) : []), [onde, concelho, comEste, comb, marca]);

  const localizar = () => {
    if (!navigator.geolocation) { setSemLocal("Este navegador não permite obter a localização."); return; }
    setALocalizar(true);
    setSemLocal("");
    navigator.geolocation.getCurrentPosition(
      (pos) => { setOnde([pos.coords.latitude, pos.coords.longitude]); setSlug(""); setALocalizar(false); },
      () => { setSemLocal("Não foi possível obter a localização. Escolha um concelho."); setALocalizar(false); },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 },
    );
  };
  const opcoes: OpcaoPais[] = useMemo(() => concelhos.map((c) => ({ valor: c.slug, rotulo: c.nome, grupo: c.distrito })), [concelhos]);
  const ativo = sobre !== null ? comEste.find((p) => p.id === sobre) : null;
  const ondeXY = onde ? ponto("11", onde[0], onde[1]) : null;
  const realcados = new Set(onde || concelho ? lista.map((p) => p.id) : []);
  // O mapa aproxima-se da zona escolhida: à volta de quem vê ou os postos do concelho
  const foco = useMemo(() => {
    if (ondeXY) return caixaEm(ondeXY[0], ondeXY[1], RAIO_KM / KM_POR_UNIDADE);
    if (concelho) return caixaDe(pontos.filter(({ p }) => p.c === concelho.codigo).map(({ x, y }) => [x, y]));
    return null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ondeXY?.[0], ondeXY?.[1], concelho, pontos]);

  return (
    <div className="cb">
      <div className="cb-topo">
        <div className="cb-totem" role="radiogroup" aria-label="Combustível">
          <p className="cb-totem-cabeca"><span>{ambito.totem}</span><span>€/l</span></p>
          {ordem.filter((k) => nomes[k]).map((k) => {
            const r = noAmbito ? noAmbito[k] : resumo[k];
            const txt = r?.min != null ? numero(r.min, 3) : "-,---";
            return (
              <button key={k} type="button" role="radio" aria-checked={k === comb} className="cb-totem-linha" onClick={() => setComb(k)}>
                <span className="cb-totem-nome">{nomes[k]}<small>{r?.n ? `${numero(r.n, 0)} ${r.n === 1 ? "posto" : "postos"}` : "Nenhum posto"}</small></span>
                <Segmentos texto={txt} rotulo={r?.min != null ? `${txt} euros por litro` : "Sem preço"} />
              </button>
            );
          })}
        </div>
        {postos && <Histograma precos={todosComEste.map((p) => p.p[comb][0])} realce={precosRealce} classe={classe} ambito={ambito} />}
      </div>

      <div className="cb-corpo">
        <figure className="cb-mapa">
          <MapaZoom vista={[292, 12, 340, 616]} max={20} maxFoco={10} foco={foco} lugares={LUGARES_PONTOS} role="img" aria-label={`Preço de ${nomes[comb]} em ${comEste.length} postos de Portugal continental`}>
            <path className="cb-terra" d={MAPA_TEMPO.continente.d} />
            <g>
              {pontos.map(({ p, x, y }) => (
                <circle key={p.id} cx={x} cy={y} r={realcados.has(p.id) ? 2.6 : 1.5} data-c={classe(p.p[comb][0])} data-realce={realcados.has(p.id) || undefined}
                  onPointerEnter={() => setSobre(p.id)} onPointerLeave={() => setSobre(null)} onClick={() => setSobre(p.id)} />
              ))}
            </g>
            {ondeXY && <circle cx={ondeXY[0]} cy={ondeXY[1]} r={4.5} className="cb-eu" />}
          </MapaZoom>
          <figcaption>
            <span className="cb-dica" aria-live="polite">
              {ativo ? <><strong>{ativo.n}</strong> {euros(ativo.p[comb][0])} por litro, {ativo.mun} ({quando(ativo.p[comb][1])})</> : postos ? `${numero(comEste.length, 0)} postos com ${nomes[comb].toLowerCase()}. Passe o rato num ponto.` : erro ? "Não foi possível carregar os preços." : "A carregar os preços…"}
            </span>
            {cortes[0] > 0 && (
              <span className="cb-legenda">
                <i data-c="0" />Mais barato<span className="cb-legenda-escala"><i data-c="1" /><i data-c="2" /><i data-c="3" /></span><i data-c="4" />Mais caro
              </span>
            )}
          </figcaption>
        </figure>

        <div className="cb-painel">
          <div className="cb-onde">
            <button type="button" className="cb-localizar" onClick={localizar} disabled={aLocalizar}>
              <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><circle cx="12" cy="12" r="3.2" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3" /><circle cx="12" cy="12" r="7.5" /></svg>
              {aLocalizar ? "A localizar…" : "Os mais baratos perto de mim"}
            </button>
            <span className="cb-ou">ou</span>
            <EscolherPais opcoes={opcoes} valor={slug} onEscolher={(v) => { setSlug(v); setOnde(null); }} rotulo="Concelho" textos={CAIXA} classe="escolher-coluna" />
            {semLocal && <p className="cb-aviso">{semLocal}</p>}
          </div>
          <PainelFiltros rotulo="Filtrar os postos" escolhidos={marca ? [{ chave: "marca", texto: marca, tirar: () => setMarca("") }] : []}>
            <CampoEscolha rotulo="Marca" valor={marca} opcoes={[{ valor: "", rotulo: "Todas" }, ...marcas.map(([m, q]) => ({ valor: m, rotulo: m, quantos: q }))]} aoMudar={(m) => { setMarca(m); setQuantos(10); }} />
          </PainelFiltros>
          <TituloSeccao base="titulo-seccao cb-titulo">
            {onde ? `Até ${RAIO_KM} km de si, do mais barato ao mais caro` : concelho ? `${concelho.nome}, do mais barato ao mais caro` : `Os ${quantos} postos mais baratos ${marca ? `da marca ${marca}` : "do país"}`}
            {(onde || concelho) && <button type="button" className="cb-limpar" onClick={() => { setOnde(null); setSlug(""); }}>Ver o país</button>}
          </TituloSeccao>
          {postos ? <Lista postos={lista} comb={comb} distancia={!!onde} nomeComb={nomes[comb]} /> : <p className="cb-vazio">{erro ? "Não foi possível carregar os preços." : "A carregar os preços…"}</p>}
          {postos && !onde && !concelho && comEste.length > quantos && <button type="button" className="cb-limpar" onClick={() => setQuantos(quantos + 20)} data-sem-imagem="">Ver mais 20 postos</button>}
        </div>
      </div>
      {postos && (
        <section className="cb-postos" aria-labelledby="cb-postos">
          <TituloSeccao id="cb-postos" base="titulo-seccao cb-titulo" ler={<>Cada ponto é um posto e cada linha um distrito. Quanto mais à esquerda, mais baixo o preço. O traço preto é a mediana: metade dos postos do distrito tem um preço mais baixo e metade um preço mais alto.</>}>Todos os postos, do mais barato ao mais caro</TituloSeccao>
          <FitasPostos postos={todosComEste} comb={comb} nomeComb={nomes[comb]} classe={classe} />
          <p className="cb-nota-fitas" data-sem-imagem="">O combustível é o escolhido no topo da página. Os preços dos 0,5 % de postos em cada extremo aparecem junto à margem.</p>
        </section>
      )}
    </div>
  );
}
