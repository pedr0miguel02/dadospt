"use client";

/**
 * O tempo num lugar: agora, hora a hora (temperatura, chuva e vento, com o valor junto ao cursor) e os próximos dias. O lugar escolhe-se
 * no mapa, pelo nome do concelho ou pela localização do aparelho, e fica guardado no navegador.
 */
import { useEffect, useId, useMemo, useRef, useState } from "react";

import { IconeTempo } from "@/components/meteorologia/IconeTempo";
import { corTemp } from "@/lib/ceus";

import { deOnde } from "./camadas";
import { lerDesenho, type LugarMapa } from "./dados";
import { NOME_CEU, tempoDoLugar, type TempoLugar } from "./lugar";
import type { PontoMapa } from "./MapaMeteo";
import "./lugar.css";

const FUSO = "Europe/Lisbon";
const fHora = new Intl.DateTimeFormat("pt-PT", { timeZone: FUSO, hour: "numeric", hourCycle: "h23" });
const fHM = new Intl.DateTimeFormat("pt-PT", { timeZone: FUSO, hour: "2-digit", minute: "2-digit" });
const fDia = new Intl.DateTimeFormat("pt-PT", { timeZone: FUSO, weekday: "long", day: "numeric" });
const fSemana = new Intl.DateTimeFormat("pt-PT", { timeZone: FUSO, weekday: "long" });
const n0 = (v: number) => (Number.isNaN(v) ? "–" : String(Math.round(v)).replace("-", "−"));
const n1 = (v: number) => (Number.isNaN(v) ? "–" : v.toFixed(1).replace(".", ","));
const simples = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const LARGURA = 34;

