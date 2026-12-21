/**
 * Quem ganhou cada câmara de um distrito ou de uma região desde 1976: uma linha por concelho, um quadrado por eleição, com a
 * cor do partido mais votado (o que lidera, numa coligação). À direita, quem ganhou a última. Desenhado no servidor.
 */
import Link from "@/components/Ligacao";
import { Simbolos } from "@/components/eleicoes/Pecas";
import { autarquicas } from "@/lib/eleicoes";
import { vencedor } from "@/lib/eleicoesCalc";
import { corVar, ordemEspetro, partido } from "@/lib/partidos";

import "./territorio.css";

export function CamarasGrupo({ concelhos }: { concelhos: { codigo: string; nome: string; slug: string }[] }) {
  const eleicoes = autarquicas().eleicoes;
  const linhas = concelhos.map((c) => ({ c, vs: eleicoes.map((e) => { const r = e.orgaos.CM.concelhos[c.codigo]; return r?.votos ? vencedor(r) ?? null : null; }) }));
  const vistos = [...new Set(linhas.flatMap((l) => l.vs.flatMap((v) => (v ? [v.id] : []))))].sort((a, b) => ordemEspetro(a) - ordemEspetro(b));
  const anos = eleicoes.map((e) => e.id.slice(0, 4));
  return (
    <>
      <ul className="tc-legenda">{vistos.map((id) => <li key={id}><i style={{ background: corVar(id) }} />{id === "gce" ? "Grupos de cidadãos" : partido(id).sigla}</li>)}</ul>
      <table className="tc">
        <caption className="sr-only">Partido mais votado para a câmara municipal em cada eleição</caption>
        <thead><tr><th scope="col"><span className="sr-only">Concelho</span></th>{anos.map((a, i) => <th key={a} scope="col" className={(anos.length - 1 - i) % 3 === 0 ? "certo" : undefined}><span>{a}</span></th>)}<th scope="col" className="tc-agora">Em {anos.at(-1)}</th></tr></thead>
        <tbody>
          {linhas.map(({ c, vs }) => {
            const u = vs.at(-1);
            return (
              <tr key={c.codigo}>
                <th scope="row"><Link href={`/concelhos/${c.slug}#eleicoes`}>{c.nome}</Link></th>
                {vs.map((v, i) => <td key={anos[i]} title={v ? `${c.nome}, ${anos[i]}: ${v.sigla}` : undefined}>{v ? <i style={{ background: v.cor }} className={v.coligacao ? "coligacao" : undefined}><span className="sr-only">{v.gce ? "Grupo de cidadãos" : v.sigla}</span></i> : <span className="sr-only">Sem resultado</span>}</td>)}
                <td className="tc-agora">{u && <><Simbolos ids={u.partidos.slice(0, 1).map((p) => p.id)} cores={u.cores.slice(0, 1)} altura={16} /><span>{u.gce ? "Cidadãos" : u.coligacao ? `${partido(u.id).sigla} em coligação` : partido(u.id).sigla}</span></>}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </>
  );
}
