"use client";

/**
 * Lojas do Cidadão e Espaços Cidadão: o mapa com todos os balcões, a lista de cada concelho e os mais perto
 * de quem consulta (a localização fica no navegador; a distância é a direta, em linha reta).
 */
import { emLugar } from "@/lib/lugares";
import { useEffect, useMemo, useState } from "react";

import Link from "@/components/Ligacao";
import { MapaZoom, useVistaMapa } from "@/components/MapaZoom";
import { caixaDe, LUGARES_PONTOS } from "@/lib/lugaresMapa";
import { MAPA_TEMPO, ponto } from "@/lib/mapaTempo";

/** [x, y, tipo (0 Loja, 1 Espaço), índice do concelho, sábado (1)] */
export type PontoMapa = [number, number, 0 | 1, number, 0 | 1];
export interface ConcelhoServicos { c: string; n: string; s: string }
interface Detalhe { t: "loja" | "espaco"; n: string; c: string; loc: string; m: string; h: string; s: boolean; lat?: number; lon?: number; a?: number; e?: string[] }
interface DadosDetalhe { pontos: Detalhe[]; entidades: Record<string, string> }

type Filtro = "todos" | "loja" | "espaco" | "sabado";
const FILTROS: { id: Filtro; nome: string }[] = [
  { id: "todos", nome: "Todos" },
  { id: "loja", nome: "Lojas do Cidadão" },
  { id: "espaco", nome: "Espaços Cidadão" },
  { id: "sabado", nome: "Abertos ao sábado" },
];

