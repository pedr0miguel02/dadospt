"use client";

/**
 * Mapa por classes (avisos por distrito, perigo de incêndio por concelho): cada área com a cor da
 * sua classe. Ao passar o rato, tocar ou chegar com o teclado a uma área, o quadro ao lado mostra
 * o nome, a classe e o pormenor. Os desenhos só se carregam no navegador.
 */
import { useEffect, useMemo, useState } from "react";

import { MapaZoom } from "@/components/MapaZoom";
import { lugaresConcelhos } from "@/lib/lugaresMapa";
import { geometria as carregar, type Geometria } from "@/lib/mapaTerritorio";
import { semQuebraNoHifen } from "@/lib/texto";

export interface Categoria { id: string; rotulo: string; cor: string }

export function MapaCategorias({ nivel, continente, categorias, valores, titulo, vazio, rotuloLegenda, detalhe, nota, resumo }: {
  nivel: "distrito" | "concelho";
  continente: boolean;
  categorias: Categoria[];
  /** código da área → id da categoria (as áreas sem valor ficam a cinzento). */
  valores: Record<string, string>;
  titulo: string;
  /** O que dizer de uma área sem categoria (ex.: «Sem avisos»). */
  vazio: string;
  rotuloLegenda: string;
  detalhe?: (codigo: string) => React.ReactNode;
  nota?: React.ReactNode;
  /** O que o quadro mostra antes de se escolher uma área (por omissão, um convite a escolher). */
  resumo?: React.ReactNode;
}) {
  const [geo, setGeo] = useState<Geometria | null>(null);
  const [ativo, setAtivo] = useState<string | null>(null);
  const [escolhido, setEscolhido] = useState<string | null>(null);
  useEffect(() => {
    let vivo = true;
    carregar(nivel, null, continente).then((g) => { if (vivo) setGeo(g); });
    return () => { vivo = false; };
  }, [nivel, continente]);
  const fino = nivel === "concelho";
  const lugares = useMemo(() => (fino ? lugaresConcelhos(continente) : undefined), [fino, continente]);
  const porId = new Map(categorias.map((c) => [c.id, c]));
  const contagem = new Map<string, number>();
  for (const f of geo?.formas ?? []) {
    const c = valores[f.codigo];
    if (c) contagem.set(c, (contagem.get(c) ?? 0) + 1);
  }
  const semValor = (geo?.formas ?? []).filter((f) => !valores[f.codigo]).length;
  const mostrar = ativo ?? escolhido;
  const forma = mostrar ? geo?.formas.find((f) => f.codigo === mostrar) : undefined;
  const cat = mostrar ? porId.get(valores[mostrar]) : undefined;
  return (
    <div className="por-distrito mt-categorias">
      <div className={`por-distrito-corpo${continente ? " so-continente" : ""}`}>
        <div className="por-distrito-quadro" aria-live="polite">
          {forma ? (
            <>
              <p className="por-distrito-quadro-nome">{semQuebraNoHifen(forma.nome)}</p>
              <p className="mt-quadro-classe">
                <span className="mt-cor" style={{ background: cat?.cor ?? "var(--superficie-2)" }} aria-hidden="true" />
                {cat?.rotulo ?? vazio}
              </p>
              {detalhe?.(forma.codigo)}
            </>
          ) : (
            resumo ?? <p className="por-distrito-quadro-pos">Escolha uma área no mapa para ver o pormenor.</p>
          )}
        </div>
        <figure className={`mapa-distritos${fino ? " mapa-fino" : ""}`}>
          {geo ? (
            (() => {
              const desenho = (
                <>
                  {geo.caixas.map((r) => (
                    <g key={`caixa-${r.codigo}`} aria-hidden="true">
                      <rect className="mapa-caixa" x={r.caixa[0]} y={r.caixa[1]} width={r.caixa[2]} height={r.caixa[3]} rx={6} />
                      <text className="mapa-caixa-nome" x={r.rotulo[0]} y={r.rotulo[1]}>{r.nomeCurto}</text>
                    </g>
                  ))}
                  <g className="mapa-contorno" aria-hidden="true">
                    {geo.formas.map((f) => <path key={f.codigo} d={f.d} />)}
                  </g>
                  <g>
                    {geo.formas.map((f) => {
                      const c = porId.get(valores[f.codigo]);
                      const alternar = () => setEscolhido((x) => (x === f.codigo ? null : f.codigo));
                      return (
                        <path
                          key={f.codigo}
                          d={f.d}
                          fillRule="evenodd"
                          className="mapa-distrito mt-area"
                          style={{ fill: c?.cor ?? "var(--superficie-2)" }}
                          role="button"
                          tabIndex={0}
                          aria-pressed={escolhido === f.codigo}
                          aria-label={`${f.nome}: ${c?.rotulo ?? vazio}`}
                          onPointerEnter={(e) => { if (e.pointerType === "mouse") setAtivo(f.codigo); }}
                          onPointerLeave={(e) => { if (e.pointerType === "mouse") setAtivo(null); }}
                          onFocus={() => setAtivo(f.codigo)}
                          onBlur={() => setAtivo(null)}
                          onClick={alternar}
                          onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); alternar(); } }}
                        />
                      );
                    })}
                  </g>
                  {forma && <path className="mapa-realce" d={forma.d} aria-hidden="true" />}
                </>
              );
              return fino
                ? <MapaZoom vista={geo.vista} max={8} lugares={lugares} role="group" aria-label={`Mapa: ${titulo}`}>{desenho}</MapaZoom>
                : <svg viewBox={geo.vista.join(" ")} role="group" aria-label={`Mapa: ${titulo}`}>{desenho}</svg>;
            })()
          ) : (
            <div className="mapa-a-carregar" aria-hidden="true" style={{ aspectRatio: continente ? "274 / 536" : "442 / 536" }} />
          )}
        </figure>
        <div className="por-distrito-painel">
          <div className="mapa-legenda">
            <p className="mapa-legenda-titulo">{rotuloLegenda}</p>
            <ul>
              {[...categorias].reverse().map((c) => (
                <li key={c.id}>
                  <span className="mapa-legenda-cor" style={{ background: c.cor }} aria-hidden="true" />
                  {c.rotulo}{geo ? <span className="mt-legenda-n">{contagem.get(c.id) ?? 0}</span> : null}
                </li>
              ))}
              {semValor > 0 && (
                <li>
                  <span className="mapa-legenda-cor" style={{ background: "var(--superficie-2)" }} aria-hidden="true" />
                  {vazio}<span className="mt-legenda-n">{semValor}</span>
                </li>
              )}
            </ul>
          </div>
        </div>
      </div>
      {nota && <p className="ranking-nota">{nota}</p>}
    </div>
  );
}
