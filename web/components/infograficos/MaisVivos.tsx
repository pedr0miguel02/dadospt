"use client";

/** As peças dos infográficos que respondem ao leitor: mil bebés com a régua dos anos, e camadas e linhas com o seu próprio cursor. */
import { useMemo, useState } from "react";

import { AreasEmpilhadas, type Camada } from "@/components/graficos/AreasEmpilhadas";
import { LinhaAnos, type LinhaDeAnos } from "@/components/graficos/LinhaAnos";
import { numero } from "@/lib/formato";

export function MilBebes({ serie, fim }: { serie: [number, number][]; fim: string }) {
  const [k, setK] = useState(0);
  const [ano, v] = serie[k];
  const n = Math.round(v);
  // Os pontos que se pintam espalham-se pelo quadro sempre pela mesma ordem
  const ordem = useMemo(() => { const l = Array.from({ length: 1000 }, (_, i) => i); let s = 7; for (let i = 999; i > 0; i--) { s = (s * 16807) % 2147483647; const j = s % (i + 1); [l[i], l[j]] = [l[j], l[i]]; } const p = Array<number>(1000); l.forEach((x, i) => { p[x] = i; }); return p; }, []);
  return (
    <div className="ig-mil">
      <svg data-denso viewBox="0 0 400 250" role="img" aria-label={`Em ${ano}, ${numero(v, 1)} em cada mil bebés morreram antes de fazer um ano`}>
        {ordem.map((p, i) => <circle key={i} cx={(i % 40) * 10 + 5} cy={Math.floor(i / 40) * 10 + 5} r={3.5} className={p < n ? "sim" : undefined} />)}
      </svg>
      <div className="ig-mil-regua">
        <b>{ano}</b>
        <input type="range" min={0} max={serie.length - 1} value={k} aria-label="Ano" aria-valuetext={`${ano}: ${numero(v, 1)}`} onChange={(e) => setK(Number(e.target.value))} />
        <span><strong>{numero(v, 1)}</strong> {fim}</span>
      </div>
    </div>
  );
}

export function Camadas({ periodos, camadas, rotulo, sufixo, casas = 0, peso = false, passo, eixo, altura = 330 }: { periodos: string[]; camadas: Camada[]; rotulo: string; sufixo: string; casas?: number; peso?: boolean; passo?: number; eixo?: (string | null)[]; altura?: number }) {
  const [k, setK] = useState(periodos.length - 1);
  const [e, setE] = useState<string | null>(null);
  const f = (v: number) => `${numero(v, casas)}${sufixo}`;
  return (
    <div className="ig-camadas">
      <AreasEmpilhadas anos={periodos} camadas={camadas} atual={k} aoMudar={setK} escolhida={e} aoEscolher={setE} formatar={f} rotulo={rotulo} altura={altura} peso={peso} passo={passo} eixo={eixo} />
      <ul>
        {[...camadas].reverse().map((c) => (
          <li key={c.chave}><button type="button" aria-pressed={e === c.chave} onClick={() => setE(e === c.chave ? null : c.chave)}><i style={{ background: c.fundo }} aria-hidden="true" />{c.nome}<b>{c.valores[k] === null ? "" : f(c.valores[k]!)}</b></button></li>
        ))}
      </ul>
    </div>
  );
}

/** Linhas ao longo dos anos com os valores escritos com estas casas e este sufixo. */
export function Linhas({ anos, linhas, rotulo, sufixo = "", casas = 0, altura }: { anos: string[]; linhas: LinhaDeAnos[]; rotulo: string; sufixo?: string; casas?: number; altura?: number }) {
  return <LinhaAnos anos={anos} linhas={linhas} formatar={(v) => `${numero(v, casas)}${sufixo}`} rotulo={rotulo} altura={altura} area={linhas.length === 1} />;
}
