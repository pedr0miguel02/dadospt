"use client";

/**
 * Os óbitos de cada semana desde 2000 num quadro ano a ano (uma linha por ano, uma coluna por semana), para se verem
 * os picos da gripe e das ondas de calor; ao lado, as semanas com mais óbitos e o ano corrente contra os dez anteriores.
 */
import { useMemo, useState } from "react";

import { numero } from "@/lib/formato";
import { dataLonga } from "@/lib/periodos";

import "./semanas.css";

const DIA = 86_400_000;
/** A semana ISO de uma segunda-feira: [ano, semana]. */
function semanaIso(segunda: string): [number, number] {
  const quinta = new Date(Date.parse(`${segunda}T12:00:00Z`) + 3 * DIA);
  const ano = quinta.getUTCFullYear();
  const inicio = Date.UTC(ano, 0, 1, 12);
  return [ano, Math.floor((quinta.getTime() - inicio) / (7 * DIA)) + 1];
}

const CLASSES = 7;

export function SemanasObitos({ pontos }: { pontos: [string, number][] }) {
  const [aqui, setAqui] = useState<{ p: string; v: number } | null>(null);
  const dados = useMemo(() => {
    const porAno = new Map<number, Map<number, { p: string; v: number }>>();
    for (const [p, v] of pontos) {
      const [a, s] = semanaIso(p);
      if (!porAno.has(a)) porAno.set(a, new Map());
      porAno.get(a)!.set(s, { p, v });
    }
    const valores = pontos.map((x) => x[1]).sort((a, b) => a - b);
    const q = (f: number) => valores[Math.min(valores.length - 1, Math.floor(f * valores.length))];
    // Limites das classes pelos quantis de todas as semanas (as mais altas ficam com as cores mais fortes)
    const limites = [0.2, 0.4, 0.6, 0.75, 0.88, 0.96].map(q);
    const anos = [...porAno.keys()].sort((a, b) => b - a);
    const top = [...pontos].sort((a, b) => b[1] - a[1]).slice(0, 6);
    return { porAno, limites, anos, top };
  }, [pontos]);
  const classe = (v: number) => dados.limites.filter((l) => v >= l).length;

  // O ano corrente contra o intervalo dos dez anos anteriores, semana a semana
  const atual = dados.anos[0];
  const anteriores = dados.anos.filter((a) => a < atual && a >= atual - 10);
  const banda = Array.from({ length: 53 }, (_, k) => {
    const vs = anteriores.map((a) => dados.porAno.get(a)?.get(k + 1)?.v).filter((v): v is number => v !== undefined);
    return vs.length ? [Math.min(...vs), Math.max(...vs)] : null;
  });
  const linhaAtual = Array.from({ length: 53 }, (_, k) => dados.porAno.get(atual)?.get(k + 1)?.v ?? null);
  const W = 560, H = 200, M = { e: 44, d: 8, c: 10, b: 22 };
  const todos = [...banda.flatMap((b) => (b ? b : [])), ...linhaAtual.filter((v): v is number => v !== null)];
  const yMax = Math.max(...todos) * 1.05, yMin = Math.min(...todos) * 0.9;
  const X = (k: number) => M.e + (k / 52) * (W - M.e - M.d);
  const Y = (v: number) => M.c + (1 - (v - yMin) / (yMax - yMin)) * (H - M.c - M.b);
  const area = (() => {
    const pts = banda.map((b, k) => (b ? [k, b] as const : null)).filter((x): x is readonly [number, number[]] => x !== null);
    if (!pts.length) return "";
    return `M${pts.map(([k, b]) => `${X(k).toFixed(1)},${Y(b[1]).toFixed(1)}`).join("L")}L${[...pts].reverse().map(([k, b]) => `${X(k).toFixed(1)},${Y(b[0]).toFixed(1)}`).join("L")}Z`;
  })();
  const caminho = linhaAtual.map((v, k) => (v === null ? null : `${X(k).toFixed(1)},${Y(v).toFixed(1)}`)).filter(Boolean).join("L");
  const passoY = yMax - yMin > 2000 ? 1000 : 500;
  const grelhaY: number[] = [];
  for (let v = Math.ceil(yMin / passoY) * passoY; v <= yMax; v += passoY) grelhaY.push(v);

  return (
    <div className="so">
      <div className="so-quadro-caixa" tabIndex={0} role="region" aria-label="Quadro dos óbitos por semana, ano a ano">
        <div className="so-quadro" role="img" aria-label={`Óbitos por semana desde ${dados.anos[dados.anos.length - 1]}, uma linha por ano; a semana com mais óbitos foi a de ${dataLonga(dados.top[0][0])}, com ${numero(dados.top[0][1], 0)}.`}>
          <div className="so-cab" aria-hidden="true">
            <span />
            {["jan.", "fev.", "mar.", "abr.", "mai.", "jun.", "jul.", "ago.", "set.", "out.", "nov.", "dez."].map((m, k) => (
              <span key={m} style={{ gridColumn: `${2 + Math.round((k * 52) / 12)} / span 4` }}>{m}</span>
            ))}
          </div>
          {dados.anos.map((a) => (
            <div key={a} className="so-ano" aria-hidden="true">
              <span className="so-ano-n">{a}</span>
              {Array.from({ length: 53 }, (_, k) => {
                const c = dados.porAno.get(a)?.get(k + 1);
                return c
                  ? <i key={k} data-c={classe(c.v)} title={`Semana de ${dataLonga(c.p)}: ${numero(c.v, 0)} óbitos`}
                    onPointerEnter={() => setAqui(c)} data-aqui={aqui?.p === c.p ? "" : undefined} />
                  : <i key={k} data-vazia="" />;
              })}
            </div>
          ))}
        </div>
        <div className="so-legenda" aria-hidden="true">
          <span>Menos óbitos</span>
          {Array.from({ length: CLASSES }, (_, k) => <i key={k} data-c={k} />)}
          <span>Mais óbitos</span>
        </div>
        <p className="so-leitura" aria-live="polite">
          {aqui ? <>Semana de {dataLonga(aqui.p)}: <b>{numero(aqui.v, 0)}</b> óbitos</> : "Passe o rato ou toque numa semana para ver o número."}
        </p>
      </div>

      <div className="so-lado">
        <section aria-labelledby="so-t-top">
          <h3 id="so-t-top">As semanas com mais óbitos desde {dados.anos[dados.anos.length - 1]}</h3>
          <ol className="so-top">
            {dados.top.map(([p, v]) => (
              <li key={p}><span>Semana de {dataLonga(p)}</span><b>{numero(v, 0)}</b></li>
            ))}
          </ol>
        </section>
        {anteriores.length > 0 && caminho && (
          <section aria-labelledby="so-t-ano">
            <h3 id="so-t-ano">{atual} e os dez anos anteriores</h3>
            <svg className="so-banda" viewBox={`0 0 ${W} ${H}`} role="img"
              aria-label={`Óbitos por semana em ${atual}, sobre o intervalo entre o mínimo e o máximo de cada semana de ${anteriores[anteriores.length - 1]} a ${anteriores[0]}.`}>
              {grelhaY.map((v) => (
                <g key={v} className="so-grelha">
                  <line x1={M.e} x2={W - M.d} y1={Y(v)} y2={Y(v)} />
                  <text x={M.e - 6} y={Y(v) + 4} textAnchor="end">{numero(v, 0)}</text>
                </g>
              ))}
              {["jan.", "abr.", "jul.", "out."].map((m, k) => <text key={m} className="so-mes" x={X(k * 13)} y={H - 6}>{m}</text>)}
              <path d={area} className="so-area" />
              <path d={`M${caminho}`} className="so-linha" />
            </svg>
            <p className="so-banda-legenda"><i className="so-l-area" />Mínimo e máximo de {anteriores[anteriores.length - 1]} a {anteriores[0]}<i className="so-l-linha" />{atual}</p>
          </section>
        )}
      </div>
    </div>
  );
}
