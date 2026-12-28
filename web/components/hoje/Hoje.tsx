"use client";

/**
 * A página "Hoje". Recebe o pacote da compilação (o dia da compilação e o seguinte) e mostra o dia de Lisboa
 * de quem a abre: depois da meia-noite, a última compilação da véspera passa a mostrar o dia novo.
 */
import { useEffect, useMemo, useRef, useState } from "react";

import Link from "@/components/Ligacao";
import { Analise } from "@/components/Analise";
import { IconeTema } from "@/components/IconeTema";
import { Info } from "@/components/Info";
import { IconeTempo } from "@/components/meteorologia/IconeTempo";
import { DIAS_SEMANA, MESES, diaDaSemana, diasEntre, feriadosNacionais, finsDeSemanaProlongados, fimDeSemana, hojeLisboa, proximasMudancas, somar } from "@/lib/calendario";
import { numero, numeroComSinal, partesDoValor } from "@/lib/formato";
import type { BaseHoje, CidadeHoje, CombustivelHoje, DiaHoje, NumeroDoDia, PacoteHoje, PublicadaHoje, SismoHoje } from "@/lib/hoje";
import { useMedidoAgora } from "@/lib/estacoesVivas";
import { emLugar, prepDe } from "@/lib/lugares";
import { CLASSES_INCENDIO, CLASSES_TEMPERATURA, NIVEIS_AVISO, ceuDoTipo, classeUv } from "@/lib/meteoClasses";
import type { FaseLua } from "@/lib/meteorologia";
import { pontosAgrupados } from "@/lib/agendaPontos";
import { periodoLongo } from "@/lib/periodos";
import { TituloSeccao } from "@/components/TituloSeccao";

const HORA = new Intl.DateTimeFormat("pt-PT", { timeZone: "Europe/Lisbon", hour: "2-digit", minute: "2-digit" });
const PARTES = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Lisbon", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const QUANDO_FASE = new Intl.DateTimeFormat("pt-PT", { timeZone: "Europe/Lisbon", weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });

const NOME_FASE: Record<FaseLua, string> = {
  nova: "Lua nova", crescente: "Lua crescente", "quarto-crescente": "Quarto crescente", "crescente-gibosa": "Crescente gibosa",
  cheia: "Lua cheia", "minguante-gibosa": "Minguante gibosa", "quarto-minguante": "Quarto minguante", minguante: "Lua minguante",
};
const A_CRESCER = new Set<FaseLua>(["nova", "crescente", "quarto-crescente", "crescente-gibosa"]);

const hora = (iso: string) => HORA.format(new Date(iso));
/** A posição de um instante no dia de Lisboa, de 0 (meia-noite) a 1. */
function noDia(t: number | string): number {
  const [h, m] = PARTES.format(new Date(t)).split(":").map(Number);
  return (h * 60 + m) / 1440;
}
const maiuscula = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
function dataExtensa(d: string, comAno = false): string {
  const [a, m, dia] = d.split("-").map(Number);
  return `${DIAS_SEMANA[diaDaSemana(d)]}, ${dia} de ${MESES[m - 1]}${comAno ? ` de ${a}` : ""}`;
}
function duracao(min: number): string {
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  return m ? `${h}\u00a0h\u00a0${m}\u00a0min` : `${h}\u00a0h`;
}
const pct = (x: number) => `${(x * 100).toFixed(3)}%`;

// ---------------------------------------------------------------------------------------------------
// O céu do dia: a noite, o crepúsculo civil, o dia, e os arcos do Sol e da Lua acima do horizonte

function intervalosLua(nasce?: number, poe?: number): [number, number][] {
  if (nasce !== undefined && poe !== undefined) return nasce < poe ? [[nasce, poe]] : [[0, poe], [nasce, 1]];
  if (nasce !== undefined) return [[nasce, 1]];
  if (poe !== undefined) return [[0, poe]];
  return [];
}

/** O arco de a a b, só até ao instante "ate" (o caminho já feito). */
function arcoAte(a: number, b: number, ate: number, altura: number, base = 100): string {
  const n = 60;
  const pts: string[] = [];
  for (let k = 0; k <= n; k++) {
    const x = a + ((b - a) * k) / n;
    if (x > ate) break;
    pts.push(`${(x * 1000).toFixed(1)},${(base - altura * Math.sin((Math.PI * k) / n)).toFixed(1)}`);
  }
  const yAte = base - altura * Math.sin((Math.PI * (ate - a)) / (b - a));
  pts.push(`${(ate * 1000).toFixed(1)},${yAte.toFixed(1)}`);
  return `M${pts.join("L")}`;
}

function arco(a: number, b: number, altura: number, base = 100): string {
  const n = 40;
  const pts: string[] = [];
  for (let k = 0; k <= n; k++) {
    const x = a + ((b - a) * k) / n;
    const y = base - altura * Math.sin((Math.PI * k) / n);
    pts.push(`${(x * 1000).toFixed(1)},${y.toFixed(1)}`);
  }
  return `M${pts.join("L")}`;
}

/** Estrelas fixas (sempre as mesmas posições), só nas horas de noite. */
const ESTRELAS: [number, number, number][] = Array.from({ length: 70 }, (_, k) => {
  const a = Math.sin(k * 12.9898) * 43758.5453;
  const b = Math.sin(k * 78.233) * 12543.123;
  const c = Math.sin(k * 3.17) * 9187.77;
  return [a - Math.floor(a), (b - Math.floor(b)) * 0.82, 0.35 + (c - Math.floor(c)) * 0.65];
});

