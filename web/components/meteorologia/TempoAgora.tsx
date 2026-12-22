"use client";

/**
 * O tempo medido nas estações do IPMA, hora a hora, nas últimas 24 horas: o mapa (continente, Açores e Madeira) com a
 * temperatura, o vento (setas no sentido para onde sopra), a humidade ou a chuva de cada estação, a barra das horas
 * que se arrasta ou se reproduz, os extremos da hora e as 24 horas da estação escolhida.
 */
import { MapaZoom } from "@/components/MapaZoom";
import { useEffect, useMemo, useRef, useState } from "react";

import { Info } from "@/components/Info";
import { ListaPendente, type OpcaoLista } from "@/components/ListaPendente";
import { Seletor } from "@/components/Seletor";
import { numero } from "@/lib/formato";
import { MAPA_TEMPO, ponto } from "@/lib/mapaTempo";
import { useObservacoes } from "@/lib/estacoesVivas";
import type { DadosObservacoes, Grandeza } from "@/lib/observacoesTipos";

const FMT_HORA = new Intl.DateTimeFormat("pt-PT", { timeZone: "Europe/Lisbon", hour: "numeric", hourCycle: "h23" });
const FMT_DIA = new Intl.DateTimeFormat("pt-PT", { timeZone: "Europe/Lisbon", day: "numeric", month: "long" });
const hora = (iso: string) => `${Number(FMT_HORA.format(new Date(iso)))}h`;
const dia = (iso: string) => FMT_DIA.format(new Date(iso));

const NBSP = " ";
const UNIDADES: Record<Grandeza, string> = { temperatura: `${NBSP}°C`, vento: `${NBSP}km/h`, humidade: `${NBSP}%`, chuva: `${NBSP}mm` };
const CASAS: Record<Grandeza, number> = { temperatura: 1, vento: 0, humidade: 0, chuva: 1 };
const fmt = (g: Grandeza, v: number) => `${numero(v, CASAS[g])}${UNIDADES[g]}`;

/** Rumo do IPMA (de onde vem o vento) → graus, e o nome. */
const RUMOS: Record<number, [number, string]> = {
  1: [0, "norte"], 9: [0, "norte"], 2: [45, "nordeste"], 3: [90, "leste"], 4: [135, "sueste"],
  5: [180, "sul"], 6: [225, "sudoeste"], 7: [270, "oeste"], 8: [315, "noroeste"],
};

// Escalas de cor (as cores vêm de variáveis CSS, com um passo próprio no modo escuro)
const mistura = (a: string, b: string, t: number) => `color-mix(in oklch, ${b} ${Math.round(Math.min(1, Math.max(0, t)) * 100)}%, ${a})`;
/** A escala da temperatura acompanha as 24 horas (do múltiplo de 5 abaixo do mínimo ao múltiplo de 5 acima do máximo). */
let TEMP: { min: number; max: number } = { min: 0, max: 30 };
function cor(g: Grandeza, v: number | null | undefined): string | undefined {
  if (v === null || v === undefined) return undefined;
  if (g === "temperatura") {
    const meio = (TEMP.min + TEMP.max) / 2, metade = (TEMP.max - TEMP.min) / 2;
    return v <= meio ? mistura("var(--ob-frio)", "var(--ob-meio)", (v - TEMP.min) / metade) : mistura("var(--ob-meio)", "var(--ob-quente)", (v - meio) / metade);
  }
  if (g === "humidade") return mistura("var(--ob-seco)", "var(--ob-humido)", (v - 20) / 80);
  if (g === "vento") return mistura("var(--ob-calmo)", "var(--ob-forte)", v / 50);
  return v > 0 ? mistura("var(--ob-chuva-0)", "var(--ob-chuva-1)", Math.sqrt(v / 6)) : undefined;
}
const ESCALAS: Record<Grandeza, { min: number; max: number; marcas: number[] }> = {
  temperatura: { min: 0, max: 30, marcas: [0, 10, 20, 30] },
  humidade: { min: 20, max: 100, marcas: [20, 40, 60, 80, 100] },
  vento: { min: 0, max: 50, marcas: [0, 10, 20, 30, 40, 50] },
  chuva: { min: 0, max: 6, marcas: [0, 1, 2, 4, 6] },
};