export function LugarTempo({ ponto, onPonto }: { ponto: PontoMapa; onPonto: (p: PontoMapa) => void }) {
  const [d, setD] = useState<TempoLugar | null>(null);
  const [falhou, setFalhou] = useState(false);
  const [sobre, setSobre] = useState<number | null>(null);
  const tira = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const c = new AbortController();
    setFalhou(false);
    tempoDoLugar(ponto.lat, ponto.lon, c.signal).then((x) => { setD(x); setSobre(null); tira.current?.scrollTo({ left: 0 }); }).catch(() => { if (!c.signal.aborted) setFalhou(true); });
    return () => c.abort();
  }, [ponto.lat, ponto.lon]);

  const g = useMemo(() => {
    if (!d) return null;
    const agora = Date.now();
    const i0 = Math.max(0, d.horas.findIndex((h) => h + d.passo * 3600e3 > agora));
    const fim = Math.min(d.horas.length, i0 + Math.round(72 / d.passo));
    const is = Array.from({ length: fim - i0 }, (_, k) => i0 + k);
    const w = d.passo === 1 ? LARGURA : LARGURA * 1.7, W = is.length * w, H = 128;
    const ts = is.map((i) => d.temp[i]), lo = Math.min(...ts), hi = Math.max(...ts);
    const y = (v: number) => 26 + (H - 44) * (1 - (v - lo) / (hi - lo || 1));
    const x = (k: number) => k * w + w / 2;
    let linha = "";
    is.forEach((i, k) => {
      if (!k) { linha = `M${x(0)},${y(d.temp[i]).toFixed(1)}`; return; }
      const m = (x(k - 1) + x(k)) / 2;
      linha += `C${m},${y(d.temp[is[k - 1]]).toFixed(1)} ${m},${y(d.temp[i]).toFixed(1)} ${x(k)},${y(d.temp[i]).toFixed(1)}`;
    });
    const area = `${linha}L${x(is.length - 1)},${H}L${x(0)},${H}Z`;
    const maxChuva = Math.max(2, ...is.map((i) => d.chuva[i]));
    // Os dias, para o rótulo de cada um ficar à vista enquanto se percorre a tira
    const dias: { nome: string; de: number; n: number }[] = [];
    is.forEach((i, k) => { const nome = fDia.format(new Date(d.horas[i])); const u = dias[dias.length - 1]; if (u?.nome === nome) u.n++; else dias.push({ nome, de: k, n: 1 }); });
    return { i0, is, w, W, H, lo, hi, y, x, linha, area, maxChuva, dias };
  }, [d]);

  const i = d && g ? (sobre ?? g.i0) : 0;
  const semana = d ? { min: Math.min(...d.dias.map((x) => x.min)), max: Math.max(...d.dias.map((x) => x.max)) } : null;

  return (
    <div className="ltp" data-sem-dica>
      <div className="ltp-topo">
        <EscolherLugar atual={ponto} onPonto={onPonto} />
      </div>
      {!d || !g || !semana ? (
        <p className="ltp-espera" role="status">{falhou ? "O tempo deste lugar não está disponível agora." : "A ler o tempo deste lugar"}</p>
      ) : (
        <>
          <div className="ltp-agora" aria-live="polite">
            <IconeTempo ceu={d.ceu[i]} noite={d.noite[i]} tamanho={92} />
            <p className="ltp-grande">{n0(d.temp[i])}°</p>
            <div className="ltp-frase">
              <p><b>{NOME_CEU[d.ceu[i]]}</b>{sobre === null ? " agora" : `, ${fDia.format(new Date(d.horas[i]))}, ${fHora.format(new Date(d.horas[i])).replace(/\D/g, "")}h`}</p>
              <p>{d.sente && <>Sensação de {n0(d.sente[i])}°. </>}Vento {n0(d.vento[i])} km/h {deOnde(d.rumo[i])}, rajadas de {n0(d.rajada[i])} km/h.{d.humidade && <> Humidade {n0(d.humidade[i])} %.</>}</p>
              <p>{d.chuva[i] >= 0.05 ? `Chuva: ${n1(d.chuva[i])} mm${d.passo === 3 ? " em três horas" : " nesta hora"}` : "Sem chuva"}{d.prob ? `, com ${n0(d.prob[i])} % de probabilidade.` : "."}</p>
            </div>
          </div>

          <div className="ltp-tira" ref={tira} tabIndex={0} role="group" aria-label="Previsão por hora para os próximos três dias">
            <div style={{ width: g.W }} onPointerLeave={() => setSobre(null)}
              onPointerMove={(e) => { if (e.pointerType !== "mouse") return; const r = e.currentTarget.getBoundingClientRect(); setSobre(g.is[Math.min(g.is.length - 1, Math.max(0, Math.floor((e.clientX - r.left) / g.w)))]); }}
              onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); setSobre(g.is[Math.min(g.is.length - 1, Math.max(0, Math.floor((e.clientX - r.left) / g.w)))]); }}>
              <div className="ltp-dias">{g.dias.map((x) => <span key={x.nome} style={{ width: x.n * g.w }}><b>{x.nome}</b></span>)}</div>
              <svg width={g.W} height={g.H + 88} viewBox={`0 0 ${g.W} ${g.H + 88}`} role="img" aria-label={`Temperatura entre ${n0(g.lo)} e ${n0(g.hi)} graus`}>
                <defs><linearGradient id="ltp-g" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor={corTemp(g.hi)} stopOpacity="0.75" /><stop offset="1" stopColor={corTemp(g.lo)} stopOpacity="0.12" /></linearGradient></defs>
                {g.is.map((q, k) => (d.noite[q] ? <rect key={q} x={k * g.w} y={0} width={g.w + 0.5} height={g.H + 88} className="ltp-noite" /> : null))}
                <path d={g.area} fill="url(#ltp-g)" /><path d={g.linha} className="ltp-linha" />
                {g.is.map((q, k) => {
                  const alto = (d.chuva[q] / g.maxChuva) * 34;
                  return (
                    <g key={q}>
                      {(k % (d.passo === 1 ? 3 : 1) === 0) && <text x={g.x(k)} y={g.y(d.temp[q]) - 9} className="ltp-t">{n0(d.temp[q])}°</text>}
                      {alto > 0.4 && <rect x={g.x(k) - g.w * 0.36} y={g.H + 36 - alto} width={g.w * 0.72} height={alto} rx={2} className="ltp-chuva" />}
                      {(k % (d.passo === 1 ? 3 : 1) === 0) && <path className="ltp-seta" transform={`translate(${g.x(k)} ${g.H + 52}) rotate(${d.rumo[q] + 180})`} style={{ opacity: Math.min(1, 0.35 + d.vento[q] / 45) }} d="M0 -7 4.500 6 0 3.300 -4.500 6z" />}
                      {(k % (d.passo === 1 ? 3 : 1) === 0) && <text x={g.x(k)} y={g.H + 80} className="ltp-h">{fHora.format(new Date(d.horas[q])).replace(/\D/g, "")}h</text>}
                    </g>
                  );
                })}
                <line x1={0} x2={g.W} y1={g.H + 36.500} y2={g.H + 36.500} className="ltp-base" />
                {sobre !== null && <><line x1={g.x(sobre - g.i0)} x2={g.x(sobre - g.i0)} y1={0} y2={g.H + 60} className="ltp-cursor" /><circle cx={g.x(sobre - g.i0)} cy={g.y(d.temp[sobre])} r={5.500} className="ltp-ponto" /></>}
              </svg>
            </div>
          </div>

          <ol className="ltp-semana">
            {d.dias.map((x, k) => {
              const t = new Date(`${x.data}T12:00:00Z`), pos = (v: number) => ((v - semana.min) / (semana.max - semana.min || 1)) * 100;
              return (
                <li key={x.data}>
                  <b>{k === 0 && new Date(x.data).getTime() <= Date.now() ? "Hoje" : fSemana.format(t).replace("-feira", "")}</b>
                  <IconeTempo ceu={x.ceu} tamanho={34} titulo={NOME_CEU[x.ceu]} />
                  <span className="ltp-gota">{x.chuva >= 0.1 ? `${n1(x.chuva)} mm` : ""}{x.prob !== null && x.prob >= 10 ? <small>{n0(x.prob)} %</small> : null}</span>
                  <span>{n0(x.min)}°</span>
                  <i><em style={{ left: `${pos(x.min)}%`, right: `${100 - pos(x.max)}%`, background: `linear-gradient(90deg, ${corTemp(x.min)}, ${corTemp(x.max)})` }} /></i>
                  <span>{n0(x.max)}°</span>
                  <span className="ltp-sol">{x.nasce && x.poe ? `Sol ${fHM.format(new Date(x.nasce))} às ${fHM.format(new Date(x.poe))}` : `Rajadas ${n0(x.rajada)} km/h`}</span>
                </li>
              );
            })}
          </ol>
          <p className="ltp-fonte">
            {d.fonte === "open-meteo"
              ? <>Previsão para este ponto: <a href="https://open-meteo.com/" rel="noopener">Open-Meteo</a> (CC BY 4.0), a partir dos modelos dos serviços meteorológicos nacionais. A previsão oficial do IPMA está em <a href="/meteorologia/previsao">Previsão</a>.</>
              : <>Previsão para este ponto, de três em três horas: <a href="https://www.ecmwf.int/en/forecasts/datasets/open-data" rel="noopener">ECMWF</a> (CC BY 4.0). A previsão oficial do IPMA está em <a href="/meteorologia/previsao">Previsão</a>.</>}
          </p>
        </>
      )}
    </div>
  );
}