function Ceu({ dia, agora }: { dia: DiaHoje; agora: number | null }) {
  const sol = dia.sol;
  const lua = dia.lua;
  if (!sol) return null;
  const ci = noDia(sol.crepusculoInicio), sn = noDia(sol.nasce), sp = noDia(sol.poe), cf = noDia(sol.crepusculoFim);
  const meio = (sn + sp) / 2;
  const fundo = `linear-gradient(90deg, #121a2b 0%, #161f35 ${pct(Math.max(0, ci - 0.04))}, #2d3860 ${pct(ci)}, #7e6e8e ${pct((ci + sn) / 2)}, #e7a58b ${pct(sn)}, #c4cde0 ${pct(sn + 0.035)}, #a9c9e8 ${pct(Math.min(meio, sn + 0.075))}, #bfd8f1 ${pct(meio)}, #a9c9e8 ${pct(Math.max(meio, sp - 0.075))}, #cbc8d8 ${pct(sp - 0.035)}, #e9967a ${pct(sp)}, #8d6a88 ${pct((sp + cf) / 2)}, #2d3860 ${pct(cf)}, #161f35 ${pct(Math.min(1, cf + 0.04))}, #121a2b 100%)`;
  const luzMin = (Date.parse(sol.poe) - Date.parse(sol.nasce)) / 60000;
  const agoraX = agora !== null ? noDia(agora) : null;
  const deDia = agoraX !== null && agoraX >= sn && agoraX <= sp;
  const solY = deDia ? 100 - 78 * Math.sin((Math.PI * (agoraX! - sn)) / (sp - sn)) : null;
  const luaN = lua?.nasce && lua.nasce.slice(0, 10) <= dia.data ? noDia(lua.nasce) : undefined;
  const luaP = lua?.poe ? noDia(lua.poe) : undefined;
  const arcosLua = intervalosLua(luaN, luaP);
  const luaAgora = agoraX !== null ? arcosLua.find(([a, b]) => agoraX >= a && agoraX <= b) : undefined;
  const luaY = luaAgora && agoraX !== null ? 100 - 44 * Math.sin((Math.PI * (agoraX - luaAgora[0])) / Math.max(0.001, luaAgora[1] - luaAgora[0])) : null;

  return (
    <figure className="hj-ceu" id="hj-ceu">
      <div className="hj-ceu-faixa" style={{ background: fundo }}>
        {ESTRELAS.filter(([x]) => x < ci - 0.015 || x > cf + 0.015).map(([x, y, o], k) => (
          <span key={k} className="hj-ceu-estrela" style={{ left: pct(x), top: pct(y), opacity: o }} />
        ))}
        <svg className="hj-ceu-desenho" viewBox="0 0 1000 110" preserveAspectRatio="none" aria-hidden="true">
          {[3, 6, 9, 12, 15, 18, 21].map((h) => (
            <line key={h} x1={(h / 24) * 1000} x2={(h / 24) * 1000} y1={0} y2={110} className="hj-ceu-hora" />
          ))}
          {arcosLua.map(([a, b]) => <path key={a} d={arco(a, b, 44)} className="hj-ceu-arco-lua" />)}
          <path d={arco(sn, sp, 78)} className="hj-ceu-arco-sol" />
          {deDia && <path d={arcoAte(sn, sp, agoraX!, 78)} className="hj-ceu-arco-sol-feito" />}
          <line x1={0} x2={1000} y1={100} y2={100} className="hj-ceu-horizonte" />
        </svg>
        {deDia && <span className="hj-ceu-astro hj-ceu-sol" style={{ left: pct(agoraX!), top: `${(solY! / 110) * 100}%` }} />}
        {luaY !== null && agoraX !== null && <span className="hj-ceu-astro hj-ceu-lua" style={{ left: pct(agoraX), top: `${(luaY / 110) * 100}%` }} />}
        {agoraX !== null && (
          <span className="hj-ceu-agora" style={{ left: pct(agoraX) }} data-lado={agoraX > 0.86 ? "esquerda" : agoraX < 0.14 ? "direita" : undefined}>
            <span className="hj-ceu-agora-rotulo">{HORA.format(new Date(agora!))}</span>
          </span>
        )}
      </div>
      <div className="hj-ceu-escala" aria-hidden="true">
        {[0, 6, 12, 18, 24].map((h) => <span key={h} style={{ left: pct(h / 24) }}>{String(h).padStart(2, "0")}h</span>)}
      </div>
      <figcaption className="hj-ceu-factos">
        <span>Sol acima do horizonte <strong>{duracao(luzMin)}</strong></span>
      </figcaption>
    </figure>
  );
}

// ---------------------------------------------------------------------------------------------------
// O tempo nas capitais: a amplitude de cada cidade numa escala comum, como nas boas apps de meteorologia

/** A cor de uma temperatura, entre os centros das classes do mapa da previsão. */
const ANCORAS: [number, string][] = [[0, CLASSES_TEMPERATURA[0].cor], [7.5, CLASSES_TEMPERATURA[1].cor], [12.5, CLASSES_TEMPERATURA[2].cor], [17.5, CLASSES_TEMPERATURA[3].cor], [22.5, CLASSES_TEMPERATURA[4].cor], [27.5, CLASSES_TEMPERATURA[5].cor], [33, CLASSES_TEMPERATURA[6].cor]];

function gradienteTemperatura(lo: number, hi: number): string {
  const paradas = ANCORAS.map(([t, c]) => `${c} ${(((t - lo) / (hi - lo)) * 100).toFixed(1)}%`);
  return `linear-gradient(90deg, ${paradas.join(", ")})`;
}

/** A temperatura medida agora: a estação mais fria e a mais quente nas pontas de uma régua com a cor da temperatura. */
function Agora({ agora: daPagina }: { agora: NonNullable<PacoteHoje["agora"]> }) {
  const agora = useMedidoAgora(daPagina);
  const lo = Math.floor(agora.fria.valor) - 1, hi = Math.ceil(agora.quente.valor) + 1;
  const t = (v: number) => `${numero(v, 1)}\u00a0°C`;
  return (
    <div className="hj-agora">
      <p className="hj-agora-titulo">Medido às {Number(PARTES.format(new Date(agora.hora)).slice(0, 2))}h, em {agora.estacoes} estações do IPMA</p>
      <div className="hj-agora-regua" style={{ backgroundImage: gradienteTemperatura(lo, hi) }} aria-hidden="true" />
      <p className="hj-agora-pontas">
        <span><small>A mais fria</small><strong>{t(agora.fria.valor)}</strong> {agora.fria.nome}</span>
        <span><small>A mais quente</small><strong>{t(agora.quente.valor)}</strong> {agora.quente.nome}</span>
      </p>
    </div>
  );
}

function TempoCapitais({ cidades }: { cidades: CidadeHoje[] }) {
  if (!cidades.length) return <p className="hj-vazio">A previsão do IPMA para hoje ainda não está disponível.</p>;
  const lo = Math.floor(Math.min(...cidades.map((c) => c.min)) - 1);
  const hi = Math.ceil(Math.max(...cidades.map((c) => c.max)) + 1);
  const mais = cidades.reduce((a, b) => (b.max > a.max ? b : a));
  const menos = cidades.reduce((a, b) => (b.min < a.min ? b : a));
  const grad = gradienteTemperatura(lo, hi);
  return (
    <>
      <p className="hj-tempo-resumo">
        A máxima mais alta prevista é a {prepDe(mais.nome)} <strong>{mais.nome}</strong>, com {numero(Math.round(mais.max), 0)}&nbsp;°C; a mínima mais baixa, a {prepDe(menos.nome)} <strong>{menos.nome}</strong>, com {numero(Math.round(menos.min), 0)}&nbsp;°C.
      </p>
      <ul className="hj-tempo">
        {cidades.map((c) => {
          const i = (c.min - lo) / (hi - lo);
          const w = Math.max(0.02, Math.min(0.999, (c.max - c.min) / (hi - lo)));
          return (
            <li key={c.nome} className="hj-tempo-linha" title={`${c.nome}${c.descricao ? `, ${c.descricao.toLowerCase()}` : ""}: mínima ${numero(Math.round(c.min), 0)} °C, máxima ${numero(Math.round(c.max), 0)} °C${c.prob !== null ? `, ${Math.round(c.prob)} % de probabilidade de precipitação` : ""}`}>
              <span className="hj-tempo-cidade">{c.nome}</span>
              <IconeTempo ceu={ceuDoTipo(c.tipo)} tamanho={26} titulo={c.descricao || undefined} />
              <span className="hj-tempo-min">{numero(Math.round(c.min), 0)}°</span>
              <span className="hj-tempo-pista" aria-hidden="true">
                <span
                  className="hj-tempo-barra"
                  style={{ left: pct(i), width: pct(w), backgroundImage: grad, backgroundSize: `${(100 / w).toFixed(2)}% 100%`, backgroundPosition: `${((i / (1 - w)) * 100).toFixed(2)}% 0` }}
                />
              </span>
              <span className="hj-tempo-max">{numero(Math.round(c.max), 0)}°</span>
              <span className="hj-tempo-chuva" data-forte={c.prob !== null && c.prob >= 60 ? "" : undefined}>
                {c.prob !== null && c.prob > 0 ? <><Gota />{Math.round(c.prob)}&nbsp;%</> : ""}
              </span>
            </li>
          );
        })}
      </ul>
      <p className="hj-nota">Mínima e máxima previstas pelo IPMA para cada capital de distrito e das regiões autónomas. A gota mostra a probabilidade de precipitação.</p>
    </>
  );
}

const Gota = () => (
  <svg className="hj-gota" viewBox="0 0 12 14" width={10} height={12} aria-hidden="true">
    <path d="M6 1C6 1 1.5 6.3 1.5 9a4.5 4.5 0 0 0 9 0C10.5 6.3 6 1 6 1z" />
  </svg>
);

