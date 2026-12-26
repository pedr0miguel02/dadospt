"use client";

/**
 * A qualidade do ar nas últimas 24 horas: o mapa das estações com duas lupas (à volta do Porto e de Lisboa, onde as
 * estações se juntam), a barra das horas que se arrasta ou se reproduz, as estações com o valor mais alto, a grelha
 * hora a hora de todas as estações e os quatro poluentes da estação escolhida.
 *
 * As cores vão do valor mais baixo ao mais alto medido em 24 horas, num só tom: não são escalões de qualidade do ar.
 */
import { MapaZoom } from "@/components/MapaZoom";
import { useEffect, useMemo, useRef, useState } from "react";

import { Limites } from "@/components/ar/Limites";
import { Info, Ler } from "@/components/Info";
import { ListaPendente, type OpcaoLista } from "@/components/ListaPendente";
import { Seletor } from "@/components/Seletor";
import { numero } from "@/lib/formato";
import { MAPA_TEMPO, ponto } from "@/lib/mapaTempo";
import { nomeRede, ORDEM_REDES, POLUENTES, type DadosAr, type Poluente } from "@/lib/qualidadeArTipos";
import { TituloSeccao } from "@/components/TituloSeccao";

const FMT_HORA = new Intl.DateTimeFormat("pt-PT", { timeZone: "Europe/Lisbon", hour: "numeric", hourCycle: "h23" });
const FMT_DIA = new Intl.DateTimeFormat("pt-PT", { timeZone: "Europe/Lisbon", day: "numeric", month: "long" });
const hora = (iso: string) => `${Number(FMT_HORA.format(new Date(iso)))}h`;
const horaFim = (iso: string) => hora(new Date(Date.parse(iso) + 3_600_000).toISOString());
const dia = (iso: string) => FMT_DIA.format(new Date(iso));
const UNIDADE = " µg/m³";

/** O teto da escala de cores: um número redondo acima do valor mais alto. */
function teto(v: number): number {
  for (const t of [10, 20, 25, 30, 40, 50, 60, 80, 100, 120, 150, 200, 250, 300, 400, 500, 600, 800, 1000]) if (v <= t) return t;
  return Math.ceil(v / 500) * 500;
}

const cor = (v: number | null | undefined, max: number) =>
  v === null || v === undefined ? undefined : `color-mix(in oklch, var(--ar-alto) ${Math.round(Math.min(1, Math.max(0, v / max)) * 100)}%, var(--ar-baixo))`;

// O desenho do mapa (coordenadas do contorno de lib/mapaTempo): o continente à direita, as duas lupas no mar
const VB = { x: 70, y: 10, w: 562, h: 620 };
interface Lupa { id: string; titulo: string; lat: number; lon: number; zoom: number; lx: number; ly: number; r: number }
const LUPAS: Lupa[] = [
  { id: "porto", titulo: "Região do Porto", lat: 41.28, lon: -8.53, zoom: 3, lx: 190, ly: 152, r: 112 },
  { id: "lisboa", titulo: "Região de Lisboa", lat: 38.7, lon: -9.08, zoom: 3, lx: 188, ly: 458, r: 112 },
];

interface PontoMapa { codigo: string; x: number; y: number; lupa: string | null }

