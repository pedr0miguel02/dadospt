"use client";

/**
 * Portugal no mundo: escolhe-se um indicador do Banco Mundial e vê-se onde fica Portugal entre os
 * países escolhidos (mapa do mundo, lista ordenada) e como evoluiu ao lado de outros (gráfico, com
 * as séries completas pedidas a /dados/mundo.json só quando é preciso).
 */
import { geoEqualEarth, geoPath, type GeoPermissibleObjects } from "d3-geo";
import { useEffect, useMemo, useState } from "react";
import { feature } from "topojson-client";
import type { GeometryCollection } from "topojson-specification";

import { numero } from "@/lib/formato";
import { nomePais } from "@/lib/paisesMundo";

type Modulo = typeof import("@/lib/mapaMundo");

export interface IndicadorLeve {
  id: string; nome: string; unidade: string; casas: number; polaridade: "mais_melhor" | "menos_melhor" | "neutra"; descricao: string; url: string;
  ultimos: { pais: string; ano: string; valor: number }[];
}

const GRUPOS: { nome: string; ids: string[] }[] = [
  { nome: "Economia", ids: ["NY.GDP.PCAP.PP.CD", "NY.GDP.MKTP.KD.ZG", "FP.CPI.TOTL.ZG", "SL.UEM.TOTL.NE.ZS", "NE.EXP.GNFS.ZS", "BX.TRF.PWKR.DT.GD.ZS"] },
  { nome: "Pessoas", ids: ["SP.POP.TOTL", "SP.DYN.LE00.IN", "SP.DYN.TFRT.IN", "SP.POP.65UP.TO.ZS", "SP.URB.TOTL.IN.ZS", "IT.NET.USER.ZS"] },
  { nome: "Estado e ambiente", ids: ["SH.XPD.CHEX.GD.ZS", "SE.XPD.TOTL.GD.ZS", "EN.GHG.CO2.PC.CE.AR5"] },
];
const CORES_LINHAS = ["var(--mn-a)", "var(--mn-b)", "var(--mn-c)"];
const nome = (iso: string) => (iso === "EU" ? "União Europeia" : nomePais(iso));
const LARGURA = 1000;

function valorTexto(v: number, i: { casas: number; unidade: string }) {
  const u = i.unidade.startsWith("%") ? ` ${i.unidade}` : ` ${i.unidade}`;
  return `${numero(v, i.casas)}${u}`;
}