const RAIO = 6371;
function distancia(a: [number, number], b: [number, number]): number {
  const r = (x: number) => (x * Math.PI) / 180;
  const dLat = r(b[0] - a[0]);
  const dLon = r(b[1] - a[1]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(r(a[0])) * Math.cos(r(b[0])) * Math.sin(dLon / 2) ** 2;
  return 2 * RAIO * Math.asin(Math.sqrt(h));
}
const km = new Intl.NumberFormat("pt-PT", { maximumFractionDigits: 1 });

function passa(f: Filtro, t: "loja" | "espaco", sabado: boolean): boolean {
  return f === "todos" || (f === "sabado" ? sabado : f === t);
}

function Cartao({ p, entidades, dist, concelho }: { p: Detalhe; entidades: Record<string, string>; dist?: number; concelho?: ConcelhoServicos }) {
  const mapa = p.lat !== undefined && p.lon !== undefined ? `https://www.openstreetmap.org/?mlat=${p.lat}&mlon=${p.lon}#map=17/${p.lat}/${p.lon}` : null;
  return (
    <li className="sv-cartao" data-tipo={p.t}>
      <div className="sv-cartao-topo">
        <span className="sv-tipo">{p.t === "loja" ? "Loja do Cidadão" : "Espaço Cidadão"}</span>
        {dist !== undefined && <span className="sv-dist">{km.format(dist)} km</span>}
      </div>
      <p className="sv-nome">{p.n}</p>
      <p className="sv-morada">{p.m}{concelho && <> <span className="sv-concelho">({concelho.n})</span></>}</p>
      <p className="sv-horario">{p.h || "Horário não indicado"}{p.s && <span className="sv-sabado">Abre ao sábado</span>}</p>
      {p.e && p.e.length > 0 && (
        <ul className="sv-entidades" aria-label="Entidades que atendem nesta Loja">
          {p.e.map((e) => <li key={e} title={entidades[e] ?? e}>{e}</li>)}
        </ul>
      )}
      {mapa && <a className="sv-ver" href={mapa} rel="noopener">Ver no mapa</a>}
    </li>
  );
}

/** O nome do concelho e o tipo de balcão, junto ao ponto; do mesmo tamanho com o mapa aproximado ou não. */
function Dica({ x, y, nome, tipo }: { x: number; y: number; nome: string; tipo: string }) {
  const vista = useVistaMapa()?.();
  const k = vista?.k ?? 1;
  const direita = vista ? x + 190 / k > vista.x + vista.w : x + 190 > 626;
  const cima = vista ? y - 32 / k < vista.y : y - 28 < 16;
  return (
    <g className="sv-dica" transform={`translate(${x} ${y})`} pointerEvents="none">
      <g className="mapa-zoom-fixo">
        <g transform={`translate(${direita ? -180 : 10} ${cima ? 10 : -28})`}>
          <rect x={0} y={0} width={170} height={36} rx={8} />
          <text x={10} y={15}>{nome}</text>
          <text x={10} y={29} className="sv-dica-tipo">{tipo}</text>
        </g>
      </g>
    </g>
  );
}

export function MapaServicos({ pontos, concelhos }: { pontos: PontoMapa[]; concelhos: ConcelhoServicos[] }) {
  const [filtro, setFiltro] = useState<Filtro>("todos");
  const [escolhido, setEscolhido] = useState<number | null>(null);
  const [procura, setProcura] = useState("");
  const [detalhe, setDetalhe] = useState<DadosDetalhe | null>(null);
  const [perto, setPerto] = useState<{ p: Detalhe; d: number }[] | null>(null);
  const [estadoGeo, setEstadoGeo] = useState<"" | "a-pedir" | "negado" | "sem">("");
  const [sobre, setSobre] = useState<number | null>(null);

  const carregar = async () => {
    if (detalhe) return detalhe;
    const r = await fetch("/dados/servicos.json");
    const d = (await r.json()) as DadosDetalhe;
    setDetalhe(d);
    return d;
  };

  useEffect(() => {
    if (escolhido !== null) void carregar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [escolhido]);

  // Abre já num concelho com Loja, escolhido à sorte, para se ver o que cada ponto traz; o mapa fica com o país todo
  const [aSorte, setASorte] = useState(false);
  useEffect(() => {
    const comLoja = [...new Set(pontos.filter((p) => p[2] === 0).map((p) => p[3]))];
    if (comLoja.length) { setASorte(true); setEscolhido(comLoja[Math.floor(Math.random() * comLoja.length)]); }
  }, [pontos]);

  const indiceDe = useMemo(() => new Map(concelhos.map((c, k) => [c.c, k])), [concelhos]);
  const sugestoes = useMemo(() => {
    const q = procura.trim().toLocaleLowerCase("pt").normalize("NFD").replace(/\p{M}/gu, "");
    if (q.length < 2) return [];
    return concelhos
      .map((c, k) => ({ c, k }))
      .filter(({ c }) => c.n.toLocaleLowerCase("pt").normalize("NFD").replace(/\p{M}/gu, "").includes(q))
      .slice(0, 8);
  }, [procura, concelhos]);

  const pertoDeMim = () => {
    if (!("geolocation" in navigator)) { setEstadoGeo("sem"); return; }
    setEstadoGeo("a-pedir");
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const d = await carregar();
        const eu: [number, number] = [pos.coords.latitude, pos.coords.longitude];
        const lista = d.pontos
          .filter((p) => p.lat !== undefined && p.lon !== undefined && passa(filtro, p.t, p.s))
          .map((p) => ({ p, d: distancia(eu, [p.lat!, p.lon!]) }))
          .sort((a, b) => a.d - b.d)
          .slice(0, 6);
        setPerto(lista);
        setEscolhido(null);
        setEstadoGeo("");
      },
      () => setEstadoGeo("negado"),
      { enableHighAccuracy: false, timeout: 15000, maximumAge: 600000 },
    );
  };

  const doConcelho = escolhido !== null && detalhe ? detalhe.pontos.filter((p) => p.c === concelhos[escolhido].c && passa(filtro, p.t, p.s)) : [];
  const ativos = new Set(perto?.map((x) => indiceDe.get(x.p.c)) ?? []);
  // O mapa aproxima-se do concelho escolhido ou dos balcões mais perto
  const foco = useMemo(() => {
    if (perto) return caixaDe(perto.filter(({ p }) => p.lat !== undefined && p.lon !== undefined).map(({ p }) => ponto("11", p.lat!, p.lon!)));
    if (escolhido !== null && !aSorte) return caixaDe(pontos.filter((q) => q[3] === escolhido).map((q) => [q[0], q[1]]));
    return null;
  }, [perto, escolhido, pontos, aSorte]);

  return (
    <div className="sv">
      <div className="sv-filtros" role="group" aria-label="Que balcões mostrar">
        {FILTROS.map((f) => (
          <button key={f.id} type="button" className="chip" aria-pressed={filtro === f.id} onClick={() => setFiltro(f.id)}>{f.nome}</button>
        ))}
      </div>
      <div className="sv-corpo">
        <figure className="sv-mapa">
          <MapaZoom vista={[292, 12, 340, 616]} max={14} maxFoco={8} foco={foco} lugares={LUGARES_PONTOS} role="img" aria-label="Mapa das Lojas do Cidadão e dos Espaços Cidadão em Portugal continental">
            <path className="sv-terra" d={MAPA_TEMPO.continente.d} />
            {pontos.map(([x, y, t, ci, sab], k) => {
              if (!passa(filtro, t === 0 ? "loja" : "espaco", sab === 1)) return null;
              const marcado = escolhido !== null ? ci === escolhido : perto ? ativos.has(ci) : false;
              const apagado = ((escolhido !== null && !aSorte) || perto) && !marcado;
              return (
                <circle
                  key={k}
                  cx={x}
                  cy={y}
                  r={t === 0 ? 5 : 2.4}
                  className={`sv-ponto ${t === 0 ? "sv-loja" : "sv-espaco"}${marcado ? " marcado" : ""}${apagado ? " apagado" : ""}`}
                  onPointerEnter={() => setSobre(k)}
                  onPointerLeave={() => setSobre(null)}
                  onClick={() => { setASorte(false); setEscolhido(ci); setPerto(null); }}
                />
              );
            })}
            {sobre !== null && pontos[sobre] && (
              <Dica x={pontos[sobre][0]} y={pontos[sobre][1]} nome={concelhos[pontos[sobre][3]].n} tipo={pontos[sobre][2] === 0 ? "Loja do Cidadão" : "Espaço Cidadão"} />
            )}
          </MapaZoom>
          <figcaption className="sv-legenda">
            <span><i className="sv-chave-loja" aria-hidden="true" />Loja do Cidadão</span>
            <span><i className="sv-chave-espaco" aria-hidden="true" />Espaço Cidadão</span>
            <span className="sv-suave">Toque num ponto para ver os balcões desse concelho.</span>
          </figcaption>
        </figure>

        <div className="sv-painel">
          <button type="button" className="sv-perto" onClick={pertoDeMim} disabled={estadoGeo === "a-pedir"}>
            <svg viewBox="0 0 24 24" width={18} height={18} aria-hidden="true"><circle cx="12" cy="12" r="3.2" /><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3" /><circle cx="12" cy="12" r="7.5" fill="none" /></svg>
            {estadoGeo === "a-pedir" ? "A procurar…" : "Os mais perto de mim"}
          </button>
          {estadoGeo === "negado" && <p className="sv-aviso">Sem acesso à localização. Escolha o concelho por baixo.</p>}
          {estadoGeo === "sem" && <p className="sv-aviso">Este navegador não dá a localização. Escolha o concelho por baixo.</p>}
          <p className="sv-nota-priv">A localização só é usada neste navegador, para calcular as distâncias: não é enviada para lado nenhum.</p>

          <div className="sv-procura">
            <label htmlFor="sv-concelho">Ou escolha um concelho</label>
            <input id="sv-concelho" type="search" placeholder="Escreva o nome do concelho" value={procura} onChange={(e) => setProcura(e.target.value)} autoComplete="off" />
            {sugestoes.length > 0 && (
              <ul className="sv-sugestoes">
                {sugestoes.map(({ c, k }) => (
                  <li key={c.c}><button type="button" onClick={() => { setASorte(false); setEscolhido(k); setPerto(null); setProcura(""); }}>{c.n}</button></li>
                ))}
              </ul>
            )}
          </div>

          {perto && (
            <section aria-label="Os balcões mais perto">
              <h3 className="sv-titulo">Os mais perto de si</h3>
              <ol className="sv-lista">
                {perto.map(({ p, d }) => {
                  const ci = indiceDe.get(p.c);
                  return <Cartao key={`${p.n}-${p.c}`} p={p} dist={d} entidades={detalhe?.entidades ?? {}} concelho={ci !== undefined ? concelhos[ci] : undefined} />;
                })}
              </ol>
              <p className="sv-suave">Distância em linha reta.</p>
            </section>
          )}

          {escolhido !== null && (
            <section aria-label={`Balcões ${emLugar(concelhos[escolhido].n)}`}>
              <h3 className="sv-titulo">
                {concelhos[escolhido].n}
                <Link href={`/concelhos/${concelhos[escolhido].s}`} className="sv-ligacao">Página do concelho</Link>
              </h3>
              {!detalhe ? <p className="sv-suave">A carregar…</p> : doConcelho.length ? (
                <ol className="sv-lista">{doConcelho.map((p) => <Cartao key={p.n} p={p} entidades={detalhe.entidades} />)}</ol>
              ) : (
                <p className="sv-suave">Sem balcões deste tipo no concelho. Experimente «Os mais perto de mim».</p>
              )}
            </section>
          )}

          {escolhido === null && !perto && (
            <p className="sv-vazio">Use a localização, escreva o nome de um concelho ou toque num ponto do mapa.</p>
          )}
        </div>
      </div>
    </div>
  );
}
