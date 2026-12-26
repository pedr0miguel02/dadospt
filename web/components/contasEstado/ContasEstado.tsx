"use client";

/** As contas do Estado, ano a ano: o desenho do dinheiro, a régua dos saldos (para escolher o ano) e, por baixo, o que se escolheu por dentro. */
import { useCallback, useEffect, useRef, useState } from "react";

import { Info, Ler } from "@/components/Info";
import { BandeiraPais } from "@/components/BandeiraPais";
import { useLargura } from "@/lib/useLargura";
import { LinhaAnos } from "@/components/graficos/LinhaAnos";
import { Seletor } from "@/components/Seletor";
import type { DadosContas } from "@/lib/contasEstadoTipos";

import { COR_FUNCAO, COR_GRUPO, Fluxo } from "./Fluxo";
import { MosaicoContas } from "./MosaicoContas";
import { porExtenso } from "@/lib/euros";

const dec = (v: number, c: number) => v.toLocaleString("pt-PT", { minimumFractionDigits: c, maximumFractionDigits: c, useGrouping: "always" }).replace(/\s/g, " ");
/** Milhões de euros por extenso curto. */
export const milhoes = (v: number) => (Math.abs(v) >= 1000 ? `${dec(v / 1000, 1)} mil M€` : `${dec(v, 0)} M€`);
const pib = (v: number) => `${dec(v, 1)} % do PIB`;

function ReguaSaldos({ dados, k, aoMudar }: { dados: DadosContas; k: number; aoMudar: (k: number) => void }) {
  const [toca, setToca] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const n = dados.anos.length;
  const v = dados.saldo.p, max = Math.max(...v.map(Math.abs));
  const atual = useRef(k);
  atual.current = k;
  useEffect(() => {
    if (!toca) return;
    const t = window.setInterval(() => { if (atual.current >= n - 1) { setToca(false); return; } aoMudar(atual.current + 1); }, 850);
    return () => window.clearInterval(t);
  }, [toca, n, aoMudar]);
  const de = (e: React.PointerEvent) => { const r = ref.current!.getBoundingClientRect(); aoMudar(Math.max(0, Math.min(n - 1, Math.floor(((e.clientX - r.left) / r.width) * n)))); };
  return (
    <div className="cst-regua">
      <button type="button" className="cst-tocar" aria-label={toca ? "Parar" : "Ver a evolução"} onClick={() => { if (!toca && k >= n - 1) aoMudar(0); setToca(!toca); }}>
        <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">{toca ? <path d="M4 3h3.6v12H4zM10.4 3H14v12h-3.6z" /> : <path d="M4.5 2.6v12.8L15.2 9z" />}</svg>
      </button>
      <div
        ref={ref} className="cst-saldos" role="slider" tabIndex={0} aria-label="Ano" aria-valuemin={Number(dados.anos[0])} aria-valuemax={Number(dados.anos[n - 1])} aria-valuenow={Number(dados.anos[k])}
        aria-valuetext={`${dados.anos[k]}: saldo de ${pib(v[k])}`}
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); setToca(false); de(e); }}
        onPointerMove={(e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) de(e); }}
        onKeyDown={(e) => { const d = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key]; if (d) { e.preventDefault(); setToca(false); aoMudar(Math.max(0, Math.min(n - 1, k + d))); } }}
      >
        {dados.anos.map((a, i) => (
          <span key={a} className={`cst-saldo${i === k ? " ativo" : ""}${v[i] < 0 ? " neg" : ""}`} data-dica={`Saldo de ${a}: ${v[i] > 0 ? "+" : ""}${pib(v[i])}`}>
            <i style={{ height: `${(Math.abs(v[i]) / max) * 100}%` }} />
            <small>{i === k || (i % 5 === 0 && Math.abs(i - k) > 4) ? a : ""}</small>
          </span>
        ))}
      </div>
    </div>
  );
}

/** Portugal entre os 27 numa função: um ponto por país, do que gasta menos ao que gasta mais, em percentagem do PIB. */
function Entre27({ dados, id, nome, nomes }: { dados: DadosContas; id: string; nome: string; nomes: Record<string, string> }) {
  const l = Object.entries(dados.paises.valores).filter(([g, f]) => g !== "EU" && f[id] !== undefined).map(([g, f]) => ({ g, v: f[id] })).sort((a, b) => a.v - b.v);
  const ue = dados.paises.valores.EU?.[id];
  const [caixa, L] = useLargura<HTMLDivElement>(520);
  const max = Math.max(...l.map((q) => q.v));
  const paises = l;
  const pos = paises.findIndex((q) => q.g === "PT");
  if (pos < 0) return null;
  // Os pontos que se tocam sobem um andar
  const postos: { x: number; a: number }[] = [];
  const marcas = paises.map((q) => {
    const x = (q.v / max) * 100;
    let a = 0;
    while (postos.some((p) => p.a === a && Math.abs(p.x - x) < 2400 / Math.max(L, 200))) a++;
    postos.push({ x, a });
    return { ...q, x, a };
  });
  const andares = Math.max(...postos.map((p) => p.a)) + 1;
  return (
    <div className="cst-27">
      <h3>{nome} nos 27, em {dados.paises.ano}</h3>
      <p>Portugal gasta {pib(paises[pos].v)}, o {paises.length - pos}.º valor mais alto{ue !== undefined ? `; a média da União é ${dec(ue, 1)} %` : ""}.</p>
      <div className="cst-27-pista" ref={caixa} style={{ height: andares * 25 + 26 }}>
        {ue !== undefined && <span className="cst-27-ue" style={{ left: `${(ue / max) * 100}%` }} data-dica={`Média da UE: ${pib(ue)}`} />}
        {marcas.map((m) => (
          <span key={m.g} className={`cst-27-pais${m.g === "PT" ? " pt" : ""}`} style={{ left: `${m.x}%`, bottom: 22 + m.a * 25 }} data-dica={`${nomes[m.g] ?? m.g}: ${pib(m.v)}`} tabIndex={-1}>
            <BandeiraPais pais={m.g} largura={22} redonda />
          </span>
        ))}
        <small>0 %</small><small>{dec(max, 1)} % do PIB</small>
      </div>
    </div>
  );
}