export function QualidadeAr({ d }: { d: DadosAr }) {
  const n = d.horas.length;
  const ordem = useMemo(() => {
    const redes = (c: string) => { const i = ORDEM_REDES.indexOf(nomeRede(d.estacoes[c].rede)); return i < 0 ? 99 : i; };
    return Object.keys(d.estacoes).sort((a, b) => redes(a) - redes(b) || d.estacoes[a].nome.localeCompare(d.estacoes[b].nome, "pt"));
  }, [d]);
  // O teto das cores fica perto dos valores mais altos (2 % dos valores ficam acima e têm a cor mais escura),
  // para um valor fora do comum não deixar todas as outras estações com a mesma cor clara
  const tetos = useMemo(() => Object.fromEntries(POLUENTES.map((p) => {
    const todos = Object.values(d.valores[p.id] ?? {}).flat().filter((v): v is number => v !== null).sort((a, b) => a - b);
    return [p.id, teto(todos.length ? todos[Math.min(todos.length - 1, Math.floor(todos.length * 0.98))] : 10)];
  })) as Record<Poluente, number>, [d]);

  /** A hora mais recente em que já chegaram as medições de quase todas as estações (as últimas chegam aos poucos). */
  const horaRecente = (p: Poluente) => {
    const series = Object.values(d.valores[p] ?? {});
    const conta = (i: number) => series.filter((s) => s[i] !== null).length;
    const maximo = Math.max(0, ...d.horas.map((_, i) => conta(i)));
    for (let i = n - 1; i >= 0; i--) if (conta(i) >= maximo * 0.8) return i;
    return n - 1;
  };

  const [pol, setPol] = useState<Poluente>("NO2");
  const [h, setH] = useState(() => horaRecente("NO2"));
  const [mexeu, setMexeu] = useState(false);
  const [aTocar, setATocar] = useState(false);
  /** Parado a meio (pela pausa ou à mão): o botão continua dali; senão, mostra as 24 horas desde o início. */
  const [aMeio, setAMeio] = useState(false);
  const [est, setEst] = useState<string>(() => {
    const i = horaRecente("NO2");
    const s = Object.entries(d.valores.NO2 ?? {}).filter(([, v]) => v[i] !== null).sort((a, b) => (b[1][i] as number) - (a[1][i] as number));
    return s[0]?.[0] ?? ordem[0];
  });
  const [dica, setDica] = useState<{ codigo: string; i: number; x: number; y: number } | null>(null);
  const relogio = useRef<number | null>(null);

  const serie = d.valores[pol] ?? {};
  const max = tetos[pol];
  const info = POLUENTES.find((p) => p.id === pol)!;

  // A reprodução: uma hora a cada 0,65 s; no fim, pára
  useEffect(() => {
    if (!aTocar) return;
    relogio.current = window.setInterval(() => {
      setH((k) => {
        if (k >= n - 1) { setATocar(false); setAMeio(false); return n - 1; }
        return k + 1;
      });
    }, 650);
    return () => { if (relogio.current) window.clearInterval(relogio.current); };
  }, [aTocar, n]);

  const mudarPoluente = (p: Poluente) => {
    setPol(p);
    if (!mexeu) setH(horaRecente(p));
  };
  const irPara = (i: number) => { setATocar(false); setMexeu(true); setAMeio(i < n - 1); setH(i); };
  const barras = useRef<HTMLDivElement>(null);
  const arrastar = useRef(false);
  const indiceDaHora = (x: number) => {
    const r = barras.current?.getBoundingClientRect();
    if (!r || !r.width) return h;
    return Math.max(0, Math.min(n - 1, Math.floor(((x - r.left) / r.width) * n)));
  };

  // Pontos no mapa e nas lupas
  const pontos = useMemo(() => {
    const out: PontoMapa[] = [];
    for (const c of ordem) {
      const e = d.estacoes[c];
      const [x, y] = ponto("1", e.lat, e.lon);
      let lupa: string | null = null;
      for (const l of LUPAS) {
        const [cx, cy] = ponto("1", l.lat, l.lon);
        if (Math.hypot(x - cx, y - cy) <= l.r / l.zoom - 1.5) lupa = l.id;
      }
      out.push({ codigo: c, x, y, lupa });
    }
    return out;
  }, [d, ordem]);

  const comValor = ordem.filter((c) => serie[c]?.[h] !== null && serie[c]?.[h] !== undefined);
  const medem = ordem.filter((c) => serie[c]);
  const ranking = [...comValor].sort((a, b) => (serie[b][h] as number) - (serie[a][h] as number));
  const posicao = new Map(ranking.map((c, k) => [c, k]));
  const maisAltos = d.horas.map((_, i) => Math.max(0, ...medem.map((c) => serie[c][i] ?? 0)));
  const acima = info.limite === null ? 0 : medem.filter((c) => serie[c].some((v) => v !== null && v > (info.limite as number))).length;

  const nomeHora = `${hora(d.horas[h])}`;
  const dicaTexto = (codigo: string, i: number) => {
    const v = serie[codigo]?.[i];
    return v === null || v === undefined ? (serie[codigo] ? "sem medição a esta hora" : `não mede ${info.formula}`) : `${numero(v, 0)}${UNIDADE}`;
  };

  const opcoesEstacoes: OpcaoLista[] = ordem.map((c) => ({ valor: c, rotulo: d.estacoes[c].nome, grupo: nomeRede(d.estacoes[c].rede) }));

  return (
    <div className="ar" style={{ "--ar-max": max } as React.CSSProperties}>
      <section className="ar-heroi" aria-labelledby="ar-agora">
        <h2 id="ar-agora" className="sr-only">Medições de cada estação, por hora<Info rotulo="Como se lê este gráfico"><Ler>Cada ponto é uma estação de medição e a cor é o valor dessa hora: quanto mais escura, maior a concentração do poluente. Os círculos ampliam o Porto e Lisboa, onde há muitas estações próximas. Escolha o poluente nos botões.</Ler></Info></h2>
        <div className="ar-mapa-caixa">
          <MapaZoom className="ar-mapa" vista={`${VB.x} ${VB.y} ${VB.w} ${VB.h}`} max={8} role="img"
            aria-label={`Mapa de Portugal continental com as ${medem.length} estações que medem ${info.nome.toLowerCase()}, coloridas pelo valor das ${nomeHora}`}
            onPointerLeave={() => setDica(null)}>
            <defs>
              {LUPAS.map((l) => <clipPath key={l.id} id={`ar-recorte-${l.id}`}><circle cx={l.lx} cy={l.ly} r={l.r} /></clipPath>)}
            </defs>
            <path className="ar-terra" d={MAPA_TEMPO.continente.d} />
            {LUPAS.map((l) => {
              const [cx, cy] = ponto("1", l.lat, l.lon);
              const ra = l.r / l.zoom;
              const dx = l.lx - cx, dy = l.ly - cy, dist = Math.hypot(dx, dy);
              const ux = dx / dist, uy = dy / dist;
              return (
                <g key={l.id} className="ar-lupa">
                  <line className="ar-lupa-fio" x1={cx + ux * ra} y1={cy + uy * ra} x2={l.lx - ux * l.r} y2={l.ly - uy * l.r} />
                  <circle className="ar-lupa-zona" cx={cx} cy={cy} r={ra} />
                  <circle className="ar-lupa-fundo" cx={l.lx} cy={l.ly} r={l.r} />
                  <g clipPath={`url(#ar-recorte-${l.id})`}>
                    <path className="ar-terra ar-terra-lupa" d={MAPA_TEMPO.continente.d} vectorEffect="non-scaling-stroke"
                      transform={`translate(${l.lx} ${l.ly}) scale(${l.zoom}) translate(${-cx} ${-cy})`} />
                  </g>
                  <circle className="ar-lupa-aro" cx={l.lx} cy={l.ly} r={l.r} />
                  <text className="ar-lupa-titulo" x={l.lx} y={l.ly - l.r - 9} textAnchor="middle">{l.titulo}</text>
                </g>
              );
            })}
            {/* Os halos primeiro, para nenhum tapar o ponto de outra estação */}
            {(["halo", "ponto"] as const).map((camada) => (
              <g key={camada}>
                {pontos.flatMap((p) => {
                  const lugares: { x: number; y: number; pequeno: boolean; lupa: Lupa | null }[] = [{ x: p.x, y: p.y, pequeno: p.lupa !== null, lupa: null }];
                  const l = LUPAS.find((k) => k.id === p.lupa);
                  if (l) {
                    const [cx, cy] = ponto("1", l.lat, l.lon);
                    lugares.push({ x: l.lx + (p.x - cx) * l.zoom, y: l.ly + (p.y - cy) * l.zoom, pequeno: false, lupa: l });
                  }
                  const v = serie[p.codigo]?.[h];
                  const mede = Boolean(serie[p.codigo]);
                  return lugares.map((q, k) => {
                    const chave = `${p.codigo}-${k}`;
                    if (camada === "halo") {
                      if (!mede || v === null || v === undefined || q.pequeno) return null;
                      const raio = 6 + 16 * Math.sqrt(Math.min(1, v / max));
                      return <circle key={chave} className="ar-halo" r={1} style={{ transform: `translate(${q.x}px, ${q.y}px) scale(${raio})`, fill: cor(v, max) }} />;
                    }
                    const escolhida = p.codigo === est;
                    return (
                      <g key={chave} className="ar-estacao" data-mede={mede ? "" : undefined} data-vazio={mede && (v === null || v === undefined) ? "" : undefined}
                        data-escolhida={escolhida ? "" : undefined} data-pequeno={q.pequeno ? "" : undefined}>
                        <circle className="ar-ponto" cx={q.x} cy={q.y} r={q.pequeno ? 2.4 : mede ? 5.4 : 2.8} style={{ fill: mede ? cor(v, max) : undefined }} />
                        {escolhida && !q.pequeno && <circle className="ar-ponto-anel" cx={q.x} cy={q.y} r={9.5} />}
                        {!q.pequeno && (
                          <circle className="ar-alvo" cx={q.x} cy={q.y} r={10}
                            onPointerEnter={() => setDica({ codigo: p.codigo, i: h, x: q.x, y: q.y })}
                            onClick={() => setEst(p.codigo)} />
                        )}
                      </g>
                    );
                  });
                })}
              </g>
            ))}
          </MapaZoom>
          {dica && (
            <div className="ar-dica" role="status" style={{ left: `${((dica.x - VB.x) / VB.w) * 100}%`, top: `${((dica.y - VB.y) / VB.h) * 100}%` }}>
              <strong>{d.estacoes[dica.codigo].nome}</strong>
              <span>{dicaTexto(dica.codigo, h)}</span>
            </div>
          )}
        </div>

        <div className="ar-painel">
          <Seletor legenda="Poluente" valor={pol} onMudar={(v) => mudarPoluente(v as Poluente)}
            opcoes={POLUENTES.map((p) => ({ valor: p.id, rotulo: p.formula, ajuda: p.nome }))}
            info={<>
              O dióxido de azoto (NO₂) provém sobretudo do trânsito e sobe às horas de ponta. As partículas PM10 e PM2,5 (com menos de
              10 e de 2,5 milésimos de milímetro) provêm do trânsito, do aquecimento, da indústria, das poeiras e dos incêndios. O ozono
              (O₃) forma-se com o sol e sobe à tarde, longe das ruas com mais trânsito.
            </>} />
          <p className="ar-relogio" aria-live="polite">
            <span className="ar-relogio-hora">{nomeHora}</span>
            <span className="ar-relogio-dia">
              média das {hora(d.horas[h])} às {horaFim(d.horas[h])} de {dia(d.horas[h])}
              <small>{comValor.length} de {medem.length} estações com medição</small>
            </span>
          </p>
          <h3 className="ar-titulo-lista">
            Os valores mais altos às {nomeHora}
            <Info sobre="os valores mais altos">
              As estações com a média horária de {info.nome.toLowerCase()} mais alta, em microgramas por metro cúbico de ar. As
              medições de cada estação são publicadas com algumas horas de atraso, e as das últimas horas podem estar incompletas.
            </Info>
          </h3>
          <ol className="ar-ranking" style={{ height: `${Math.min(6, ranking.length) * 2.6}rem` }}>
            {medem.map((c) => {
              const k = posicao.get(c);
              const visivel = k !== undefined && k < 6;
              const v = serie[c][h];
              return (
                <li key={c} className="ar-ranking-linha" data-visivel={visivel ? "" : undefined} aria-hidden={visivel ? undefined : true}
                  style={{ transform: `translateY(${(k ?? 6) * 2.6}rem)` }}>
                  <button type="button" tabIndex={visivel ? 0 : -1} onClick={() => setEst(c)} aria-pressed={c === est}>
                    <span className="ar-ranking-nome">{d.estacoes[c].nome}<small>{nomeRede(d.estacoes[c].rede)}</small></span>
                    <span className="ar-ranking-barra" aria-hidden="true">
                      <i style={{ width: `${v === null ? 0 : Math.min(100, (v / max) * 100)}%`, background: cor(v, max) }} />
                    </span>
                    <span className="ar-ranking-valor">{v === null ? "" : numero(v, 0)}<small>{UNIDADE}</small></span>
                  </button>
                </li>
              );
            })}
          </ol>
          <div className="ar-legenda">
            <span className="ar-legenda-barra" aria-hidden="true">
              {info.limite !== null && info.limite <= max && <i style={{ left: `${(info.limite / max) * 100}%` }} />}
            </span>
            <span className="ar-legenda-escala"><span>0</span><span>{numero(max / 2, 0)}</span><span>{numero(max, 0)} ou mais{UNIDADE}</span></span>
            <p className="ar-legenda-nota">
              {info.limite !== null ? (
                acima === 0
                  ? <>Nenhuma estação passou o {info.limiteNome} de {numero(info.limite, 0)}{UNIDADE} nestas 24 horas.</>
                  : <>{acima} {acima === 1 ? "estação passou" : "estações passaram"} o {info.limiteNome} de {numero(info.limite, 0)}{UNIDADE} nestas 24 horas.</>
              ) : (
                <>O valor-limite de {pol === "PM10" ? `${numero(50, 0)}${UNIDADE} das PM10` : "das PM2,5"} é para a média de um dia{pol === "PM10" ? "" : " ou de um ano"}, não para cada hora.</>
              )}
              <Info sobre="a escala de cores">
                A cor vai do zero a {numero(max, 0)}{UNIDADE}, um número redondo perto dos valores mais altos destas 24 horas; os
                poucos valores acima ficam com a cor mais escura. Não são escalões de qualidade do ar. Os limites da lei, contados no ano, estão mais abaixo.
              </Info>
            </p>
          </div>
        </div>

        <div className="ar-horas">
          <button type="button" className="ar-tocar" onClick={() => {
              setMexeu(true);
              if (aTocar) { setATocar(false); setAMeio(true); return; }
              if (!aMeio || h >= n - 1) setH(0);
              setAMeio(false);
              setATocar(true);
            }}
            aria-pressed={aTocar}>
            <svg viewBox="0 0 24 24" width={18} height={18} aria-hidden="true">
              {aTocar ? <path d="M8 5.5v13M16 5.5v13" /> : <path d="M8 5.2v13.6L19 12z" />}
            </svg>
            <span>{aTocar ? "Pausar" : aMeio && h < n - 1 ? "Continuar" : "Ver as 24 horas"}</span>
          </button>
          {/* Arrastar em cima das barras escolhe a hora (a hora segue o dedo); o cursor escondido serve o teclado */}
          <div className="ar-horas-trilho"
            onPointerDown={(e) => {
              if (e.button !== 0) return;
              e.currentTarget.setPointerCapture(e.pointerId);
              arrastar.current = true;
              irPara(indiceDaHora(e.clientX));
            }}
            onPointerMove={(e) => { if (arrastar.current) { const i = indiceDaHora(e.clientX); if (i !== h) irPara(i); } }}
            onPointerUp={() => { arrastar.current = false; }}
            onPointerCancel={() => { arrastar.current = false; }}>
            <div className="ar-horas-barras" ref={barras} aria-hidden="true">
              {maisAltos.map((v, i) => (
                <span key={i} data-escolhida={i === h ? "" : undefined} style={{ height: `${Math.max(3, Math.min(100, (v / max) * 100))}%`, background: cor(v, max) }} />
              ))}
            </div>
            <input type="range" className="ar-horas-cursor" min={0} max={n - 1} step={1} value={h}
              onChange={(e) => irPara(Number(e.target.value))}
              aria-label="Hora" aria-valuetext={`Das ${hora(d.horas[h])} às ${horaFim(d.horas[h])} de ${dia(d.horas[h])}`} />
            <div className="ar-horas-rotulos" aria-hidden="true">
              {d.horas.map((iso, i) => ((n - 1 - i) % 3 === 0) && (
                <span key={iso} style={{ left: `${((i + 0.5) / n) * 100}%` }} data-ultima={i === n - 1 ? "" : undefined}
                  data-seis={(n - 1 - i) % 6 === 0 ? "" : undefined}>{hora(iso)}</span>
              ))}
            </div>
          </div>
          <p className="ar-horas-nota">
            Cada barra é o valor mais alto dessa hora
            <Info sobre="as barras das horas">
              A altura e a cor de cada barra são as da estação com o valor mais alto nessa hora. Arraste o cursor, use as setas do
              teclado ou o botão «Ver as 24 horas» para ver a evolução no mapa.
            </Info>
          </p>
        </div>
      </section>

      <Limites d={d} est={est} onEscolher={setEst} />

      <Grelha d={d} ordem={ordem} pol={pol} h={h} max={max} est={est} onEscolher={(c, i) => { setEst(c); if (i !== null) irPara(i); }} />

      <Estacao d={d} est={est} h={h} tetos={tetos} opcoes={opcoesEstacoes} onMudar={setEst} />
    </div>
  );
}