const NOMES: Record<Grandeza, string> = { temperatura: "Temperatura", vento: "Vento", humidade: "Humidade", chuva: "Chuva" };
const REGIOES = { continente: "Continente", acores: "Açores", madeira: "Madeira" } as const;
const CODIGO_REGIAO = { continente: "1", acores: "20", madeira: "30" } as const;

const fHora = new Intl.DateTimeFormat("pt-PT", { timeZone: "Europe/Lisbon", hour: "numeric", hourCycle: "h23" });
const fDia = new Intl.DateTimeFormat("pt-PT", { timeZone: "Europe/Lisbon", day: "numeric", month: "long" });

/** As medições da página ou, se o IPMA já publicou horas novas, as que se acabaram de ler: o quadro recomeça na hora mais recente. */
export function TempoAgora({ d: daPagina }: { d: DadosObservacoes }) {
  const d = useObservacoes(daPagina)!;
  const ultima = d.horas[d.horas.length - 1];
  return (
    <>
      <p className="ob-lead">Medições até às {fHora.format(new Date(ultima))}h de {fDia.format(new Date(ultima))}.</p>
      <Estacoes key={ultima} d={d} />
    </>
  );
}

function Estacoes({ d }: { d: DadosObservacoes }) {
  const n = d.horas.length;
  // A escala da temperatura destas 24 horas (fica igual em todas as horas, para se poder comparar)
  const todas = Object.values(d.valores.temperatura).flat().filter((v): v is number => v !== null);
  if (todas.length) {
    const lo = Math.floor(Math.min(...todas) / 5) * 5, hi = Math.max(lo + 10, Math.ceil(Math.max(...todas) / 5) * 5);
    TEMP = { min: lo, max: hi };
    ESCALAS.temperatura = { min: lo, max: hi, marcas: Array.from({ length: Math.round((hi - lo) / 5) + 1 }, (_, k) => lo + k * 5).filter((_, k, a) => a.length <= 6 || k % 2 === 0 || k === a.length - 1) };
  }
  const codigos = useMemo(() => Object.keys(d.estacoes).sort((a, b) => d.estacoes[a].nome.localeCompare(d.estacoes[b].nome, "pt")), [d]);
  const posicoes = useMemo(() => Object.fromEntries(codigos.map((c) => {
    const e = d.estacoes[c];
    return [c, ponto(CODIGO_REGIAO[e.regiao], e.lat, e.lon)];
  })) as Record<string, [number, number]>, [d, codigos]);

  // A hora mais recente com a temperatura de quase todas as estações
  const recente = useMemo(() => {
    const s = Object.values(d.valores.temperatura);
    const conta = (i: number) => s.filter((x) => x[i] !== null).length;
    const max = Math.max(...d.horas.map((_, i) => conta(i)));
    for (let i = n - 1; i >= 0; i--) if (conta(i) >= max * 0.85) return i;
    return n - 1;
  }, [d, n]);

  const [g, setG] = useState<Grandeza>("temperatura");
  const [h, setH] = useState(recente);
  const [aTocar, setATocar] = useState(false);
  const [aMeio, setAMeio] = useState(false);
  const [est, setEst] = useState(() => codigos.find((c) => d.estacoes[c].nome === "Lisboa (Geofísico)") ?? codigos[0]);
  const relogio = useRef<number | null>(null);
  const barras = useRef<HTMLDivElement>(null);
  const arrastar = useRef(false);
  // No telemóvel o mapa fica pequeno: os pontos e as setas crescem um terço para se verem
  const [k, setK] = useState(1);
  useEffect(() => {
    const m = window.matchMedia("(max-width: 640px)");
    const ver = () => setK(m.matches ? 1.4 : 1);
    ver();
    m.addEventListener("change", ver);
    return () => m.removeEventListener("change", ver);
  }, []);

  useEffect(() => {
    if (!aTocar) return;
    relogio.current = window.setInterval(() => {
      setH((k) => {
        if (k >= n - 1) { setATocar(false); setAMeio(false); return n - 1; }
        return k + 1;
      });
    }, 600);
    return () => { if (relogio.current) window.clearInterval(relogio.current); };
  }, [aTocar, n]);

  const irPara = (i: number) => { setATocar(false); setAMeio(i < n - 1); setH(i); };
  const indiceDaHora = (x: number) => {
    const r = barras.current?.getBoundingClientRect();
    if (!r || !r.width) return h;
    return Math.max(0, Math.min(n - 1, Math.floor(((x - r.left) / r.width) * n)));
  };

  const serie = d.valores[g];
  const comValor = codigos.filter((c) => serie[c]?.[h] !== null && serie[c]?.[h] !== undefined);
  const ordenados = [...comValor].sort((a, b) => (serie[b][h] as number) - (serie[a][h] as number));
  const choveu24 = useMemo(() => codigos
    .map((c) => ({ c, mm: (d.valores.chuva[c] ?? []).reduce<number>((s, v) => s + (v ?? 0), 0) }))
    .filter((x) => x.mm > 0)
    .sort((a, b) => b.mm - a.mm), [d, codigos]);

  // As barras das horas: a faixa entre o valor mais baixo e o mais alto (temperatura, humidade), o mais alto (vento) ou
  // quantas estações tiveram chuva (chuva)
  const faixas = d.horas.map((_, i) => {
    const vs = codigos.map((c) => serie[c]?.[i]).filter((v): v is number => v !== null && v !== undefined);
    if (!vs.length) return null;
    if (g === "chuva") return { de: 0, ate: vs.filter((v) => v > 0).length, total: vs.length };
    if (g === "vento") return { de: 0, ate: Math.max(...vs), total: vs.length };
    return { de: Math.min(...vs), ate: Math.max(...vs), total: vs.length };
  });
  const esc = ESCALAS[g];
  const altura = (v: number, f: { total: number }) => g === "chuva" ? (v / Math.max(1, f.total)) * 100 : ((Math.min(esc.max, Math.max(esc.min, v)) - esc.min) / (esc.max - esc.min)) * 100;

  const dica = (c: string) => {
    const e = d.estacoes[c];
    const v = serie[c]?.[h];
    if (v === null || v === undefined) return `${e.nome}: sem medição às ${hora(d.horas[h])}`;
    const r = d.valores.rumo[c]?.[h];
    const rumo = g === "vento" && r ? (RUMOS[r] ? `, de ${RUMOS[r][1]}` : "") : "";
    return `${e.nome}: ${fmt(g, v)}${rumo} às ${hora(d.horas[h])}`;
  };

  const extremos = (() => {
    if (g === "temperatura") return [
      { titulo: "Mais quente", lista: ordenados.slice(0, 3) },
      { titulo: "Mais frio", lista: [...ordenados].reverse().slice(0, 3) },
    ];
    if (g === "humidade") return [
      { titulo: "Mais húmido", lista: ordenados.slice(0, 3) },
      { titulo: "Mais seco", lista: [...ordenados].reverse().slice(0, 3) },
    ];
    if (g === "vento") return [{ titulo: "Mais vento", lista: ordenados.slice(0, 5) }];
    return [{ titulo: `Mais chuva às ${hora(d.horas[h])}`, lista: ordenados.filter((c) => (serie[c][h] as number) > 0).slice(0, 3) }];
  })();

  const destaque = g === "temperatura" && ordenados.length ? [ordenados[0], ordenados[ordenados.length - 1]] : [];
  const opcoes: OpcaoLista[] = (["continente", "acores", "madeira"] as const).flatMap((r) =>
    codigos.filter((c) => d.estacoes[c].regiao === r).map((c) => ({ valor: c, rotulo: d.estacoes[c].nome, grupo: REGIOES[r] })));

  return (
    <div className="ob">
      <div className="ob-heroi">
        <div className="ob-mapa-caixa">
          <MapaZoom className="ob-mapa" vista="0 0 640 640" max={8} role="img"
            aria-label={`Mapa de Portugal com as ${comValor.length} estações do IPMA com ${NOMES[g].toLowerCase()} medida às ${hora(d.horas[h])}`}>
            {(["acores", "madeira"] as const).map((p) => {
              const [x, y, w, ht] = MAPA_TEMPO[p].caixa;
              return (
                <g key={p}>
                  <rect className="ob-caixa" x={x - 6} y={y - 22} width={w + 12} height={ht + 32} rx={14} />
                  <text className="ob-caixa-nome" x={x + 4} y={y - 6}>{p === "acores" ? "Açores" : "Madeira"}</text>
                </g>
              );
            })}
            {(["continente", "acores", "madeira"] as const).map((p) => <path key={p} className="ob-terra" d={MAPA_TEMPO[p].d} />)}
            {codigos.map((c) => {
              const [x, y] = posicoes[c];
              const v = serie[c]?.[h];
              const ilha = d.estacoes[c].regiao !== "continente";
              if (v === null || v === undefined) {
                return <circle key={c} className="ob-sem" cx={x} cy={y} r={(ilha ? 1.6 : 2) * k}><title>{dica(c)}</title></circle>;
              }
              if (g === "vento") {
                const r = d.valores.rumo[c]?.[h];
                const graus = r && RUMOS[r] ? RUMOS[r][0] + 180 : null;
                if (graus === null || v === 0) {
                  return <circle key={c} className="ob-calma" cx={x} cy={y} r={2.6 * k} style={{ stroke: cor("vento", v) }}><title>{dica(c)}</title></circle>;
                }
                const L = (6 + Math.min(v, 60) * 0.34) * k;
                return (
                  <g key={c} className="ob-seta" style={{ transform: `translate(${x}px, ${y}px) rotate(${graus}deg)`, color: cor("vento", v), strokeWidth: 1.7 * k }}
                    data-escolhida={c === est ? "" : undefined}>
                    <title>{dica(c)}</title>
                    <path d={`M0,${(-L / 2).toFixed(1)}V${(L / 2).toFixed(1)}M${(-2.6 * k).toFixed(1)},${(L / 2 - 3.4 * k).toFixed(1)}L0,${(L / 2).toFixed(1)}L${(2.6 * k).toFixed(1)},${(L / 2 - 3.4 * k).toFixed(1)}`} />
                    <circle className="ob-alvo" r={7} onClick={() => setEst(c)} />
                  </g>
                );
              }
              const raio = (g === "chuva" ? (v > 0 ? 3 + Math.sqrt(v) * 4 : 2) : ilha ? 4 : 5.2) * k;
              return (
                <circle key={c} className="ob-ponto" data-zero={g === "chuva" && v === 0 ? "" : undefined} data-escolhida={c === est ? "" : undefined}
                  cx={x} cy={y} r={raio} style={{ fill: cor(g, v) }} onClick={() => setEst(c)}>
                  <title>{dica(c)}</title>
                </circle>
              );
            })}
            {destaque.map((c, k) => {
              const [x, y] = posicoes[c];
              const v = serie[c][h] as number;
              const esquerda = x > 540 || (d.estacoes[c].regiao !== "continente" && x > 200);
              return (
                <g key={`${c}-${k}`} className="ob-extremo" aria-hidden="true">
                  <circle cx={x} cy={y} r={7.5} />
                  <text x={esquerda ? x - 11 : x + 11} y={y + 4.5} textAnchor={esquerda ? "end" : "start"}>{numero(v, 1)}°</text>
                </g>
              );
            })}
          </MapaZoom>
        </div>

        <div className="ob-painel">
          <Seletor legenda="Medição" valor={g} onMudar={(v) => setG(v as Grandeza)}
            opcoes={(Object.keys(NOMES) as Grandeza[]).map((k) => ({ valor: k, rotulo: NOMES[k] }))}
            info={<>
              Temperatura do ar e humidade relativa no momento da observação; vento médio (as setas apontam para onde o vento sopra e
              crescem com a velocidade); chuva caída nessa hora. Cada estação mede o que o seu equipamento permite.
            </>} />
          <p className="ob-relogio" aria-live="polite">
            <span className="ob-relogio-hora">{hora(d.horas[h])}</span>
            <span className="ob-relogio-dia">
              {dia(d.horas[h])}, hora de Lisboa
              <small>{comValor.length} estações com {g === "chuva" ? "medição da chuva" : NOMES[g].toLowerCase()}</small>
            </span>
          </p>
          <div className="ob-extremos">
            {extremos.map((x) => (
              <div key={x.titulo} className="ob-extremos-grupo">
                <h3>{x.titulo}</h3>
                {x.lista.length ? (
                  <ol>
                    {x.lista.map((c) => (
                      <li key={c}>
                        <button type="button" onClick={() => setEst(c)} aria-pressed={c === est}>
                          <i style={{ background: cor(g, serie[c][h]) ?? "var(--linha)" }} aria-hidden="true" />
                          <span className="ob-extremo-nome">{d.estacoes[c].nome}</span>
                          <span className="ob-extremo-valor">{fmt(g, serie[c][h] as number)}</span>
                        </button>
                      </li>
                    ))}
                  </ol>
                ) : <p className="ob-vazio">Nenhuma estação registou chuva a esta hora.</p>}
              </div>
            ))}
            {g === "chuva" && (
              <div className="ob-extremos-grupo">
                <h3>
                  Mais chuva nas 24 horas
                  <Info sobre="a chuva nas 24 horas">A soma da chuva medida em cada hora destas 24 horas, em milímetros (litros por metro quadrado).</Info>
                </h3>
                {choveu24.length ? (
                  <ol>
                    {choveu24.slice(0, 3).map((x) => (
                      <li key={x.c}>
                        <button type="button" onClick={() => setEst(x.c)} aria-pressed={x.c === est}>
                          <i style={{ background: cor("chuva", x.mm) }} aria-hidden="true" />
                          <span className="ob-extremo-nome">{d.estacoes[x.c].nome}</span>
                          <span className="ob-extremo-valor">{fmt("chuva", x.mm)}</span>
                        </button>
                      </li>
                    ))}
                  </ol>
                ) : <p className="ob-vazio">Não choveu em nenhuma estação nestas 24 horas.</p>}
              </div>
            )}
          </div>
          {g !== "chuva" && (
            <div className="ob-legenda" aria-hidden="true">
              <span className={`ob-legenda-barra ob-legenda-${g}`} />
              <span className="ob-legenda-escala">
                {esc.marcas.map((m, k) => <span key={m}>{numero(m, 0)}{k === esc.marcas.length - 1 ? UNIDADES[g] : ""}</span>)}
              </span>
            </div>
          )}
        </div>

        <div className="ob-horas">
          <button type="button" className="ob-tocar" aria-pressed={aTocar}
            onClick={() => {
              if (aTocar) { setATocar(false); setAMeio(true); return; }
              if (!aMeio || h >= n - 1) setH(0);
              setAMeio(false);
              setATocar(true);
            }}>
            <svg viewBox="0 0 24 24" width={18} height={18} aria-hidden="true">
              {aTocar ? <path d="M8 5.5v13M16 5.5v13" /> : <path d="M8 5.2v13.6L19 12z" />}
            </svg>
            <span>{aTocar ? "Pausar" : aMeio && h < n - 1 ? "Continuar" : "Ver as 24 horas"}</span>
          </button>
          <div className="ob-horas-trilho"
            onPointerDown={(e) => {
              if (e.button !== 0) return;
              e.currentTarget.setPointerCapture(e.pointerId);
              arrastar.current = true;
              irPara(indiceDaHora(e.clientX));
            }}
            onPointerMove={(e) => { if (arrastar.current) { const i = indiceDaHora(e.clientX); if (i !== h) irPara(i); } }}
            onPointerUp={() => { arrastar.current = false; }}
            onPointerCancel={() => { arrastar.current = false; }}>
            <div className="ob-horas-barras" ref={barras} aria-hidden="true">
              {faixas.map((f, i) => {
                if (!f) return <span key={i} />;
                const base = g === "chuva" || g === "vento" ? 0 : altura(f.de, f);
                const topo = Math.max(base + 3, altura(f.ate, f));
                const fundo = g === "chuva" ? "var(--ob-chuva-1)" : g === "vento" ? cor("vento", f.ate)
                  : `linear-gradient(to top, ${cor(g, f.de)}, ${cor(g, f.ate)})`;
                return (
                  <span key={i} data-escolhida={i === h ? "" : undefined}>
                    <i style={{ bottom: `${base}%`, height: `${Math.min(100, topo) - base}%`, background: fundo }} />
                  </span>
                );
              })}
            </div>
            <input type="range" className="ob-horas-cursor" min={0} max={n - 1} step={1} value={h}
              onChange={(e) => irPara(Number(e.target.value))}
              aria-label="Hora" aria-valuetext={`${hora(d.horas[h])} de ${dia(d.horas[h])}`} />
            <div className="ob-horas-rotulos" aria-hidden="true">
              {d.horas.map((iso, i) => ((n - 1 - i) % 3 === 0) && (
                <span key={iso} style={{ left: `${((i + 0.5) / n) * 100}%` }} data-ultima={i === n - 1 ? "" : undefined}
                  data-seis={(n - 1 - i) % 6 === 0 ? "" : undefined}>{hora(iso)}</span>
              ))}
            </div>
          </div>
          <p className="ob-horas-nota">
            {g === "temperatura" ? "Cada barra vai da estação mais fria à mais quente nessa hora"
              : g === "humidade" ? "Cada barra vai da estação mais seca à mais húmida nessa hora"
                : g === "vento" ? "Cada barra é o vento mais forte nessa hora" : "Cada barra é o número de estações com chuva nessa hora"}
          </p>
        </div>
      </div>

      <Estacao d={d} est={est} h={h} opcoes={opcoes} onMudar={setEst} onHora={irPara} />
    </div>
  );
}

