"use client";

/** Todas as empresas do Estado, com o logótipo, a pesquisa, o setor e a ordem, e as que pertencem a outra empresa da lista. */
import { useMemo, useState } from "react";

import { LogoEmpresa } from "@/components/empresas-estado/LogoEmpresa";
import { Info, Ler } from "@/components/Info";
import Link from "@/components/Ligacao";
import { ListaPendente } from "@/components/ListaPendente";
import { TituloSeccao } from "@/components/TituloSeccao";
import { type Bolha, num, pct } from "@/lib/empresasEstado";
import { euros } from "@/lib/euros";
import { chave } from "@/lib/nomes";

const ORDENS = [["nome", "Nome"], ["rl", "Lucro"], ["vn", "Volume de negócios"], ["trab", "Trabalhadores"], ["cp", "Capital próprio"]] as const;

export function Lista({ anos, setores, empresas, fonte }: { anos: number[]; setores: [string, string][]; empresas: Bolha[]; fonte: string }) {
  const u = anos.length - 1, ano = anos[u], [q, setQ] = useState(""), [s, setS] = useState(""), [o, setO] = useState<(typeof ORDENS)[number][0]>("rl"), [todas, setTodas] = useState(false), [grupos, setGrupos] = useState(false);
  const nomeSetor = Object.fromEntries(setores), abs = empresas.map((e) => Math.abs(e.v.rl[u] ?? 0)).sort((a, b) => b - a), m = abs[0] > 3 * abs[1] ? abs[1] : abs[0], cortadas = empresas.filter((e) => Math.abs(e.v.rl[u] ?? 0) > m).map((e) => e.curto);
  const donas = empresas.filter((e) => e.g), participadas = donas.reduce((t, e) => t + e.g!.length, 0);
  /** Uma empresa aparece pelo nome, pela sigla ou pelo nome de uma empresa que lhe pertence; neste caso diz-se qual. */
  const l = useMemo(() => {
    const t = chave(q), acha = (e: Bolha) => (!t || chave(`${e.curto} ${e.n}`).includes(t) ? "" : (e.g?.find(([n]) => chave(n).includes(t))?.[0] ?? null));
    return empresas.filter((e) => !s || e.setor === s).map((e) => ({ e, inclui: acha(e) })).filter((x) => x.inclui !== null).sort(({ e: a }, { e: b }) => (o === "nome" ? a.curto.localeCompare(b.curto, "pt") : (b.v[o][u] ?? -Infinity) - (a.v[o][u] ?? -Infinity)));
  }, [empresas, q, s, o, u]);
  const vis = todas || q || s ? l : l.slice(0, 15), v = (x: number | null, t: "e" | "n") => (x === null ? "s. d." : t === "n" ? num(x) : euros(x));
  return (
    <section className="ees-seccao" aria-labelledby="ees-lista">
      <TituloSeccao id="ees-lista" fonte={fonte}>
        Lista de empresas, com os valores de {ano}
        <Info sobre="esta lista"><Ler>Cada linha é uma empresa. O valor à direita é o <b>resultado líquido</b> de {ano}: o que sobrou (lucro) ou o que faltou (prejuízo) depois de descontados todos os gastos, os juros e os impostos. <span className="ees-so-largo">A barra azul, para a direita, é um lucro, e a vermelha, para a esquerda, é um prejuízo. {cortadas.length > 0 && <>A barra de {cortadas.join(", ")} tem um corte, porque o valor é muito maior do que os outros. </>}</span>Toque no nome para abrir a ficha.</Ler>O <b>volume de negócios</b> é o que a empresa recebeu pelo que vendeu e pelos serviços que prestou. O <b>capital próprio</b> é a diferença entre o que a empresa tem e o que deve. «M€» quer dizer milhões de euros e «mil M€», milhares de milhões de euros. «s. d.» quer dizer que não há dados. Não estão as empresas das regiões autónomas nem as das câmaras municipais.</Info>
      </TituloSeccao>
      <p className="ees-frase">No fim de {ano}, o Estado controlava <b>{num(empresas.length + participadas)} empresas</b>: {empresas.length} com ficha própria nesta página e outras {participadas} que pertencem a uma delas.</p>
      <div className="ees-filtros" data-sem-imagem=""><label className="ees-procura"><svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.5" cy="8.5" r="5.5" /><path d="m13 13 4.500 4.500" /></svg><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nome da empresa" aria-label="Procurar uma empresa" /></label><ListaPendente rotulo="Setor" valor={s} onMudar={setS} opcoes={[{ valor: "", rotulo: "Todos" }, ...setores.map(([id, n]) => ({ valor: id, rotulo: n }))]} /><ListaPendente rotulo="Ordenar" valor={o} onMudar={(x) => setO(x as typeof o)} opcoes={ORDENS.map(([id, n]) => ({ valor: id, rotulo: n }))} /></div>
      <p className="sr-only" aria-live="polite">{l.length} empresas</p>
      {l.length ? <ul className="ees-tabela"><li className="cab" aria-hidden="true"><span>Empresa</span><span>Trabalhadores</span><span>Volume de negócios</span><span>Capital próprio</span><span>Lucro ou prejuízo</span></li>{vis.map(({ e, inclui }) => { const r = e.v.rl[u], w = r === null ? 0 : Math.min(1, Math.abs(r) / m); return (
        <li key={e.id}><Link href={`/empresas-do-estado/${e.id}`}><span className="ees-logo"><LogoEmpresa id={e.id} largura={88} altura={42} area={2000} /></span><span><b>{e.curto}</b><small>{nomeSetor[e.setor]}</small>{inclui && <small>Inclui {inclui}</small>}</span></Link><span data-r="Trabalhadores">{v(e.v.trab[u], "n")}</span><span data-r="Volume de negócios">{v(e.v.vn[u], "e")}</span><span data-r="Capital próprio" data-n={(e.v.cp[u] ?? 0) < 0 || undefined}>{v(e.v.cp[u], "e")}</span><span className="ees-r2" data-n={(r ?? 0) < 0 || undefined}><i data-corta={r !== null && Math.abs(r) > m ? "" : undefined} style={{ "--w": w } as React.CSSProperties} /><small>{r === null || r === 0 ? "Resultado" : r < 0 ? "Prejuízo" : "Lucro"} em {ano}</small><em>{r !== null && r < 0 && <span className="ees-menos">−</span>}{r === null ? "s. d." : euros(Math.abs(r))}</em></span></li>); })}</ul> : <p className="ees-frase">Nenhuma empresa corresponde à pesquisa.</p>}
      <div className="ees-botoes" data-sem-imagem="">
        {!todas && !q && !s && l.length > 15 && <button type="button" className="ees-mais" onClick={() => setTodas(true)}>Ver as {l.length} empresas</button>}
        <button type="button" className="ees-mais" aria-expanded={grupos} onClick={() => setGrupos(!grupos)}>{grupos ? "Fechar" : "Ver"} as outras {participadas}</button>
      </div>
      {grupos && <div className="ees-grupos"><h3 className="ees-sub">Empresas que pertencem a outra, com a percentagem do capital que esta tem</h3><ul>{donas.map((e, i) => <li key={e.id} style={{ "--i": i } as React.CSSProperties}><Link href={`/empresas-do-estado/${e.id}`}><span className="ees-logo"><LogoEmpresa id={e.id} largura={88} altura={36} area={1700} /></span><b>{e.curto}</b></Link><ul>{e.g!.map(([n, p]) => <li key={n}><span>{n}</span><b>{pct(p)}</b></li>)}</ul></li>)}</ul></div>}
    </section>
  );
}
