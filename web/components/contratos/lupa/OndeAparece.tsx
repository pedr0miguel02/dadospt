"use client";

/**
 * «Onde aparece cada sinal»: escolhe-se um sinal e vê-se a lista das entidades públicas com os valores mais altos. Nenhum
 * sinal vem escolhido, e não há uma nota que junte vários.
 */
import { useEffect, useMemo, useState } from "react";

import { CampoEscolha } from "@/components/filtros/Filtros";
import { euros } from "@/lib/euros";
import { pedirJson } from "@/lib/pedirJson";
import { sinaisDe, TIPOS_ENTIDADE, type LinhaSinais, type Sinal } from "@/lib/sinaisTipos";

import { valorDe } from "./Sinais";

const n = (x: number) => x.toLocaleString("pt-PT", { useGrouping: "always" });
const PASSO = 15;
/** O denominador, que diz em quantos registos assenta o valor. */
const base = (k: string, s: Sinal, b: number) => (s.tipo === "casos" ? (k === "a5" ? `em ${n(b)} ${b === 1 ? "contrato" : "contratos"} com aumento` : "") : s.de ? `em ${n(b)} ${b === 1 ? s.de[0] : s.de[1]}` : `de ${euros(b)}`);

export function OndeAparece({ quantas, desde, ano }: { quantas: Record<string, number>; desde: string; ano: string }) {
  const [k, setK] = useState<string | null>(null);
  const [grupo, setGrupo] = useState("");
  const [ver, setVer] = useState(PASSO);
  const [lista, setLista] = useState<LinhaSinais[] | null>(null);
  const [erro, setErro] = useState(false);
  const textos = useMemo(() => sinaisDe(desde, ano), [desde, ano]);
  useEffect(() => {
    if (!k || lista) return;
    let vivo = true;
    pedirJson<LinhaSinais[]>("/dados/contratos/sinais.json").then((d) => { if (vivo) { setLista(d); setErro(false); } }).catch(() => { if (vivo) setErro(true); });
    return () => { vivo = false; };
  }, [k, lista]);
  const comEste = useMemo(() => (k && lista ? lista.filter((l) => l[3][k]?.[0] > 0) : []), [k, lista]);
  const grupos = useMemo(() => {
    const m = new Map<string, number>();
    for (const l of comEste) m.set(l[2], (m.get(l[2]) ?? 0) + 1);
    const nome = (g: string) => TIPOS_ENTIDADE[g]?.varios.replace(/^./, (c) => c.toUpperCase()) ?? "Outras entidades";
    return [...m].map(([g, q]) => ({ valor: g, rotulo: nome(g), quantos: q })).sort((a, b) => a.rotulo.localeCompare(b.rotulo, "pt"));
  }, [comEste]);
  const linhas = useMemo(() => (k ? comEste.filter((l) => !grupo || l[2] === grupo).sort((a, b) => b[3][k][0] - a[3][k][0] || b[3][k][2] - a[3][k][2]) : []), [comEste, grupo, k]);
  const s = k ? textos[k] : null, maior = k && linhas[0] ? linhas[0][3][k][0] : 1;
  return (
    <div className="es">
      <ul className="es-sinais">
        {Object.entries(textos).map(([c, x]) => (
          <li key={c}><button type="button" aria-pressed={k === c} onClick={() => { setK(k === c ? null : c); setGrupo(""); setVer(PASSO); }}><em>{x.area}</em><span>{x.nome}</span><b>{n(quantas[c] ?? 0)}</b><small>{x.tipo === "casos" ? "com casos" : "entre as mais altas"}</small></button></li>
        ))}
      </ul>
      {s && k && (
        <div className="es-lista">
          <div className="es-cabeca">
            <p><b>{s.nome}.</b> {s.mede} {s.explica}</p>
            {grupos.length > 1 && <div className="fl"><CampoEscolha rotulo="Tipo de entidade" valor={grupo} opcoes={[{ valor: "", rotulo: "Todos" }, ...grupos]} aoMudar={(v) => { setGrupo(v); setVer(PASSO); }} /></div>}
          </div>
          {lista ? (
            <ol>
              {linhas.slice(0, ver).map(([c, nome, g, m], i) => (
                <li key={c} style={{ "--i": i % PASSO } as React.CSSProperties}>
                  <button type="button" onClick={() => window.dispatchEvent(new CustomEvent("lupa:abrir", { detail: { t: "e", k: c } }))}>{nome}</button>
                  <small>{TIPOS_ENTIDADE[g]?.um ?? "Outra entidade"}</small>
                  <span className="es-barra" data-alto={m[k][4] || undefined} aria-hidden="true"><i style={{ width: `${Math.max((m[k][0] / maior) * 100, 1.5)}%` }} /></span>
                  <b>{valorDe(s, m[k][0])}</b>
                  <small className="es-base">{base(k, s, m[k][2])}</small>
                </li>
              ))}
            </ol>
          ) : <p className="es-espera" role={erro ? "alert" : undefined}>{erro ? "Não foi possível carregar a lista." : "A carregar a lista…"}</p>}
          {linhas.length > ver && <button type="button" className="es-mais" onClick={() => setVer(ver + PASSO)} data-sem-imagem="">Ver mais {n(Math.min(PASSO, linhas.length - ver))} de {n(linhas.length - ver)}</button>}
        </div>
      )}
    </div>
  );
}
