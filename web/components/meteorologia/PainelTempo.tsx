"use client";

/**
 * O tempo em Portugal, num painel com a cor do céu: à esquerda, o mapa com o céu e as temperaturas de cada
 * capital de distrito e de cada ilha; à direita, a previsão do local escolhido, com os cinco dias numa lista
 * (a barra de cada dia vai da mínima à máxima, na escala dos cinco dias). Escolher um dia na lista muda o mapa;
 * tocar numa localidade do mapa muda o local. O fundo do painel segue o céu do local e do dia escolhidos.
 */
import { aPartirDe, useDesdeHoje } from "@/lib/useDesdeHoje";
import { emLugar } from "@/lib/lugares";
import { useMemo, useState } from "react";

import { ANGULO_RUMO, ceuDoTipo, classeUv, NIVEIS_AVISO, RUMOS, VENTO } from "@/lib/meteoClasses";
import type { Aviso, DiaMar, DiaPrevisao, LocalTempo } from "@/lib/meteorologia";
import { CEUS, corTemp } from "@/lib/ceus";
import { MAPA_TEMPO, ponto, TEMPO_ALTURA, TEMPO_LARGURA } from "@/lib/mapaTempo";

import { MapaZoom, type Caixa } from "../MapaZoom";
import { useLargura } from "@/lib/useLargura";
import { IconeTempo } from "./IconeTempo";
import { ComoLer } from "@/components/Info";

/** Num ecrã estreito o mapa mostra só o continente (as ilhas passam para a lista por baixo). */
const TODO: Caixa = [0, 0, TEMPO_LARGURA, TEMPO_ALTURA], SO_CONTINENTE: Caixa = [286, 8, 348, 624];

const SEMANA = new Intl.DateTimeFormat("pt-PT", { timeZone: "UTC", weekday: "long" });
const DIA_MES = new Intl.DateTimeFormat("pt-PT", { timeZone: "UTC", day: "numeric", month: "long" });
const dt = (d: string) => new Date(`${d}T12:00:00Z`);
const grau = (v: number | null) => (v === null ? "—" : `${Math.round(v)}°`.replace("-", "−"));
const CURTOS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const nomeDia = (d: string, k: number, curto = false) =>
  k === 0 ? "Hoje" : k === 1 ? "Amanhã" : curto ? CURTOS[dt(d).getUTCDay()] : SEMANA.format(dt(d)).replace(/-feira$/, "").replace(/^./, (c) => c.toUpperCase());

/** No mapa: uma localidade por distrito (a capital) e todas as ilhas. */
const CAPITAIS = new Set(["Aveiro", "Beja", "Braga", "Bragança", "Castelo Branco", "Coimbra", "Évora", "Faro", "Guarda", "Leiria", "Lisboa", "Portalegre", "Porto", "Santarém", "Setúbal", "Viana do Castelo", "Vila Real", "Viseu"]);
/** Rótulos à esquerda do ícone, onde à direita há outra cidade. */
const A_ESQUERDA = new Set(["Viana do Castelo", "Porto", "Aveiro", "Coimbra", "Leiria", "Lisboa", "Faro", "Vila do Porto", "Funchal", "Santa Cruz das Flores", "Velas"]);
/** Nos Açores, o nome da ilha de cada localidade do IPMA. */
const ILHA: Record<string, string> = {
  "Santa Cruz das Flores": "Flores", "Vila do Corvo": "Corvo", Horta: "Faial", Madalena: "Pico", Velas: "São Jorge",
  "Santa Cruz da Graciosa": "Graciosa", "Angra do Heroísmo": "Terceira", "Ponta Delgada": "São Miguel", "Vila do Porto": "Santa Maria",
};
/** A área de aviso do IPMA de cada localidade das ilhas; no continente, a área é o distrito. */
const AREA_ILHA: Record<string, string> = {
  "Santa Cruz das Flores": "AOC", "Vila do Corvo": "AOC",
  Horta: "ACE", Madalena: "ACE", Velas: "ACE", "Santa Cruz da Graciosa": "ACE", "Angra do Heroísmo": "ACE",
  "Ponta Delgada": "AOR", "Vila do Porto": "AOR",
  Funchal: "MCS", "Porto Santo": "MPS",
};
const areaDe = (l: { nome: string; regiao: string }) => AREA_ILHA[l.nome] ?? l.regiao;
/** O ponto do mar de cada localidade da costa (o nome do IPMA sem «, costa»). */
const MAR_DE: Record<string, string> = { Lisboa: "Lisboa", Porto: "Porto", Faro: "Faro", Sines: "Sines", Sagres: "Sagres", "Viana do Castelo": "Viana do Castelo", Funchal: "Funchal", "Porto Santo": "Porto Santo", "Ponta Delgada": "Ponta Delgada", Horta: "Horta", "Santa Cruz das Flores": "Santa Cruz das Flores", Aveiro: "Figueira da Foz", Leiria: "Figueira da Foz", Setúbal: "Sines" };

