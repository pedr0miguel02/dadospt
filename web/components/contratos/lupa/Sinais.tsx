"use client";

/**
 * Os sinais de alerta de uma entidade pública. Primeiro os que merecem uma segunda leitura, com a explicação à vista e os contratos que os fazem;
 * depois os outros, mais pequenos. Cada percentagem aparece dentro do histograma das entidades do mesmo tipo. Não nomeiam empresas.
 */
import { useState } from "react";

import { ComoLer } from "@/components/Info";
import { MOTIVOS } from "@/lib/alteracoesTipos";
import { euros, percentagem } from "@/lib/euros";
import { urlBase, type FichaEntidade } from "@/lib/lupaTipos";
import { sinaisDe, TIPOS_ENTIDADE, type Distribuicao, type Grupos, type Medida, type Sinal } from "@/lib/sinaisTipos";

import { Provas } from "./Provas";

const n = (x: number) => x.toLocaleString("pt-PT", { useGrouping: "always" });
const DIA = new Intl.DateTimeFormat("pt-PT", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC" });
export const valorDe = (s: Sinal, v: number) => (s.tipo === "habitual" ? percentagem(v) : `${n(v)} ${v === 1 ? "caso" : "casos"}`);

/** As barras são o grupo; a barra cheia é onde está esta entidade; o traço é a mediana. */
function Histograma({ d, valor, alto }: { d: Distribuicao; valor: number; alto: boolean }) {
  const maior = Math.max(...d.h, 1), aqui = Math.min(Math.floor((valor / d.max) * d.h.length), d.h.length - 1);
  return (
    <span className="sn-hist" data-alto={alto || undefined} aria-hidden="true">
      <span className="sn-barras">{d.h.map((q, i) => <i key={i} className={i === aqui ? "aqui" : undefined} style={{ height: q ? `max(${(q / maior) * 100}%, ${i === aqui ? 7 : 3}px)` : 0, "--i": i } as React.CSSProperties} />)}</span>
      <span className="sn-mediana" style={{ left: `${Math.min((d.q[1] / d.max) * 100, 100)}%` }} />
    </span>
  );
}

/** «mais alto do que em 93 % dos municípios» */
function comparacao(grupo: string, m: Medida): string {
  const pos = m[3] ?? 0;
  const quem = m[5] ? "do conjunto das entidades" : TIPOS_ENTIDADE[grupo]?.todos ?? "das entidades";
  return pos >= 50 ? `mais alto do que em ${percentagem(pos)} ${quem}` : `igual ou mais alto em ${percentagem(100 - pos)} ${quem}`;
}
const frase = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/** Os números em que o sinal assenta. */
function conta(k: string, s: Sinal, m: Medida, f: FichaEntidade): string {
  const [, a, b] = m;
  if (k === "ma") { const p = f.p[0]; return `${euros(a)} de ${euros(b)}, em ${n(p[2])} ${p[2] === 1 ? "contrato" : "contratos"}`; }
  return s.de ? `${n(a)} de ${n(b)} ${b === 1 ? s.de[0] : s.de[1]}` : `${euros(a)} de ${euros(b)}`;
}

export function Sinais({ chave, f, grupos, desde, ano }: { chave: string; f: FichaEntidade; grupos: Grupos; desde: string; ano: string }) {
  const [aberta, setAberta] = useState<string | null>(null);
  const sn = f.sn;
  if (!sn) return null;
  const textos = sinaisDe(desde, ano);
  const todos = Object.entries(textos).filter(([k]) => sn.s[k]).map(([k, s]) => ({ k, s, m: sn.s[k] }));
  const altos = todos.filter((x) => x.m[4]), outros = todos.filter((x) => !x.m[4]);
  if (!todos.length) return null;
  const grupoDe = (m: Medida) => grupos[m[5] ? "*" : sn.g] ?? {};
  const mais = ({ s }: (typeof todos)[number]) => (
    <>
      <p>{s.mede}</p>
      <p><b>O que o pode explicar.</b> {s.explica}</p>
      <p className="sn-base">{s.base && <>{/^Código|^Portaria/.test(s.base.texto) ? "A lei" : "Referência"}: {s.base.url ? <a href={s.base.url} rel="noopener">{s.base.texto}</a> : s.base.texto}. </>}{s.seccao && <a href={`/contratos/lupa#${s.seccao}`}>Ver o conjunto do país</a>}</p>
    </>
  );
  /** As alterações ao preço vêm com a ficha; os contratos dos outros sinais pedem-se ao abrir. */
  const subidas = (m: Medida) => (
    <div className="sn-provas">
      <ol className="sn-casos">
        {sn.a!.map(([id, dia, de, para, objeto, motivo]) => (
          <li key={id}>
            <b>+{((para / de - 1) * 100).toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: para < de * 2 ? 1 : 0 })}{" "}%</b>
            <span><a href={urlBase(id)} rel="noopener">{objeto}</a><small>De {euros(de)} para {euros(para)}. Última alteração a {DIA.format(new Date(`${dia}T00:00:00Z`))}: {(MOTIVOS[motivo]?.nome ?? "outros motivos").toLowerCase()}.</small></span>
          </li>
        ))}
      </ol>
      {m[0] > sn.a!.length && <p>{n(sn.a!.length)} de {n(m[0])} contratos, pela diferença em euros.{/^\d{9}$/.test(chave) && <> <a href={`/contratos/alteracoes?q=${chave}&periodo=12#al-procurar`}>Ver as alterações dos últimos doze meses</a></>}</p>}
    </div>
  );
  const provas = ({ k, s, m }: (typeof todos)[number]) => {
    if (k === "au") return /^\d{9}$/.test(chave) ? <div className="sn-abrir"><a href={`/contratos/alteracoes?q=${chave}&periodo=12#al-procurar`}>Ver as alterações dos últimos doze meses</a></div> : null;
    if (k === "a5" && !sn.a?.length) return null;
    const ver = aberta === k;
    return (
      <div className="sn-abrir">
        <button type="button" aria-expanded={ver} data-sem-imagem="" onClick={() => setAberta(ver ? null : k)}>{ver ? "Fechar" : s.tipo === "casos" ? (m[0] === 1 ? "Ver o caso" : "Ver os casos") : k === "pq" ? "Ver os anúncios" : "Ver os contratos"}</button>
        {ver && (k === "a5" ? subidas(m) : <Provas chave={chave} k={k} s={s} m={m} />)}
      </div>
    );
  };
  const semCasos = outros.filter((x) => x.s.tipo === "casos" && !x.m[0]), comNumero = outros.filter((x) => !semCasos.includes(x));
  const cartao = (x: (typeof todos)[number]) => {
    const d = grupoDe(x.m)[x.k], zero = semCasos.includes(x);
    return (
      <li key={x.k}>
        <details>
          <summary>
            {!zero && <span className="sn-area">{x.s.area}</span>}
            <span className="sn-nome">{x.s.nome}</span>
            {!zero && <strong>{valorDe(x.s, x.m[0])}</strong>}
            {d && x.s.tipo === "habitual" && <Histograma d={d} valor={x.m[0]} alto={false} />}
            {x.s.tipo === "habitual" && <small>{frase(comparacao(sn.g, x.m))}</small>}
          </summary>
          <div className="sn-texto">{x.s.tipo === "habitual" && <p>{frase(conta(x.k, x.s, x.m, f))}.{d && <> Mediana: {valorDe(x.s, d.q[1])}.</>}</p>}{mais(x)}</div>
        </details>
      </li>
    );
  };
  return (
    <section className="sn" aria-label="Sinais de alerta">
      <div className="sn-cabeca">
        <h4>Sinais de alerta<ComoLer>Cada sinal tem um número e, nas percentagens, um gráfico pequeno. As barras cinzentas são as outras entidades do mesmo tipo, da percentagem mais baixa para a mais alta. A barra de cor é o lugar desta e o traço é a mediana.</ComoLer></h4>
        <p>{altos.length === 0 ? `Nenhum dos ${todos.length} sinais calculados se destaca.` : <><b>{altos.length}</b> {altos.length === 1 ? "merece" : "merecem"} uma segunda leitura, em {todos.length} calculados.</>} Um sinal não prova uma irregularidade. {sn.g === "outra" ? "A comparação é com todas as entidades." : <>A comparação é com {n(Math.max(...Object.values(grupos[sn.g] ?? {}).map((d) => d.n), 0))} {TIPOS_ENTIDADE[sn.g].varios}.</>}</p>
      </div>
      {altos.length > 0 && (
        <ul className="sn-altos">
          {altos.map((x) => {
            const d = grupoDe(x.m)[x.k];
            return (
              <li key={x.k}>
                <div className="sn-rosto">
                  <span className="sn-area">{x.s.area}</span>
                  <span className="sn-nome">{x.s.nome}</span>
                  <strong>{valorDe(x.s, x.m[0])}</strong>
                  {x.s.tipo === "habitual" && <small>{conta(x.k, x.s, x.m, f)}</small>}
                  {d && x.s.tipo === "habitual" ? <><Histograma d={d} valor={x.m[0]} alto /><small>{frase(comparacao(sn.g, x.m))}. Mediana: {valorDe(x.s, d.q[1])}.</small></> : <span className="sn-pontos" aria-hidden="true">{Array.from({ length: Math.min(x.m[0], 60) }, (_, i) => <i key={i} style={{ "--i": i } as React.CSSProperties} />)}</span>}
                </div>
                <div className="sn-texto">{mais(x)}{aberta !== x.k && provas(x)}</div>
                {aberta === x.k && provas(x)}
              </li>
            );
          })}
        </ul>
      )}
      {outros.length > 0 && (
        <div className="sn-resto">
          <h5>{altos.length > 0 ? "Os outros sinais" : "Os sinais calculados"}</h5>
          {comNumero.length > 0 && <ul className="sn-outros">{comNumero.map(cartao)}</ul>}
          {semCasos.length > 0 && <><p className="sn-zero">Sem casos:</p><ul className="sn-outros sn-zeros">{semCasos.map(cartao)}</ul></>}
        </div>
      )}
    </section>
  );
}
