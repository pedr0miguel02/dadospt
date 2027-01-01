"use client";

/**
 * Os contratos de uma câmara em cada período de trinta dias, seis antes e seis depois de uma eleição, com o que a mesma câmara faz nas mesmas
 * datas dos anos sem eleições. A mesma regra serve para todas as câmaras e para todos os partidos.
 */
import { useState } from "react";

import { Info, Ler } from "@/components/Info";
import type { MandatoCamara } from "@/lib/mandatosTipos";
import { useLargura } from "@/lib/useLargura";
import { ANTES, comparar, inteiros, lado, type EleicoesCamara, type Tipo } from "@/lib/voltaCamara";

const n = (x: number) => x.toLocaleString("pt-PT", { useGrouping: "always" });
const DIA = 86_400_000, LADO = 6;
const formato = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("pt-PT", { ...o, timeZone: "UTC" });
const COMPLETA = formato({ day: "numeric", month: "long", year: "numeric" }), SEM_ANO = formato({ day: "numeric", month: "long" }), MES = formato({ month: "short" });
const contratos = (q: number) => `${n(q)} ${q === 1 ? "contrato" : "contratos"}`;
export const TIPOS: [Tipo, string][] = [["t", "Todos"], ["s", "Sem concurso"]];

export function GraficoCamara({ d, ano, tipo, partido }: { d: EleicoesCamara; ano: number; tipo: Tipo; partido?: string }) {
  const [caixa, L] = useLargura<HTMLDivElement>(900);
  const [k, setK] = useState(ANTES);
  const c = comparar(d, tipo, ano), zero = Date.parse(`${d.eleicoes[ano]}T00:00:00Z`);
  const de = (i: number) => zero + (i - LADO) * 30 * DIA, mes = (i: number) => MES.format(de(i) + 15 * DIA).replace(".", "");
  const A = L < 560 ? 290 : 330, M = { e: 2, d: 2, t: 44, b: 44 }, passo = (L - M.e - M.d) / (LADO * 2);
  const topo = Math.max(4, ...c.n.map((q) => q ?? 0), ...(c.faixa ?? []).map((f) => f?.[2] ?? 0)) * 1.04;
  const y = (v: number) => Math.round((A - M.b - (v / topo) * (A - M.b - M.t)) * 10) / 10, x = (i: number) => Math.round((M.e + i * passo) * 10) / 10, meio = x(LADO);
  const barra = Math.max(8, Math.min(54, passo * 0.56)), anda = (s: number) => setK((q) => Math.max(0, Math.min(LADO * 2 - 1, q + s)));
  const mover = (e: React.PointerEvent<SVGSVGElement>) => { const r = e.currentTarget.getBoundingClientRect(); setK(Math.max(0, Math.min(LADO * 2 - 1, Math.floor((e.clientX - r.left - M.e) / passo)))); };
  const q = c.n[k], f = c.faixa?.[k], l = lado(c, k), d1 = de(k), d2 = de(k + 1) - DIA;
  const datas = `De ${(new Date(d1).getUTCFullYear() === new Date(d2).getUTCFullYear() ? SEM_ANO : COMPLETA).format(d1)} a ${COMPLETA.format(d2)}`;
  const onde = k === ANTES ? ", nos 30 dias antes da eleição," : k === LADO ? ", nos 30 dias a seguir à eleição," : ",";
  const intervalo = f && inteiros(f), frase = intervalo && (intervalo[0] === intervalo[1] ? `cerca de ${n(intervalo[0])}` : `entre ${n(intervalo[0])} e ${n(intervalo[1])}`);
  return (
    <div className="vcb">
      <p className="vcb-frase" aria-live="polite">
        <b>{datas}</b>{onde} {q === null ? "os contratos ainda não estão todos publicados." : <>a câmara assinou <b>{contratos(q)}</b>{tipo === "s" && " sem concurso"}.{frase && ` Num ano sem eleições, seriam ${frase}.`}{l === 1 && <strong> Foi mais do que em qualquer dos {c.outros} anos sem eleições.</strong>}{l === -1 && <strong> Foi menos do que em qualquer dos {c.outros} anos sem eleições.</strong>}</>}
      </p>
      <div ref={caixa} className="vcb-campo">
        <svg width={L} height={A} viewBox={`0 0 ${L} ${A}`} role="slider" tabIndex={0} aria-label="Contratos da câmara em cada período de 30 dias. Use as setas para percorrer os períodos." aria-valuemin={1} aria-valuemax={LADO * 2} aria-valuenow={k + 1} aria-valuetext={`${datas}: ${q === null ? "por publicar" : contratos(q)}`}
          onPointerMove={mover} onPointerDown={mover} onKeyDown={(e) => { const s = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0; if (s) { e.preventDefault(); anda(s); } }}>
          {c.faixa?.map((v, i) => v && <g key={i} className="vcb-faixa"><rect x={x(i) + 1} width={passo - 2} y={y(v[2])} height={Math.max(2, y(v[0]) - y(v[2]))} rx={3} /><line x1={x(i) + 1} x2={x(i + 1) - 1} y1={y(v[1])} y2={y(v[1])} /></g>)}
          <line x1={0} x2={L} y1={A - M.b} y2={A - M.b} className="vcb-chao" />
          {c.n.map((v, i) => v !== null && (
            <g key={i} className={`vcb-barra${["baixo", "", "cima"][lado(c, i) + 1] && ` ${["baixo", "", "cima"][lado(c, i) + 1]}`}${i === k ? " este" : ""}`}>
              <rect x={x(i) + (passo - barra) / 2} width={barra} y={y(v)} height={A - M.b - y(v)} rx={Math.min(5, barra / 4)} style={{ "--i": i } as React.CSSProperties} />
              <text x={x(i) + passo / 2} y={y(v) - 7} textAnchor="middle">{n(v)}</text>
            </g>
          ))}
          <line x1={meio} x2={meio} y1={18} y2={A - M.b} className="vcb-dia" /><text x={meio} y={12} textAnchor="middle" className="vcb-rotulo">Eleição, {COMPLETA.format(zero)}</text>
          {c.n.map((_, i) => <text key={i} x={x(i) + passo / 2} y={A - M.b + 18} textAnchor="middle" className={`vcb-mes${i === k ? " este" : ""}`}>{mes(i)}</text>)}
          <text x={x(3)} y={A - 4} textAnchor="middle" className="vcb-mes">antes</text><text x={x(9)} y={A - 4} textAnchor="middle" className="vcb-mes">depois</text>
        </svg>
      </div>
      {c.faixa ? (
        <ul className="vcb-legenda">
          <li className="faixa"><i aria-hidden="true" />O que seria num ano sem eleições, do ano mais baixo ao mais alto. O tracejado é o do meio</li>
          {c.n.some((_, i) => lado(c, i) === 1) && <li className="cima"><i aria-hidden="true" />Mais do que em qualquer ano sem eleições</li>}
          {c.n.some((_, i) => lado(c, i) === -1) && <li className="baixo"><i aria-hidden="true" />Menos do que em qualquer ano sem eleições</li>}
        </ul>
      ) : <p className="vcb-nota">Esta câmara assina poucos contratos{tipo === "s" && " sem concurso"} por mês. As diferenças entre meses são quase todas acaso, por isso não se comparam com os anos sem eleições.</p>}
      {partido && <p className="vcb-nota">Resultado desta eleição: {partido}.</p>}
    </div>
  );
}