// ---------------------------------------------------------------------------------------------------

function Avisos({ dia }: { dia: DiaHoje }) {
  if (!dia.avisos.length) {
    return <p className="hj-calmo"><span className="hj-calmo-marca" aria-hidden="true" />Não há avisos meteorológicos do IPMA para hoje.</p>;
  }
  return (
    <ul className="hj-avisos">
      {dia.avisos.map((a) => {
        const n = NIVEIS_AVISO.find((x) => x.id === a.nivel)!;
        return (
          <li key={`${a.nivel}-${a.tipo}`}>
            <span className="hj-aviso-cor" style={{ background: n.cor }} aria-hidden="true" />
            <span>
              <strong>{a.tipo}</strong> <span className="hj-suave">{n.rotulo.toLowerCase()}</span>
              <span className="hj-aviso-areas">{a.areas.join(", ")}</span>
            </span>
          </li>
        );
      })}
    </ul>
  );
}

function Incendio({ n }: { n: number[] }) {
  const total = n.reduce((a, b) => a + b, 0);
  if (!total) return null;
  const unica = n.findIndex((x) => x === total);
  return (
    <>
      {unica >= 0 && <p className="hj-grande">Todos os {total} concelhos em perigo {CLASSES_INCENDIO[unica].rotulo.toLowerCase()}.</p>}
      <div className="hj-incendio" role="img" aria-label={CLASSES_INCENDIO.map((c, k) => `${c.rotulo}: ${n[k]} concelhos`).join("; ")}>
        {CLASSES_INCENDIO.map((c, k) => n[k] > 0 && <span key={c.id} style={{ flexGrow: n[k], background: c.cor }} />)}
      </div>
      <ul className="hj-legenda">
        {CLASSES_INCENDIO.map((c, k) => (
          <li key={c.id} data-zero={n[k] === 0 ? "" : undefined}><i style={{ background: c.cor }} aria-hidden="true" />{c.rotulo} <strong>{n[k]}</strong></li>
        ))}
      </ul>
    </>
  );
}

/** A Lua iluminada: a imagem da NASA recortada pela fronteira entre a parte clara e a escura. */
function DiscoLua({ iluminada, crescer, tamanho = 84 }: { iluminada: number; crescer: boolean; tamanho?: number }) {
  const r = 50;
  const k = iluminada / 100;
  const rx = Math.abs(1 - 2 * k) * r;
  const lado = crescer ? 1 : 0;
  const volta = crescer ? (k < 0.5 ? 0 : 1) : (k < 0.5 ? 1 : 0);
  const d = k >= 0.995 ? `M0 ${-r}A${r} ${r} 0 1 1 0 ${r}A${r} ${r} 0 1 1 0 ${-r}Z`
    : k <= 0.005 ? ""
      : `M0 ${-r}A${r} ${r} 0 0 ${lado} 0 ${r}A${rx.toFixed(2)} ${r} 0 0 ${volta} 0 ${-r}Z`;
  return (
    <svg className="hj-lua-disco" width={tamanho} height={tamanho} viewBox="-50 -50 100 100" aria-hidden="true">
      <defs>
        <clipPath id="hj-lua-redonda"><circle r={49.6} /></clipPath>
        <clipPath id="hj-lua-parte"><path d={d || "M0 0"} /></clipPath>
      </defs>
      <g clipPath="url(#hj-lua-redonda)">
        <circle r={50} className="hj-lua-fundo" />
        <image href="/lua.webp" x={-50} y={-50} width={100} height={100} className="hj-lua-escura" />
        {d && <image href="/lua.webp" x={-50} y={-50} width={100} height={100} clipPath="url(#hj-lua-parte)" />}
      </g>
    </svg>
  );
}

function Sismos({ sismos, agora }: { sismos: SismoHoje[]; agora: number | null }) {
  const fim = agora ?? Math.max(0, ...sismos.map((s) => Date.parse(s.hora)));
  const do24 = sismos.filter((s) => Date.parse(s.hora) > fim - 86_400_000 && Date.parse(s.hora) <= fim + 60_000);
  if (!do24.length) return <p className="hj-calmo"><span className="hj-calmo-marca" aria-hidden="true" />O IPMA não registou sismos nas últimas 24 horas.</p>;
  const maior = do24.reduce((a, b) => (b.magnitude > a.magnitude ? b : a));
  const sentidos = do24.filter((s) => s.sentido);
  const mag = (m: number) => numero(m, 1);
  return (
    <>
      <p className="hj-grande"><strong>{do24.length}</strong> {do24.length === 1 ? "sismo registado" : "sismos registados"} nas últimas 24 horas</p>
      <p>O de maior magnitude, {mag(maior.magnitude)}, foi em {maior.onde}, às {hora(maior.hora)}.</p>
      {sentidos.length ? (
        <ul className="hj-sentidos">
          {sentidos.map((s) => (
            <li key={s.hora}>Sentido: magnitude {mag(s.magnitude)}, {s.onde}, às {hora(s.hora)}{s.intensidade ? `, intensidade máxima ${s.intensidade}` : ""}.</li>
          ))}
        </ul>
      ) : <p className="hj-suave">Nenhum foi sentido pela população, segundo o IPMA.</p>}
    </>
  );
}

/** O resto do calendário: o próximo fim de semana prolongado, a mudança da hora e os dias úteis até ao fim do ano. */
function Calendario({ dia }: { dia: string }) {
  const ano = Number(dia.slice(0, 4));
  const continente = { regiao: "continente" as const, comCarnaval: false };
  const prolongado = [...finsDeSemanaProlongados(ano, continente), ...finsDeSemanaProlongados(ano + 1, continente)].find((f) => f.inicio > dia);
  const mudanca = proximasMudancas(new Date(`${dia}T12:00:00Z`), 1)[0];
  const feriados = new Set(feriadosNacionais(ano).map((f) => f.data));
  let uteis = 0;
  for (let d = dia; d.startsWith(String(ano)); d = somar(d, 1)) if (!fimDeSemana(d) && !feriados.has(d)) uteis += 1;
  return (
    <dl className="hj-factos">
      {prolongado && (
        <div>
          <dt>Próximo fim de semana prolongado</dt>
          <dd>{dataExtensa(prolongado.inicio).replace(/-feira/, "")} a {dataExtensa(prolongado.fim).replace(/-feira/, "")}, {prolongado.dias} dias</dd>
        </div>
      )}
      {mudanca && (
        <div>
          <dt>Próxima mudança da hora</dt>
          <dd>{dataExtensa(mudanca.data, true)}: os relógios {mudanca.verao ? "adiantam" : "atrasam"} uma hora (no continente, das {mudanca.continente.de} para as {mudanca.continente.para})</dd>
        </div>
      )}
      <div>
        <dt>Dias úteis até ao fim do ano</dt>
        <dd>{uteis}{fimDeSemana(dia) || feriados.has(dia) ? "" : ", contando com hoje"}. Não considera os feriados municipais.</dd>
      </div>
    </dl>
  );
}

// ---------------------------------------------------------------------------------------------------

function LinhaPequena({ serie, clara = false }: { serie: number[]; clara?: boolean }) {
  if (serie.length < 2) return null;
  const lo = Math.min(...serie), hi = Math.max(...serie);
  const w = 120, h = 34;
  const x = (k: number) => (k / (serie.length - 1)) * w;
  const y = (v: number) => (hi === lo ? h / 2 : h - 3 - ((v - lo) / (hi - lo)) * (h - 6));
  const d = serie.map((v, k) => `${k ? "L" : "M"}${x(k).toFixed(1)},${y(v).toFixed(1)}`).join("");
  return (
    <svg className={clara ? "hj-linha hj-linha-clara" : "hj-linha"} viewBox={`0 0 ${w} ${h}`} width={w} height={h} aria-hidden="true" preserveAspectRatio="none">
      <path d={d} />
      <path d={`M${x(serie.length - 1).toFixed(1)},${y(serie.at(-1)!).toFixed(1)}h0`} className="hj-linha-ponto" />
    </svg>
  );
}

