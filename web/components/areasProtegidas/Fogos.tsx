"use client";

/** O que ardeu em cada área, ano a ano: uma linha por área, um quadrado por ano, mais escuro quanto maior a parte que ardeu. */
import { useMemo } from "react";

import { Info, Ler } from "@/components/Info";
import { TituloSeccao } from "@/components/TituloSeccao";
import { type Area, areaTexto, nomeInteiro } from "@/lib/areasProtegidasTipos";
import { useLargura } from "@/lib/useLargura";

const n1 = (v: number) => v.toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: 1 }), n0 = (v: number) => v.toLocaleString("pt-PT", { maximumFractionDigits: 0, useGrouping: "always" });

export function Fogos({ areas, anos: [a0, a1], id, onEscolher }: { areas: Area[]; anos: [number, number]; id: string; onEscolher: (id: string) => void }) {
  const [caixa, larg] = useLargura<HTMLDivElement>(1160), tel = larg < 700, e = tel ? 0 : 250, d = tel ? 0 : 74, anos = useMemo(() => Array.from({ length: a1 - a0 + 1 }, (_, i) => a0 + i), [a0, a1]);
  const l = useMemo(() => areas.filter((a) => a.regiao === "continente" && a.ha! > 2000 && a.mar! < 60).map((a) => ({ a, v: Object.values(a.ardeu).reduce((t, x) => t + x, 0) / a.ha! })).filter((x) => x.v >= 0.1).sort((x, y) => y.v - x.v), [areas]);
  const total = anos.map((y) => areas.reduce((t, a) => t + (a.ardeu[y] ?? 0), 0)), maxT = Math.max(...total), w = (Math.max(280, larg) - e - d) / anos.length, alto = tel ? 42 : 27, topo = 74, A = topo + l.length * alto + 28;
  const piores = anos.map((y, i) => ({ y, v: total[i] })).sort((x, y) => y.v - x.v).slice(0, 3), primeira = l[0];
  return (
    <section className="ap-fogos" aria-labelledby="ap-fogos">
      <TituloSeccao id="ap-fogos">Área ardida nas áreas protegidas<Info sobre="esta conta"><Ler>Cada linha é uma área protegida e cada coluna um ano. Quanto mais escuro o quadrado, maior a parte da área que ardeu nesse ano. O número à direita compara a área ardida em todos os anos com a dimensão da área protegida: 2 significa que ardeu o equivalente ao dobro da sua superfície. As barras de cima mostram o total de todas as áreas.</Ler>As áreas ardidas do Instituto da Conservação da Natureza e das Florestas, de {a0} a {a1}, cruzadas com os limites atuais de cada área protegida. Nos anos em que a área ainda não era protegida, conta-se o que ardeu dentro dos limites atuais. O mesmo terreno pode ter ardido várias vezes. Aparecem as áreas do continente com mais de 20 km² em que ardeu pelo menos um décimo.</Info></TituloSeccao>
      <p className="ap-fogos-frase">Nas <b>{primeira.a.nome}</b>, ardeu desde {a0} o equivalente a <b>{n1(primeira.v)} vezes</b> a área. No conjunto do país, os piores anos dentro das áreas protegidas foram {piores[0].y}, {piores[1].y} e {piores[2].y}.</p>
      <div ref={caixa} className="ap-fogos-caixa">
        <svg width={Math.max(280, larg)} height={A} viewBox={`0 0 ${Math.max(280, larg)} ${A}`} role="img" aria-label={l.map((x) => `${x.a.nome}: ardeu ${n1(x.v)} vezes a área`).join("; ")}>
          <text className="ap-f-nome" x={0} y={tel ? 12 : topo - 12}>{tel ? "Todas as áreas, por ano" : "Todas as áreas"}</text>
          {anos.map((y, i) => { const h = (total[i] / maxT) * 50; return <rect key={y} className="ap-f-total" x={e + i * w + 0.6} width={Math.max(1, w - 1.2)} y={topo - 8 - h} height={Math.max(1, h)} rx={1.5} data-dica={`${y}: ${n0(total[i])} hectares`} />; })}
          {l.map(({ a, v }, j) => {
            const y = topo + j * alto, yq = y + (tel ? 17 : 0), hq = tel ? 20 : alto - 4;
            return (
              <g key={a.id} className="ap-f-linha" data-escolhida={a.id === id ? "" : undefined} onClick={() => onEscolher(a.id)}>
                <rect x={0} y={y} width={Math.max(280, larg)} height={alto} fill="transparent" />
                <text className="ap-f-nome" x={0} y={y + (tel ? 12 : alto / 2 + 3)}>{a.nome}</text>
                {anos.map((k, i) => { const f = ((a.ardeu[k] ?? 0) / a.ha!) * 100; return <rect key={k} className="ap-f-ano" x={e + i * w + 0.6} width={Math.max(1, w - 1.2)} y={yq} height={hq} rx={2} style={f ? { "--q": Math.round(Math.min(1, Math.sqrt(f / 45)) * 100) } as React.CSSProperties : undefined} data-sem={f ? undefined : ""} data-antes={k < a.ano ? "" : undefined} data-dica={`${nomeInteiro(a)}, ${k}\n${f ? `ardeu ${f < 0.1 ? "menos de 0,1" : n1(f)} % (${areaTexto(a.ardeu[k])})` : "não ardeu"}${k < a.ano ? "\nainda não era área protegida" : ""}`} />; })}
                <text className="ap-f-voltas" x={Math.max(280, larg)} y={y + (tel ? 12 : alto / 2 + 3)} textAnchor="end">{n1(v)}×</text>
              </g>
            );
          })}
          {anos.filter((y) => y % 10 === 0).map((y) => <text key={y} className="ap-f-eixo" x={e + (y - a0 + 0.5) * w} y={A - 8} textAnchor="middle">{y}</text>)}
        </svg>
      </div>
      <p className="ap-f-chave"><span><i style={{ "--q": 25 } as React.CSSProperties} /><i style={{ "--q": 50 } as React.CSSProperties} /><i style={{ "--q": 75 } as React.CSSProperties} /><i style={{ "--q": 100 } as React.CSSProperties} />Parte da área ardida num ano, até metade</span><span>À direita, área ardida em relação à superfície total, desde {a0}</span></p>
    </section>
  );
}
