"use client";

/** Os maiores grupos e, para a empresa escolhida, quem a detém: cada camada são os donos da camada de baixo, com a largura da participação. */
import { useMemo, useState } from "react";

import { Info, Ler } from "@/components/Info";
import { TituloSeccao } from "@/components/TituloSeccao";
import { type Empresa, euros, nomeCurto, num, type Orgao, parte, pct, semAcentos, TIPOS } from "@/lib/comunicacaoSocial";
import { useLargura } from "@/lib/useLargura";

import { Orgaos } from "./Orgaos";

export type EmpresaMin = Pick<Empresa, "n" | "d" | "c" | "g" | "m" | "p">;
interface Folha { i: number; x: number; w: number; p: number; nivel: number; nome: string; mais: number }
/** Uma empresa aberta; `sobe` quando se chegou a ela a partir de uma que ela detém. */
export interface Vista { i: number; sobe: boolean }
const FONTE = "ERC, participações e contas declaradas";

/** As camadas de propriedade, da empresa (em baixo) para cima. Uma empresa que já apareceu na mesma linha não se repete: duas podem deter‑se uma à outra. */
function camadas(E: EmpresaMin[], raiz: number, maxNivel: number): Folha[] {
  const r: Folha[] = [];
  const subir = (i: number, x: number, w: number, nivel: number, vistos: number[]) => {
    const d = E[i]?.d; if (!d || nivel > maxNivel) return;
    let o = x; const pessoas = d.filter((q) => q[0] < 0 && q[1] > 0), empresas = d.filter((q) => q[0] >= 0 && q[1] > 0).sort((a, b) => b[1] - a[1]), soma = d.reduce((s, q) => s + q[1], 0), base = Math.max(100, soma);
    for (const [k, p] of empresas) { const l = (w * p) / base; r.push({ i: k, x: o, w: l, p, nivel, nome: E[k].n, mais: 0 }); if (!vistos.includes(k)) subir(k, o, l, nivel + 1, [...vistos, k]); o += l; }
    if (pessoas.length) { const p = pessoas.reduce((s, q) => s + q[1], 0), l = (w * p) / base; r.push({ i: -1, x: o, w: l, p, nivel, nome: pessoas.length === 1 ? "1 pessoa singular" : `${num(pessoas.length)} pessoas singulares`, mais: pessoas.length }); o += l; }
    if (soma < 99) r.push({ i: -2, x: o, w: x + w - o, p: 100 - soma, nivel, nome: "Outros, não indicados", mais: 0 });
  };
  subir(raiz, 0, 100, 1, [raiz]); return r;
}

/** Se o nome cabe inteiro em duas linhas de uma faixa com `w` pixéis, com letras de largura média `c`. */
function cabe(nome: string, w: number, c: number): boolean {
  let linhas = 1, x = 0;
  for (const p of nome.split(" ")) { const l = p.length * c; if (l > w) return false; if (x && x + c / 2 + l > w) { linhas++; x = l; } else x += (x ? c / 2 : 0) + l; }
  return linhas <= 2;
}

/** O lugar de um nome nos resultados: o próprio nome, o começo do nome, o começo de uma palavra, o meio de uma palavra; 9 se não aparece. */
function posicao(nome: string, s: string): number {
  const n = semAcentos(nome); if (n === s) return 0; if (n.startsWith(`${s} `)) return 1; if (n.startsWith(s)) return 2;
  const i = n.indexOf(s); return i < 0 ? 9 : /[^a-z0-9]/.test(n[i - 1]) ? 3 : 4;
}

export interface GrupoMin { g: number; n: string; t: number[]; total: number }

