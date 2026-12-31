"use client";

/**
 * O último valor visto por dentro: para cada filtro da fonte, o valor de cada categoria ao lado do valor do indicador.
 * Carregar numa categoria mostra a evolução dela no gráfico de cima; «Ver a evolução» põe todas lado a lado.
 */
import { useState } from "react";

import { Homem, Mulher } from "@/components/Pictogramas";
import { numero } from "@/lib/formato";
import { porEscalao, type FiltroFonte, type FiltrosIndicador } from "@/lib/filtrosTipos";

import { baseDe, EVENTO_FILTRO } from "./EvolucaoFiltros";
import "./porDentro.css";

const MAX_LINHAS = 9;
/** Filtros com ordem própria (idades, escolaridade, escalões): não se ordenam pelo valor. */
const COM_ORDEM = /^idade|a partir de que idade|etário|escolaridade|escalão|dimensão|nível|consumo|tempo|frequência|estado de saúde|ciclo/i;

/** As idades que a fonte publica sobrepõem-se («15 aos 24», «15 aos 29»…): fica a sequência de escalões seguidos mais completa. */
function seguidas<T extends { nome: string }>(linhas: T[]): T[] {
  const limites = (n: string): [number, number] | null => {
    let m: RegExpExecArray | null;
    if ((m = /^(?:dos )?(\d+) (?:aos|a|-) (\d+) anos/i.exec(n)) || (m = /^(\d+)\s*[-–]\s*(\d+)/.exec(n))) return [Number(m[1]), Number(m[2])];
    if ((m = /^menos de (\d+) ano/i.exec(n))) return [0, Number(m[1]) - 1];
    if ((m = /^(\d+) ou mais|^(\d+) e mais|^(\d+) \+/i.exec(n))) return [Number(m[1] ?? m[2] ?? m[3]), 200];
    return null;
  };
  const com = linhas.map((l) => ({ l, i: limites(l.nome) })).filter((x): x is { l: T; i: [number, number] } => !!x.i).sort((a, b) => a.i[0] - b.i[0] || a.i[1] - b.i[1]);
  if (com.length < 4) return linhas;
  // De cada escalão, a melhor cadeia que lá chega com 1, 2, 3… escalões: ganha a que cobre mais idades com menos degraus
  let melhor: T[] = [], nota = -Infinity;
  com.forEach((c, inicio) => {
    const passos: Map<number, { de: number; n: number } | null>[] = com.map(() => new Map());
    passos[inicio].set(1, null);
    for (let k = inicio; k < com.length; k++) for (const n of passos[k].keys()) {
      const p = (Math.min(com[k].i[1], 95) - c.i[0]) * 2 - 4 * Math.abs(n - 6) - (n < 3 ? 100 : 0);
      if (p > nota) {
        nota = p; melhor = [];
        for (let a: number = k, m = n; ;) { melhor.unshift(com[a].l); const v = passos[a].get(m); if (!v) break; a = v.de; m = v.n; }
      }
      if (n < 22) for (let j = k + 1; j < com.length; j++) if (com[j].i[0] === com[k].i[1] + 1 && !passos[j].has(n + 1)) passos[j].set(n + 1, { de: k, n });
    }
  });
  return melhor.length >= 3 ? melhor : linhas;
}

const mandar = (id: string, cod: string | null) => window.dispatchEvent(new CustomEvent(EVENTO_FILTRO, { detail: { id, cod } }));

/**
 * Homens e mulheres: numa taxa, cada figura de pé no seu valor, com a distância entre as duas e o total assinalado; numa quantidade, a
 * parte de cada um no total.
 */
