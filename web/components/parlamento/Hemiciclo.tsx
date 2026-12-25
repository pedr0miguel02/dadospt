"use client";

/**
 * O hemiciclo: os 230 lugares em filas concêntricas, um por deputado em funções, com os grupos em
 * fatias, da esquerda para a direita (a ordem em que chegam, a mesma dos hemiciclos das eleições). Sem votação, cada lugar tem a cor do
 * grupo; com uma votação, a cor do sentido de voto (o do grupo, ou o do próprio deputado quando a
 * Assembleia o regista pelo nome). Ao passar o rato ou tocar num lugar, aparece o deputado.
 */
import { useMemo, useRef, useState } from "react";

import { Info, Ler } from "../Info";
import { Avatar, ChipGrupo, lugaresHemiciclo, Resultado, sentidoDoDeputado, SENTIDOS, VotoIcone, type Deputado, type Grupo, type Votacao } from "./comum";

const MAIORIA = 116;

export function Hemiciclo({ grupos, deputados, voto = null, compacto = false }: {
  grupos: Grupo[];
  deputados: Deputado[];
  voto?: Votacao | null;
  compacto?: boolean;
}) {
  const nomes = useMemo(() => Object.fromEntries(grupos.map((g) => [g.sigla, g.nome])), [grupos]);
  const total = grupos.reduce((a, g) => a + g.lugares, 0);
  const lugares = useMemo(() => lugaresHemiciclo(total), [total]);
  // A linha da maioria vai da fila de fora à de dentro, sem atravessar o número ao centro
  const linha = useMemo(() => {
    const raios = lugares.map((l) => Math.hypot(l.x - 500, l.y - 500));
    const r = lugares[0]?.r ?? 0;
    return { de: 500 - Math.max(...raios) - r - 6, ate: 500 - Math.min(...raios) + r + 6 };
  }, [lugares]);
  // Os deputados de cada grupo, por ordem alfabética, nos lugares da fatia do grupo
  const sentados = useMemo(() => {
    const res: { d: Deputado | null; g: string }[] = [];
    for (const g of grupos) {
      const deps = deputados.filter((d) => d.grupo === g.sigla).sort((a, b) => a.nome.localeCompare(b.nome, "pt"));
      for (let k = 0; k < g.lugares; k++) res.push({ d: deps[k] ?? null, g: g.sigla });
    }
    return res;
  }, [grupos, deputados]);
  const sentidos = useMemo(() => (voto ? sentados.map((s) => (s.d ? sentidoDoDeputado(voto, s.d) : null)) : null), [voto, sentados]);

  const [ativo, setAtivo] = useState<number | null>(null);
  const caixa = useRef<HTMLDivElement>(null);
  const escolher = (e: React.PointerEvent<SVGSVGElement>) => {
    const svg = e.currentTarget;
    const r = svg.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * 1000;
    const y = ((e.clientY - r.top) / r.height) * 520;
    let melhor = -1;
    let dist = Infinity;
    lugares.forEach((l, k) => {
      const dd = (l.x - x) ** 2 + (l.y - y) ** 2;
      if (dd < dist) { dist = dd; melhor = k; }
    });
    setAtivo(dist < (lugares[0].r * 2.2) ** 2 ? melhor : null);
  };
  const s = ativo !== null ? sentados[ativo] : null;
  const l = ativo !== null ? lugares[ativo] : null;
  const sentidoAtivo = ativo !== null && sentidos ? sentidos[ativo] : null;

  const resumo = voto
    ? `Votação de ${voto.data}: ${voto.resultado}. ${SENTIDOS.map((x) => `${x.rotulo}: ${grupos.filter((g) => voto[x.chave]?.includes(g.sigla)).map((g) => g.sigla).join(", ") || "nenhum grupo"}`).join(". ")}.`
    : `Os ${total} lugares da Assembleia da República: ${grupos.map((g) => `${g.sigla} ${g.lugares}`).join(", ")}.`;

  return (
    <div className="hemiciclo" data-compacto={compacto ? "" : undefined} ref={caixa}>
      <div className="hemiciclo-desenho">
        <svg
          viewBox="0 0 1000 520"
          role="img"
          aria-label={resumo}
          onPointerMove={escolher}
          onPointerDown={escolher}
          onPointerLeave={(e) => { if (e.pointerType === "mouse") setAtivo(null); }}
        >
          {!voto && (
            <g className="hemiciclo-maioria" aria-hidden="true">
              <line x1="500" y1={linha.ate.toFixed(1)} x2="500" y2={Math.max(2, linha.de).toFixed(1)} />
            </g>
          )}
          {lugares.map((p, k) => {
            const sent = sentidos ? sentidos[k] : null;
            return (
              <circle
                key={k}
                cx={p.x.toFixed(1)}
                cy={p.y.toFixed(1)}
                r={p.r.toFixed(1)}
                className="lugar"
                data-gp={sentados[k].g}
                data-sentido={sentidos ? (sent ?? "nenhum") : undefined}
                data-ativo={ativo === k ? "" : undefined}
                style={{ "--i": k } as React.CSSProperties}
              />
            );
          })}
        </svg>
        <div className="hemiciclo-centro">
          {voto ? (
            <>
              <Resultado resultado={voto.resultado} unanime={voto.unanime} />
            </>
          ) : (
            <>
              <b>{total}</b>
              <span>deputados</span>
              <small>Maioria absoluta: {MAIORIA}</small>
            </>
          )}
        </div>
        {s && l && (
          <div
            className="hemiciclo-dica"
            style={{ left: `${(l.x / 1000) * 100}%`, top: `${(l.y / 520) * 100}%` }}
            data-lado={l.x > 700 ? "fim" : l.x < 300 ? "inicio" : undefined}
            aria-hidden="true"
          >
            {s.d ? <Avatar nome={s.d.nome} grupo={s.g} tamanho={48} foto={s.d.foto ? s.d.id : null} /> : null}
            <span className="hemiciclo-dica-texto">
              <b>{s.d?.nome ?? "Lugar"}</b>
              <span><ChipGrupo g={s.g} nomes={nomes} />{s.d?.circulo ? ` ${s.d.circulo}` : ""}</span>
              {voto && (sentidoAtivo ? <VotoIcone sentido={sentidoAtivo} comTexto tamanho={16} /> : <span className="hemiciclo-sem">Sem voto registado</span>)}
            </span>
          </div>
        )}
      </div>
      {!voto && (
        <ul className="hemiciclo-grupos">
          {grupos.map((g) => (
            <li key={g.sigla}>
              <ChipGrupo g={g.sigla} nomes={nomes} />
              <b>{g.lugares}</b>
            </li>
          ))}
          <li className="hemiciclo-info">
            <Info sobre="o hemiciclo">
              <Ler>Cada ponto é um deputado e a cor é a do partido. O tracejado divide a sala em duas metades iguais.</Ler>
              São os deputados em funções. Os grupos estão da esquerda para a direita, pela mesma ordem
              dos hemiciclos das eleições. Passe ou toque num ponto para ver o deputado.
            </Info>
          </li>
        </ul>
      )}
      {voto && (
        <p className="hemiciclo-nota">
          Cada lugar mostra o voto do grupo do deputado, ou o do próprio quando a Assembleia o regista à parte.
          <Info sobre="o voto de cada deputado">
            A Assembleia regista o voto de cada grupo parlamentar e, à parte, o dos deputados que votam de outra forma. Não regista as
            ausências deputado a deputado, por isso um lugar pode mostrar o voto do grupo sem que o deputado tenha estado presente.
          </Info>
        </p>
      )}
    </div>
  );
}
