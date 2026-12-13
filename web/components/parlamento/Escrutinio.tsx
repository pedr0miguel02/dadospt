/**
 * Perguntas dos deputados ao Governo (quem responde e em quanto tempo) e petições à Assembleia
 * (assinaturas pelos limiares da lei e as mais assinadas). Dados abertos da AR.
 */
import type { Escrutinio } from "@/lib/parlamento";
import { GrupoChip } from "@/components/parlamento/SimboloGrupo";

const n = (x: number) => x.toLocaleString("pt-PT").replace(/\s/g, "\u202f");
const pctTxt = (a: number, b: number) => `${Math.round((a / Math.max(b, 1)) * 100)}\u00a0%`;

const PARTES = [
  { chave: "no_prazo", rotulo: "Respondidas no prazo" },
  { chave: "fora_do_prazo", rotulo: "Respondidas fora do prazo" },
  { chave: "sem_resposta", rotulo: "Sem resposta, prazo passado" },
  { chave: "a_correr", rotulo: "Ainda no prazo" },
] as const;

export function PerguntasAoGoverno({ e, grupos }: { e: Escrutinio["perguntas"]; grupos: { sigla: string; nome: string }[] }) {
  const maxGrupo = Math.max(...Object.values(e.grupos), 1);
  const linhasGrupos = grupos.filter((g) => e.grupos[g.sigla]);
  return (
    <div className="perguntas">
      <ul className="perguntas-legenda" aria-hidden="true">
        {PARTES.map((p) => <li key={p.chave}><i data-parte={p.chave} />{p.rotulo}</li>)}
      </ul>
      <ul className="perguntas-areas">
        {e.areas.map((a) => {
          const respondidas = a.no_prazo + a.fora_do_prazo;
          const vencidas = a.recebidas - a.a_correr;
          return (
            <li key={a.area}>
              <span className="perguntas-area">
                <b>{a.area}</b>
                <small>{n(a.recebidas)} perguntas, {n(respondidas)} respondidas</small>
              </span>
              <span
                className="perguntas-barra"
                role="img"
                aria-label={`${a.area}: ${PARTES.map((p) => `${n(a[p.chave])} ${p.rotulo.toLowerCase()}`).join(", ")}`}
              >
                {PARTES.map((p) => a[p.chave] > 0 && <span key={p.chave} data-parte={p.chave} style={{ flexGrow: a[p.chave] }} title={`${p.rotulo}: ${n(a[p.chave])}`} />)}
              </span>
              <span className="perguntas-pct" title="Respondidas no prazo, entre as perguntas cujo prazo já acabou">
                {vencidas > 0 ? pctTxt(a.no_prazo, vencidas) : "–"}
              </span>
            </li>
          );
        })}
      </ul>
      <p className="parlamento-nota">
        A percentagem à direita é a parte das perguntas respondidas no prazo, entre as que já ultrapassaram o prazo de {e.prazo} dias
        (ou o prazo prorrogado). Os ministérios aparecem com os nomes atuais.
      </p>
      <div className="perguntas-grupos">
        <h3>Quem pergunta</h3>
        <ul>
          {linhasGrupos.map((g) => (
            <li key={g.sigla} data-gp={g.sigla}>
              <GrupoChip sigla={g.sigla} nome={g.nome} />
              <span className="perguntas-grupo-barra" aria-hidden="true"><span style={{ width: `${(e.grupos[g.sigla] / maxGrupo) * 100}%` }} /></span>
              <span className="perguntas-grupo-n">{n(e.grupos[g.sigla])}</span>
            </li>
          ))}
        </ul>
        <p className="parlamento-nota">Uma pergunta assinada por deputados de mais de um grupo conta para cada um deles.</p>
      </div>
    </div>
  );
}

export function Peticoes({ e }: { e: Escrutinio["peticoes"] }) {
  const bandas = [
    { chave: "ate", n: e.bandas.ate_1000 + e.bandas.ate_2500, rotulo: "Até 2500 assinaturas", nota: "apreciadas na comissão" },
    { chave: "comissao", n: e.bandas.ate_7500, rotulo: "De 2501 a 7500", nota: "com debate na comissão" },
    { chave: "plenario", n: e.bandas.mais_7500, rotulo: "Mais de 7500", nota: "com debate no plenário" },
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
      <h3 className="peticoes-titulo">As mais assinadas</h3>
      <ol className="peticoes-lista">
        {e.mais_assinadas.slice(0, 10).map((p) => (
          <li key={p.nr}>
            <span className="peticoes-texto">
              <b>{p.assunto}</b>
              <small>Petição n.º {p.nr}{p.situacao ? `, ${p.situacao.charAt(0).toLowerCase()}${p.situacao.slice(1)}` : ""}</small>
            </span>
            <span className="peticoes-barra" aria-hidden="true"><span style={{ width: `${(p.assinaturas / max) * 100}%` }} /></span>
            <span className="peticoes-n">{n(p.assinaturas)}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