/** Uma linha do quadro dos números do dia: o nome e a data, a linha do tempo, o valor e a variação. */
function Numero({ n }: { n: NumeroDoDia }) {
  const p = partesDoValor(n.valor, n.unidade, n.casas);
  const dif = n.anterior ? n.valor - n.anterior.valor : null;
  const pp = n.unidade.startsWith("%");
  const sufixoDif = pp ? " p.p." : p.sufixo === "€" || p.sufixo.startsWith("€") ? " €" : "";
  const quando = periodoLongo(n.periodo, n.freq);
  const igual = dif === null || dif === 0 || Math.round(Math.abs(dif) * 10 ** n.casas) === 0;
  return (
    <li>
      <Link href={`/indicadores/${n.slug}`} className="hj-numero">
        <span className="hj-numero-nome">
          {n.nome}
          <small>{n.freq === "semanal" ? `Semana de ${quando}` : maiuscula(quando)}</small>
        </span>
        <LinhaPequena serie={n.serie} />
        <span className="hj-numero-valor">
          <strong>{p.numero}</strong>
          {p.sufixo && <span className="hj-numero-sufixo">{p.sufixo}</span>}
        </span>
        <span className="hj-numero-dif" data-sentido={igual ? "igual" : dif! > 0 ? "sobe" : "desce"}>
          {dif === null ? "" : igual ? (dif === 0 ? "igual" : "quase igual") : `${numeroComSinal(dif, n.casas)}${sufixoDif}`}
        </span>
      </Link>
    </li>
  );
}

function ListaPublicacoes({ itens, vazio, detalhe }: { itens: DiaHoje["esperadas"]; vazio: string; detalhe: "valor" | "periodo" }) {
  if (!itens.length) return <p className="hj-vazio">{vazio}</p>;
  return (
    <ul className="hj-publicacoes">
      {itens.map((p) => (
        <li key={p.slug}>
          <IconeTema tema={p.tema} tamanho={18} />
          <span>
            <Link href={`/indicadores/${p.slug}`}>{p.nome}</Link>
            <small>{detalhe === "valor" ? `Valor de ${p.periodo}` : `Valor esperado: ${p.periodo}`}. {p.fonte}</small>
          </span>
        </li>
      ))}
    </ul>
  );
}


/** A diferença face ao valor anterior, como nos números do dia. */
function diferenca(valor: number, anterior: number | null, unidade: string, casas: number): { texto: string; sentido: "sobe" | "desce" | "igual" } | null {
  if (anterior === null) return null;
  const dif = valor - anterior;
  const p = partesDoValor(valor, unidade, casas);
  const sufixo = unidade.startsWith("%") ? " p.p." : p.sufixo.startsWith("€") ? " €" : "";
  if (dif === 0 || Math.round(Math.abs(dif) * 10 ** casas) === 0) return { texto: dif === 0 ? "igual" : "quase igual", sentido: "igual" };
  return { texto: `${numeroComSinal(dif, casas)}${sufixo}`, sentido: dif > 0 ? "sobe" : "desce" };
}

/** Um indicador com valores novos hoje: o nome, o período, a linha, o valor e a diferença. */
function Publicada({ p }: { p: PublicadaHoje }) {
  const v = partesDoValor(p.valor, p.unidade, p.casas);
  const dif = diferenca(p.valor, p.anterior, p.unidade, p.casas);
  return (
    <li>
      <Link href={`/indicadores/${p.slug}`} className="hj-pub" data-tipo={p.tipo}>
        <IconeTema tema={p.tema} tamanho={20} />
        <span className="hj-pub-nome">
          {p.nome}
          <small>{p.tipo === "revisto" ? `Valores revistos (último: ${p.periodo})` : maiuscula(p.periodo)}. {p.fonte}</small>
        </span>
        <LinhaPequena serie={p.serie} clara />
        <span className="hj-pub-valor"><strong>{v.numero}</strong>{v.sufixo && <span>{v.sufixo}</span>}</span>
        <span className="hj-pub-dif" data-sentido={dif?.sentido}>{dif?.texto ?? ""}</span>
      </Link>
    </li>
  );
}

const DA_FONTE: Record<string, string> = { INE: "do INE", Eurostat: "do Eurostat", "Banco de Portugal": "do Banco de Portugal" };
const QUANDO_LIDO = new Intl.DateTimeFormat("pt-PT", { timeZone: "Europe/Lisbon", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });

/** Os indicadores sem página própria atualizados hoje nas bases de dados das fontes, uma lista que se abre por fonte. */
function Bases({ bases, catalogoIne }: { bases: BaseHoje[]; catalogoIne: string | null }) {
  const lido = catalogoIne ? QUANDO_LIDO.format(new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(catalogoIne) ? catalogoIne : `${catalogoIne}Z`)) : null;
  return (
    <div className="hj-bases">
      <h3 className="hj-subtitulo">Nas bases de dados das fontes</h3>
      {bases.length === 0 && <p className="hj-vazio">Nenhum indicador das bases de dados do INE, do Eurostat e do Banco de Portugal tem a data de hoje.</p>}
      {bases.map((b) => (
        <details key={b.fonte} className="hj-base">
          <summary>
            <strong>{numero(b.n, 0)}</strong> {b.n === 1 ? "indicador atualizado" : "indicadores atualizados"} na base de dados {DA_FONTE[b.fonte] ?? b.fonte}
          </summary>
          <ul>
            {b.itens.slice(0, 60).map((i) => (
              <li key={i.href}><IconeTema tema={i.tema} tamanho={16} /><Link href={i.href}>{i.nome}</Link></li>
            ))}
          </ul>
          {b.itens.length > 60 && <p className="hj-nota">Mais {b.itens.length - 60}, disponíveis na pesquisa e em <Link href="/indicadores">Todos os indicadores</Link>.</p>}
        </details>
      ))}
      {lido && <p className="hj-nota">As datas da base de dados do INE são as do catálogo lido a {lido}; as publicações posteriores do INE são incluídas na leitura seguinte.</p>}
    </div>
  );
}

/** Quantos postos em cada cêntimo: uma barra por cêntimo, a dos mais baratos destacada. */
function Histograma({ t }: { t: CombustivelHoje }) {
  const max = Math.max(...t.contagens);
  const w = 100 / t.contagens.length;
  return (
    <svg className="hj-histo" viewBox="0 0 100 45" preserveAspectRatio="none" role="img" aria-label={`${t.nome}: ${t.postos} postos, de ${numero(t.min, 3)} a ${numero(t.max, 3)} euros por litro`}>
      {t.contagens.map((n, k) => n > 0 && (
        <rect key={k} x={k * w + w * 0.12} width={w * 0.76} y={40 - Math.max(1.2, (n / max) * 40)} height={Math.max(1.2, (n / max) * 40)} data-barato={k === 0 ? "" : undefined} />
      ))}
      <rect x={0} width={Math.max(w, 1.6)} y={42.5} height={2.5} className="hj-histo-marca" />
    </svg>
  );
}