/** Todas as estações, hora a hora: uma linha por estação, uma coluna por hora. */
function Grelha({ d, ordem, pol, h, max, est, onEscolher }: {
  d: DadosAr; ordem: string[]; pol: Poluente; h: number; max: number; est: string;
  onEscolher: (codigo: string, i: number | null) => void;
}) {
  const serie = d.valores[pol] ?? {};
  const info = POLUENTES.find((p) => p.id === pol)!;
  const n = d.horas.length;
  const [dica, setDica] = useState<{ codigo: string; i: number; x: number; y: number } | null>(null);
  const caixa = useRef<HTMLDivElement>(null);
  const linhas = useMemo(() => {
    const out: ({ tipo: "rede"; nome: string } | { tipo: "estacao"; codigo: string })[] = [];
    let anterior = "";
    for (const c of ordem) {
      if (!serie[c]) continue;
      const r = nomeRede(d.estacoes[c].rede);
      if (r !== anterior) { out.push({ tipo: "rede", nome: r }); anterior = r; }
      out.push({ tipo: "estacao", codigo: c });
    }
    return out;
  }, [d, ordem, serie]);

  const resumo = (c: string) => {
    const s = serie[c];
    const v = s[h];
    let iMax = -1;
    s.forEach((x, i) => { if (x !== null && (iMax < 0 || x > (s[iMax] as number))) iMax = i; });
    const agora = v === null ? `sem medição às ${hora(d.horas[h])}` : `${numero(v, 0)}${UNIDADE} às ${hora(d.horas[h])}`;
    return iMax < 0 ? `${d.estacoes[c].nome}: sem medições` : `${d.estacoes[c].nome}: ${agora}; o valor mais alto foi ${numero(s[iMax] as number, 0)}${UNIDADE}, às ${hora(d.horas[iMax])}`;
  };

  return (
    <section className="parlamento-seccao ar-grelha-seccao" aria-labelledby="ar-grelha">
      <TituloSeccao id="ar-grelha">
        Medições por hora e por estação
        <Info sobre="a grelha"><Ler>Cada linha é uma estação e cada quadrado uma hora, com a mesma cor do mapa. As estações estão por rede, de norte a sul, e
          por ordem alfabética. Um quadrado vazio é uma hora sem medição válida. A coluna marcada é a hora escolhida no mapa.</Ler></Info>
      </TituloSeccao>
      <p className="ar-grelha-lead">{info.nome} ({info.formula}), em µg/m³, das {hora(d.horas[0])} de {dia(d.horas[0])} às {horaFim(d.horas[n - 1])} de {dia(d.horas[n - 1])}.</p>
      <div className="ar-grelha-caixa" ref={caixa} onPointerLeave={() => setDica(null)}>
        <div className="ar-grelha" style={{ gridTemplateRows: `auto repeat(${linhas.length}, auto)` }}
          onPointerMove={(e) => {
            const alvo = (e.target as HTMLElement).closest<HTMLElement>("[data-i]");
            const r = caixa.current?.getBoundingClientRect();
            if (!alvo || !r) { setDica(null); return; }
            const b = alvo.getBoundingClientRect();
            setDica({ codigo: alvo.dataset.c as string, i: Number(alvo.dataset.i), x: b.left + b.width / 2 - r.left, y: b.top - r.top });
          }}>
          <span className="ar-grelha-canto" />
          {d.horas.map((iso, i) => (
            <span key={iso} className="ar-grelha-hora" aria-hidden="true" data-seis={(n - 1 - i) % 6 === 0 ? "" : undefined}>
              {(n - 1 - i) % 3 === 0 ? hora(iso) : ""}
            </span>
          ))}
          <span className="ar-grelha-coluna" aria-hidden="true" style={{ gridColumn: h + 2, gridRow: `2 / ${linhas.length + 2}` }} />
          {linhas.map((l) => l.tipo === "rede" ? (
            <span key={`r-${l.nome}`} className="ar-grelha-rede">{l.nome}</span>
          ) : (
            <Linha key={l.codigo} codigo={l.codigo} nome={d.estacoes[l.codigo].nome} valores={serie[l.codigo]} max={max}
              escolhida={l.codigo === est} rotulo={resumo(l.codigo)} onEscolher={onEscolher} />
          ))}
        </div>
        {dica && (
          <div className="ar-dica ar-dica-grelha" role="status" style={{ left: dica.x, top: dica.y }}>
            <strong>{d.estacoes[dica.codigo].nome}</strong>
            <span>{hora(d.horas[dica.i])}–{horaFim(d.horas[dica.i])}: {serie[dica.codigo][dica.i] === null ? "sem medição" : `${numero(serie[dica.codigo][dica.i] as number, 0)}${UNIDADE}`}</span>
          </div>
        )}
      </div>
    </section>
  );
}

