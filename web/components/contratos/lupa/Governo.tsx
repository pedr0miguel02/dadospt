"use client";

/**
 * Os contratos de uma câmara em cada ano, desde 2012, e a lista que venceu cada eleição: a cor por baixo das barras é a do partido que
 * presidia à câmara. Só descreve: não compara partidos, e a mesma regra serve para todos.
 */
import { useState } from "react";

import { ComoLer } from "@/components/Info";
import { euros, percentagem } from "@/lib/euros";
import type { Governo as Dados } from "@/lib/lupaTipos";

const n = (x: number) => x.toLocaleString("pt-PT", { useGrouping: "always" });
const DIA = new Intl.DateTimeFormat("pt-PT", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
/** «2017-10-01» → 2017,75 */
const momento = (d: string) => { const a = Number(d.slice(0, 4)), i = Date.UTC(a, 0, 1); return a + (Date.parse(`${d}T00:00:00Z`) - i) / (Date.UTC(a + 1, 0, 1) - i); };

const ano4 = (t: number) => Math.floor(t);

export function Governo({ dados }: { dados: Dados }) {
  const [k, setK] = useState(dados.a.length - 1);
  if (dados.a.length < 3 || !dados.p.length) return null;
  const inicio = dados.a[0][0], fim = dados.a[dados.a.length - 1][0] + 1, maior = Math.max(...dados.a.map((x) => x[2]), 1);
  const x = (t: number) => ((Math.min(Math.max(t, inicio), fim) - inicio) / (fim - inicio)) * 100;
  const faixas = dados.p.map(([d, sigla, nome, cor, escura], i) => ({ d, sigla, nome, cor, escura, de: momento(d), ate: dados.p[i + 1] ? momento(dados.p[i + 1][0]) : fim }));
  // Duas eleições seguidas ganhas pela mesma lista juntam-se numa faixa; a linha da eleição fica
  const juntas = faixas.reduce<typeof faixas>((r, f) => { const u = r[r.length - 1]; if (u && u.sigla === f.sigla) u.ate = f.ate; else r.push({ ...f }); return r; }, []);
  const a = dados.a[k], noAno = juntas.filter((f) => f.de < a[0] + 1 && f.ate > a[0]);
  return (
    <section className="gv" aria-label="Contratos por ano e quem presidia à câmara">
      <div className="sn-cabeca">
        <h4>Contratos por ano e partido que presidia à câmara<ComoLer>Cada barra é um ano e a altura é o valor contratado. A parte de baixo é o ajuste direto. A faixa por baixo tem a cor do partido que presidia à câmara e as linhas tracejadas são as eleições. Passe o rato ou toque numa barra para ver os valores.</ComoLer></h4>
        <p aria-live="polite"><b>{a[0]}</b>{k === dados.a.length - 1 && dados.ate && <> (publicados até {DIA.format(new Date(`${dados.ate.slice(0, 10)}T00:00:00Z`))})</>}: {euros(a[2])} em {n(a[1])} contratos, {percentagem(a[2] ? (a[3] / a[2]) * 100 : 0)} do valor por ajuste direto. Presidência: {noAno.map((f) => f.sigla).join(" até às eleições, depois ")}.</p>
      </div>
      <div className="gv-campo">
        <div className="gv-barras" role="group" aria-label="Escolher o ano">
          {dados.a.map(([ano, c, v, ad], i) => (
            <button key={ano} type="button" aria-pressed={i === k} aria-label={`${ano}: ${euros(v)}, ${n(c)} contratos`} onClick={() => setK(i)} onPointerEnter={(e) => { if (e.pointerType === "mouse") setK(i); }}>
              <span style={{ height: `${Math.max((v / maior) * 100, 1)}%`, "--i": i } as React.CSSProperties}><i style={{ height: `${v ? (ad / v) * 100 : 0}%` }} /></span>
            </button>
          ))}
        </div>
        <div className="gv-eleicoes" aria-hidden="true">{faixas.filter((f) => f.de > inicio).map((f) => <i key={f.d} style={{ left: `${x(f.de)}%` }} />)}</div>
        <ol className="gv-faixas" aria-hidden="true">
          {juntas.filter((f) => f.ate > inicio).map((f) => <li key={f.d} style={{ left: `${x(f.de)}%`, width: `calc(${x(f.ate) - x(f.de)}% - 3px)`, "--clara": f.cor, "--escura": f.escura } as React.CSSProperties} />)}
        </ol>
        <div className="gv-anos" aria-hidden="true">{dados.a.map(([ano], i) => <span key={ano} className={i === k ? "este" : undefined}>{String(ano).slice(2)}</span>)}</div>
      </div>
      <ul className="gv-legenda">{juntas.map((f, i) => <li key={f.d} style={{ "--clara": f.cor, "--escura": f.escura } as React.CSSProperties}><i aria-hidden="true" /><b>{f.sigla}</b> {i === 0 && f.de < inicio ? (juntas.length === 1 ? "em todos estes anos" : `até ${ano4(f.ate)}`) : f.ate === fim ? `desde ${ano4(f.de)}` : `de ${ano4(f.de)} a ${ano4(f.ate)}`}{f.nome !== f.sigla && <small>{f.nome}</small>}</li>)}</ul>
      <p className="gv-nota">A parte de baixo de cada barra é o ajuste direto. As linhas são as eleições autárquicas: {faixas.filter((f) => f.de > inicio).map((f) => DIA.format(new Date(`${f.d}T00:00:00Z`))).join(", ").replace(/, ([^,]*)$/, " e $1")}. O presidente da câmara é o primeiro candidato da lista mais votada. O valor de cada ano depende das obras e dos fundos disponíveis, e um contrato pode ter sido preparado pelo executivo anterior.</p>
    </section>
  );
}