function EscolherLugar({ atual, onPonto }: { atual: PontoMapa; onPonto: (p: PontoMapa) => void }) {
  const [lista, setLista] = useState<LugarMapa[]>([]);
  const [texto, setTexto] = useState<string | null>(null);
  const [k, setK] = useState(0);
  const [aviso, setAviso] = useState("");
  const id = useId();
  useEffect(() => { lerDesenho().then((d) => setLista(d.lugares)).catch(() => undefined); }, []);
  const achados = useMemo(() => {
    if (texto === null) return [];
    const q = simples(texto.trim());
    if (!q) return lista.filter((l) => l[4]).slice(0, 8);
    return lista.filter((l) => simples(l[1]).includes(q)).sort((a, b) => Number(simples(b[1]).startsWith(q)) - Number(simples(a[1]).startsWith(q)) || b[4] - a[4] || a[1].localeCompare(b[1], "pt")).slice(0, 8);
  }, [texto, lista]);
  const escolher = (l: LugarMapa) => { onPonto({ nome: l[1], lat: l[2], lon: l[3] }); setTexto(null); (document.activeElement as HTMLElement | null)?.blur(); };
  const aqui = () => {
    setAviso("");
    navigator.geolocation?.getCurrentPosition((p) => {
      const { latitude: lat, longitude: lon } = p.coords;
      let perto: LugarMapa | null = null, dist = 1;
      for (const l of lista) { const q = Math.hypot(l[2] - lat, (l[3] - lon) * 0.78); if (q < dist) { dist = q; perto = l; } }
      if (perto) onPonto({ nome: perto[1], lat: perto[2], lon: perto[3] }); else setAviso("A localização está fora de Portugal.");
    }, () => setAviso("O navegador não disponibilizou a localização."), { maximumAge: 600e3, timeout: 10e3 });
  };
  return (
    <div className="ltp-escolher">
      <h2>{atual.nome || (Math.abs(atual.lat) ? `${atual.lat.toFixed(2).replace(".", ",")}° N, ${Math.abs(atual.lon).toFixed(2).replace(".", ",")}° O` : "")}</h2>
      <div className="ltp-procura">
        <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><circle cx="9" cy="9" r="5.500" /><path d="m13.200 13.200 4 4" /></svg>
        <input type="text" role="combobox" aria-expanded={achados.length > 0} aria-controls={id} aria-activedescendant={achados[k] ? `${id}-${k}` : undefined} aria-label="Mudar de concelho" placeholder="Mudar de concelho" autoComplete="off" value={texto ?? ""}
          onFocus={() => { setTexto(""); setK(0); }} onBlur={() => window.setTimeout(() => setTexto(null), 140)} onChange={(e) => { setTexto(e.target.value); setK(0); }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); setK((a) => (achados.length ? (a + (e.key === "ArrowDown" ? 1 : achados.length - 1)) % achados.length : 0)); }
            else if (e.key === "Enter" && achados[k]) { e.preventDefault(); escolher(achados[k]); } else if (e.key === "Escape") { setTexto(null); e.currentTarget.blur(); }
          }} />
        <button type="button" onClick={aqui} aria-label="Usar a minha localização" title="Usar a minha localização"><svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><circle cx="10" cy="10" r="4" /><path d="M10 1.500v3M10 15.500v3M1.500 10h3M15.500 10h3" /></svg></button>
        {achados.length > 0 && (
          <ul id={id} role="listbox">
            {achados.map((l, j) => <li key={l[0]} id={`${id}-${j}`} role="option" aria-selected={j === k} onPointerDown={(e) => { e.preventDefault(); escolher(l); }} onPointerEnter={() => setK(j)}>{l[1]}</li>)}
          </ul>
        )}
      </div>
      {aviso && <p className="ltp-aviso" role="status">{aviso}</p>}
    </div>
  );
}