export function Donos({ E, orgaos, grupos, vistas, abrir, voltar, lugares, pronto }: { E: EmpresaMin[]; orgaos: Orgao[]; grupos: GrupoMin[]; vistas: Vista[]; abrir: (i: number, sobe?: boolean) => void; voltar: (quantos?: number) => void; lugares: Record<string, string>; pronto: boolean }) {
  const sel = vistas[vistas.length - 1].i, antes = vistas.length > 1 ? vistas[vistas.length - 2].i : null;
  // O caminho: da empresa por onde se começou até à que se está a ver
  const inicio = vistas.map((v) => v.sobe).lastIndexOf(false), caminho = vistas.slice(Math.max(0, inicio));
  const [q, setQ] = useState(""), [caixa, L] = useLargura<HTMLDivElement>(1160, 260), e = E[sel];
  const topo = e?.g ?? sel, doGrupo = useMemo(() => { const m = new Map<number, number>(); for (const o of orgaos) if (o.o >= 0 && (E[o.o].g ?? o.o) === topo) m.set(o.o, (m.get(o.o) ?? 0) + 1); return [...m].sort((a, b) => b[1] - a[1]); }, [orgaos, E, topo]);
  const todas = camadas(E, sel, 7), altura = Math.max(0, ...todas.map((x) => x.nivel)), niveis = Math.min(altura, L < 620 ? 3 : 7), l = todas.filter((x) => x.nivel <= niveis), alto = L < 620 ? 63 : 72, meus = orgaos.filter((o) => o.o === sel), diretos = l.filter((x) => x.nivel === 1);
  // Quem fica no fim de cada ramo, com a participação efetiva (o produto das percentagens)
  const fim = useMemo(() => { const m = new Map<string, { nome: string; w: number; i: number }>(); for (const x of todas) if (x.i < 0 || !E[x.i].d || x.nivel === altura) { if (x.i >= 0 && E[x.i].d && x.nivel < altura) continue; const k = x.i >= 0 ? String(x.i) : x.nome.replace(/^\d+\s/, x.i === -1 ? "pessoas" : ""), y = m.get(x.i === -1 ? "p" : k) ?? { nome: x.i === -1 ? "Pessoas singulares" : x.nome, w: 0, i: x.i }; y.w += x.w; m.set(x.i === -1 ? "p" : k, y); } return [...m.values()].sort((a, b) => b.w - a.w); }, [todas, E, altura]);
  const achados = useMemo(() => { const s = semAcentos(q.trim()); if (s.length < 2) return []; const o = orgaos.flatMap((x) => { const p = x.o >= 0 ? posicao(x.n, s) : 9; return p < 9 ? [{ k: x.o, n: x.n, d: E[x.o].n, p: p * 2 + (x.a === "Nacional" ? 0 : 1) }] : []; }), c = E.flatMap((x, k) => { const p = posicao(x.n, s); return p < 9 && (x.d || orgaos.some((y) => y.o === k)) ? [{ k, n: x.n, d: "", p: p * 2 }] : []; }), ordem = <T extends { p: number; n: string }>(l: T[]) => l.sort((a, b) => a.p - b.p || a.n.length - b.n.length || a.n.localeCompare(b.n, "pt")); return [...ordem(o).slice(0, 8), ...ordem(c).slice(0, 5)]; }, [q, orgaos, E]);
  const contas = Object.entries(e?.c ?? {}).filter((x): x is [string, [number, number, number, number]] => x[1][0] !== "c"), maxC = Math.max(1, ...contas.map(([, c]) => c[0])), max = Math.max(...grupos.map((g) => g.total));
  return (
    <>
      <section className="cso-seccao" aria-labelledby="cso-grupos">
        <TituloSeccao id="cso-grupos" fonte="ERC, registos ativos e participações declaradas">
          Grupos com mais órgãos registados
          <Info sobre="os grupos"><Ler>Cada quadrado é um órgão de comunicação social com registo ativo e a cor indica o tipo. Escolha um grupo para ver, na secção seguinte, quem o detém.</Ler>Um órgão pertence ao grupo de quem está no topo da cadeia, seguindo participações de 50&nbsp;% ou mais do capital ou dos votos entre empresas e outras entidades. O número de registos não mede a audiência: uma rádio nacional conta tanto como uma rádio local, e cada frequência local tem o seu registo.</Info>
        </TituloSeccao>
        <ul className="cso-chave">{[0, 1, 2, 3].map((t) => <li key={t} data-t={t}><i />{TIPOS[t].curto}</li>)}</ul>
        <ol className="cso-grupos">{grupos.map((g) => <li key={g.g}><button type="button" aria-pressed={topo === g.g} onClick={() => { const f = orgaos.filter((o) => o.o >= 0 && (E[o.o].g ?? o.o) === g.g).reduce<Record<number, number>>((m, o) => ({ ...m, [o.o]: (m[o.o] ?? 0) + 1 }), {}); const p = Object.entries(f).sort((a, b) => b[1] - a[1])[0]; abrir(p ? Number(p[0]) : g.g); document.getElementById("cso-cadeia")?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "center" }); }}><b>{g.n}</b><span aria-hidden="true" style={{ "--max": max } as React.CSSProperties}>{g.t.flatMap((n, t) => Array.from({ length: n }, (_, k) => <i key={`${t}${k}`} data-t={t} />))}</span><strong>{num(g.total)}</strong></button></li>)}</ol>
      </section>

      <section className="cso-seccao" aria-labelledby="cso-cadeia">
        <TituloSeccao id="cso-cadeia" fonte={FONTE}>
          Cadeia de propriedade
          <Info sobre="a cadeia de propriedade"><Ler>A faixa de baixo é a empresa escolhida. As faixas por cima são quem a detém, depois quem detém essas entidades, e assim por diante. A largura de cada bloco é a parte da empresa de baixo que lhe corresponde. Toque num bloco azul para subir até essa entidade e na faixa de baixo para voltar à anterior.</Ler>As participações são as que as entidades declaram à ERC (Lei n.º 78/2015). As pessoas singulares e as heranças estão indicadas sem o nome. «Outros, não indicados» é a parte do capital sem titular declarado, em geral por ser inferior ao limite de declaração. A parte de quem está no fim da cadeia é o produto das percentagens ao longo do caminho: quem detém metade de uma empresa que detém metade de outra tem 25&nbsp;% dessa outra. Uma entidade que já aparece abaixo não volta a ser desdobrada.</Info>
        </TituloSeccao>
        <div className="cso-procura" data-sem-imagem=""><input type="search" value={q} onChange={(x) => setQ(x.target.value)} placeholder="Jornal, rádio, canal ou empresa" aria-label="Procurar um órgão ou uma empresa" disabled={!pronto} />{achados.length > 0 && <ul>{achados.map((a, k) => <li key={k}><button type="button" onClick={() => { abrir(a.k); setQ(""); }}><b>{a.n}</b>{a.d && <small>{a.d}</small>}</button></li>)}</ul>}</div>
        {doGrupo.length > 1 && caminho.length < 2 && <div className="cso-empresas" role="group" aria-label="Empresas do grupo">{doGrupo.slice(0, 12).map(([k, n]) => <button key={k} type="button" aria-pressed={k === sel} onClick={() => abrir(k)}>{E[k].n} <small>{num(n)}</small></button>)}</div>}
        {e && (
          <div className="cso-cadeia">
            {antes !== null && (
              <nav className="cso-caminho" aria-label="Empresas já vistas" data-sem-imagem="">
                <button type="button" className="cso-voltar" onClick={() => voltar()}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M12.500 4 6.500 10l6 6" /></svg>Voltar a {nomeCurto(E[antes]?.n ?? "")}</button>
                {caminho.length > 1 && <ol>{caminho.map((v, k) => { const fim = k === caminho.length - 1; return <li key={k}>{fim ? <b aria-current="step">{nomeCurto(E[v.i]?.n ?? "")}</b> : <button type="button" onClick={() => voltar(caminho.length - 1 - k)}>{nomeCurto(E[v.i]?.n ?? "")}</button>}</li>; })}</ol>}
              </nav>
            )}
            <div ref={caixa} className="cso-camadas" style={{ height: (niveis + 1) * alto }} role="group" aria-label={`Quem detém ${e.n}: ${fim.slice(0, 6).map((x) => `${x.nome}, ${pct(x.w, 1)}`).join("; ") || "sem participações declaradas"}`} data-sem-movimento="">
              {l.map((x, k) => { const w = (x.w / 100) * L; return <button key={`${sel}-${k}`} type="button" aria-label={`${x.nome}, ${parte(x.p)}`} tabIndex={x.i >= 0 && w > 30 ? 0 : -1} data-k={x.i >= 0 ? "empresa" : x.i === -1 ? "pessoa" : "resto"} disabled={x.i < 0} onClick={() => x.i >= 0 && abrir(x.i, true)} style={{ left: `${x.x}%`, width: `${x.w}%`, bottom: x.nivel * alto, height: alto, "--k": x.nivel } as React.CSSProperties} data-dica={`${x.nome}\n${parte(x.p)} da entidade de baixo\n${pct(x.w, x.w < 10 ? 1 : 0)} de ${nomeCurto(e.n)}`}>{w > 58 && <><b style={{ WebkitLineClamp: 2 }}>{cabe(x.nome, w - (L < 620 ? 16 : 24), L < 620 ? 7.1 : 8.1) ? x.nome : ""}</b><span>{parte(x.p)}</span></>}</button>; })}
              <button type="button" className="cso-raiz" style={{ height: alto }} disabled={antes === null} onClick={() => voltar()} aria-label={antes === null ? e.n : `${e.n}. Voltar a ${E[antes]?.n ?? ""}`}><b>{e.n}</b><span>{meus.length ? `${num(meus.length)} ${meus.length === 1 ? "órgão registado" : "órgãos registados"}` : "Sem órgãos registados em nome próprio"}</span></button>
            </div>
            {altura > niveis && <p className="cso-mais-niveis" data-sem-imagem="">A cadeia tem mais {altura - niveis} {altura - niveis === 1 ? "nível" : "níveis"}. Toque numa empresa para a ver a partir dela.</p>}
            <div className="cso-ficha" data-tres={contas.length > 0 && niveis > 1 ? "" : undefined}>
              {diretos.length === 0 ? <div><h3>Quem a detém</h3><p>{e.p ? "Sem participações no capital declaradas à ERC. É o caso das associações, fundações, cooperativas, paróquias e entidades públicas." : "Esta entidade não entregou à ERC a declaração de quem a detém."}</p></div> : <>
                <div><h3>Quem a detém</h3><ol className="cso-quem">{diretos.map((x, k) => <li key={k} data-k={x.i >= 0 ? "empresa" : x.i === -1 ? "pessoa" : "resto"}>{x.i >= 0 ? <button type="button" onClick={() => abrir(x.i, true)}><span>{x.nome}</span><b>{parte(x.p)}</b><i style={{ width: `${Math.min(100, x.p)}%` }} /></button> : <div><span>{x.nome}</span><b>{parte(x.p)}</b><i style={{ width: `${Math.min(100, x.p)}%` }} /></div>}</li>)}</ol></div>
                {altura > 1 && <div><h3>No fim da cadeia</h3><ol>{fim.slice(0, 7).map((x) => <li key={x.nome}><span>{x.nome}</span><b>{pct(x.w, x.w < 10 || !Number.isInteger(Math.round(x.w * 10) / 10) ? 1 : 0)}</b></li>)}{fim.length > 7 && <li><span>Outras {num(fim.length - 7)} entidades</span><b>{pct(fim.slice(7).reduce((s, x) => s + x.w, 0), 1)}</b></li>}</ol></div>}</>}
              {contas.length > 0 && <div><h3>Rendimentos por ano</h3><ol className="cso-anos">{contas.map(([a, c]) => <li key={a} data-dica={`${e.n}, ${a}\nRendimentos: ${euros(c[0])}\nResultado líquido: ${euros(c[1])}\nCapital próprio: ${euros(c[2])}`}><b>{maxC >= 1e6 ? num(c[0] / 1e6, maxC >= 1e8 ? 0 : 1) : num(c[0] / 1000)}</b><i style={{ height: `calc((100% - 50px) * ${(Math.max(0, c[0]) / maxC).toFixed(4)})` }} /><span>{contas.length > 5 ? `’${a.slice(2)}` : a}</span></li>)}</ol><p>Em {maxC >= 1e6 ? "milhões de euros" : "milhares de euros"}. Resultado líquido de {contas.at(-1)![0]}: <b>{euros(contas.at(-1)![1][1])}</b>.</p></div>}
            </div>
            {meus.length > 0 && <Orgaos key={sel} l={meus} nomes={lugares} />}
          </div>
        )}
      </section>
    </>
  );
}
