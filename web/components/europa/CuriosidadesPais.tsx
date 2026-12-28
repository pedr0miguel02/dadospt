/**
 * "O país de perto", na página de cada Estado-membro: a hora na capital agora, a distância de Lisboa (com o arco
 * no mapa da Europa), a luz do dia ao longo do ano na capital comparada com Lisboa (nascer e pôr do Sol do USNO)
 * e três palavras nas línguas oficiais. Dados em lib/extrasPaises.ts e lib/expressoesPaises.ts.
 */
import { numero } from "@/lib/formato";
import { EXPRESSOES } from "@/lib/expressoesPaises";
import { ANO_LUZ, EXTRAS_PAISES, LISBOA_EUROPA, type LuzMes } from "@/lib/extrasPaises";
import { EUROPA_ALTURA, EUROPA_LARGURA, PAISES_MAPA } from "@/lib/mapaEuropa";
import type { PaisUE } from "@/lib/paisesUE";

import { RelogioPais } from "./RelogioPais";
import { TituloSeccao } from "@/components/TituloSeccao";

const MESES = ["jan.", "fev.", "mar.", "abr.", "mai.", "jun.", "jul.", "ago.", "set.", "out.", "nov.", "dez."];
const duracao = (min: number) => `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, "0")} min`;

/** Hora local (no fuso dado) de uma hora UTC «HH:MM» no dia 21 do mês. */
function horaLocal(utc: string, mes: number, fuso: string): string {
  const d = new Date(Date.UTC(ANO_LUZ, mes, 21, Number(utc.slice(0, 2)), Number(utc.slice(3, 5))));
  return new Intl.DateTimeFormat("pt-PT", { timeZone: fuso, hour: "2-digit", minute: "2-digit" }).format(d);
}

function Distancia({ pais, km, rumo, europa, arco }: { pais: PaisUE; km: number; rumo: string; europa: [number, number]; arco: string }) {
  // Recorte do mapa da Europa à volta de Lisboa e da capital, com folga
  const xs = [LISBOA_EUROPA[0], europa[0]];
  const ys = [LISBOA_EUROPA[1], europa[1]];
  const folga = 46;
  let x0 = Math.min(...xs) - folga;
  let y0 = Math.min(...ys) - folga;
  let w = Math.max(...xs) - Math.min(...xs) + 2 * folga;
  let h = Math.max(...ys) - Math.min(...ys) + 2 * folga;
  const prop = 4 / 3;
  if (w / h < prop) { const nw = h * prop; x0 -= (nw - w) / 2; w = nw; } else { const nh = w / prop; y0 -= (nh - h) / 2; h = nh; }
  x0 = Math.max(0, Math.min(x0, EUROPA_LARGURA - w));
  y0 = Math.max(0, Math.min(y0, EUROPA_ALTURA - h));
  const u = w / 100;
  const r2 = (v: number) => Math.round(v * 10) / 10;
  return (
    <article className="cur-cartao cur-distancia">
      <h3>Distância</h3>
      <svg viewBox={[x0, y0, w, h].map(r2).join(" ")} aria-hidden="true" className="cur-europa">
        {PAISES_MAPA.map((p) => (
          <path key={p.id} d={p.d} className={p.id === pais.numerico ? "cur-eu-pais" : p.id === "620" ? "cur-eu-pt" : "cur-eu"} />
        ))}
        <path className="cur-arco" d={arco} pathLength={1} style={{ strokeWidth: r2(u * 0.9) }} />
        <circle className="cur-ponto" cx={LISBOA_EUROPA[0]} cy={LISBOA_EUROPA[1]} r={r2(u * 1.6)} />
        <circle className="cur-ponto cur-ponto-destino" cx={europa[0]} cy={europa[1]} r={r2(u * 1.6)} />
      </svg>
      <p className="cur-grande">{numero(km, 0)} km</p>
      <p className="cur-nota">De Lisboa à capital, em linha reta, para {rumo}.</p>
    </article>
  );
}

