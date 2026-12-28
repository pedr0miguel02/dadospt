"use client";

/** Página de cada concelho: as escolas. Cada círculo é uma escola, com uma fatia por ciclo, e a lista tem os alunos de cada uma. */
import { useState } from "react";

import { Info, Ler } from "@/components/Info";
import Link from "@/components/Ligacao";
import { TituloSeccao } from "@/components/TituloSeccao";
import type { NivelEscola } from "@/lib/escolasTipos";
import type { EscolaDesenho, EscolasDoConcelho } from "@/lib/maisConcelho";
import { useVisto } from "@/lib/useVisto";

import "./mais.css";

const COR: Record<NivelEscola, string> = { b1: "#eda100", b2: "#e34948", b3: "#4a3aa7", sc: "#2a78d6", sp: "#1baf7a" };
const n0 = (v: number) => v.toLocaleString("pt-PT", { useGrouping: "always" }).replace(/\u00a0| /g, "\u00a0"), alunos = (v: number) => `${n0(v)} ${v === 1 ? "aluno" : "alunos"}`;

function Fatias({ e }: { e: EscolaDesenho }) {
  const t = e.n.reduce((a, [, v]) => a + (v ?? 0), 0); if (!t) return <circle r={e.r} className="mco-sem" />;
  const com = e.n.filter(([, v]) => v); if (com.length === 1) return <circle r={e.r} fill={COR[com[0][0]]} />;
  let g = 0;
  return <>{com.map(([id, v]) => { const a = (g / t) * 2 * Math.PI - Math.PI / 2; g += v!; const b = (g / t) * 2 * Math.PI - Math.PI / 2, p = (x: number) => `${(e.r * Math.cos(x)).toFixed(2)} ${(e.r * Math.sin(x)).toFixed(2)}`; return <path key={id} d={`M0 0L${p(a)}A${e.r} ${e.r} 0 ${b - a > Math.PI ? 1 : 0} 1 ${p(b)}Z`} fill={COR[id]} />; })}</>;
}

export function EscolasConcelho({ d, nome }: { d: EscolasDoConcelho; nome: string }) {
  const [sel, setSel] = useState<string | null>(null), [tudo, setTudo] = useState(false), [ciclo, setCiclo] = useState<NivelEscola | null>(null), [ref, visto] = useVisto<HTMLDivElement>(0.12), u = d.anos.length - 1, ano = d.anos[u];
  const total = d.niveis.reduce((a, q) => a + q.v[u], 0), antes = d.niveis.reduce((a, q) => a + q.v[0], 0), dif = total - antes, curto = Object.fromEntries(d.niveis.map((q) => [q.id, q.curto]));
  const l = ciclo ? d.lista.filter((e) => e.n.some(([id]) => id === ciclo)) : d.lista, i = l.findIndex((e) => e.id === sel), mostrar = tudo ? l : [...l.slice(0, 9), ...(i > 8 ? [l[i]] : [])], maior = Math.max(1, ...d.lista.map((e) => e.t[u] ?? 0));
  const dica = (e: EscolaDesenho) => `${e.nome}\n${e.n.map(([id, v]) => `${curto[id] ?? id}: ${v === null ? "valor não publicado" : alunos(v)}`).join("\n")}`;
  return (
    <section className="ct-camara mco-escolas" aria-labelledby="escolas-concelho">
      <TituloSeccao base="" id="escolas-concelho" fonte="DGEEC, InfoEscolas">
        Escolas e alunos em {ano}
        <Info sobre="as escolas"><Ler>Cada círculo é uma escola. Quanto maior o círculo, mais alunos tem. Cada cor é um ciclo de ensino, e uma escola com vários ciclos tem uma fatia por ciclo. Escolha um ciclo para ver só as escolas que o têm, ou toque num círculo para ver o nome da escola.</Ler>São as escolas públicas e privadas com alunos do 1.º ciclo ao secundário nas bases de dados do portal InfoEscolas, da Direção-Geral de Estatísticas da Educação e Ciência ({d.edicao}). No secundário contam os alunos dos cursos científico-humanísticos e dos cursos profissionais. As outras ofertas de ensino não estão incluídas. Nas escolas com muito poucos alunos, a fonte não publica o número: aparecem com um ponto cinzento. A fonte só cobre o continente.</Info>
      </TituloSeccao>
      <p className="mco-frase"><b>{n0(d.lista.length)} {d.lista.length === 1 ? "escola" : "escolas"}</b> e <b>{alunos(total)}</b>, {dif === 0 ? `o mesmo número que em ${d.anos[0]}` : `${dif > 0 ? "mais" : "menos"} ${n0(Math.abs(dif))} do que em ${d.anos[0]}`}.</p>
      <ul className="mco-ciclos" data-sem-movimento="">{d.niveis.map((q) => { const dq = q.v[u] - q.v[0]; return <li key={q.id}><button type="button" aria-pressed={ciclo === q.id} onClick={() => { setCiclo(ciclo === q.id ? null : q.id); setTudo(false); }} style={{ "--c": COR[q.id] } as React.CSSProperties} data-dica={`${q.nome}\n${d.anos.map((a, k) => `${a}: ${alunos(q.v[k])}`).join("\n")}`}><i /><span>{q.curto}</span><b>{n0(q.v[u])}</b><small>{dq === 0 ? "igual" : `${dq > 0 ? "+" : "−"}${n0(Math.abs(dq))}`} desde {d.anos[0]}</small></button></li>; })}</ul>
      <div className="mco-duas" ref={ref} data-visto={visto || undefined}>
        <svg className="mco-bolas" data-sem-movimento="" viewBox={d.caixa.join(" ")} role="img" aria-label={`${d.lista.length} escolas, ${nome}: o tamanho do círculo é o número de alunos`}>
          {d.lista.map((e, k) => <g key={e.id} transform={`translate(${e.x} ${e.y})`} data-fora={ciclo && !e.n.some(([id]) => id === ciclo) ? "" : undefined} data-sel={sel === e.id || undefined} onClick={() => setSel(sel === e.id ? null : e.id)} data-dica={dica(e)}><g className="mco-bola" style={{ "--k": Math.min(k, 60) } as React.CSSProperties}><Fatias e={e} />{sel === e.id && <circle r={e.r + 0.9} className="mco-aro" />}</g></g>)}
        </svg>
        <div>
          <ol className="mco-lista" data-sem-movimento="">{mostrar.map((e) => <li key={e.id} data-sel={sel === e.id || undefined}><button type="button" onClick={() => setSel(sel === e.id ? null : e.id)} data-dica={dica(e)}><span>{e.nome}</span><b>{e.t[u] === null ? "não publicado" : n0(e.t[u]!)}</b><i>{e.n.map(([id, v]) => (v ? <u key={id} style={{ width: `${(v / maior) * 100}%`, background: COR[id] }} /> : null))}</i></button></li>)}</ol>
          {l.length > 9 && <button type="button" className="mco-mais" data-sem-imagem="" onClick={() => setTudo(!tudo)}>{tudo ? "Ver menos escolas" : `Ver as ${n0(l.length)} escolas`}</button>}
        </div>
      </div>
      <p className="ranking-nota">Fonte: Direção-Geral de Estatísticas da Educação e Ciência, <a href={d.url}>InfoEscolas</a>. A percentagem de alunos que conclui cada ciclo no tempo esperado está em <Link href="/escolas">Escolas</Link>.</p>
    </section>
  );
}
