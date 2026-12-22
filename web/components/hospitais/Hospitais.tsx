"use client";

/**
 * Os hospitais do SNS perto de si: um mapa com as instituições (hospitais e unidades locais de
 * saúde), pintadas pelo indicador escolhido; a ficha de uma instituição, com o lugar que ocupa em
 * cada indicador entre todas (a "impressão digital" dos cinco indicadores); as mais perto de quem
 * está a ver (a localização só se usa no navegador); e a lista de todas pelo indicador escolhido.
 */
import { useMemo, useState } from "react";

import { EscolherPais, type OpcaoPais } from "@/components/EscolherPais";
import { MapaZoom } from "@/components/MapaZoom";
import type { IndicadorHospital, Instituicao } from "@/lib/hospitais";
import { numero } from "@/lib/formato";
import { caixaDe, LUGARES_PONTOS } from "@/lib/lugaresMapa";
import { MAPA_TEMPO, ponto } from "@/lib/mapaTempo";
import { CampoEscolha, PainelFiltros } from "@/components/filtros/Filtros";
import { TituloSeccao } from "@/components/TituloSeccao";

const REGIOES: Record<string, string> = { LVT: "Lisboa e Vale do Tejo" };
const regiao = (r: string) => REGIOES[r] ?? r;
const curto = (n: string) => n.replace(/^Unidade Local de Saúde/, "ULS").replace(/^Instituto Português Oncologia/, "IPO");
const valorTxt = (v: number, i: IndicadorHospital) => `${numero(v, i.casas)}${i.unidade === "%" ? " %" : ` ${i.unidade}`}`;
const CAIXA = { placeholder: "Escreva ou escolha um hospital", abrir: "Abrir a lista de hospitais", fechar: "Fechar a lista de hospitais", vazio: "Nenhum hospital com esse nome." };
function km(a: [number, number], b: [number, number]) {
  const r = Math.PI / 180;
  const dlat = (b[0] - a[0]) * r, dlon = (b[1] - a[1]) * r;
  const h = Math.sin(dlat / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dlon / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

/** As instituições de um indicador, da melhor para a pior (ou da mais alta para a mais baixa), com o lugar e o grupo de cor. */
function ordenar(instituicoes: Instituicao[], i: IndicadorHospital) {
  const xs = instituicoes.filter((x) => x.v[i.id] !== undefined)
    .sort((a, b) => (i.polaridade === "menos_melhor" ? a.v[i.id] - b.v[i.id] : b.v[i.id] - a.v[i.id]));
  const melhor = (a: number, b: number) => (i.polaridade === "menos_melhor" ? a < b : a > b);
  return xs.map((x, k) => ({
    x,
    // Empates partilham o lugar
    lugar: 1 + xs.filter((y) => melhor(y.v[i.id], x.v[i.id])).length,
    grupo: Math.min(4, Math.floor((k * 5) / xs.length)),
  }));
}

function Ficha({ inst, d, indicadores, ordens, ativo, onIndicador }: {
  inst: Instituicao; d?: number; indicadores: IndicadorHospital[]; ordens: Record<string, ReturnType<typeof ordenar>>; ativo: string; onIndicador: (id: string) => void;
}) {
  return (
    <article className="hs-ficha" aria-label={`Ficha de ${inst.n}`}>
      <header className="hs-ficha-cabeca">
        <h2>{inst.n}</h2>
        <p>{regiao(inst.r)}{d !== undefined ? `, a ${numero(d, d < 10 ? 1 : 0)} km de si` : ""}</p>
      </header>
      <ul className="hs-digital">
        {indicadores.map((ind) => {
          const ord = ordens[ind.id];
          const eu = ord.find((o) => o.x.n === inst.n);
          return (
            <li key={ind.id}>
              <button type="button" className="hs-digital-linha" aria-pressed={ind.id === ativo} onClick={() => onIndicador(ind.id)}>
                <span className="hs-digital-nome">{ind.nome}</span>
                <span className="hs-digital-valor">{eu ? valorTxt(eu.x.v[ind.id], ind) : "Sem dados"}</span>
                <span className="hs-tiras" data-pol={ind.polaridade} aria-hidden="true">
                  {ord.map((o) => <i key={o.x.n} data-g={o.grupo} data-eu={o.x.n === inst.n || undefined} />)}
                </span>
                <span className="hs-digital-lugar">
                  {eu ? (ind.polaridade === "neutra" ? `${eu.lugar}.º mais alto de ${ord.length}` : `${eu.lugar}.º de ${ord.length}`) : ""}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <p className="hs-ficha-nota">Cada tira tem uma marca por instituição, da melhor à esquerda para a pior à direita; na ocupação, da mais alta para a mais baixa.</p>
    </article>
  );
}

export function Hospitais({ indicadores, instituicoes }: { indicadores: IndicadorHospital[]; instituicoes: Instituicao[] }) {
  const [id, setId] = useState(indicadores[0].id);
  const [escolhida, setEscolhida] = useState<string>("");
  const [onde, setOnde] = useState<[number, number] | null>(null);
  const [aLocalizar, setALocalizar] = useState(false);
  const [aviso, setAviso] = useState("");
  const [sobre, setSobre] = useState<string | null>(null);
  const [reg, setReg] = useState("");
  const i = indicadores.find((x) => x.id === id) ?? indicadores[0];

  const ordens = useMemo(() => Object.fromEntries(indicadores.map((ind) => [ind.id, ordenar(instituicoes, ind)])), [indicadores, instituicoes]);
  const ordem = ordens[i.id];
  const grupo = useMemo(() => new Map(ordem.map((o) => [o.x.n, o.grupo])), [ordem]);
  const perto = useMemo(() => onde ? instituicoes.map((x) => ({ x, d: km(onde, [x.lat, x.lon]) })).sort((a, b) => a.d - b.d).slice(0, 4) : [], [onde, instituicoes]);
  const max = Math.max(...ordem.map((o) => o.x.v[i.id]), 1);
  const opcoes: OpcaoPais[] = useMemo(() => [...instituicoes].sort((a, b) => a.n.localeCompare(b.n, "pt")).map((x) => ({ valor: x.n, rotulo: curto(x.n), grupo: regiao(x.r) })), [instituicoes]);

  const localizar = () => {
    if (!navigator.geolocation) { setAviso("Este navegador não dá a localização."); return; }
    setALocalizar(true); setAviso("");
    navigator.geolocation.getCurrentPosition(
      (p) => {
        const o: [number, number] = [p.coords.latitude, p.coords.longitude];
        setOnde(o);
        const mais = [...instituicoes].sort((a, b) => km(o, [a.lat, a.lon]) - km(o, [b.lat, b.lon]))[0];
        if (mais) setEscolhida(mais.n);
        setALocalizar(false);
      },
      () => { setAviso("Não foi possível saber a localização. Escolha um hospital na lista."); setALocalizar(false); },
      { timeout: 10000, maximumAge: 300000 },
    );
  };
  const inst = instituicoes.find((x) => x.n === escolhida) ?? null;
  const dEscolhida = inst && onde ? km(onde, [inst.lat, inst.lon]) : undefined;
  const ativo = sobre ? instituicoes.find((x) => x.n === sobre) : null;
  const ondeXY = onde ? ponto("11", onde[0], onde[1]) : null;
  const pertoSet = new Set(perto.map((p) => p.x.n));
  // Com a localização, o mapa aproxima-se de quem vê e das instituições mais perto
  const foco = useMemo(
    () => (onde ? caixaDe([ponto("11", onde[0], onde[1]), ...perto.slice(0, 2).map((p) => ponto("11", p.x.lat, p.x.lon))]) : null),
    [onde, perto],
  );

  return (
    <div className="hs" data-pol={i.polaridade}>
      <div className="hs-chips" role="group" aria-label="Indicador">
        {indicadores.map((x) => <button key={x.id} type="button" className="chip" aria-pressed={x.id === i.id} onClick={() => setId(x.id)}>{x.nome}</button>)}
      </div>
      <p className="hs-descricao">{i.descricao}</p>

      <div className="hs-corpo">
        <figure className="hs-mapa">
          <MapaZoom vista={[292, 12, 340, 616]} max={10} foco={foco} lugares={LUGARES_PONTOS} role="img" aria-label={`${i.nome} em ${ordem.length} hospitais e unidades locais de saúde do SNS`}>
            <path className="hs-terra" d={MAPA_TEMPO.continente.d} />
            {inst && ondeXY && (() => { const [x, y] = ponto("11", inst.lat, inst.lon); return <line x1={ondeXY[0]} y1={ondeXY[1]} x2={x} y2={y} className="hs-linha" />; })()}
            {ordem.map(({ x }) => {
              const [cx, cy] = ponto("11", x.lat, x.lon);
              const sel = x.n === escolhida;
              return (
                <g key={x.n} className="hs-ponto" data-sel={sel || undefined} onPointerEnter={() => setSobre(x.n)} onPointerLeave={() => setSobre(null)} onClick={() => setEscolhida(x.n)}>
                  {sel && <circle cx={cx} cy={cy} r={13} className="hs-aura" />}
                  <circle cx={cx} cy={cy} r={sel || sobre === x.n ? 8 : pertoSet.has(x.n) ? 7 : 6} data-g={grupo.get(x.n)} data-perto={pertoSet.has(x.n) || undefined} />
                </g>
              );
            })}
            {ondeXY && <circle cx={ondeXY[0]} cy={ondeXY[1]} r={5} className="hs-eu" />}
          </MapaZoom>
          <figcaption>
            <span className="hs-dica" aria-live="polite">
              {ativo && ativo.v[i.id] !== undefined ? <><strong>{ativo.n}</strong> {valorTxt(ativo.v[i.id], i)}</> : "Carregue numa instituição para ver a sua ficha."}
            </span>
            <span className="hs-legenda"><i data-g="0" />{i.polaridade === "neutra" ? "Mais alto" : "Melhor"}<i data-g="1" /><i data-g="2" /><i data-g="3" /><i data-g="4" />{i.polaridade === "neutra" ? "Mais baixo" : "Pior"}</span>
          </figcaption>
        </figure>

        <div className="hs-painel">
          <div className="hs-onde">
            <button type="button" className="hs-localizar" onClick={localizar} disabled={aLocalizar}>
              <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><circle cx="12" cy="12" r="3.2" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3" /><circle cx="12" cy="12" r="7.5" /></svg>
              {aLocalizar ? "A localizar…" : onde ? "Atualizar a localização" : "O hospital mais perto de mim"}
            </button>
            <span className="hs-ou">ou</span>
            <EscolherPais opcoes={opcoes} valor={escolhida} onEscolher={setEscolhida} rotulo="Hospital ou unidade local de saúde" textos={CAIXA} classe="escolher-coluna" />
            {aviso && <p className="hs-aviso">{aviso}</p>}
            {perto.length > 0 && (
              <div className="hs-perto" role="group" aria-label="Os mais perto de si">
                {perto.map((p) => (
                  <button key={p.x.n} type="button" aria-pressed={p.x.n === escolhida} onClick={() => setEscolhida(p.x.n)}>
                    {curto(p.x.n)}<small>{numero(p.d, p.d < 10 ? 1 : 0)} km</small>
                  </button>
                ))}
              </div>
            )}
          </div>

          {inst && <Ficha inst={inst} d={dEscolhida} indicadores={indicadores} ordens={ordens} ativo={i.id} onIndicador={setId} />}

          <TituloSeccao base="hs-titulo">{i.nome}: {i.polaridade === "neutra" ? "do mais alto para o mais baixo" : "do melhor para o pior"}</TituloSeccao>
          <PainelFiltros rotulo="Filtrar a lista" escolhidos={reg ? [{ chave: "reg", texto: regiao(reg), tirar: () => setReg("") }] : []}>
            <CampoEscolha rotulo="Região de saúde" valor={reg} opcoes={[{ valor: "", rotulo: "Todas" }, ...[...new Set(instituicoes.map((x) => x.r))].sort((a, b) => regiao(a).localeCompare(regiao(b), "pt")).map((r) => ({ valor: r, rotulo: regiao(r), quantos: ordem.filter((o) => o.x.r === r).length }))]} aoMudar={setReg} />
          </PainelFiltros>
          <ol className="hs-lista">
            {ordem.filter((o) => !reg || o.x.r === reg).map(({ x, lugar, grupo: g }) => (
              <li key={x.n} data-sel={x.n === escolhida || undefined} data-perto={pertoSet.has(x.n) || undefined}>
                <button type="button" onClick={() => setEscolhida(x.n)} onPointerEnter={() => setSobre(x.n)} onPointerLeave={() => setSobre(null)}>
                  <span className="hs-n">{lugar}</span>
                  <span className="hs-nome" title={x.n}>{curto(x.n)}<small>{regiao(x.r)}</small></span>
                  <span className="hs-pista" aria-hidden="true"><span data-g={g} style={{ width: `${(x.v[i.id] / max) * 100}%` }} /></span>
                  <span className="hs-valor">{numero(x.v[i.id], i.casas)}</span>
                </button>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </div>
  );
}
