"use client";

/**
 * O Parlamento na página inicial: os lugares do hemiciclo e, por baixo, cada partido com o seu símbolo e o número de
 * deputados. Ao tocar num partido (ou num lugar), acendem-se os lugares dele e o centro diz quantos são.
 * Na imagem de partilha, a lista fica inteira ao lado do hemiciclo (`data-inteiro`, em lib/imagemSeccao.ts).
 */
import { useEffect, useMemo, useState } from "react";

import { SIMBOLO_GP, SimboloGrupo } from "@/components/parlamento/SimboloGrupo";
import { lugaresHemiciclo } from "@/lib/hemiciclo";

export interface GrupoInicio { sigla: string; nome: string; rotulo: string; lugares: number; cor: string }

const deputados = (n: number) => `${n} ${n === 1 ? "deputado" : "deputados"}`;

export function HemicicloInicio({ grupos }: { grupos: GrupoInicio[] }) {
  const total = grupos.reduce((a, g) => a + g.lugares, 0);
  const lugares = useMemo(() => lugaresHemiciclo(total), [total]);
  const donos = useMemo(() => grupos.flatMap((g) => Array.from({ length: g.lugares }, () => g)), [grupos]);
  const [escolhido, setEscolhido] = useState<string | null>(null);
  const [rato, setRato] = useState<string | null>(null);
  // O nome por extenso junto ao cursor; ao toque não aparece, que taparia os lugares que se acendem
  const [comRato, setComRato] = useState(false);
  useEffect(() => setComRato(matchMedia("(hover: hover)").matches), []);
  const aceso = rato ?? escolhido;
  const g = grupos.find((x) => x.sigla === aceso);
  const trocar = (s: string) => { setRato(null); setEscolhido((a) => (a === s ? null : s)); };
  const porCima = (s: string | null) => (e: React.PointerEvent) => { if (e.pointerType === "mouse") setRato(s); };

  return (
    <>
      <div className="prt-hemiciclo" data-aceso={g ? "" : undefined}>
        <svg viewBox="0 0 1000 520" role="img" aria-label={`Os ${total} deputados: ${grupos.map((x) => `${x.sigla} ${x.lugares}`).join(", ")}`} onPointerLeave={porCima(null)}>
          {lugares.map((l, k) => (
            <circle key={k} cx={l.x.toFixed(1)} cy={l.y.toFixed(1)} r={l.r.toFixed(1)} data-meu={donos[k].sigla === aceso ? "" : undefined} style={{ fill: donos[k].cor }}
              onPointerEnter={porCima(donos[k].sigla)} onClick={() => trocar(donos[k].sigla)} />
          ))}
        </svg>
        <p key={aceso ?? ""} aria-live="polite">{g && <><b>{g.lugares}</b><span className="sr-only"> {g.lugares === 1 ? "deputado" : "deputados"}: {g.nome}</span></>}</p>
      </div>
      <ul className="prt-grupos" data-inteiro="">
        {[...grupos].sort((a, b) => b.lugares - a.lugares).map((x) => (
          <li key={x.sigla} style={{ "--cor": x.cor } as React.CSSProperties}>
            <button type="button" aria-pressed={escolhido === x.sigla} data-aceso={aceso === x.sigla ? "" : undefined} title={comRato ? x.nome : undefined} aria-label={`${x.nome}: ${deputados(x.lugares)}`}
              onClick={() => trocar(x.sigla)} onPointerEnter={porCima(x.sigla)} onPointerLeave={porCima(null)}>
              <i data-sem-simbolo={SIMBOLO_GP[x.sigla] ? undefined : ""}><SimboloGrupo sigla={x.sigla} altura={30} /></i>
              <span>{x.rotulo}</span><b>{x.lugares}</b>
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
