/** As quatro cidades no mapa, a distância a Lisboa e os dias de votações do Parlamento Europeu, que anda entre duas delas. */
import { Info, Ler } from "@/components/Info";
import { TituloSeccao } from "@/components/TituloSeccao";
import { CIDADES, LISBOA_MAPA, type IdCidade } from "@/lib/edificios";
import { PAISES_MAPA } from "@/lib/mapaEuropa";
import { dataLonga, mesAbreviado } from "@/lib/periodos";

const [X, Y, W, H] = [148, 176, 234, 206];
/** De que lado do ponto fica o nome e o deslocamento, em unidades do mapa. */
const LADO: Record<IdCidade, ["start" | "end", number, number]> = { bruxelas: ["end", -5, -1], frankfurt: ["start", 5, -1], luxemburgo: ["end", -5, 5], estrasburgo: ["start", 5, 4] };
const CASA: Record<IdCidade, string> = { bruxelas: "Comissão, Conselho e Parlamento", estrasburgo: "Parlamento", luxemburgo: "Tribunal de Justiça e BEI", frankfurt: "Banco Central Europeu" };
const arco = (x: number, y: number, i: number) => { const [a, b] = LISBOA_MAPA, mx = (a + x) / 2, my = (b + y) / 2, q = 20 + i * 7; return `M${a} ${b}Q${(mx - q * 0.7).toFixed(1)} ${(my - q * 0.75).toFixed(1)} ${x} ${y}`; };

export function Cidades({ sessoes }: { sessoes: { data: string; b: boolean; n: number }[] }) {
  const ids = Object.keys(CIDADES) as IdCidade[], meses: { mes: string; dias: typeof sessoes }[] = [], bru = sessoes.filter((s) => s.b).length;
  for (const s of sessoes) { const m = s.data.slice(0, 7); if (meses.at(-1)?.mes !== m) meses.push({ mes: m, dias: [] }); meses.at(-1)!.dias.push(s); }
  const anos = [...new Set(meses.map((m) => m.mes.slice(0, 4)))];
  return (
    <section className="edf-cidades" aria-labelledby="edf-quatro">
      <TituloSeccao id="edf-quatro" fonte="Natural Earth (mapa) e Parlamento Europeu, dados abertos (sessões)">Localização das instituições<Info sobre="as distâncias"><Ler>No mapa, cada arco liga Lisboa a uma das cidades. À direita, cada ponto é um dia com votações do Parlamento Europeu, colocado no mês respetivo: azul em Estrasburgo, vermelho em Bruxelas.</Ler>Em linha reta, entre o centro de Lisboa e os edifícios de cada cidade. As sedes foram fixadas pelos governos e estão num protocolo dos tratados: só podem ser alteradas com o acordo dos 27 países.</Info></TituloSeccao>
      <div className="edf-cidades-corpo">
        <svg className="edf-mapa" viewBox={`${X} ${Y} ${W} ${H}`} role="img" aria-label={ids.map((c) => `${CIDADES[c].nome}, a ${CIDADES[c].km} quilómetros de Lisboa`).join("; ")} data-sem-movimento="">
          <g>{PAISES_MAPA.map((p) => <path key={p.id} d={p.d} data-ue={p.nome ? "" : undefined} data-pt={p.id === "620" ? "" : undefined} />)}</g>
          {ids.map((c, i) => <path key={c} className="edf-arco" d={arco(CIDADES[c].x, CIDADES[c].y, i)} pathLength={1} style={{ "--i": i } as React.CSSProperties} />)}
          <line className="edf-vaivem" x1={CIDADES.bruxelas.x} y1={CIDADES.bruxelas.y} x2={CIDADES.estrasburgo.x} y2={CIDADES.estrasburgo.y} />
          <circle className="edf-lisboa" cx={LISBOA_MAPA[0]} cy={LISBOA_MAPA[1]} r={2.6} /><text className="edf-nome" x={LISBOA_MAPA[0] - 1} y={LISBOA_MAPA[1] - 5.4} textAnchor="end">Lisboa</text>
          {ids.map((c) => { const q = CIDADES[c], [l, dx, dy] = LADO[c]; return <g key={c} data-dica={`${q.nome}\n${CASA[c]}\nA ${q.km.toLocaleString("pt-PT", { useGrouping: "always" })} km de Lisboa`}><circle className="edf-cidade" cx={q.x} cy={q.y} r={2.9} /><text className="edf-nome" x={q.x + dx} y={q.y + dy} textAnchor={l}>{q.nome}</text><text className="edf-km" x={q.x + dx} y={q.y + dy} dy="1.28em" textAnchor={l}>{q.km.toLocaleString("pt-PT", { useGrouping: "always" })} km</text></g>; })}
        </svg>
        <div className="edf-sessoes">
          <h3>Sessões do Parlamento em Estrasburgo e em Bruxelas</h3>
          <p>Entre Bruxelas e Estrasburgo são <b>349 km</b>. As comissões e os grupos políticos reúnem‑se quase sempre em Bruxelas, mas, dos {sessoes.length} dias de votações desde julho de 2024, <b>{sessoes.length - bru} foram em Estrasburgo</b> e {bru} em Bruxelas.</p>
          {anos.map((a) => <div key={a} className="edf-ano"><b>{a}</b><ol>{Array.from({ length: 12 }, (_, m) => { const q = meses.find((x) => x.mes === `${a}-${String(m + 1).padStart(2, "0")}`); return <li key={m}>{(q?.dias ?? []).map((s) => <i key={s.data} data-b={s.b || undefined} data-dica={`${dataLonga(s.data)}, ${s.b ? "Bruxelas" : "Estrasburgo"}\n${s.n.toLocaleString("pt-PT", { useGrouping: "always" })} ${s.n === 1 ? "votação nominal" : "votações nominais"}`} />)}<small>{mesAbreviado(m).replace(".", "")}</small></li>; })}</ol></div>)}
          <p className="edf-chave"><span><i />Estrasburgo</span><span><i data-b="" />Bruxelas</span><small>Um ponto por cada dia com votações</small></p>
        </div>
      </div>
    </section>
  );
}