export function PortugalNoMundo({ indicadores }: { indicadores: IndicadorLeve[] }) {
  const [id, setId] = useState(indicadores[0]?.id ?? "");
  const [comparar, setComparar] = useState<string[]>(["BR", "US", "EU"]);
  const [mod, setMod] = useState<Modulo | null>(null);
  const [series, setSeries] = useState<Record<string, Record<string, Record<string, number>>> | null>(null);
  const [ativo, setAtivo] = useState<string | null>(null);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("indicador");
    if (q && indicadores.some((i) => i.id === q)) setId(q);
  }, [indicadores]);
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    if (id === indicadores[0]?.id) q.delete("indicador"); else q.set("indicador", id);
    const nova = `${window.location.pathname}${q.toString() ? `?${q}` : ""}`;
    if (nova !== `${window.location.pathname}${window.location.search}`) window.history.replaceState(null, "", nova);
  }, [id, indicadores]);
  useEffect(() => {
    let vivo = true;
    import("@/lib/mapaMundo").then((m) => { if (vivo) setMod(m); });
    fetch("/dados/mundo.json").then((r) => (r.ok ? r.json() : null)).then((j: { indicadores: { id: string; valores: Record<string, Record<string, number>> }[] } | null) => {
      if (vivo && j) setSeries(Object.fromEntries(j.indicadores.map((x) => [x.id, x.valores])));
    }).catch(() => {});
    return () => { vivo = false; };
  }, []);

  const i = indicadores.find((x) => x.id === id) ?? indicadores[0];
  const ordem = useMemo(() => {
    const xs = i.ultimos.filter((x) => x.pais !== "EU");
    return xs.sort((a, b) => (i.polaridade === "menos_melhor" ? a.valor - b.valor : b.valor - a.valor));
  }, [i]);
  const pt = ordem.find((x) => x.pais === "PT");
  const pos = pt ? ordem.indexOf(pt) + 1 : null;
  const ue = i.ultimos.find((x) => x.pais === "EU");
  const anoMaisComum = useMemo(() => {
    const c = new Map<string, number>();
    for (const x of i.ultimos) c.set(x.ano, (c.get(x.ano) ?? 0) + 1);
    return [...c.entries()].sort((a, b) => b[1] - a[1] || b[0].localeCompare(a[0]))[0]?.[0];
  }, [i]);

  // Classes do mapa: cinco grupos com o mesmo número de países, do valor mais baixo ao mais alto
  const classe = useMemo(() => {
    const crescente = [...ordem].sort((a, b) => a.valor - b.valor);
    const m = new Map<string, number>();
    crescente.forEach((x, k) => m.set(x.pais, Math.min(4, Math.floor((k * 5) / crescente.length))));
    return m;
  }, [ordem]);

  const desenho = useMemo(() => {
    if (!mod) return null;
    const col = mod.MUNDO.objects.paises as GeometryCollection;
    const todos = feature(mod.MUNDO, col) as unknown as { features: (GeoPermissibleObjects & { id?: string })[] };
    const proj = geoEqualEarth().rotate([-10, 0]).fitWidth(LARGURA, todos as unknown as GeoPermissibleObjects);
    const caminho = geoPath(proj).digits(1);
    const [[x0, y0], [x1, y1]] = caminho.bounds(todos as unknown as GeoPermissibleObjects);
    const formas = todos.features.map((f) => ({ id: String(f.id), d: caminho(f) ?? "" })).filter((f) => f.d);
    const ilhas = ["CV", "ST", "TL"].filter((k) => !formas.some((f) => f.id === k)).map((k) => {
      const ll = mod.PONTOS_MUNDO[k];
      const p = ll ? proj(ll) : null;
      return p ? { id: k, x: p[0], y: p[1] } : null;
    }).filter((p) => p !== null);
    return { vista: `${Math.floor(x0)} ${Math.floor(y0)} ${Math.ceil(x1 - x0)} ${Math.ceil(y1 - y0)}`, formas, ilhas };
  }, [mod]);

  const valorDe = (iso: string) => i.ultimos.find((x) => x.pais === iso);
  const atributos = (iso: string) => {
    const c = classe.get(iso);
    return {
      "data-c": c === undefined ? "sem" : String(c),
      "data-pt": iso === "PT" ? "" : undefined,
      onPointerEnter: () => c !== undefined && setAtivo(iso),
      onPointerLeave: () => setAtivo(null),
      onClick: () => c !== undefined && setAtivo(iso),
    };
  };
  const dica = ativo ? valorDe(ativo) : null;

  // O gráfico ao longo dos anos: Portugal e os escolhidos
  const linhas = useMemo(() => {
    const s = series?.[i.id];
    if (!s) return null;
    const paises = ["PT", ...comparar.filter((c) => c !== "PT")];
    const anos = [...new Set(paises.flatMap((p) => Object.keys(s[p] ?? {})))].sort();
    if (anos.length < 2) return null;
    const vs = paises.flatMap((p) => Object.values(s[p] ?? {}));
    let lo = Math.min(...vs), hi = Math.max(...vs);
    if (lo > 0 && lo < hi * 0.35) lo = 0;
    // Marcas redondas (1, 2 ou 5 vezes uma potência de 10)
    const bruto = (hi - lo) / 4 || 1;
    const pot = 10 ** Math.floor(Math.log10(bruto));
    const passo = [1, 2, 5, 10].map((m) => m * pot).find((x) => x >= bruto) ?? 10 * pot;
    lo = Math.floor(lo / passo) * passo;
    hi = Math.ceil(hi / passo) * passo;
    const w = 760, h = 300, e = 48, d = 20, topo = 16, base = h - 28;
    const x = (a: string) => e + ((w - e - d) * (Number(a) - Number(anos[0]))) / (Number(anos.at(-1)) - Number(anos[0]));
    const y = (v: number) => base - ((v - lo) / (hi - lo || 1)) * (base - topo);
    const caminhos = paises.map((p) => {
      const v = s[p] ?? {};
      const pts = anos.filter((a) => v[a] !== undefined);
      let dd = "";
      pts.forEach((a, k) => { dd += `${k && Number(a) - Number(pts[k - 1]) === 1 ? "L" : "M"}${x(a).toFixed(1)},${y(v[a]).toFixed(1)}`; });
      const fim = pts.at(-1);
      return { p, d: dd, fim: fim ? { x: x(fim), y: y(v[fim]), v: v[fim] } : null };
    });
    const marcas: number[] = [];
    for (let m = lo; m <= hi + passo / 2; m += passo) marcas.push(Math.round(m / passo) * passo);
    return { w, h, e, d, base, topo, anos, caminhos, marcas, y, x };
  }, [series, i, comparar]);

  const opcoesComparar = ["EU", ...ordem.map((x) => x.pais).filter((p) => p !== "PT")];

  return (
    <div className="mn">
      <div className="mn-escolha" role="group" aria-label="Indicador">
        {GRUPOS.map((g) => {
          const itens = g.ids.map((x) => indicadores.find((y) => y.id === x)).filter((x): x is IndicadorLeve => !!x);
          if (!itens.length) return null;
          return (
            <div key={g.nome} className="mn-grupo">
              <span className="mn-grupo-nome">{g.nome}</span>
              <div className="mn-chips">
                {itens.map((x) => <button key={x.id} type="button" className="chip" aria-pressed={x.id === i.id} onClick={() => setId(x.id)}>{x.nome}</button>)}
              </div>
            </div>
          );
        })}
      </div>

      <section className="mn-destaque" aria-live="polite" aria-label={i.nome}>
        <div className="mn-destaque-texto">
          <h2>{i.nome}</h2>
          <p className="mn-descricao">{i.descricao}</p>
          {pt && (
            <p className="mn-pt">
              <span>Portugal</span>
              <strong>{numero(pt.valor, i.casas)}</strong>
              <small>{i.unidade}, {pt.ano}</small>
            </p>
          )}
          {pos && (
            <p className="mn-posicao">
              <b>{pos}.º</b> de {ordem.length} países
              <span>{i.polaridade === "neutra" ? ", do valor mais alto para o mais baixo" : ", do melhor para o pior"}</span>
            </p>
          )}
          {ue && <p className="mn-ue">União Europeia: {valorTexto(ue.valor, i)} ({ue.ano})</p>}
        </div>
        <figure className="mn-mapa">
          {desenho ? (
            <svg viewBox={desenho.vista} role="img" aria-label={`${i.nome}: ${ordem.slice(0, 5).map((x) => `${nome(x.pais)} ${numero(x.valor, i.casas)}`).join(", ")}`}>
              <g>{desenho.formas.map((f) => <path key={f.id} d={f.d} className="mn-pais" {...atributos(f.id)} />)}</g>
              <g>{desenho.ilhas.map((p) => <circle key={p.id} cx={p.x} cy={p.y} r={5} className="mn-pais" {...atributos(p.id)} />)}</g>
            </svg>
          ) : <div className="mapa-a-carregar" aria-hidden="true" style={{ aspectRatio: "1000 / 469" }} />}
          <figcaption className="mn-dica">
            {dica ? <><strong>{nome(dica.pais)}</strong> {valorTexto(dica.valor, i)} ({dica.ano})</> : "Os países escolhidos, do valor mais baixo (claro) ao mais alto (escuro). Passe o rato ou carregue num país."}
          </figcaption>
        </figure>
      </section>

      <div className="mn-duas">
        <section aria-labelledby="mn-lista-titulo">
          <h3 id="mn-lista-titulo" className="mn-sub">{i.polaridade === "neutra" ? "Do mais alto para o mais baixo" : "Do melhor para o pior"}</h3>
          <ol className="mn-lista">
            {(() => {
              const max = Math.max(...ordem.map((x) => Math.abs(x.valor)), Math.abs(ue?.valor ?? 0)) || 1;
              return ordem.map((x, k) => (
                <li key={x.pais} data-pt={x.pais === "PT" || undefined}>
                  <span className="mn-lista-n">{k + 1}</span>
                  <span className="mn-lista-nome">{nome(x.pais)}{x.ano !== anoMaisComum && <small> {x.ano}</small>}</span>
                  <span className="mn-lista-pista" aria-hidden="true">
                    <span style={{ width: `${(Math.abs(x.valor) / max) * 100}%` }} data-neg={x.valor < 0 || undefined} />
                    {ue && ue.valor >= 0 && <i style={{ left: `${(ue.valor / max) * 100}%` }} />}
                  </span>
                  <span className="mn-lista-valor">{numero(x.valor, i.casas)}</span>
                </li>
              ));
            })()}
          </ol>
          {ue && ue.valor >= 0 && <p className="mn-nota"><i className="mn-chave-ue" aria-hidden="true" /> A linha vertical é a União Europeia.</p>}
        </section>

        <section aria-labelledby="mn-tempo-titulo">
          <h3 id="mn-tempo-titulo" className="mn-sub">Ao longo dos anos</h3>
          <div className="mn-chips mn-comparar" role="group" aria-label="Comparar Portugal com">
            {opcoesComparar.map((p) => {
              const k = comparar.indexOf(p);
              return (
                <button key={p} type="button" className="chip mn-chip-pais" aria-pressed={k >= 0} style={k >= 0 ? { "--mn-cor": CORES_LINHAS[k] } as React.CSSProperties : undefined}
                  onClick={() => setComparar((c) => (c.includes(p) ? c.filter((x) => x !== p) : c.length < 3 ? [...c, p] : [...c.slice(1), p]))}>
                  {nome(p)}
                </button>
              );
            })}
          </div>
          {linhas ? (
            <svg className="mn-linhas" viewBox={`0 0 ${linhas.w} ${linhas.h}`} role="img" aria-label={`${i.nome}: Portugal${comparar.length ? `, ${comparar.map(nome).join(", ")}` : ""}, ${linhas.anos[0]} a ${linhas.anos.at(-1)}`}>
              {linhas.marcas.map((m) => (
                <g key={m}>
                  <line x1={linhas.e} x2={linhas.w - linhas.d} y1={linhas.y(m)} y2={linhas.y(m)} className="mn-grelha" />
                  <text x={linhas.e - 8} y={linhas.y(m) + 4} textAnchor="end" className="mn-eixo">{numero(m, Number.isInteger(m) ? 0 : 1)}</text>
                </g>
              ))}
              {linhas.anos.filter((a, k) => k === 0 || k === linhas.anos.length - 1 || (Number(a) % 5 === 0 && Number(linhas.anos.at(-1)) - Number(a) >= 3 && Number(a) - Number(linhas.anos[0]) >= 3)).map((a) => (
                <text key={a} x={linhas.x(a)} y={linhas.h - 6} textAnchor="middle" className="mn-eixo">{a}</text>
              ))}
              {[...linhas.caminhos].reverse().map((c) => {
                const k = comparar.indexOf(c.p);
                return (
                  <g key={c.p} className={c.p === "PT" ? "mn-linha-pt" : "mn-linha"} style={{ "--mn-cor": c.p === "PT" ? "var(--azulejo)" : CORES_LINHAS[k] } as React.CSSProperties}>
                    <path d={c.d} />
                    {c.fim && <circle cx={c.fim.x} cy={c.fim.y} r={c.p === "PT" ? 5 : 3.5} />}
                  </g>
                );
              })}
            </svg>
          ) : <div className="mapa-a-carregar" aria-hidden="true" style={{ aspectRatio: "760 / 300" }} />}
          <ul className="mn-legenda">
            <li style={{ "--mn-cor": "var(--azulejo)" } as React.CSSProperties}><i aria-hidden="true" />Portugal</li>
            {comparar.map((p, k) => <li key={p} style={{ "--mn-cor": CORES_LINHAS[k] } as React.CSSProperties}><i aria-hidden="true" />{nome(p)}</li>)}
          </ul>
        </section>
      </div>
      <p className="mn-fonte-indicador">Banco Mundial: <a href={i.url} rel="noopener">{i.nome}</a> ({i.id}).</p>
    </div>
  );
}