function Luz({ luz, lisboa, fuso, capital, ePortugal }: { luz: LuzMes[]; lisboa: LuzMes[]; fuso: string; capital: string; ePortugal: boolean }) {
  const L = 320;
  const A = 150;
  const m = { e: 26, d: 8, c: 10, b: 20 };
  const todos = [...luz, ...lisboa].map((x) => x.minutos);
  const min = Math.floor(Math.min(...todos) / 120) * 120;
  const max = Math.ceil(Math.max(...todos) / 120) * 120;
  const x = (i: number) => m.e + (i / 11) * (L - m.e - m.d);
  const y = (v: number) => m.c + (1 - (v - min) / (max - min)) * (A - m.c - m.b);
  const linha = (xs: LuzMes[]) => xs.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(p.minutos).toFixed(1)}`).join("");
  const marcas = Array.from({ length: (max - min) / 240 + 1 }, (_, k) => min + k * 240);
  const jun = luz[5];
  const dez = luz[11];
  return (
    <article className="cur-cartao cur-luz">
      <h3>Luz do dia</h3>
      <svg viewBox={`0 0 ${L} ${A}`} className="cur-luz-grafico" role="img" aria-label={`Horas de luz em ${capital} no dia 21 de cada mês: de ${duracao(dez.minutos)} em dezembro a ${duracao(jun.minutos)} em junho.`}>
        {marcas.map((v) => (
          <g key={v}>
            <line className="cur-grelha" x1={m.e} x2={L - m.d} y1={y(v)} y2={y(v)} />
            <text className="cur-eixo" x={m.e - 5} y={y(v) + 3.5} textAnchor="end">{v / 60} h</text>
          </g>
        ))}
        {[0, 5, 11].map((i) => <text key={i} className="cur-eixo" x={i === 11 ? L : x(i)} y={A - 5} textAnchor={i === 11 ? "end" : "middle"}>{MESES[i]}</text>)}
        {!ePortugal && <path className="cur-luz-lisboa" d={linha(lisboa)} />}
        <path className="cur-luz-capital" d={linha(luz)} />
        <circle className="cur-luz-ponto" cx={x(5)} cy={y(jun.minutos)} r={3.5} />
        <circle className="cur-luz-ponto" cx={x(11)} cy={y(dez.minutos)} r={3.5} />
      </svg>
      <p className="cur-nota">
        <i className="cur-chave-capital" aria-hidden="true" />{capital}
        {!ePortugal && <><i className="cur-chave-lisboa" aria-hidden="true" />Lisboa</>}
      </p>
      <p className="cur-texto">
        O dia mais longo do ano tem <strong>{duracao(jun.minutos)}</strong>: o Sol nasce às {horaLocal(jun.nasce, 5, fuso)} e põe-se às{" "}
        {horaLocal(jun.poe, 5, fuso)}. O mais curto, <strong>{duracao(dez.minutos)}</strong>
        {!ePortugal && <> (em Lisboa, {duracao(lisboa[5].minutos)} e {duracao(lisboa[11].minutos)})</>}.
      </p>
    </article>
  );
}

export function CuriosidadesPais({ pais, capital }: { pais: PaisUE; capital: string | null }) {
  const e = EXTRAS_PAISES[pais.codigo];
  if (!e) return null;
  const ePortugal = pais.codigo === "PT";
  const nomeCapital = capital ?? "na capital";
  const expressoes = EXPRESSOES[pais.codigo] ?? [];
  return (
    <section className="cur" aria-labelledby="cur-titulo">
      <TituloSeccao id="cur-titulo" ler={<>No gráfico da luz, a altura são as horas de luz em cada mês: a linha cheia é a capital do país e a tracejada é Lisboa. Quanto mais a norte, maior a diferença entre o verão e o inverno.</>}>{pais.nome} de perto</TituloSeccao>
      <div className="cur-grelha-cartoes" data-portugal={ePortugal || undefined}>
        <article className="cur-cartao cur-hora">
          <h3>Hora local</h3>
          <RelogioPais fuso={e.fuso} capital={nomeCapital} nomeFuso={NOME_FUSO[pais.codigo] ?? "Hora da Europa Central"} acores={ePortugal} />
        </article>
        {!ePortugal && <Distancia pais={pais} km={e.km} rumo={e.rumo} europa={e.europa} arco={e.arco} />}
        <Luz luz={e.luz} lisboa={EXTRAS_PAISES.PT.luz} fuso={e.fuso} capital={nomeCapital} ePortugal={ePortugal} />
        {expressoes.length > 0 && (
          <article className="cur-cartao cur-palavras">
            <h3>Três palavras na língua do país</h3>
            <dl>
              {expressoes.map((x) => (
                <div key={x.lingua} className="cur-lingua">
                  <dt>{x.lingua}</dt>
                  <dd>
                    {([["Olá", x.ola, 0], ["Obrigado", x.obrigado, 1], ["Saúde!", x.saude, 2]] as const).map(([pt, dele, k]) => (
                      <span key={pt} className="cur-palavra">
                        <small>{pt}</small>
                        <b lang={LINGUAS[x.lingua]}>{dele}</b>
                        {x.leitura && <em>{x.leitura[k]}</em>}
                      </span>
                    ))}
                  </dd>
                </div>
              ))}
            </dl>
          </article>
        )}
      </div>
      <p className="cur-fontes">
        Hora: fuso horário da capital. Distância: círculo máximo entre Lisboa e a capital (coordenadas do Natural Earth). Nascer e pôr do
        Sol no dia 21 de cada mês: Observatório Naval dos Estados Unidos (USNO).
      </p>
    </section>
  );
}

/** O nome do fuso (Portugal continental e a Irlanda: Europa Ocidental; o leste da UE: Europa Oriental). */
const NOME_FUSO: Record<string, string> = {
  PT: "Hora da Europa Ocidental", IE: "Hora da Europa Ocidental",
  FI: "Hora da Europa Oriental", EE: "Hora da Europa Oriental", LV: "Hora da Europa Oriental", LT: "Hora da Europa Oriental",
  RO: "Hora da Europa Oriental", BG: "Hora da Europa Oriental", EL: "Hora da Europa Oriental", CY: "Hora da Europa Oriental",
};

/** Código da língua (atributo lang), para a pronúncia dos leitores de ecrã. */
const LINGUAS: Record<string, string> = {
  Alemão: "de", Francês: "fr", Neerlandês: "nl", Grego: "el", Sueco: "sv", Inglês: "en", Búlgaro: "bg", Turco: "tr", Checo: "cs",
  Dinamarquês: "da", Estónio: "et", Espanhol: "es", Finlandês: "fi", Croata: "hr", Húngaro: "hu", Irlandês: "ga", Italiano: "it",
  Lituano: "lt", Luxemburguês: "lb", Letão: "lv", Maltês: "mt", Polaco: "pl", Romeno: "ro", Esloveno: "sl", Eslovaco: "sk",
};