function Combustiveis({ c }: { c: NonNullable<PacoteHoje["combustiveis"]> }) {
  const euros = (v: number) => `${numero(v, 3)}\u00a0€`;
  return (
    <>
      {c.tipos.map((t) => (
        <div key={t.id} className="hj-comb">
          <p className="hj-comb-cabeca"><strong>{t.nome}</strong> de {euros(t.min)} a {euros(t.max)} por litro, em {numero(t.postos, 0)} postos</p>
          <Histograma t={t} />
          <ol className="hj-comb-baratos">
            {t.baratos.map((b) => (
              <li key={`${b.nome}-${b.concelho}`}><strong>{euros(b.preco)}</strong><span>{b.nome}<small>{b.concelho}</small></span></li>
            ))}
          </ol>
        </div>
      ))}
    </>
  );
}

function Albufeiras({ a }: { a: NonNullable<PacoteHoje["albufeiras"]> }) {
  const [, m, d] = a.data.split("-").map(Number);
  return (
    <>
      <div className="hj-tanque" style={{ "--p": `${a.percentagem}%`, "--a": a.haUmAno === null ? undefined : `${a.haUmAno}%` } as React.CSSProperties} role="img" aria-label={`${numero(a.percentagem, 0)} % da capacidade${a.haUmAno !== null ? `; há um ano, ${numero(a.haUmAno, 0)} %` : ""}`}>
        <span className="hj-tanque-agua" />
        {a.haUmAno !== null && <span className="hj-tanque-antes"><span>Há um ano, {numero(a.haUmAno, 0)}&nbsp;%</span></span>}
        <span className="hj-tanque-valor" data-baixo={a.percentagem < 30 ? "" : undefined}>{numero(a.percentagem, 0)}<small>&nbsp;%</small></span>
      </div>
      <p>Da capacidade das albufeiras do continente, no boletim de {d} de {MESES[m - 1]}{a.variacao !== null ? `: ${a.variacao >= 0 ? "subiu" : "desceu"} ${numero(Math.abs(a.variacao), 2)}\u00a0pontos percentuais face ao boletim anterior` : ""}.</p>
      <p className="hj-suave">{a.acimaDaMedia} das {a.bacias} bacias com dados estão acima da média de {MESES[m - 1]} desde 1990/91.</p>
    </>
  );
}

function Ar({ ar }: { ar: NonNullable<PacoteHoje["ar"]> }) {
  return (
    <>
      <p className="hj-grande"><strong>{ar.estacoes}</strong> estações com medições nas últimas 24 horas</p>
      <ul className="hj-ar">
        {ar.acima.map((x) => (
          <li key={x.poluente} data-acima={x.n > 0 ? "" : undefined}>
            <span className="hj-calmo-marca" aria-hidden="true" />
            <span>
              {x.n === 0 ? `Nenhuma estação ultrapassou o ${x.limite} do ${x.poluente}.` : `${x.n} ${x.n === 1 ? "estação ultrapassou" : "estações ultrapassaram"} o ${x.limite} do ${x.poluente}.`}
              {x.max && (
                <span className="hj-ar-max">
                  <span className="hj-ar-pista" aria-hidden="true"><i style={{ width: `${Math.min(100, (x.max.valor / x.limiteValor) * 100).toFixed(1)}%` }} /></span>
                  <small>Valor horário mais alto: {numero(x.max.valor, 0)}&nbsp;µg/m³, em {x.max.estacao}. O limiar é {x.limiteValor}&nbsp;µg/m³.</small>
                </span>
              )}
            </span>
          </li>
        ))}
      </ul>
    </>
  );
}

/** O dia num relance: os factos principais, cada um com ligação para a sua secção. */
function Relance({ itens }: { itens: { href: string; icone: string; texto: React.ReactNode }[] }) {
  return (
    <nav className="hj-relance" aria-label="O dia num relance">
      <ul>
        {itens.map((i) => (
          <li key={i.href + i.icone}><a href={i.href}><IconeTema tema={i.icone} tamanho={18} /><span>{i.texto}</span></a></li>
        ))}
      </ul>
    </nav>
  );
}

// ---------------------------------------------------------------------------------------------------
// A linha do dia: o que acontece hoje, à hora a que acontece, por baixo do céu (no telemóvel, uma lista)

interface EventoDia { x: number; hora: string; rotulo: string; tipo: "sol" | "lua" | "parlamento" | "hora" }