export function ContasEstado({ dados, nomes }: { dados: DadosContas; nomes: Record<string, string> }) {
  const n = dados.anos.length;
  const [k, setK] = useState(n - 1);
  const [modo, setModo] = useState<"e" | "p">("e");
  const [id, setId] = useState("GF10");
  const formatar = useCallback((v: number) => (modo === "e" ? milhoes(v) : `${dec(v, 1)} %`), [modo]);
  const f = dados.funcoes.find((x) => x.id === id), o = dados.origens.find((x) => x.id === id);
  const item = f ?? o!;
  const cor = f ? COR_FUNCAO[f.id] ?? "var(--cat-0)" : COR_GRUPO[o!.grupo];
  const total = (f ? dados.despesa : dados.receita).e[k];
  const partes = f ? f.partes.map((p) => ({ nome: p.nome, v: p[modo][k] ?? 0 })).filter((p) => p.v > 0).sort((a, b) => b.v - a.v) : [];
  const maxP = Math.max(...partes.map((p) => p.v), 0.001);
  return (
    <div className="cst">
      <div className="cst-comandos">
        <ReguaSaldos dados={dados} k={k} aoMudar={setK} />
        <Seletor legenda="Valores em" valor={modo} onMudar={(v) => setModo(v as "e" | "p")} opcoes={[{ valor: "e", rotulo: "Euros" }, { valor: "p", rotulo: "% do PIB" }]} />
      </div>
      <div className="cst-lados" aria-hidden="true"><b>Receitas</b><span>{dados.anos[k]}</span><b>Despesas</b></div>
      <Fluxo dados={dados} k={k} modo={modo} escolhido={id} aoEscolher={setId} formatar={formatar} />
      <MosaicoContas dados={dados} k={k} titulo="h2" aoEscolher={setId} />
      <section className="cst-dentro" aria-live="polite" style={{ "--cst-cor": cor } as React.CSSProperties}>
        <header>
          <h2>{item.nome}<Info rotulo="Como se lê este gráfico"><Ler>A linha é a despesa do Estado nesta área em cada ano. As barras ao lado mostram a composição da despesa no último ano. Em baixo, cada bandeira mostra a despesa de um país nesta área em percentagem do PIB: quanto mais à direita, maior a percentagem.</Ler></Info></h2>
          <p><b>{porExtenso(milhoes(item.e[k]))}</b> em {dados.anos[k]}, {dec((item.e[k] / total) * 100, 1)} % {f ? "do que o Estado gastou" : "do que o Estado recebeu"} e {dec(item.p[k], 1)} % do PIB. {item.explica}</p>
        </header>
        <div className="cst-dentro-corpo">
          <div>
            <h3>Desde {dados.anos[0]}{modo === "p" ? ", em percentagem do PIB" : ""}</h3>
            <LinhaAnos anos={dados.anos} linhas={[{ nome: item.nome, valores: item[modo], cor }]} formatar={formatar} rotulo={item.nome} ano={k} aoEscolher={setK} altura={240} />
          </div>
          {f ? (
            <div>
              <h3>Composição, em {dados.anos[k]}</h3>
              <ol className="cst-partes">
                {partes.map((p) => (
                  <li key={p.nome} data-dica={`${p.nome}: ${formatar(p.v)}`}><span>{p.nome}</span><i><i style={{ width: `${(p.v / maxP) * 100}%` }} /></i><b>{formatar(p.v)}</b></li>
                ))}
              </ol>
            </div>
          ) : (
            <div>
              <h3>Receitas do Estado, em {dados.anos[k]}</h3>
              <ol className="cst-partes">
                {[...dados.origens].sort((a, b) => b[modo][k] - a[modo][k]).slice(0, 10).map((p) => (
                  <li key={p.id} className={p.id === id ? "ativo" : "outra"} data-dica={`${p.nome}: ${formatar(p[modo][k])}`}><span>{p.nome}</span><i><i style={{ width: `${(p[modo][k] / Math.max(...dados.origens.map((q) => q[modo][k]))) * 100}%` }} /></i><b>{formatar(p[modo][k])}</b></li>
                ))}
              </ol>
            </div>
          )}
        </div>
        {f && <Entre27 dados={dados} id={f.id} nome={f.nome} nomes={nomes} />}
      </section>
    </div>
  );
}