function ParSexo({ linhas, total, fmt, unidade, casas, onEscolher }: { linhas: { cod: string; nome: string; v: number }[]; total: number | null; fmt: (v: number) => string; unidade: string; casas: number; onEscolher: (cod: string) => void }) {
  const homem = linhas.find((l) => /^homens/i.test(l.nome)) ?? linhas[0], mulher = linhas.find((l) => l !== homem)!;
  const dica = (l: { nome: string; v: number }) => `${l.nome}: ${numero(l.v, casas)} ${unidade}`;
  // Também são partes as taxas em que os dois somam o total (médicos por 100 mil habitantes, por exemplo)
  const partes = total !== null && Math.abs(homem.v + mulher.v - total) < Math.abs(total) * 0.012;
  if (partes && homem.v > 0 && mulher.v > 0) {
    const p = (homem.v / (homem.v + mulher.v)) * 100;
    return (
      <div className="pdt-parte">
        {([[homem, p, "pdt-h", <Homem key="h" />], [mulher, 100 - p, "pdt-m", <Mulher key="m" />]] as const).map(([l, q, c, icone]) => (
          <button type="button" key={l.cod} className={c} style={{ width: `${Math.max(22, Math.min(78, q))}%` }} onClick={() => onEscolher(l.cod)} data-dica={dica(l)}>
            {icone}<span><b>{numero(q, 1)} %</b>{l.nome}<small>{fmt(l.v)}</small></span>
          </button>
        ))}
      </div>
    );
  }
  const vs = [homem.v, mulher.v, ...(total === null ? [] : [total])], lo = Math.min(...vs), hi = Math.max(...vs), x = (v: number) => (hi === lo ? 50 : 26 + ((v - lo) / (hi - lo)) * 48);
  const primeiro = homem.v <= mulher.v ? homem : mulher;
  return (
    <div className="pdt-distancia">
      <i className="pdt-chao" /><i className="pdt-fio" style={{ left: `${x(lo)}%`, right: `${100 - x(hi)}%` }} />
      {total !== null && <i className="pdt-meio" style={{ left: `${x(total)}%` }} data-dica={`Total: ${numero(total, casas)} ${unidade}`} />}
      {[homem, mulher].map((l) => (
        <button type="button" key={l.cod} className={l === homem ? "pdt-h" : "pdt-m"} data-lado={l === primeiro ? "esq" : "dir"} style={{ left: `${x(l.v)}%` }} onClick={() => onEscolher(l.cod)} data-dica={dica(l)}>
          {l === homem ? <Homem /> : <Mulher />}<span><b>{fmt(l.v)}</b>{l.nome}</span>
        </button>
      ))}
    </div>
  );
}

/** Nestes filtros, a categoria do indicador é uma como as outras e não o total: entra na lista. */
const SEM_TOTAL = new Set(["nrg_cons", "tax"]);