function Linha({ codigo, nome, valores, max, escolhida, rotulo, onEscolher }: {
  codigo: string; nome: string; valores: (number | null)[]; max: number; escolhida: boolean; rotulo: string;
  onEscolher: (codigo: string, i: number | null) => void;
}) {
  return (
    <>
      <button type="button" className="ar-grelha-nome" aria-pressed={escolhida} aria-label={rotulo} onClick={() => onEscolher(codigo, null)}>{nome}</button>
      {valores.map((v, i) => (
        <span key={i} className="ar-grelha-celula" data-c={codigo} data-i={i} data-vazio={v === null ? "" : undefined}
          style={v === null ? undefined : ({ "--p": Math.round(Math.min(1, Math.max(0, v / max)) * 100) } as React.CSSProperties)}
          onClick={() => onEscolher(codigo, i)} aria-hidden="true" />
      ))}
    </>
  );
}

/** A estação escolhida: os quatro poluentes nas 24 horas, cada um na sua escala. */
function Estacao({ d, est, h, tetos, opcoes, onMudar }: {
  d: DadosAr; est: string; h: number; tetos: Record<Poluente, number>; opcoes: OpcaoLista[]; onMudar: (c: string) => void;
}) {
  const e = d.estacoes[est];
  const n = d.horas.length;
  const L = 300, A = 96, M = { e: 2, d: 2, t: 8, b: 4 };
  const x = (i: number) => M.e + ((L - M.e - M.d) * i) / (n - 1);
  return (
    <section className="parlamento-seccao ar-estacao-seccao" aria-labelledby="ar-estacao">
      <TituloSeccao id="ar-estacao">
        Poluentes medidos em cada estação
        <Info sobre="a estação"><Ler>Cada quadro é um poluente medido nesta estação nas últimas 24 horas. Quanto mais alta e mais escura a linha, maior a concentração.</Ler>Os poluentes que a estação mede nas últimas 24 horas, cada um com a escala de cores do mapa. Uma linha interrompida é uma
          hora sem medição. Escolha a estação na lista, no mapa, na lista dos valores mais altos ou na grelha.
        </Info>
      </TituloSeccao>
      <div className="ar-estacao-cabeca">
        <ListaPendente rotulo="Estação" opcoes={opcoes} valor={est} onMudar={onMudar} procurar mostrarRotulo={false} />
        <p>{e.rede}</p>
      </div>
      <ul className="ar-estacao-poluentes">
        {POLUENTES.map((p) => {
          const s = d.valores[p.id]?.[est];
          const max = tetos[p.id];
          if (!s) {
            return (
              <li key={p.id} data-sem="">
                <p className="ar-poluente-nome"><strong>{p.formula}</strong> {p.nome}</p>
                <p className="ar-poluente-sem">Esta estação não mede {p.id === "O3" ? "o ozono" : p.id === "NO2" ? "o dióxido de azoto" : `as ${p.formula}`}.</p>
              </li>
            );
          }
          const topo = teto(Math.max(max, ...s.filter((k): k is number => k !== null)));
          const y = (v: number) => M.t + (A - M.t - M.b) * (1 - Math.min(1, v / topo));
          // A linha e a área partem-se nas horas sem medição
          const trocos: { i: number; v: number }[][] = [];
          s.forEach((v, i) => {
            if (v === null) return;
            if (i === 0 || s[i - 1] === null || !trocos.length) trocos.push([]);
            trocos[trocos.length - 1].push({ i, v });
          });
          const v = s[h];
          const gid = `ar-grad-${p.id.replace(".", "")}`;
          return (
            <li key={p.id}>
              <p className="ar-poluente-nome"><strong>{p.formula}</strong> {p.nome}</p>
              <p className="ar-poluente-valor">
                {v === null ? <span className="ar-poluente-sem">sem medição às {hora(d.horas[h])}</span> : <>{numero(v, 0)}<small>{UNIDADE} às {hora(d.horas[h])}</small></>}
              </p>
              <svg viewBox={`0 0 ${L} ${A}`} className="ar-poluente-grafico" role="img"
                aria-label={`${p.nome} em ${e.nome} nas últimas 24 horas: ${s.filter((k) => k !== null).length} médias horárias, entre ${numero(Math.min(...s.filter((k): k is number => k !== null)), 0)} e ${numero(Math.max(...s.filter((k): k is number => k !== null)), 0)}${UNIDADE}`}>
                <defs>
                  <linearGradient id={gid} gradientUnits="userSpaceOnUse" x1={0} y1={y(0)} x2={0} y2={y(max)}>
                    <stop offset="0" style={{ stopColor: "var(--ar-baixo)" }} />
                    <stop offset="0.5" style={{ stopColor: "color-mix(in oklch, var(--ar-alto) 50%, var(--ar-baixo))" }} />
                    <stop offset="1" style={{ stopColor: "var(--ar-alto)" }} />
                  </linearGradient>
                </defs>
                <line className="ar-poluente-base" x1={0} x2={L} y1={A - M.b} y2={A - M.b} />
                {p.limite !== null && p.limite <= topo && <line className="ar-poluente-limite" x1={0} x2={L} y1={y(p.limite)} y2={y(p.limite)} />}
                {trocos.map((t, k) => t.length === 1 ? (
                  <circle key={k} cx={x(t[0].i)} cy={y(t[0].v)} r={2} className="ar-poluente-solto" />
                ) : (
                  <g key={k}>
                    <path className="ar-poluente-area" fill={`url(#${gid})`}
                      d={`M${x(t[0].i).toFixed(1)},${A - M.b}${t.map((q) => `L${x(q.i).toFixed(1)},${y(q.v).toFixed(1)}`).join("")}L${x(t[t.length - 1].i).toFixed(1)},${A - M.b}Z`} />
                    <path className="ar-poluente-linha" d={t.map((q, j) => `${j ? "L" : "M"}${x(q.i).toFixed(1)},${y(q.v).toFixed(1)}`).join("")} />
                  </g>
                ))}
                <line className="ar-poluente-agora" x1={x(h)} x2={x(h)} y1={M.t - 4} y2={A - M.b} />
                {v !== null && <circle className="ar-poluente-ponto" cx={x(h)} cy={y(v)} r={4} style={{ fill: cor(v, max) }} />}
              </svg>
              <p className="ar-poluente-eixo" aria-hidden="true"><span>{hora(d.horas[0])}</span><span>eixo até {numero(topo, 0)}{UNIDADE}</span><span>{hora(d.horas[n - 1])}</span></p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
