"use client";

/** Os contratos que fazem um sinal de alerta, com uma ligação para cada um no BASE. Pedem-se só quando alguém os quer ver. Não nomeiam empresas. */
import { useEffect, useState } from "react";

import { euros, percentagem } from "@/lib/euros";
import { FATIAS, fatiaDe, urlBase } from "@/lib/lupaTipos";
import { pedirJson } from "@/lib/pedirJson";
import type { Medida, MesmasConvidadas, Prova, Provas as Dados, ProvaSeguidos, Sinal } from "@/lib/sinaisTipos";

const n = (x: number) => x.toLocaleString("pt-PT", { useGrouping: "always" });
const DIA = new Intl.DateTimeFormat("pt-PT", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC" });
const dia = (d: string) => DIA.format(new Date(`${d}T00:00:00Z`));
const dias = (x: number) => `${n(x)} ${x === 1 ? "dia" : "dias"}`;

const pedidos = new Map<string, Promise<Record<string, Dados>>>();
/** Uma parte de um ficheiro dividido, pedida uma só vez. */
export function pedirParte<T>(nome: string, guardados: Map<string, Promise<T>>): Promise<T> {
  const ja = guardados.get(nome) ?? pedirJson<T>(`/dados/contratos/${nome}.json`);
  guardados.set(nome, ja);
  ja.catch(() => guardados.delete(nome));
  return ja;
}

/** O que diz cada contrato, além do valor. */
function pormenor(k: string, [, , valor, , p]: Prova): string {
  if (Array.isArray(p)) return `já somava ${euros(p[0])}, com um limite de ${euros(p[1])}`;
  if (p === null) return "";
  if (k === "pe") return `${percentagem((valor / p) * 100)} do limite de ${euros(p)}`;
  if (k === "cf") return `foram pagos ${euros(p)}, mais ${percentagem((p / valor - 1) * 100)}`;
  if (k === "pz") return `publicado ${dias(p)} depois da assinatura`;
  if (k === "dp") return `publicado ${dias(p)} depois de terminar`;
  if (k === "cu") return `${n(p)} empresas convidadas, uma resposta`;
  if (k === "pb") return `preço-base de ${euros(p)}`;
  return "";
}

function Contratos({ k, lista }: { k: string; lista: Prova[] }) {
  return (
    <ol className="sn-casos prv-casos">
      {lista.map((x, i) => {
        const p = pormenor(k, x);
        return <li key={`${x[0]}${i}`} style={{ "--i": i } as React.CSSProperties}><b>{euros(x[2])}</b><span><a href={urlBase(x[0])} rel="noopener">{x[3] || "Contrato com uma pessoa singular"}</a><small>{dia(x[1])}{p && <>: {p}</>}.</small></span></li>;
      })}
    </ol>
  );
}

function Seguidos({ lista }: { lista: ProvaSeguidos[] }) {
  return (
    <ul className="prv-grupos">
      {lista.map(([soma, limite, contratos, quantos], i) => (
        <li key={i}>
          <p>{n(quantos)} ajustes diretos à mesma empresa, no total de <b>{euros(soma)}</b>. O limite era de {euros(limite)}.</p>
          <ol>{contratos.map(([id, d, v, t]) => <li key={id}><time dateTime={d}>{dia(d)}</time><a href={urlBase(id)} rel="noopener">{t || "Contrato"}</a><b>{euros(v)}</b></li>)}</ol>
          {quantos > contratos.length && <small>São apresentados {n(contratos.length)} de {n(quantos)}.</small>}
        </li>
      ))}
    </ul>
  );
}

/** Um grupo de empresas convidadas sempre juntas: cada linha é uma empresa, cada ponto uma consulta e o cheio é quem ganhou. */
export function Grupo({ g, entidade }: { g: MesmasConvidadas; entidade?: React.ReactNode }) {
  const visiveis = Math.min(g.n, 24), linhas = Math.min(g.conv, 6);
  return (
    <div className="prv-grupo">
      {entidade && <p className="prv-entidade">{entidade}</p>}
      <p>{n(g.n)} consultas prévias às mesmas {n(g.conv)} empresas, no total de <b>{euros(g.valor)}</b>. Ganhou sempre a mesma{g.sozinha > 0 && <>, e {g.sozinha === g.n ? "em todas" : `em ${n(g.sozinha)}`} só ela respondeu</>}.</p>
      <ul aria-hidden="true">
        {Array.from({ length: linhas }, (_, i) => (
          <li key={i} className={i === 0 ? "prv-venc" : undefined}>
            <span>{i === 0 ? "Vencedora" : `Convidada ${i + 1}`}</span>
            <span className="prv-bolas">{Array.from({ length: visiveis }, (_, k) => <i key={k} style={{ "--i": k } as React.CSSProperties} />)}</span>
          </li>
        ))}
      </ul>
      <p className="prv-ultimos">Últimas consultas: {g.contratos.map(([id, d, v], i) => <span key={id}>{i > 0 && ", "}<a href={urlBase(id)} rel="noopener">{dia(d)} ({euros(v)})</a></span>)}.</p>
    </div>
  );
}

export function Provas({ chave, k, s, m }: { chave: string; k: string; s: Sinal; m: Medida }) {
  const [d, setD] = useState<Dados | null>(null);
  const [erro, setErro] = useState(false);
  useEffect(() => {
    let vivo = true;
    pedirParte(`provas-${fatiaDe(chave, FATIAS.e)}`, pedidos).then((x) => { if (vivo) setD(x[chave] ?? { s: {} }); }).catch(() => { if (vivo) setErro(true); });
    return () => { vivo = false; };
  }, [chave]);
  if (!d) return <p className="prv-espera" role={erro ? "alert" : undefined}>{erro ? "Não foi possível carregar os contratos." : "A carregar os contratos…"}</p>;
  // Os convites sem resposta não têm contratos: a empresa foi convidada e não respondeu
  if (k === "nr") return <div className="sn-provas"><ul className="prv-convites">{(d.nr ?? []).map((q, i) => <li key={i}><span>Empresa {i + 1}</span><span className="prv-bolas" aria-hidden="true">{Array.from({ length: Math.min(q, 24) }, (_, j) => <i key={j} style={{ "--i": j } as React.CSSProperties} />)}</span><small>{n(q)} convites, nenhuma resposta</small></li>)}</ul></div>;
  let corpo: React.ReactNode = null, quantos = 0;
  if (k === "sg") { quantos = d.sg?.length ?? 0; corpo = d.sg && <Seguidos lista={d.sg} />; }
  else if (k === "mc") { quantos = d.mc?.length ?? 0; corpo = <div className="prv-lista">{d.mc?.map((g, i) => <Grupo key={i} g={g} />)}</div>; }
  else if (k === "pq") { quantos = d.pq?.length ?? 0; corpo = d.pq && <ol className="sn-casos prv-casos">{d.pq.map(([a, d2, q, o, url], i) => <li key={a} style={{ "--i": i } as React.CSSProperties}><b>{dias(q)}</b><span>{url ? <a href={url} rel="noopener">{o}</a> : o}<small>Anúncio n.º {a}, publicado em {dia(d2)}.</small></span></li>)}</ol>; }
  else { const l = d.s[k] ?? []; quantos = l.length; corpo = l.length > 0 && <Contratos k={k} lista={l} />; }
  const total = s.tipo === "casos" ? m[0] : s.de ? m[1] : 0;
  const ordem = k === "pq" ? "mais recentes" : k === "pz" || k === "dp" ? "com mais dias" : k === "cf" ? "com a maior diferença em euros" : k === "pe" ? "mais próximos do limite" : "de maior valor";
  return (
    <div className="sn-provas">
      {quantos === 0 ? <p>Os contratos deste sinal ainda não estão disponíveis.</p> : corpo}
      {quantos > 0 && (total > quantos || (!total && quantos >= 8)) && <p>São apresentados os {n(quantos)} {total ? <>de {n(total)} </> : ""}{ordem}.</p>}
    </div>
  );
}