function Bloco({ d, f, unidade, casas, taxa, comUE }: { d: FiltrosIndicador; f: FiltroFonte; unidade: string; casas: number; taxa: boolean; comUE: boolean }) {
  const [tudo, setTudo] = useState(false);
  const base = baseDe(d, f);
  const valores = f.ultimo!.valores;
  const iBase = f.categorias.findIndex((c) => c.cod === base);
  const total = valores[iBase] as number;
  const minNivel = Math.min(...f.categorias.filter((c, i) => i !== iBase && valores[i] !== null).map((c) => c.nivel ?? 0));
  const ue = comUE ? f.ultimo!.ue ?? null : null;
  const comBase = SEM_TOTAL.has(f.id);
  let linhas = porEscalao(f, f.categorias.map((c, i) => ({ ...c, v: valores[i], ue: ue?.[i] ?? null, i })))
    .filter((c): c is typeof c & { v: number } => (comBase || c.i !== iBase) && c.v !== null && (c.nivel ?? 0) <= minNivel);
  if (linhas.length < 2) linhas = f.categorias.map((c, i) => ({ ...c, v: valores[i], ue: ue?.[i] ?? null, i })).filter((c): c is typeof c & { v: number } => c.i !== iBase && c.v !== null);
  if (!linhas.length) return null;
  if (/^idade|etário/i.test(f.nome)) linhas = seguidas(linhas);
  // Se o indicador é só uma parte (os de fora da UE, um grupo de idades), o total não entra na lista das partes
  const partes = comBase ? [] : linhas.filter((l) => !/^(total|tod[oa]s?)\b/i.test(l.nome));
  if (partes.length > 1) linhas = partes;
  // Os países vão do que tem mais para o que tem menos
  if (/nacionalidade|naturalidade|^país/i.test(f.nome)) linhas = linhas.map((l) => ({ ...l, grupo: undefined }));
  if (!COM_ORDEM.test(f.nome) && !linhas.some((l) => l.grupo)) linhas = [...linhas].sort((a, b) => b.v - a.v);
  const todos = [...linhas.map((l) => l.v), ...linhas.flatMap((l) => (l.ue === null ? [] : [l.ue])), ...(taxa ? [total] : [])];
  const max = Math.max(...todos, 0), min = Math.min(...todos, 0);
  // Quantidades que são partes do total: a barra mede-se contra a maior categoria e não contra o total
  const x = (v: number) => ((v - min) / (max - min || 1)) * 100;
  // As idades mostram-se todas: cortar a meio escondia os mais velhos
  const limite = /^idade|etário/i.test(f.nome) ? 22 : MAX_LINHAS;
  const mostradas = tudo ? linhas : linhas.slice(0, limite);
  const fmt = (v: number) => `${numero(v, casas)}${unidade ? (unidade === "%" || unidade === "‰" ? `\u00a0${unidade}` : "") : ""}`;
  const sexo = /^sexo$/i.test(f.nome) && linhas.length === 2;

  return (
    <section className={`pdt-bloco${sexo ? " pdt-sexo" : ""}`} aria-label={f.nome}>
      <header>
        <h3>{f.nome}</h3>
        <button type="button" onClick={() => mandar(f.id, null)}>Ver a evolução</button>
      </header>
      {sexo ? (
        <ParSexo linhas={linhas} total={total} fmt={fmt} unidade={unidade} casas={casas} onEscolher={(c) => mandar(f.id, c)} />
      ) : (
        <ol className="pdt-linhas">
          {mostradas.map((l, k) => (
            <li key={l.cod}>
              {l.grupo && l.grupo !== mostradas[k - 1]?.grupo && <p className="pdt-grupo">{l.grupo}</p>}
              <button type="button" onClick={() => mandar(f.id, l.cod)} data-dica={`${l.nome}: ${numero(l.v, casas)} ${unidade}${l.ue === null ? "" : `. Média da UE: ${numero(l.ue, casas)} ${unidade}`}`}>
                <span className="pdt-nome">{l.nome}</span>
                <span className="pdt-trilho" aria-hidden="true">
                  <span className="pdt-barra" style={{ left: `${x(Math.min(l.v, 0))}%`, width: `${Math.max(0.6, x(Math.max(l.v, 0)) - x(Math.min(l.v, 0)))}%` }} data-acima={taxa ? l.v >= total || undefined : undefined} />
                  {taxa && <span className="pdt-total" style={{ left: `${x(total)}%` }} />}
                  {l.ue !== null && <span className="pdt-ue" style={{ left: `clamp(5.5px, ${x(l.ue)}%, calc(100% - 5.5px))` }} />}
                </span>
                <span className="pdt-valor">{l.ue !== null && <small>UE {fmt(l.ue)}</small>}{fmt(l.v)}</span>
              </button>
            </li>
          ))}
        </ol>
      )}
      <footer>
        {taxa && !sexo && <span className="pdt-chave"><i aria-hidden="true" />{f.categorias[iBase]?.nome}: {fmt(total)}</span>}
        {!sexo && linhas.some((l) => l.ue !== null) && <span className="pdt-chave"><i className="pdt-ue" aria-hidden="true" />Média da União Europeia</span>}
        {sexo && <span className="pdt-chave">Total: {fmt(total)}</span>}
        {linhas.length > limite && <button type="button" className="pdt-mais" onClick={() => setTudo((t) => !t)}>{tudo ? "Mostrar menos" : `Ver as ${linhas.length} categorias`}</button>}
        <span className="pdt-periodo">{unidade && !/^[%‰]$/.test(unidade) ? `${unidade.charAt(0).toUpperCase()}${unidade.slice(1)}, ` : ""}{f.ultimo!.periodo}</span>
      </footer>
    </section>
  );
}

export function PorDentro({ dados, unidade, casas, taxa, comUE = false }: {
  dados: FiltrosIndicador; unidade: string; casas: number; taxa: boolean;
  /** Assinala em cada categoria a média da União Europeia (só onde a página já faz essa comparação). */
  comUE?: boolean;
}) {
  const com = dados.filtros.filter((f) => f.ultimo && f.ultimo.valores.filter((v) => v !== null).length > 1 && f.ultimo.valores[f.categorias.findIndex((c) => c.cod === baseDe(dados, f))] !== null);
  if (!com.length) return null;
  return (
    <div className="pdt" data-n={Math.min(3, com.length)}>
      {com.map((f) => <Bloco key={f.id} d={dados} f={f} unidade={unidade} casas={casas} taxa={taxa} comUE={comUE} />)}
    </div>
  );
}
