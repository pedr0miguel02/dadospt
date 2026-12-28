/**
 * Perguntas dos deputados ao Governo (quem responde e em quanto tempo) e petições à Assembleia
 * (assinaturas pelos limiares da lei e as mais assinadas). Dados abertos da AR.
 */
import type { Escrutinio } from "@/lib/parlamento";
import { SimboloGrupo } from "@/components/parlamento/SimboloGrupo";

const n = (x: number) => x.toLocaleString("pt-PT", { useGrouping: "always" }).replace(/\s/g, "\u00a0");
const pctTxt = (a: number, b: number) => `${Math.round((a / Math.max(b, 1)) * 100)}\u00a0%`;

const PARTES = [
  { chave: "no_prazo", rotulo: "Respondidas no prazo" },
  { chave: "fora_do_prazo", rotulo: "Respondidas fora do prazo" },
  { chave: "sem_resposta", rotulo: "Sem resposta, com o prazo ultrapassado" },
  { chave: "a_correr", rotulo: "Ainda no prazo" },
] as const;

/** Um anel por ministério: a parte de cor é o que respondeu no prazo, fora do prazo, o que ficou sem resposta e o que ainda corre. */
function Anel({ a }: { a: Escrutinio["perguntas"]["areas"][number] }) {
  const R = 40, P = 2 * Math.PI * R;
  let ja = 0;
  const vencidas = a.recebidas - a.a_correr;
  return (
    <svg className="pg-anel" viewBox="0 0 100 100" role="img" aria-label={`${a.area}: ${PARTES.map((p) => `${n(a[p.chave])} ${p.rotulo.toLowerCase()}`).join(", ")}`}>
      {PARTES.map((p) => {
        const parte = (a[p.chave] / Math.max(a.recebidas, 1)) * P;
        const de = ja;
        ja += parte;
        return a[p.chave] > 0 && <circle key={p.chave} cx={50} cy={50} r={R} data-parte={p.chave} strokeDasharray={`${Math.max(parte - 1.6, 0.8)} ${P}`} strokeDashoffset={-de} transform="rotate(-90 50 50)" />;
      })}
      <text x={50} y={vencidas > 0 ? 56 : 55} textAnchor="middle">{vencidas > 0 ? pctTxt(a.no_prazo, vencidas) : "–"}</text>
    </svg>
  );
}

export function PerguntasAoGoverno({ e, grupos }: { e: Escrutinio["perguntas"]; grupos: { sigla: string; nome: string }[] }) {
  const maxGrupo = Math.max(...Object.values(e.grupos), 1);
  const linhasGrupos = grupos.filter((g) => e.grupos[g.sigla]).sort((a, b) => e.grupos[b.sigla] - e.grupos[a.sigla]);
  return (
    <div className="perguntas">
      <ul className="perguntas-legenda" aria-hidden="true">
        {PARTES.map((p) => <li key={p.chave}><i data-parte={p.chave} />{p.rotulo}</li>)}
      </ul>
      <ul className="pg-aneis">
        {e.areas.map((a) => <li key={a.area}><Anel a={a} /><span><b>{a.area}</b><small>{n(a.recebidas)} {a.recebidas === 1 ? "pergunta" : "perguntas"}, {n(a.sem_resposta)} sem resposta</small></span></li>)}
      </ul>
      <p className="parlamento-nota">
        O número no centro é a percentagem de perguntas respondidas no prazo, entre as que já ultrapassaram o prazo de {e.prazo} dias
        (ou o prazo prorrogado). Os ministérios aparecem com os nomes atuais.
      </p>
      <div className="perguntas-grupos">
        <h3>Perguntas por grupo parlamentar</h3>
        <ul className="pg-bolhas">
          {linhasGrupos.map((g) => (
            <li key={g.sigla} data-gp={g.sigla} title={g.nome}>
              <span className="pg-bolha" style={{ "--d": Math.sqrt(e.grupos[g.sigla] / maxGrupo) } as React.CSSProperties}>{e.grupos[g.sigla] / maxGrupo > 0.05 && <SimboloGrupo sigla={g.sigla} altura={Math.round(12 + 26 * Math.sqrt(e.grupos[g.sigla] / maxGrupo))} />}</span>
              <b>{n(e.grupos[g.sigla])}</b>
              <small>{g.sigla === "Ninsc" ? "Não inscritos" : g.sigla}</small>
            </li>
          ))}
        </ul>
        <p className="parlamento-nota">Uma pergunta assinada por deputados de mais de um grupo é contada em cada um deles.</p>
      </div>
    </div>
  );
}

export function Peticoes({ e }: { e: Escrutinio["peticoes"] }) {
  const bandas = [
    { chave: "ate", n: e.bandas.ate_1000 + e.bandas.ate_2500, rotulo: "Até 2 500 assinaturas", nota: "apreciadas na comissão" },
    { chave: "comissao", n: e.bandas.ate_7500, rotulo: "De 2 501 a 7 500", nota: "com debate na comissão" },
    { chave: "plenario", n: e.bandas.mais_7500, rotulo: "Mais de 7 500", nota: "com debate no plenário" },
  ];
  const max = Math.max(...e.mais_assinadas.map((p) => p.assinaturas), 1);
  return (
    <div className="peticoes">
      <p className="perfil-total">
        <b>{n(e.total)}</b> petições nesta legislatura, com <b>{n(e.assinaturas)}</b> assinaturas ao todo.
      </p>
      <div className="peticoes-bandas" role="list">
        {bandas.map((b) => (
          <div key={b.chave} role="listitem" className="peticoes-banda" data-banda={b.chave} style={{ flexGrow: Math.max(b.n, 1) }}>
            <b>{n(b.n)}</b>
            <span>{b.rotulo}</span>
            <small>{b.nota}</small>
          </div>
        ))}
      </div>
      <h3 className="peticoes-titulo">Petições com mais assinaturas</h3>
      <ol className="peticoes-lista">
        {e.mais_assinadas.slice(0, 10).map((p) => (
          <li key={p.nr}>
            <span className="peticoes-bola" aria-hidden="true"><i style={{ width: `${Math.sqrt(p.assinaturas / max) * 100}%` }} /></span>
            <span className="peticoes-texto">
              <b>{p.assunto}</b>
              <small>Petição n.º {p.nr}{p.situacao ? `, ${p.situacao.charAt(0).toLowerCase()}${p.situacao.slice(1)}` : ""}</small>
            </span>
            <span className="peticoes-n">{n(p.assinaturas)}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