export const LerCamara = () => <><Ler>Cada barra são os contratos assinados em 30 dias. A faixa cinzenta mostra quantos seriam se a câmara tivesse feito como nos anos sem eleições. Uma barra acima da faixa é um mês com mais contratos do que em qualquer desses anos.</Ler>Os anos sem eleições são ajustados ao ritmo desta: se a câmara assinava 20 contratos por mês nesse ano e 40 neste, cada contrato conta a dobrar. O ritmo é a média dos cinco meses que acabam um mês antes da eleição. Nos anos sem eleições, o dia 1 de outubro ocupa o lugar da eleição. Um mês acima da faixa não prova nada de errado: pode haver fundos europeus a terminar, obras planeadas há muito ou simples acaso. Só se comparam câmaras com cinco ou mais contratos por mês.</>;

/** Na ficha de uma câmara, com a escolha da eleição. */
export function EleicoesDaCamara({ d, mandatos }: { d: EleicoesCamara; mandatos: MandatoCamara[] }) {
  const anos = Object.keys(d.eleicoes).map(Number);
  const [ano, setAno] = useState(anos[anos.length - 1]), [tipo, setTipo] = useState<Tipo>("t");
  const i = mandatos.findIndex((m) => m.ano === ano), m = mandatos[i], antes = mandatos[i - 1];
  return (
    <section className="gv" aria-label="Contratos antes e depois das eleições">
      <div className="sn-cabeca"><h4>Contratos antes e depois de cada eleição<Info sobre="os contratos desta câmara à volta das eleições"><LerCamara /></Info></h4></div>
      <div className="vcb-escolhas">
        <div className="es-opcoes" role="group" aria-label="Eleição">{anos.map((a) => <button key={a} type="button" aria-pressed={a === ano} onClick={() => setAno(a)}>{a}</button>)}</div>
        <div className="es-opcoes" role="group" aria-label="Contratos">{TIPOS.map(([t, r]) => <button key={t} type="button" aria-pressed={t === tipo} onClick={() => setTipo(t)}>{r}</button>)}</div>
      </div>
      <GraficoCamara d={d} ano={ano} tipo={tipo} partido={m && textoPartido(m.mudou, antes?.p[1], m.p[1])} />
    </section>
  );
}
/** «PS → PSD», «o PS manteve a câmara». Sem o partido anterior, nada. */
export const textoPartido = (mudou: 0 | 1 | null, antes: string | undefined, agora: string) => (mudou === null || !antes ? undefined : mudou ? `${antes} → ${agora}` : `${agora} manteve a câmara`);
