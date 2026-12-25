"use client";

/** Os maiores rios esticados em linha reta, da nascente à foz, com as descidas à mesma escala: nas barragens, a água desce em degraus. */
import { useMemo, useState } from "react";

import { Info, Ler } from "@/components/Info";
import { TituloSeccao } from "@/components/TituloSeccao";
import { metros } from "@/lib/relevo";
import { kmTexto, type RioMaior } from "@/lib/rios";
import { useLargura } from "@/lib/useLargura";

const N = 24, FAIXA = 46, ALTO = 38, TOPO = 1150;

export function Perfis({ rios, onSeguir }: { rios: RioMaior[]; onSeguir: (troco: number) => void }) {
  const [todos, setTodos] = useState(false), [caixa, L] = useLargura<HTMLDivElement>(1160), pe = L < 720, esq = pe ? 0 : 168, dir = pe ? 0 : 70, faixa = pe ? 68 : FAIXA, l = todos ? rios.slice(0, 60) : rios.slice(0, N);
  const max = rios[0].km, X = (k: number) => esq + (k / max) * (L - esq - dir), A = l.length * faixa + 34, marcas = pe ? [0, 100, 200, 300] : [0, 50, 100, 150, 200, 250, 300];
  const linhas = useMemo(() => l.map((r, i) => { const b = (i + 1) * faixa - 4, n = r.perfil.length - 1, y = (z: number) => b - (Math.min(TOPO, z) / TOPO) * ALTO; return { r, b, d: r.perfil.map((z, k) => `${k ? "L" : "M"}${X(max - r.km + (r.km * k) / n).toFixed(1)} ${y(z).toFixed(1)}`).join(""), y0: y(r.perfil[0]), alto: Math.min(...r.perfil.map(y).filter((_, k) => (r.km * (n - k)) / n / max * L < 24 + r.n.length * 8 + 56)) }; }), [l, L]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <section className="rio-perfis" aria-labelledby="rio-perfis">
      <TituloSeccao id="rio-perfis" fonte="Agência Portuguesa do Ambiente e Copernicus">Da nascente à foz<Info sobre="os comprimentos"><Ler>Cada linha é um rio posto a direito, da nascente, à esquerda, até à foz, à direita. A altura é a altitude: onde desce depressa, o rio corre com força; onde fica raso, corre devagar. O comprimento é o do rio.</Ler>Os comprimentos medem-se na rede hidrográfica da Agência Portuguesa do Ambiente e contam só o que corre em Portugal ou na fronteira. Podem ser um pouco diferentes dos que se leem noutros sítios, porque cada medição segue as curvas do rio com mais ou menos pormenor. As altitudes são as do modelo Copernicus. A altura está aumentada para se ver.</Info></TituloSeccao>
      <p className="rio-entrada">Os maiores rios esticados em linha reta, com a foz à direita. Carregue num para lhe soltar uma gota na nascente.</p>
      <div ref={caixa} className="rio-perfis-caixa">
        <svg width={L} height={A} viewBox={`0 0 ${L} ${A}`} role="img" aria-label={`Perfis dos ${l.length} maiores rios, da nascente à foz`}>
          <defs><linearGradient id="rio-agua" x1={0} x2={1} y1={0} y2={0} gradientUnits="userSpaceOnUse" gradientTransform={`scale(${L} 1)`}><stop offset="0.15" stopColor="var(--rio-1)" /><stop offset="0.9" stopColor="var(--rio-2)" /></linearGradient></defs>
          {marcas.map((m) => <g key={m} className="rio-regua"><line x1={X(max - m)} x2={X(max - m)} y1={0} y2={A - 26} /><text x={X(max - m)} y={A - 8} textAnchor={m === 0 ? "end" : "middle"}>{m === 0 ? "foz" : m}</text></g>)}
          {linhas.map(({ r, b, d, y0, alto }) => { const x0 = X(max - r.km); return (
            <g key={r.n + r.troco} className="rio-linha" role="button" tabIndex={0} aria-label={`${r.n}, ${kmTexto(r.km)}`} onClick={() => onSeguir(r.troco)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onSeguir(r.troco); } }} data-dica={`${r.n}\n${kmTexto(r.km)}${r.fora ? " em Portugal" : ""}, desce ${metros(r.z - r.zf)}`}>
              <rect x={0} y={b - faixa + 4} width={L} height={faixa} fill="transparent" />
              <path d={`${d}L${X(max)} ${b}L${x0} ${b}Z`} fill="url(#rio-agua)" /><path d={d} className="rio-linha-topo" />
              {r.fora && <circle cx={x0} cy={y0} r={4} className="rio-fronteira" />}
              {pe ? <text x={X(max)} y={alto - 7} textAnchor="end" className="rio-nome">{r.n}<tspan dx={8} className="rio-km">{kmTexto(r.km)}</tspan></text> : <><text x={0} y={b - 8} className="rio-nome">{r.n}</text><text x={L} y={b - 8} textAnchor="end" className="rio-km">{kmTexto(r.km)}</text></>}
            </g>); })}
        </svg>
      </div>
      <p className="rio-chave"><span><i />O rio entra em Portugal já com água de Espanha</span></p>
      {rios.length > N && <button type="button" className="rio-mais" onClick={() => setTodos(!todos)} data-sem-imagem="">{todos ? "Mostrar só os maiores" : `Mostrar ${Math.min(60, rios.length)} rios`}</button>}
    </section>
  );
}