/** As 24 horas da estação escolhida: temperatura, humidade, vento (com o rumo) e chuva. */
function Estacao({ d, est, h, opcoes, onMudar, onHora }: {
  d: DadosObservacoes; est: string; h: number; opcoes: OpcaoLista[]; onMudar: (c: string) => void; onHora: (i: number) => void;
}) {
  const n = d.horas.length;
  const L = 300, A = 92, M = { e: 4, d: 4, t: 12, b: 4 };
  const x = (i: number) => M.e + ((L - M.e - M.d) * (i + 0.5)) / n;
  const passo = (L - M.e - M.d) / n;
  const e = d.estacoes[est];
  const quadros: Grandeza[] = ["temperatura", "humidade", "vento", "chuva"];
  return (
    <div className="ob-estacao">
      <div className="ob-estacao-cabeca">
        <h3 className="ob-estacao-titulo">As 24 horas de uma estação</h3>
        <ListaPendente rotulo="Estação" opcoes={opcoes} valor={est} onMudar={onMudar} procurar mostrarRotulo={false} />
        <p>{REGIOES[e.regiao]}</p>
      </div>
      <ul className="ob-estacao-quadros">
        {quadros.map((g) => {
          const s = d.valores[g][est];
          if (!s) return (
            <li key={g} data-sem="">
              <p className="ob-quadro-nome">{NOMES[g]}</p>
              <p className="ob-vazio">Esta estação não mede {g === "chuva" ? "a chuva" : g === "vento" ? "o vento" : `a ${NOMES[g].toLowerCase()}`}.</p>
            </li>
          );
          const vs = s.filter((v): v is number => v !== null);
          const v = s[h];
          let lo = g === "humidade" ? 0 : g === "temperatura" ? Math.floor(Math.min(...vs) - 1) : 0;
          let hi = g === "humidade" ? 100 : g === "temperatura" ? Math.ceil(Math.max(...vs) + 1) : Math.max(g === "chuva" ? 2 : 20, ...vs);
          if (g === "temperatura" && hi - lo < 4) { lo -= 2; hi += 2; }
          const y = (k: number) => M.t + (A - M.t - M.b) * (1 - (k - lo) / (hi - lo));
          const total = g === "chuva" ? vs.reduce((a, b) => a + b, 0) : null;
          return (
            <li key={g}>
              <p className="ob-quadro-nome">{NOMES[g]}</p>
              <p className="ob-quadro-valor">
                {v === null ? <span className="ob-vazio">sem medição às {hora(d.horas[h])}</span>
                  : <>{numero(v, CASAS[g])}<small>{UNIDADES[g]} às {hora(d.horas[h])}</small></>}
              </p>
              <svg viewBox={`0 0 ${L} ${A + 4}`} className="ob-quadro-grafico" role="img"
                aria-label={`${NOMES[g]} em ${e.nome} nas últimas 24 horas${vs.length ? `: entre ${fmt(g, Math.min(...vs))} e ${fmt(g, Math.max(...vs))}` : ""}${total !== null ? `; ${fmt("chuva", total)} no total` : ""}`}>
                <line className="ob-quadro-base" x1={0} x2={L} y1={A - M.b} y2={A - M.b} />
                {g === "temperatura" && lo < 0 && hi > 0 && <line className="ob-quadro-zero" x1={0} x2={L} y1={y(0)} y2={y(0)} />}
                {(g === "vento" || g === "chuva") ? s.map((k, i) => k === null ? null : (
                  <g key={i} onClick={() => onHora(i)}>
                    <rect className="ob-quadro-barra" x={x(i) - passo * 0.36} width={passo * 0.72} y={y(k)} height={Math.max(k > 0 ? 1.5 : 0, A - M.b - y(k))}
                      style={{ fill: g === "chuva" ? "var(--ob-chuva-1)" : cor("vento", k) }} data-escolhida={i === h ? "" : undefined}>
                      <title>{`${hora(d.horas[i])}: ${fmt(g, k)}${g === "vento" && d.valores.rumo[est]?.[i] && RUMOS[d.valores.rumo[est][i] as number] ? `, de ${RUMOS[d.valores.rumo[est][i] as number][1]}` : ""}`}</title>
                    </rect>
                    {g === "vento" && k > 0 && d.valores.rumo[est]?.[i] && RUMOS[d.valores.rumo[est][i] as number] && (
                      <path className="ob-quadro-rumo" transform={`translate(${x(i).toFixed(1)} ${(y(k) - 6).toFixed(1)}) rotate(${RUMOS[d.valores.rumo[est][i] as number][0] + 180})`}
                        d="M0,-3.6V3.6M-2.2,1.2L0,3.6L2.2,1.2" />
                    )}
                  </g>
                )) : (
                  <>
                    <path className={`ob-quadro-linha ob-quadro-${g}`}
                      d={s.map((k, i) => (k === null ? "" : `${i === 0 || s[i - 1] === null ? "M" : "L"}${x(i).toFixed(1)},${y(k).toFixed(1)}`)).join("")} />
                    {s.map((k, i) => k === null ? null : (
                      <circle key={i} className="ob-quadro-alvo" cx={x(i)} cy={y(k)} r={passo / 2} onClick={() => onHora(i)}>
                        <title>{`${hora(d.horas[i])}: ${fmt(g, k)}`}</title>
                      </circle>
                    ))}
                  </>
                )}
                <line className="ob-quadro-agora" x1={x(h)} x2={x(h)} y1={M.t - 6} y2={A - M.b} />
                {v !== null && g !== "vento" && g !== "chuva" && <circle className="ob-quadro-ponto" cx={x(h)} cy={y(v)} r={4} style={{ fill: cor(g, v) }} />}
              </svg>
              <p className="ob-quadro-eixo" aria-hidden="true">
                <span>{hora(d.horas[0])}</span>
                {total !== null ? <span>{fmt("chuva", total)} em 24 horas</span>
                  : g === "temperatura" && vs.length ? <span>de {numero(Math.min(...vs), 1)} a {numero(Math.max(...vs), 1)}{UNIDADES.temperatura}</span>
                    : <span />}
                <span>{hora(d.horas[n - 1])}</span>
              </p>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