/** A ordem dos níveis de aviso. */
const NIVEL: Record<string, number> = { amarelo: 1, laranja: 2, vermelho: 3 };

export function PainelTempo({ datas: datasLidas, locais, valores: valoresLidos, tipos, uv, mar, avisos }: {
  datas: string[];
  locais: LocalTempo[];
  valores: Record<string, DiaPrevisao[]>;
  tipos: Record<string, string>;
  uv?: Record<string, Record<string, number>>;
  mar?: { datas: string[]; locais: LocalTempo[]; valores: Record<string, DiaMar[]> };
  avisos: Aviso[];
}) {
  const { datas, valores } = aPartirDe(datasLidas, valoresLidos, useDesdeHoje(datasLidas));
  const [escolhido, setK] = useState(0);
  const k = Math.min(escolhido, datas.length - 1);
  const [id, setId] = useState(() => locais.find((l) => l.nome === "Lisboa")?.id ?? locais[0].id);
  const [sobre, setSobre] = useState<string | null>(null);
  const [caixaMapa, larguraMapa] = useLargura<HTMLDivElement>(640);
  const local = locais.find((l) => l.id === id)!;
  const dias = valores[id] ?? [];
  const d = dias[k];
  const ceu = d ? ceuDoTipo(d[3]) : "nublado";
  const [c1, c2, brilho] = CEUS[ceu];
  const noMapa = locais.filter((l) => CAPITAIS.has(l.nome) || l.regiao === "30");
  const acores = locais.filter((l) => l.regiao === "20").sort((a, b) => a.lon - b.lon);
  const ilhasLista = [...locais.filter((l) => l.regiao === "30"), ...acores];
  const continente = locais.filter((l) => !["20", "30"].includes(l.regiao)).sort((a, b) => a.nome.localeCompare(b.nome, "pt"));
  const ilhas = (r: string) => locais.filter((l) => l.regiao === r);

  // Os avisos que tocam o dia escolhido, por região (o nível mais alto)
  const avisoDia = useMemo(() => {
    const ini = Date.parse(`${datas[k]}T00:00:00Z`);
    const fim = ini + 86400000;
    const res: Record<string, string> = {};
    const chave = (a: Aviso) => (a.regiao === "20" || a.regiao === "30" ? a.area : a.regiao);
    for (const a of avisos) {
      if (Date.parse(a.inicio) < fim && Date.parse(a.fim) > ini && (NIVEL[a.nivel] ?? 0) > (NIVEL[res[chave(a)]] ?? 0)) res[chave(a)] = a.nivel;
    }
    return res;
  }, [avisos, datas, k]);

  // Os avisos da área deste local no dia escolhido, sem repetir o mesmo tipo
  const alertas = useMemo(() => {
    const ini = Date.parse(`${datas[k]}T00:00:00Z`);
    const fim = ini + 86400000;
    const area = areaDe(local);
    const vistos = new Map<string, Aviso>();
    for (const a of avisos) {
      const chave = a.regiao === "20" || a.regiao === "30" ? a.area : a.regiao;
      if (chave !== area || Date.parse(a.inicio) >= fim || Date.parse(a.fim) <= ini) continue;
      const atual = vistos.get(a.tipo);
      if (!atual || (NIVEL[a.nivel] ?? 0) > (NIVEL[atual.nivel] ?? 0)) vistos.set(a.tipo, a);
    }
    return [...vistos.values()];
  }, [avisos, datas, k, local]);

  // A escala da barra das temperaturas: da mínima à máxima dos cinco dias deste local
  const tmin = Math.min(...dias.flatMap((x) => (x && x[0] !== null ? [x[0]] : [])));
  const tmax = Math.max(...dias.flatMap((x) => (x && x[1] !== null ? [x[1]] : [])));
  const pos = (v: number) => ((v - tmin) / Math.max(tmax - tmin, 1)) * 100;
  const uvHoje = uv?.[datas[k]]?.[id];
  const pontoMar = mar?.locais.find((l) => l.nome.replace(/, [Cc]osta$/, "") === MAR_DE[local.nome]);
  const kMar = mar ? mar.datas.indexOf(datas[k]) : -1;
  const m = pontoMar && kMar >= 0 ? mar!.valores[pontoMar.id]?.[kMar] : null;
  const detalhe = sobre ? locais.find((l) => l.id === sobre) : null;

  return (
    <div className="painel-tempo" style={{ "--ceu-1": c1, "--ceu-2": c2, "--brilho": brilho } as React.CSSProperties} data-ceu={ceu}>
      <div className="pt-mapa">
        {/* Num ecrã estreito, o CSS recorta o mapa ao continente (consultas de contentor) e as ilhas passam para a lista por baixo */}
        <div className="pt-mapa-caixa" ref={caixaMapa}>
        <MapaZoom vista={larguraMapa < 560 ? SO_CONTINENTE : TODO} max={5} role="group" aria-label={`Mapa do tempo previsto para ${nomeDia(datas[k], k).toLowerCase()}, ${DIA_MES.format(dt(datas[k]))}`}>
          {(["acores", "madeira"] as const).map((p) => {
            const [x, y, w, h] = MAPA_TEMPO[p].caixa;
            return (
              <g key={p} className="pt-so-largo">
                <rect className="pt-caixa" x={x - 6} y={y - 22} width={w + 12} height={h + 32 + (p === "acores" ? 104 : 0)} rx={14} />
              </g>
            );
          })}
          {(["continente", "acores", "madeira"] as const).map((p) => <path key={p} className={`pt-terra${p === "continente" ? "" : " pt-so-largo"}`} d={MAPA_TEMPO[p].d} />)}
          {/* Açores: um ponto em cada ilha e, por baixo, uma ficha por ilha (as ilhas do grupo central estão demasiado juntas) */}
          {acores.map((l) => {
            const [x, y] = ponto(l.regiao, l.lat, l.lon);
            return <circle key={`p${l.id}`} className={`pt-so-largo pt-ilha-ponto${l.id === id ? " ativo" : ""}`} cx={x} cy={y} r={l.id === id ? 4 : 2.6} />;
          })}
          {acores.map((l, i) => {
            const v = valores[l.id]?.[k];
            if (!v) return null;
            const [bx, by] = MAPA_TEMPO.acores.caixa;
            const x = bx + 4 + (i % 3) * 90;
            const y = by + 168 + Math.floor(i / 3) * 32;
            const aviso = avisoDia[areaDe(l)];
            return (
              <g key={`f${l.id}`} className={`pt-so-largo pt-ficha${l.id === id ? " ativa" : ""}`} transform={`translate(${x} ${y})`} onClick={() => setId(l.id)} onPointerEnter={() => setSobre(l.id)} onPointerLeave={() => setSobre(null)}>
                <rect className="pt-ficha-fundo" x={-2} y={-15} width={86} height={28} rx={8} />
                {aviso && <rect className={`pt-ficha-aviso pt-aviso-${aviso}`} x={-2} y={-15} width={86} height={28} rx={8} />}
                <IconeTempo ceu={ceuDoTipo(v[3])} tamanho={22} x={0} y={-12} />
                <text className="pt-ficha-nome" x={25} y={-2}>{ILHA[l.nome] ?? l.nome}</text>
                <text className="pt-ficha-temp" x={25} y={9}>{grau(v[1])} {grau(v[0])}</text>
              </g>
            );
          })}
          {noMapa.map((l) => {
            const v = valores[l.id]?.[k];
            if (!v) return null;
            const [x, y] = ponto(l.regiao, l.lat, l.lon);
            const esq = A_ESQUERDA.has(l.nome);
            const ativo = l.id === id;
            const aviso = avisoDia[areaDe(l)];
            const s = l.regiao === "20" || l.regiao === "30" ? 26 : 32;
            return (
              <g
                key={l.id}
                className={`pt-cidade${ativo ? " ativa" : ""}${l.regiao === "30" ? " pt-so-largo" : ""}`}
                transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`}
                onClick={() => setId(l.id)}
                onPointerEnter={() => setSobre(l.id)}
                onPointerLeave={() => setSobre(null)}
              >
                <g className="mapa-zoom-fixo">
                <circle className="pt-alvo" r={22} />
                {aviso && <circle className={`pt-aviso pt-aviso-${aviso}`} r={s / 2 + 3} />}
                <circle className="pt-ponto" r={2.4} />
                <IconeTempo ceu={ceuDoTipo(v[3])} tamanho={s} x={-s / 2} y={-s / 2 - 2} />
                <text className="pt-temp" x={esq ? -s / 2 - 3 : s / 2 + 3} y={-1} textAnchor={esq ? "end" : "start"}>{grau(v[1])}</text>
                <text className="pt-temp-min" x={esq ? -s / 2 - 3 : s / 2 + 3} y={12} textAnchor={esq ? "end" : "start"}>{grau(v[0])}</text>
                </g>
              </g>
            );
          })}
        </MapaZoom>
        </div>
        <ul className="pt-ilhas">
            {ilhasLista.map((l) => {
              const v = valores[l.id]?.[k];
              return v && (
                <li key={l.id}>
                  <button type="button" className={l.id === id ? "ativa" : undefined} data-aviso={avisoDia[areaDe(l)]} onClick={() => setId(l.id)}>
                    <span>{ILHA[l.nome] ?? l.nome}</span>
                    <IconeTempo ceu={ceuDoTipo(v[3])} tamanho={26} />
                    <b>{grau(v[1])}</b>
                  </button>
                </li>
              );
            })}
        </ul>
        <p className="pt-mapa-nota" aria-live="polite">
          {detalhe && valores[detalhe.id]?.[k]
            ? <><b>{detalhe.nome}</b>: {(tipos[String(valores[detalhe.id]![k]![3])] ?? "").toLowerCase()}, {grau(valores[detalhe.id]![k]![0])} a {grau(valores[detalhe.id]![k]![1])}</>
            : <>{nomeDia(datas[k], k)}, {DIA_MES.format(dt(datas[k]))}. Toque numa localidade para ver a sua previsão.</>}
          <ComoLer>No mapa, o número grande é a temperatura máxima e o pequeno a mínima. Na lista dos dias, a barra vai da mínima à máxima, na mesma escala para todos os dias: quanto mais à direita, mais quente.</ComoLer>
        </p>
      </div>

      <div className="pt-painel">
        <label className="pt-local">
          <span className="sr-only">Localidade</span>
          <select value={id} onChange={(e) => setId(e.target.value)}>
            <optgroup label="Continente">{continente.map((l) => <option key={l.id} value={l.id}>{l.nome}</option>)}</optgroup>
            <optgroup label="Madeira">{ilhas("30").map((l) => <option key={l.id} value={l.id}>{l.nome}</option>)}</optgroup>
            <optgroup label="Açores">{ilhas("20").map((l) => <option key={l.id} value={l.id}>{l.nome}</option>)}</optgroup>
          </select>
        </label>
        {d && (
          <div className="pt-agora" key={`${id}-${k}`}>
            <p className="pt-quando">{nomeDia(datas[k], k)}, {DIA_MES.format(dt(datas[k]))}</p>
            <div className="pt-grande">
              <IconeTempo ceu={ceu} tamanho={92} titulo={tipos[String(d[3])]} />
              <p className="pt-max">{grau(d[1])}</p>
              <p className="pt-min">mín. {grau(d[0])}</p>
            </div>
            <p className="pt-descricao">{tipos[String(d[3])]}</p>
            {alertas.length > 0 && (
              <ul className="pt-alertas">
                {alertas.map((a, i) => (
                  <li key={i} style={{ "--cor": NIVEIS_AVISO.find((n) => n.id === a.nivel)?.cor } as React.CSSProperties}>
                    Aviso {a.nivel} de {a.tipo.toLowerCase()}
                  </li>
                ))}
              </ul>
            )}
            <ul className="pt-dados">
              {d[2] !== null && (
                <li>
                  <span>Chuva</span>
                  <b>{Math.round(d[2])}&nbsp;%</b>
                  <i className="pt-chuva" aria-hidden="true"><i style={{ height: `${d[2]}%` }} /></i>
                </li>
              )}
              {VENTO[d[4]] && (
                <li>
                  <span>Vento</span>
                  <b>{VENTO[d[4]]}</b>
                  <svg className="pt-bussola" viewBox="-20 -20 40 40" aria-hidden="true">
                    <circle r={17} />
                    <text y={-9.5} textAnchor="middle">N</text>
                    {ANGULO_RUMO[d[5]] !== undefined && <path d="M0,-11 L4,6 L0,3 L-4,6 Z" transform={`rotate(${ANGULO_RUMO[d[5]] + 180})`} />}
                  </svg>
                  <small>{RUMOS[d[5]] ? `de ${RUMOS[d[5]]}` : ""}</small>
                </li>
              )}
              {uvHoje !== undefined && (
                <li>
                  <span>Ultravioleta</span>
                  <b>{uvHoje.toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: 1 })}</b>
                  <svg className="pt-uv" viewBox="-22 -22 44 26" aria-hidden="true">
                    <path className="pt-uv-fundo" d="M-18,0 A18,18 0 0 1 18,0" />
                    <path className="pt-uv-valor" d="M-18,0 A18,18 0 0 1 18,0" pathLength={100} strokeDasharray={`${Math.min(uvHoje / 11, 1) * 100} 100`} style={{ stroke: classeUv(uvHoje).cor }} />
                  </svg>
                  <small>{classeUv(uvHoje).rotulo.replace(/ \(.*\)$/, "").toLowerCase()}</small>
                </li>
              )}
              {m && (
                <li>
                  <span>Mar</span>
                  <b>{m[1] !== null ? `${m[1].toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: 1 })} m` : "—"}</b>
                  <svg className="pt-onda" viewBox="0 0 40 16" aria-hidden="true"><path d={`M0 8 Q5 ${8 - Math.min((m[1] ?? 0) * 3, 7)} 10 8 T20 8 T30 8 T40 8`} /></svg>
                  <small>{m[6] !== null ? `água a ${Math.round(m[6])} °C` : ""}</small>
                </li>
              )}
            </ul>
          </div>
        )}
        <ol className="pt-dias" aria-label={`Próximos dias ${emLugar(local.nome)}`}>
          {dias.map((x, j) => x && (
            <li key={datas[j]}>
              <button type="button" className={j === k ? "ativo" : undefined} aria-pressed={j === k} onClick={() => setK(j)}>
                <span className="pt-dia">{nomeDia(datas[j], j, true)}</span>
                <IconeTempo ceu={ceuDoTipo(x[3])} tamanho={30} titulo={tipos[String(x[3])]} />
                <span className="pt-prob">{x[2] !== null && x[2] >= 20 ? `${Math.round(x[2])} %` : ""}</span>
                <span className="pt-dia-min">{grau(x[0])}</span>
                <span className="pt-barra" aria-hidden="true">
                  {x[0] !== null && x[1] !== null && (
                    <i style={{ left: `${pos(x[0])}%`, width: `${Math.max(pos(x[1]) - pos(x[0]), 4)}%`, background: `linear-gradient(90deg, ${corTemp(x[0])}, ${corTemp(x[1])})` }} />
                  )}
                </span>
                <span className="pt-dia-max">{grau(x[1])}</span>
              </button>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
