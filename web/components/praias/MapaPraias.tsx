"use client";

/**
 * As praias com Bandeira Azul do continente num mapa: cada praia é um ponto (costeiras, interiores e de transição),
 * que aparecem de norte para sul. Ao lado, os concelhos com mais praias e a procura por nome; escolher um concelho
 * acende as praias dele, escolher uma praia mostra a ficha.
 */
import { useMemo, useState } from "react";

import Link from "@/components/Ligacao";
import { MapaZoom } from "@/components/MapaZoom";
import { numero } from "@/lib/formato";
import { caixaDe, LUGARES_PONTOS } from "@/lib/lugaresMapa";
import { MAPA_TEMPO, ponto } from "@/lib/mapaTempo";
import { NOME_TIPO, type Praia, type TipoPraia } from "@/lib/praiasTipos";

const semAcentos = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const TIPOS: TipoPraia[] = ["costeira", "interior", "transicao"];
const PLURAL: Record<TipoPraia, string> = { costeira: "Costeiras", interior: "Interiores", transicao: "De transição" };

export function MapaPraias({ praias, concelhos }: { praias: Praia[]; concelhos: Record<string, { nome: string; slug: string }> }) {
  const [tipo, setTipo] = useState<TipoPraia | "">("");
  const [concelho, setConcelho] = useState("");
  const [escolhida, setEscolhida] = useState<number | null>(null);
  const [busca, setBusca] = useState("");
  /** O concelho de que o mapa se aproxima: só quando se escolhe na lista ou na procura, não ao tocar no mapa. */
  const [focar, setFocar] = useState("");

  const pos = useMemo(() => praias.map((p) => ponto("11", p.lat, p.lon)), [praias]);
  const visiveis = praias.map((p) => !tipo || p.tipo === tipo);
  const contagem = (t: TipoPraia | "") => praias.filter((p) => !t || p.tipo === t).length;
  const ranking = useMemo(() => {
    const m = new Map<string, TipoPraia[]>();
    praias.forEach((p) => { if (!tipo || p.tipo === tipo) m.set(p.concelho, [...(m.get(p.concelho) ?? []), p.tipo]); });
    for (const v of m.values()) v.sort((a, b) => TIPOS.indexOf(a) - TIPOS.indexOf(b));
    return [...m.entries()].sort((a, b) => b[1].length - a[1].length || concelhos[a[0]].nome.localeCompare(concelhos[b[0]].nome, "pt")).slice(0, 10);
  }, [praias, tipo, concelhos]);
  const resultados = busca.trim().length >= 2
    ? praias.map((p, k) => ({ p, k })).filter(({ p }) => semAcentos(`${p.nome} ${concelhos[p.concelho].nome}`).includes(semAcentos(busca.trim()))).slice(0, 8)
    : [];
  const doConcelho = concelho ? praias.map((p, k) => ({ p, k })).filter(({ p }) => p.concelho === concelho).sort((a, b) => a.p.nome.localeCompare(b.p.nome, "pt")) : [];
  const e = escolhida !== null ? praias[escolhida] : null;
  const escolher = (k: number) => { setEscolhida(k); setConcelho(praias[k].concelho); };
  const foco = useMemo(() => (focar ? caixaDe(praias.flatMap((p, k) => (p.concelho === focar ? [pos[k]] : []))) : null), [focar, praias, pos]);

  return (
    <div className="pr">
      <div className="pr-filtros" role="group" aria-label="Tipo de praia">
        {(["", ...TIPOS] as const).map((t) => (
          <button key={t || "todas"} type="button" aria-pressed={tipo === t} onClick={() => setTipo(t)} data-tipo={t || undefined}>
            {t && <i aria-hidden="true" />}{t ? PLURAL[t] : "Todas"} <b>{numero(contagem(t), 0)}</b>
          </button>
        ))}
      </div>

      <div className="pr-palco">
        <div className="pr-mapa-caixa">
          <MapaZoom className="pr-mapa" vista={[300, 10, 330, 620]} max={12} foco={foco} lugares={LUGARES_PONTOS} role="img"
            aria-label={`Mapa do continente com as ${contagem(tipo)} praias com Bandeira Azul${tipo ? ` do tipo ${NOME_TIPO[tipo].toLowerCase()}` : ""}`}>
            <path className="pr-terra" d={MAPA_TEMPO.continente.d} />
            {praias.map((p, k) => {
              if (!visiveis[k]) return null;
              const [x, y] = pos[k];
              const apagada = concelho && p.concelho !== concelho;
              return (
                <circle key={k} cx={x} cy={y} r={k === escolhida ? 5.5 : 3.4} className="pr-ponto" data-tipo={p.tipo}
                  data-apagada={apagada ? "" : undefined} data-escolhida={k === escolhida ? "" : undefined}
                  style={{ animationDelay: `${Math.round((42.2 - p.lat) * 140)}ms` }}
                  onClick={() => escolher(k)} onPointerEnter={(ev) => { if (ev.pointerType === "mouse") setEscolhida(k); }}>
                  <title>{`${p.nome} (${concelhos[p.concelho].nome})`}</title>
                </circle>
              );
            })}
            {e && <circle className="pr-anel" cx={pos[escolhida!][0]} cy={pos[escolhida!][1]} r={12} key={`anel-${escolhida}`} aria-hidden="true" />}
          </MapaZoom>
          <p className="pr-mapa-nota">Apenas o continente: os Açores e a Madeira não constam da lista do Turismo de Portugal.</p>
        </div>

        <div className="pr-lado">
          <div className="pr-ficha" aria-live="polite">
            {e ? (
              <>
                <p className="pr-ficha-tipo" data-tipo={e.tipo}><i aria-hidden="true" />Praia {NOME_TIPO[e.tipo].toLowerCase()}</p>
                <p className="pr-ficha-nome">{e.nome}</p>
                <p className="pr-ficha-onde">
                  <Link href={`/concelhos/${concelhos[e.concelho].slug}`}>{concelhos[e.concelho].nome}</Link>
                </p>
              </>
            ) : (
              <p className="pr-ficha-vazia">Toque numa praia do mapa, escolha um concelho ou procure pelo nome.</p>
            )}
          </div>

          <label className="pr-busca">
            <span>Procurar uma praia</span>
            <input type="search" value={busca} onChange={(ev) => setBusca(ev.target.value)} placeholder="Nome da praia ou do concelho" />
          </label>
          {resultados.length > 0 && (
            <ul className="pr-resultados">
              {resultados.map(({ p, k }) => (
                <li key={k}><button type="button" onClick={() => { escolher(k); setFocar(p.concelho); setBusca(""); }}><span>{p.nome}</span><small>{concelhos[p.concelho].nome}</small></button></li>
              ))}
            </ul>
          )}
          {busca.trim().length >= 2 && resultados.length === 0 && <p className="pr-nada">Nenhuma praia com Bandeira Azul com esse nome.</p>}

          {concelho ? (
            <div className="pr-concelho">
              <div className="pr-concelho-topo">
                <h3>{concelhos[concelho].nome}</h3>
                <button type="button" onClick={() => { setConcelho(""); setEscolhida(null); setFocar(""); }}>Ver todos</button>
              </div>
              <ul>
                {doConcelho.map(({ p, k }) => (
                  <li key={k}>
                    <button type="button" aria-pressed={k === escolhida} onClick={() => setEscolhida(k)} data-tipo={p.tipo}>
                      <i aria-hidden="true" />{p.nome}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <div className="pr-ranking">
              <h3>Concelhos com mais praias</h3>
              <ol>
                {ranking.map(([c, tipos]) => (
                  <li key={c}>
                    <button type="button" onClick={() => { setConcelho(c); setEscolhida(null); setFocar(c); }}>
                      <span>{concelhos[c].nome}</span>
                      <span className="pr-pontos" aria-hidden="true">{tipos.map((t, k) => <i key={k} data-tipo={t} />)}</span>
                      <b>{tipos.length}</b>
                    </button>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