function LinhaDoDia({ eventos, sismos, agoraX }: { eventos: EventoDia[]; sismos: SismoHoje[]; agoraX: number | null }) {
  const caixa = useRef<HTMLDivElement>(null);
  const [largura, setLargura] = useState(1100);
  useEffect(() => {
    const el = caixa.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setLargura(el.clientWidth || 1100));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  // Cada rótulo vai para a primeira fila onde cabe sem tocar no anterior; o que não cabe até à margem fica para a esquerda da hora
  const larguraRotulo = (e: EventoDia) => Math.max(e.hora.length, e.rotulo.length) * 7.4 + 18;
  const paraEsquerda = (e: EventoDia) => e.x * largura + larguraRotulo(e) - 18 > largura;
  const filas = useMemo(() => {
    const fim: number[] = [];
    return eventos.map((e) => {
      const w = larguraRotulo(e);
      const x = e.x * largura - (paraEsquerda(e) ? w : 0);
      let f = fim.findIndex((v) => v < x - 6);
      if (f < 0) f = fim.length < 3 ? fim.length : fim.indexOf(Math.min(...fim));
      fim[f] = x + w;
      return f;
    });
  }, [eventos, largura]); // eslint-disable-line react-hooks/exhaustive-deps
  const nFilas = Math.max(1, ...filas.map((f) => f + 1));
  const sismosHoje = sismos.map((s) => ({ ...s, x: noDia(s.hora) }));
  let agoraPosto = false;
  return (
    <div className="hj-dia" ref={caixa} style={{ "--filas": nFilas } as React.CSSProperties}>
      <h2 className="hj-sr">Linha do tempo do dia</h2>
      {agoraX !== null && <span className="hj-dia-agora" style={{ left: pct(agoraX) }} aria-hidden="true" />}
      {sismosHoje.length > 0 && (
        <div className="hj-dia-sismos" aria-label={`${sismosHoje.length} ${sismosHoje.length === 1 ? "sismo registado" : "sismos registados"} hoje pelo IPMA`}>
          {sismosHoje.map((s) => (
            <span key={s.hora} style={{ left: pct(s.x), "--m": Math.max(0.6, s.magnitude) } as React.CSSProperties} data-sentido={s.sentido ? "" : undefined} title={`Sismo de magnitude ${numero(s.magnitude, 1)}, ${s.onde}, às ${hora(s.hora)}`} />
          ))}
        </div>
      )}
      {sismosHoje.length > 0 && <p className="hj-dia-legenda"><i aria-hidden="true" />{sismosHoje.length === 1 ? "Um sismo registado hoje" : `${sismosHoje.length} sismos registados hoje`} pelo IPMA</p>}
      <ol className="hj-dia-eventos">
        {eventos.map((e, k) => {
          const passado = agoraX !== null && e.x < agoraX;
          const marca = !agoraPosto && agoraX !== null && !passado;
          if (marca) agoraPosto = true;
          return (
            <li
              key={`${e.tipo}-${e.hora}-${e.rotulo}`}
              data-tipo={e.tipo}
              data-passado={passado || undefined}
              data-agora-antes={marca || undefined}
              data-esquerda={paraEsquerda(e) || undefined}
              style={{ left: pct(e.x), "--fila": filas[k] } as React.CSSProperties}
            >
              <time>{e.hora}</time>
              <span>{e.rotulo}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

export function Hoje({ pacote }: { pacote: PacoteHoje }) {
  const [diaId, setDiaId] = useState(pacote.base);
  const [agora, setAgora] = useState<number | null>(null);

  useEffect(() => {
    const atualizar = () => {
      const t = Date.now();
      setAgora(t);
      const h = hojeLisboa(new Date(t));
      if (pacote.dias[h]) setDiaId(h);
    };
    atualizar();
    const id = window.setInterval(atualizar, 30_000);
    return () => window.clearInterval(id);
  }, [pacote]);

  const dia = pacote.dias[diaId];
  const desatualizado = agora !== null && hojeLisboa(new Date(agora)) !== diaId;
  const proximaFase = pacote.fases.find((f) => Date.parse(f.instante) > (agora ?? Date.parse(`${diaId}T00:00:00Z`)));
  const uv = dia.uv ? classeUv(dia.uv.valor) : null;
  // De junho a setembro, a época balnear: o quadro das praias e dos rios.
  const mes = Number(diaId.slice(5, 7));
  const verao = mes >= 6 && mes <= 9;
  const agoraX = agora !== null && !desatualizado ? noDia(agora) : null;
  const doDia = (iso: string) => hojeLisboa(new Date(iso)) === diaId;

  // O que acontece hoje, por ordem: o Sol, a Lua, o Plenário, as fases da Lua e a mudança da hora
  const eventos = useMemo((): EventoDia[] => {
    const ev: EventoDia[] = [];
    const sol = dia.sol;
    if (sol) {
      ev.push({ x: noDia(sol.crepusculoInicio), hora: hora(sol.crepusculoInicio), rotulo: "Primeira luz", tipo: "sol" });
      ev.push({ x: noDia(sol.nasce), hora: hora(sol.nasce), rotulo: "Nasce o Sol", tipo: "sol" });
      const meio = new Date((Date.parse(sol.nasce) + Date.parse(sol.poe)) / 2).toISOString();
      ev.push({ x: noDia(meio), hora: hora(meio), rotulo: "Sol mais alto", tipo: "sol" });
      ev.push({ x: noDia(sol.poe), hora: hora(sol.poe), rotulo: "Põe-se o Sol", tipo: "sol" });
      ev.push({ x: noDia(sol.crepusculoFim), hora: hora(sol.crepusculoFim), rotulo: "Última luz", tipo: "sol" });
    }
    if (dia.lua?.nasce && doDia(dia.lua.nasce)) ev.push({ x: noDia(dia.lua.nasce), hora: hora(dia.lua.nasce), rotulo: "Nasce a Lua", tipo: "lua" });
    if (dia.lua?.poe && doDia(dia.lua.poe)) ev.push({ x: noDia(dia.lua.poe), hora: hora(dia.lua.poe), rotulo: "Põe-se a Lua", tipo: "lua" });
    for (const f of pacote.fases) if (doDia(f.instante)) ev.push({ x: noDia(f.instante), hora: hora(f.instante), rotulo: NOME_FASE[f.fase], tipo: "lua" });
    const pl = pacote.agendaAR?.plenarios.find((p) => p.data === diaId && p.inicio);
    if (pl?.inicio) {
      const [h, m] = pl.inicio.split(":").map(Number);
      ev.push({ x: (h * 60 + m) / 1440, hora: pl.inicio, rotulo: "Plenário", tipo: "parlamento" });
    }
    const mud = proximasMudancas(new Date(`${diaId}T00:00:00Z`), 1)[0];
    if (mud && mud.data === diaId) ev.push({ x: mud.verao ? 1 / 24 : 2 / 24, hora: mud.verao ? "01:00" : "02:00", rotulo: mud.verao ? "Adianta-se a hora" : "Atrasa-se a hora", tipo: "hora" });
    return ev.sort((p, q) => p.x - q.x);
  }, [dia, diaId, pacote.fases, pacote.agendaAR]); // eslint-disable-line react-hooks/exhaustive-deps
  const sismosHoje = pacote.sismos.filter((s) => doDia(s.hora));

  const relance: { href: string; icone: string; texto: React.ReactNode }[] = [];
  if (dia.feriados.length) relance.push({ href: "#hj-feriado", icone: "calendario", texto: dia.feriados[0].nome });
  if (dia.sol) relance.push({ href: "#hj-ceu", icone: "sol", texto: <>Sol durante <strong>{duracao((Date.parse(dia.sol.poe) - Date.parse(dia.sol.nasce)) / 60000)}</strong></> });
  if (dia.tempo.length) {
    const quente = dia.tempo.reduce((a, b) => (b.max > a.max ? b : a));
    relance.push({ href: "#hj-tempo", icone: "meteorologia", texto: <>Máxima de <strong>{numero(Math.round(quente.max), 0)}&nbsp;°C</strong> {emLugar(quente.nome)}</> });
  }
  {
    const n = dia.avisos.length;
    const pior = dia.avisos[0]?.nivel;
    relance.push({ href: "#hj-avisos", icone: "aviso", texto: n ? <><strong>{n}</strong> {n === 1 ? `aviso ${pior}` : dia.avisos.every((a) => a.nivel === pior) ? `avisos ${pior}s` : `avisos, até ${pior}`}</> : "Sem avisos do IPMA para hoje" });
  }
  relance.push({ href: "#hj-publicacoes", icone: "calendario", texto: dia.publicadas.length ? <><strong>{dia.publicadas.length}</strong> {dia.publicadas.length === 1 ? "indicador com valores novos" : "indicadores com valores novos"}</> : "Sem valores novos, por agora" });
  const gasoleo = pacote.combustiveis?.tipos.find((t) => t.id === "gasoleo");
  if (gasoleo) relance.push({ href: "#hj-combustiveis", icone: "custo-carro", texto: <>Gasóleo desde <strong>{numero(gasoleo.min, 3)}&nbsp;€</strong></> });
  if (pacote.albufeiras) relance.push({ href: "#hj-agua", icone: "albufeira", texto: <>Albufeiras a <strong>{numero(pacote.albufeiras.percentagem, 0)}&nbsp;%</strong></> });
  if (dia.lua) relance.push({ href: "#hj-lua", icone: "lua", texto: NOME_FASE[dia.lua.fase] });

  return (
    <>
      <header className="hj-cabeca">
        <h1 data-nome={`Hoje, ${dataExtensa(diaId, true)}`}>
          <span className="hj-h1">Hoje</span>
          <span className="hj-h1-data">{dataExtensa(diaId, true)}</span>
        </h1>
        <p className="tema-resumo">
          O dia em Portugal nos dados oficiais: o Sol e a Lua, o tempo e os avisos, o que as fontes publicaram, os preços nos postos, as albufeiras, a qualidade do ar e os números que mudam todos os dias.
        </p>
        {desatualizado && <p className="hj-aviso-dados">Os dados desta página são de {dataExtensa(diaId)}: a página volta a ser atualizada na próxima recolha.</p>}
      </header>

      <Relance itens={relance} />

      <Ceu dia={dia} agora={desatualizado ? null : agora} />
      <LinhaDoDia eventos={eventos} sismos={sismosHoje} agoraX={agoraX} />

      {(dia.feriados.length > 0 || dia.municipais.length > 0) && (
        <section className="hj-feriado" id="hj-feriado" aria-labelledby="hj-feriado-t">
          <h2 id="hj-feriado-t" className="hj-sr">Feriados de hoje</h2>
          {dia.feriados.map((f) => (
            <p key={f.nome} className="hj-feriado-principal"><span className="hj-feriado-ambito">{f.ambito}</span> {f.nome}</p>
          ))}
          {dia.municipais.length > 0 && (
            <p className="hj-feriado-municipal">
              Feriado municipal em {dia.municipais.length === 1 ? "1 concelho" : `${dia.municipais.length} concelhos`}:{" "}
              {dia.municipais.map((m, k) => (
                <span key={m.codigo}>
                  {k > 0 && (k === dia.municipais.length - 1 ? " e " : ", ")}
                  {m.slug ? <Link href={`/concelhos/${m.slug}`}>{m.concelho}</Link> : m.concelho} <span className="hj-suave">({m.nome})</span>
                </span>
              ))}.
            </p>
          )}
        </section>
      )}

      {dia.frases.length > 2 && (
        <section className="hj-bloco" aria-labelledby="hj-frases">
          <TituloSeccao id="hj-frases" base="hj-titulo">
            Resumo do dia
            <Info sobre="estas frases">Textos gerados automaticamente a partir dos dados oficiais desta página, sempre com as mesmas regras. São atualizados em cada recolha.</Info>
          </TituloSeccao>
          <Analise itens={dia.frases} />
        </section>
      )}

      <section className="hj-bloco hj-bloco-tempo" aria-labelledby="hj-tempo">
        <div className="hj-tempo-principal">
          <TituloSeccao id="hj-tempo" base="hj-titulo" ler={<>Cada barra vai da temperatura mínima à máxima prevista para o dia nessa cidade. Quanto mais comprida, maior a amplitude; quanto mais à direita, mais quente.</>}>Previsão nas capitais de distrito</TituloSeccao>
          <TempoCapitais cidades={dia.tempo} />
          {pacote.agora && !desatualizado && <Agora agora={pacote.agora} />}
          <p className="hj-mais"><Link href="/meteorologia">Previsão para cinco dias e mapas</Link> <Link href="/meteorologia#mt-agora">Tempo nas estações, por hora</Link></p>
        </div>
        <div className="hj-tempo-lado">
          <section aria-labelledby="hj-avisos">
            <h3 id="hj-avisos" className="hj-titulo-coluna">Avisos meteorológicos</h3>
            <Avisos dia={dia} />
            <p className="hj-mais"><Link href="/meteorologia/avisos">Avisos por distrito</Link></p>
          </section>
          {dia.incendio && (
            <section aria-labelledby="hj-incendio">
              <h3 id="hj-incendio" className="hj-titulo-coluna">Perigo de incêndio rural</h3>
              <Incendio n={dia.incendio} />
              <p className="hj-mais"><Link href="/meteorologia/avisos#mt-incendio">Mapa por concelho</Link></p>
            </section>
          )}
          {dia.uv && uv && (
            <section aria-labelledby="hj-uv">
              <h3 id="hj-uv" className="hj-titulo-coluna">Índice ultravioleta</h3>
              <p className="hj-uv-linha">
                <span className="hj-uv-valor" style={{ background: uv.cor }} data-escuro={uv.id === "baixo" || uv.id === "moderado" ? undefined : ""}>{numero(dia.uv.valor, 1)}</span>
                <span>Máximo previsto, em {dia.uv.onde}. Classe {uv.rotulo.replace(/ \(.*\)$/, "").toLowerCase()}.</span>
              </p>
              <p className="hj-mais"><Link href="/meteorologia/previsao#mt-uv">Índice por local</Link></p>
            </section>
          )}
          {verao && pacote.aguas && (
            <section aria-labelledby="hj-verao">
              <h3 id="hj-verao" className="hj-titulo-coluna">Praias e rios</h3>
              <p className="hj-verao-linha">
                <strong>{pacote.aguas.excelentes}</strong> das {pacote.aguas.total} águas balneares tiveram qualidade excelente na época de {pacote.aguas.ano}.
              </p>
              <div className="hj-verao-barra" role="img" aria-label={pacote.aguas.classes.map((c) => `${c.nome}: ${c.n}`).join(", ")}>
                {pacote.aguas.classes.map((c) => <span key={c.tipo} data-tipo={c.tipo} style={{ flexGrow: c.n }} title={`${c.nome}: ${c.n}`} />)}
              </div>
              <p className="hj-mais"><Link href="/aguas-balneares">Águas balneares por concelho</Link></p>
            </section>
          )}
        </div>
      </section>

      <section className="hj-publicacoes-bloco" id="hj-publicacoes" aria-labelledby="hj-publicacoes-t">
        <div className="hj-publicacoes-principal">
          <TituloSeccao id="hj-publicacoes-t" base="hj-titulo">Valores publicados hoje pelas fontes <span className="hj-contagem">{dia.publicadas.length}</span></TituloSeccao>
          {dia.publicadas.length ? (
            <ul className="hj-pubs">{dia.publicadas.map((p) => <Publicada key={p.slug} p={p} />)}</ul>
          ) : (
            <p className="hj-vazio">Ainda não há valores novos hoje. As fontes são consultadas quatro vezes por dia; o INE e o Eurostat publicam sobretudo às 11h.</p>
          )}
          <Bases bases={dia.bases} catalogoIne={pacote.catalogoIne} />
        </div>
        <div role="group" className="hj-publicacoes-lado" aria-label="Publicações esperadas">
          <h3 className="hj-subtitulo">Esperado hoje <span className="hj-contagem">{dia.esperadas.length}</span></h3>
          <ListaPublicacoes itens={dia.esperadas} vazio="Nenhuma publicação com data prevista para hoje." detalhe="periodo" />
          {dia.proximas && (
            <>
              <h3 className="hj-subtitulo">
                {diasEntre(diaId, dia.proximas.data) === 1 ? "Esperado amanhã" : `Esperado ${dataExtensa(dia.proximas.data).replace(/-feira/, "")}`}
                <span className="hj-contagem">{dia.proximas.itens.length}</span>
              </h3>
              <ListaPublicacoes itens={dia.proximas.itens.slice(0, 6)} vazio="" detalhe="periodo" />
              {dia.proximas.itens.length > 6 && <p className="hj-nota">Mais {dia.proximas.itens.length - 6} no <Link href="/calendario/publicacoes">calendário</Link>.</p>}
            </>
          )}
          <p className="hj-mais"><Link href="/calendario/publicacoes">Calendário de publicações</Link> <Link href="/semana">Valores publicados esta semana</Link></p>
        </div>
      </section>

      <section className="hj-quadro" aria-labelledby="hj-numeros">
        <div className="hj-quadro-cabeca">
          <TituloSeccao id="hj-numeros" base="hj-quadro-titulo" ler={<>Cada linha é um indicador, com o valor mais recente e a variação. O gráfico mostra a evolução recente.</>}>Indicadores com atualização diária ou semanal</TituloSeccao>
          <p>Os indicadores que as fontes atualizam todos os dias úteis ou todas as semanas, com o valor mais recente e a variação face ao anterior.</p>
        </div>
        <ul className="hj-numeros">
          {pacote.numeros.map((n) => <Numero key={n.slug} n={n} />)}
        </ul>
      </section>

      {(pacote.combustiveis || pacote.albufeiras || pacote.ar) && (
        <div className="hj-recursos">
          {pacote.combustiveis && (
            <section id="hj-combustiveis" aria-labelledby="hj-combustiveis-t">
              <TituloSeccao id="hj-combustiveis-t" base="hj-titulo-coluna" ler={<>Cada coluna é um preço, do mais barato, à esquerda, ao mais caro, e a altura é o número de postos que o praticam. A verde estão os mais baratos.</>}>Combustíveis nos postos</TituloSeccao>
              <Combustiveis c={pacote.combustiveis} />
              <p className="hj-nota">Os preços que cada posto comunicou à DGEG nos últimos 30 dias. Cada barra é o número de postos com esse preço, ao cêntimo.</p>
              <p className="hj-mais"><Link href="/combustiveis">Postos por concelho</Link></p>
            </section>
          )}
          {pacote.albufeiras && (
            <section id="hj-agua" aria-labelledby="hj-agua-t">
              <TituloSeccao id="hj-agua-t" base="hj-titulo-coluna" ler={<>A altura da água é a percentagem da capacidade total das albufeiras. O tracejado é o nível de há um ano.</>}>Água nas albufeiras</TituloSeccao>
              <Albufeiras a={pacote.albufeiras} />
              <p className="hj-mais"><Link href="/albufeiras">Ver por bacia</Link></p>
            </section>
          )}
          {pacote.ar && (
            <section id="hj-ar" aria-labelledby="hj-ar-t">
              <TituloSeccao id="hj-ar-t" base="hj-titulo-coluna">Qualidade do ar</TituloSeccao>
              <Ar ar={pacote.ar} />
              <p className="hj-mais"><Link href="/qualidade-do-ar">Ver por estação e hora</Link></p>
            </section>
          )}
        </div>
      )}

      <div className="hj-jornal">
        <div className="hj-coluna">
          {(pacote.parlamento || pacote.agendaAR) && (
            <section aria-labelledby="hj-parlamento">
              <TituloSeccao id="hj-parlamento" base="hj-titulo-coluna">No Parlamento</TituloSeccao>
              {pacote.agendaAR && (() => {
                const pl = pacote.agendaAR.plenarios.find((p) => p.data >= diaId);
                const reunioesHoje = pacote.agendaAR.reunioes[diaId] ?? 0;
                const primeiro = pl ? pontosAgrupados(pl.pontos)[0] : undefined;
                return (
                  <>
                    {pl && (
                      <p className="hj-plenario">
                        <span className="hj-plenario-quando">{pl.data === diaId ? "Hoje" : maiuscula(dataExtensa(pl.data).replace(/-feira/, ""))}{pl.inicio ? `, ${pl.inicio}` : ""}: sessão do Plenário</span>
                        {primeiro && <span className="hj-plenario-ponto">{primeiro.titulo}</span>}
                      </p>
                    )}
                    {reunioesHoje > 0 && <p>{reunioesHoje === 1 ? "1 reunião de comissão marcada para hoje." : `${reunioesHoje} reuniões de comissões marcadas para hoje.`}</p>}
                  </>
                );
              })()}
              {pacote.parlamento && (
                <>
                  <p>
                    Última sessão com votações: <strong>{dataExtensa(pacote.parlamento.data)}</strong>
                    {pacote.parlamento.data === diaId ? " (hoje)" : ""}.
                  </p>
                  <div className="hj-votos" role="img" aria-label={`${pacote.parlamento.votacoes} votações: ${pacote.parlamento.aprovadas} aprovadas e ${pacote.parlamento.rejeitadas} rejeitadas`}>
                    <p className="hj-votos-numeros">
                      <span><strong>{pacote.parlamento.votacoes}</strong> votações</span>
                      <span className="hj-voto-sim"><strong>{pacote.parlamento.aprovadas}</strong> aprovadas</span>
                      <span className="hj-voto-nao"><strong>{pacote.parlamento.rejeitadas}</strong> rejeitadas</span>
                    </p>
                    <span className="hj-votos-barra" aria-hidden="true">
                      <i data-v="sim" style={{ flexGrow: pacote.parlamento.aprovadas }} />
                      <i data-v="nao" style={{ flexGrow: pacote.parlamento.rejeitadas }} />
                      <i data-v="outra" style={{ flexGrow: Math.max(0, pacote.parlamento.votacoes - pacote.parlamento.aprovadas - pacote.parlamento.rejeitadas) }} />
                    </span>
                  </div>
                </>
              )}
              <p className="hj-mais"><Link href="/parlamento/agenda">Agenda da semana</Link> <Link href="/parlamento">Votações e iniciativas</Link></p>
            </section>
          )}

          {pacote.diario && (
            <section aria-labelledby="hj-diario">
              <TituloSeccao id="hj-diario" base="hj-titulo-coluna" ler={<>A barra representa os diplomas publicados nesse dia e cada cor é um tipo.</>}>No Diário da República</TituloSeccao>
              <p>
                {pacote.diario.data === diaId ? "Hoje" : maiuscula(dataExtensa(pacote.diario.data).replace(/-feira/, ""))}, na 1.ª série:{" "}
                {pacote.diario.grupos.map((g, k) => (
                  <span key={g.id}>{k > 0 && (k === pacote.diario!.grupos.length - 1 ? " e " : ", ")}<strong>{g.n}</strong> {g.nome}</span>
                ))}.
              </p>
              <div className="hj-diario-barra" aria-hidden="true">
                {pacote.diario.grupos.map((g) => <span key={g.id} data-grupo={g.id} style={{ flexGrow: g.n }} />)}
              </div>
              <ul className="hj-diario-lista">
                {pacote.diario.destaques.map((a) => (
                  <li key={a.url}><a href={a.url} rel="noopener">{a.tipo}{a.numero ? ` n.º ${a.numero}` : ""}</a><span>{a.sumario}</span></li>
                ))}
              </ul>
              <p className="hj-mais"><Link href="/diario-da-republica">Diplomas da semana</Link></p>
            </section>
          )}
        </div>

        <div className="hj-coluna">
          {dia.lua && (
            <section className="hj-lua" id="hj-lua" aria-labelledby="hj-lua-t">
              <TituloSeccao id="hj-lua-t" base="hj-titulo-coluna">A Lua</TituloSeccao>
              <div className="hj-lua-corpo">
                <DiscoLua iluminada={dia.lua.iluminada} crescer={A_CRESCER.has(dia.lua.fase)} />
                <div>
                  <p className="hj-grande">{NOME_FASE[dia.lua.fase]}</p>
                  <p>{dia.lua.iluminada}&nbsp;% do disco iluminado.</p>
                  {proximaFase && <p className="hj-suave">{NOME_FASE[proximaFase.fase]}: {QUANDO_FASE.format(new Date(proximaFase.instante))}.</p>}
                </div>
              </div>
              <p className="hj-mais"><Link href="/meteorologia/lua">Os próximos 30 dias</Link></p>
            </section>
          )}

          <section aria-labelledby="hj-sismos">
            <TituloSeccao id="hj-sismos" base="hj-titulo-coluna">Sismos</TituloSeccao>
            <Sismos sismos={pacote.sismos} agora={agora} />
            <p className="hj-mais"><Link href="/meteorologia/sismos">Ver todos os sismos registados</Link></p>
          </section>
        </div>

        <div className="hj-coluna">
          <section aria-labelledby="hj-calendario">
            <TituloSeccao id="hj-calendario" base="hj-titulo-coluna">Calendário</TituloSeccao>
            {dia.feriados.length === 0 && dia.municipais.length === 0 && <p>Hoje não é feriado nacional nem municipal em nenhum concelho.</p>}
            {dia.proximoFeriado && (
              <p className="hj-proximo">
                Próximo feriado nacional: <strong>{dia.proximoFeriado.nome}</strong>, {dataExtensa(dia.proximoFeriado.data)}
                {(() => { const n = diasEntre(diaId, dia.proximoFeriado.data); return n === 1 ? ", amanhã." : `, daqui a ${n} dias.`; })()}
              </p>
            )}
            <Calendario dia={diaId} />
            <p className="hj-mais"><Link href="/calendario">Feriados e dias úteis</Link></p>
          </section>

          {diaId === pacote.base && pacote.nesteDia.length > 0 && (
            <section aria-labelledby="hj-neste-dia">
              <TituloSeccao id="hj-neste-dia" base="hj-titulo-coluna">Neste dia</TituloSeccao>
              <ol className="hj-neste">
                {pacote.nesteDia.map((e) => (
                  <li key={e.data + e.texto}><span className="hj-neste-ano">{e.data.slice(0, 4)}</span><span>{e.texto}</span></li>
                ))}
              </ol>
              <p className="hj-mais"><Link href="/eleicoes/democracia">Todos os acontecimentos desde 1974</Link></p>
            </section>
          )}


        </div>
      </div>
    </>
  );
}
