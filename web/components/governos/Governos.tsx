"use client";

/**
 * Quem passou pelo Governo desde 2015: o Conselho de Ministros à mesa em cada data em que mudou, o percurso de cada pessoa, quem ocupou cada pasta,
 * quanto tempo ficou cada um e o peso das mulheres.
 */
import { useMemo, useState } from "react";

import { Correr } from "@/components/graficos/Correr";
import { Info, Ler } from "@/components/Info";
import Link from "@/components/Ligacao";
import { Rolo } from "@/components/Rolo";
import { TituloSeccao } from "@/components/TituloSeccao";
import { dia, duracao, momentos, NOME_PASTA, ORDEM, pasta, pessoas, presente, t, type Cargo, type DadosGovernos, type Pessoa } from "@/lib/governosTipos";
import { useLargura } from "@/lib/useLargura";

const FONTE = "Fonte: Portal do Governo.", iniciais = (n: string) => { const p = n.split(" ").filter((x) => /^[A-ZÀ-Ý]/.test(x)); return `${p[0]?.[0] ?? ""}${p.length > 1 ? p[p.length - 1][0] : ""}`; }, sx = (s: string | null) => (s === "F" ? "f" : "m");
/** Os dois últimos apelidos, com as partículas pelo meio: «Palma Ramalho», «Vieira da Silva», «Castro Almeida». */
const apelidos = (n: string) => { const p = n.split(" "); if (p.length <= 2) return n; let i = p.length - 1, c = 0; for (; i > 0; i--) if (/^[A-ZÀ-Ý]/.test(p[i]) && ++c === 2) break; return p.slice(Math.max(1, i)).join(" "); };
const curto = (n: string) => (n.split(" ").length <= 3 ? n : apelidos(n));

/** O rosto: as iniciais e, por cima, a fotografia oficial (se falhar, ficam as iniciais). */
function Cara({ nome, foto, lado = 72 }: { nome: string; foto?: string; lado?: number }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <>{iniciais(nome)}{foto && <img src={foto} alt="" width={lado} height={lado} loading="lazy" decoding="async" onError={(e) => e.currentTarget.remove()} />}</>;
}

export function Governos({ d }: { d: DadosGovernos }) {
  const M = useMemo(() => momentos(d), [d]), [k, setK] = useState(M.length - 1), P = useMemo(() => pessoas(d), [d]), por = useMemo(() => new Map(P.map((p) => [p.nome, p])), [P]), [quem, setQuem] = useState(() => d.governos[d.governos.length - 1].membros.find((m) => m.tipo === "pm")!.nome);
  return (
    <>
      <Mesa d={d} M={M} k={k} setK={setK} quem={quem} setQuem={setQuem} />
      <Percurso d={d} P={P} p={por.get(quem) ?? P[0]} setQuem={setQuem} />
      <Pastas d={d} quem={quem} setQuem={setQuem} />
      <Contagem d={d} quem={quem} setQuem={setQuem} />
      <Tempo P={P} d={d} quem={quem} setQuem={setQuem} />
      <Mulheres d={d} M={M} k={k} setK={setK} />
    </>
  );
}

function Mesa({ d, M, k, setK, quem, setQuem }: { d: DadosGovernos; M: string[]; k: number; setK: (k: number) => void; quem: string; setQuem: (n: string) => void }) {
  const [caixa, W] = useLargura<HTMLDivElement>(1180), x = M[k], g = [...d.governos].reverse().find((y) => y.inicio <= x)!, la = useMemo(() => g.membros.filter((m) => presente(m, x)), [g, x]);
  const pm = la.find((m) => m.tipo === "pm")!, min = la.filter((m) => m.tipo === "ministro").sort((a, b) => ORDEM.indexOf(pasta(a)) - ORDEM.indexOf(pasta(b))), se = la.filter((m) => m.tipo === "se"), n = min.length + 1, pe = W < 760;
  // O primeiro-ministro fica a meio do lado de cima (ou no primeiro lugar, em ecrãs estreitos)
  const cima = Math.ceil(n / 2), meio = Math.floor((cima - 1) / 2), lugares = pe ? [pm, ...min] : [...min.slice(0, meio), pm, ...min.slice(meio)], passo = pe ? 92 : W / cima, H = pe ? cima * passo + 24 : 486;
  const pos = (i: number): [number, number, "c" | "b" | "e" | "d"] => (pe ? (i % 2 === 0 ? [W / 2 - 44, 46 + (i / 2) * passo, "e"] : [W / 2 + 44, 46 + ((i - 1) / 2) * passo, "d"]) : i < cima ? [passo * (i + 0.5), 172, "c"] : [(W / (n - cima)) * (i - cima + 0.5), H - 172, "b"]);
  const pessoasLa = new Set(la.map((m) => m.nome)).size, entram = g.membros.filter((m) => m.inicio === x && m.tipo !== "se"), saem = d.governos.flatMap((y) => y.membros).filter((m) => m.fim === x && m.tipo !== "se" && !la.some((z) => z.nome === m.nome)), posse = g.inicio === x, antes = k > 0 ? d.governos.flatMap((y) => y.membros).filter((m) => presente(m, M[k - 1])) : [], tipoDe = (m: Cargo) => { const a = antes.filter((z) => z.nome === m.nome); return a.some((z) => z.tipo !== "se") ? 1 : a.length ? 2 : 0; }, seE = g.membros.filter((m) => m.inicio === x && m.tipo === "se"), seS = g.membros.filter((m) => m.fim === x && m.tipo === "se");
  return (
    <section className="parlamento-seccao" aria-labelledby="gvn-mesa">
      <TituloSeccao id="gvn-mesa">
        O Conselho de Ministros {k === M.length - 1 ? "desde" : "a"} {dia(x)}
        <Info sobre="a mesa"><Ler>Cada lugar é um ministro ou uma ministra, e as caras (ou bolas) pequenas ao lado são os seus secretários de Estado. O aro é azul nos homens e cor de vinho nas mulheres. Quem não tem uma fotografia oficial que o site possa usar aparece com as iniciais. A barra pára em cada data em que o elenco mudou. Quem acabou de entrar tem um aro. Escolha uma pessoa para ver o percurso. O lugar à mesa é uma arrumação do Lusómetro, não o protocolo.</Ler></Info>
      </TituloSeccao>
      <p className="gvn-conta"><span><b><Rolo texto={String(min.length)} sempre /></b> ministros</span><span><b><Rolo texto={String(se.length)} sempre /></b> secretários de Estado</span><span className="f"><b><Rolo texto={String(new Set(la.filter((m) => m.sexo === "F").map((m) => m.nome)).size)} sempre /></b> mulheres em {pessoasLa}</span><span className="gov">{g.nome}</span></p>
      <div ref={caixa} className={`gvn-mesa${pe ? " alta" : ""}`} style={{ height: H }}>
        <div className="tampo" aria-hidden="true" />
        {lugares.map((m, i) => {
          const [px, py, lado] = pos(i), eq = se.filter((s) => s.area === m.area), novo = m.inicio === x && !posse;
          return (
            <button key={m.tipo === "pm" ? "pm" : `${pasta(m)}-${min.filter((z) => pasta(z) === pasta(m)).indexOf(m)}`} type="button" className={`lugar ${lado} ${sx(m.sexo)}${m.nome === quem ? " eleito" : ""}${m.tipo === "pm" ? " pm" : ""}${novo ? " novo" : ""}`} style={{ transform: `translate(${px}px, ${py}px)`, "--l": pe ? `${W / 2 - 82}px` : `${Math.min(138, (i < cima ? passo : W / (n - cima)) - 8)}px` } as React.CSSProperties} aria-pressed={m.nome === quem} onClick={() => setQuem(m.nome)} data-dica={`${m.nome}\n${m.cargo}\nDesde ${dia(m.inicio)}${eq.length ? `\nSecretários de Estado: ${eq.length}` : ""}`}>
              <i><Cara nome={m.nome} foto={d.fotos[m.nome]} /></i>
              <span className="texto">
                <span className="nome"><b>{m.nome.length > 24 ? curto(m.nome) : m.nome}</b><small>{m.tipo === "pm" ? m.cargo : NOME_PASTA[pasta(m)]}</small></span>
                {eq.length > 0 && <span className="equipa">{eq.map((z) => <em key={z.cargo} className={sx(z.sexo)} data-dica={`${z.nome}\n${z.cargo}\nDesde ${dia(z.inicio)}`}>{!pe && <Cara nome={z.nome} foto={d.fotos[z.nome]} lado={24} />}</em>)}</span>}
              </span>
            </button>
          );
        })}
      </div>
      <Correr anos={M.map((y) => y.slice(0, 4))} k={k} setK={setK} ms={1300} rotulo="Data" />
      <p className="gvn-muda" aria-live="polite">
        <b>{dia(x)}.</b> {posse ? `Toma posse o ${g.nome}, com ${min.length} ministros.` : entram.length || saem.length ? ([[entram.filter((m) => tipoDe(m) === 0), "Entra", "Entram"], [entram.filter((m) => tipoDe(m) === 2), "Passa de secretário de Estado a ministro:", "Passam de secretários de Estado a ministros:"], [entram.filter((m) => tipoDe(m) === 1), "Muda ou acumula:", "Mudam ou acumulam:"], [saem, "Sai", "Saem"]] as const).filter(([l]) => l.length).map(([l, um, dois]) => `${l.length === 1 ? um : dois} ${l.map((m) => `${m.nome} (${m.cargo})`).join("; ")}.`).join(" ") : seE.length ? `Só mudam secretários de Estado. ${seE.length === 1 ? "Toma posse" : "Tomam posse"} ${seE.length > 4 ? `${seE.length} pessoas` : seE.map((m) => `${m.nome} (${m.cargo})`).join(", ").replace(/, ([^,]*)$/, seE.length > 1 ? " e $1" : ", $1")}.` : `Só saem secretários de Estado${seS.length > 0 && seS.length < 5 ? `: ${seS.map((m) => `${m.nome} (${m.cargo})`).join("; ")}` : ""}.`}
      </p>
      <p className="parlamento-nota">{FONTE}</p>
    </section>
  );
}

const anoDe = (d: string) => 2015 + (t(d) - t("2015-01-01")) / 365.25;
function Percurso({ d, P, p, setQuem }: { d: DadosGovernos; P: Pessoa[]; p: Pessoa; setQuem: (n: string) => void }) {
  const [txt, setTxt] = useState(""), hoje = d.atualizado.slice(0, 10), i0 = t(d.governos[0].inicio), fim = t(hoje), X = (y: string) => ((t(y) - i0) / (fim - i0)) * 100;
  return (
    <section className="parlamento-seccao" aria-labelledby="gvn-percurso">
      <TituloSeccao id="gvn-percurso">{d.fotos[p.nome] && <span className={`gvn-cara ${sx(p.sexo)}`} key={p.nome}><Cara nome={p.nome} foto={d.fotos[p.nome]} lado={88} /></span>}{p.nome}: {duracao(p.dias)} no Governo<Info sobre="o percurso"><Ler>O tempo corre da esquerda para a direita e cada linha é um cargo. A parte escura são os meses em que a pessoa o teve. Escreva um nome para ver o percurso de outra.</Ler>Os cargos desta pessoa nos Governos desde 26 de novembro de 2015, e só nesses: quem esteve em Governos anteriores tem aí mais tempo, que não está contado. Dias com dois cargos contam uma vez.</Info></TituloSeccao>
      <form className="gvn-procura" data-sem-imagem onSubmit={(e) => { e.preventDefault(); const q = txt.trim().toLowerCase(), a = P.find((z) => z.nome.toLowerCase() === q) ?? P.find((z) => z.nome.toLowerCase().includes(q)); if (q && a) { setQuem(a.nome); setTxt(""); } }}>
        <label htmlFor="gvn-quem">Outra pessoa</label><input id="gvn-quem" list="gvn-nomes" value={txt} placeholder="Escreva um nome" autoComplete="off" onChange={(e) => { const v = e.target.value; if (P.some((z) => z.nome === v)) { setQuem(v); setTxt(""); } else setTxt(v); }} /><datalist id="gvn-nomes">{P.map((z) => <option key={z.nome} value={z.nome} />)}</datalist>
      </form>
      <div className="gvn-percurso">
        <div className="regua" aria-hidden="true">{d.governos.map((g) => <span key={g.codigo} style={{ left: `${X(g.inicio)}%`, width: `${X(g.fim ?? hoje) - X(g.inicio)}%` }}>{g.nome.split(" ")[0]}</span>)}</div>
        <ol key={p.nome}>{p.cargos.map((c, i) => <li key={c.cargo + c.inicio}><div className="faixa"><i className={c.tipo} style={{ left: `${X(c.inicio)}%`, width: `${Math.max(0.6, X(c.fim ?? hoje) - X(c.inicio))}%`, animationDelay: `${i * 110}ms` }} data-dica={`${c.cargo}\n${dia(c.inicio)} a ${c.fim ? dia(c.fim) : "hoje"}\n${duracao(t(c.fim ?? hoje) - t(c.inicio))}`} /></div><p><a href={c.url} rel="noopener">{c.cargo}</a><small>{dia(c.inicio)} a {c.fim ? dia(c.fim) : "hoje"}, {duracao(t(c.fim ?? hoje) - t(c.inicio))}</small></p></li>)}</ol>
      </div>
      <p className="parlamento-nota">{FONTE}</p>
    </section>
  );
}

function Pastas({ d, quem, setQuem }: { d: DadosGovernos; quem: string; setQuem: (n: string) => void }) {
  const [caixa, W] = useLargura<HTMLDivElement>(1180), hoje = d.atualizado.slice(0, 10), pe = W < 620, L0 = pe ? 0 : 178, i0 = t(d.governos[0].inicio), X = (y: string) => L0 + ((t(y) - i0) / (t(hoje) - i0)) * (W - L0), FH = pe ? 42 : 29, linhas = useMemo(() => ["pm", ...ORDEM].map((id) => ({ id, l: d.governos.flatMap((g) => g.membros).filter((m) => m.tipo !== "se" && pasta(m) === id).sort((a, b) => a.inicio.localeCompare(b.inicio)) })).filter((x) => x.l.length), [d]), topo = 26, H = topo + linhas.length * FH;
  const anos = Array.from({ length: Number(hoje.slice(0, 4)) - 2015 }, (_, i) => 2016 + i), unidos = (l: Cargo[]) => l.reduce<(Cargo & { fins: string | null })[]>((r, m) => { const u = r[r.length - 1]; if (u && u.nome === m.nome && u.fins && t(m.inicio) - t(u.fins) < 5) r[r.length - 1] = { ...u, fins: m.fim }; else r.push({ ...m, fins: m.fim }); return r; }, []);
  return (
    <section className="parlamento-seccao" aria-labelledby="gvn-pastas">
      <TituloSeccao id="gvn-pastas">Quem ocupou cada pasta<Info sobre="as pastas"><Ler>Cada linha é uma pasta e o tempo corre da esquerda para a direita. Cada bloco é uma pessoa: quanto mais comprido, mais tempo lá esteve. A cor diz se é mulher ou homem, e o tracejado marca a tomada de posse de um Governo.</Ler>Os nomes dos ministérios mudam de Governo para Governo. Cada linha junta os que tratam da mesma matéria: a das Infraestruturas, por exemplo, tem também o Planeamento e as Infraestruturas de 2015 a 2019. O nome completo do cargo aparece ao passar ou tocar. As linhas verticais são as tomadas de posse.</Info></TituloSeccao>
      <div ref={caixa} className="gvn-pastas">
        <svg data-denso width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Ministros por pasta desde 2015">
          {anos.filter((_, i) => !pe || i % 2 === 0).map((a) => <text key={a} className="ano" x={X(`${a}-01-01`)} y={13} textAnchor="middle">{a}</text>)}
          {d.governos.slice(1).map((g) => <path key={g.codigo} className="posse" d={`M${X(g.inicio)} 20V${H}`} />)}
          {linhas.map(({ id, l }, i) => {
            const y = topo + i * FH, ab = pe ? 17 : 4;
            return (
              <g key={id}>
                <text className="pasta" x={0} y={pe ? y + 12 : y + FH / 2 + 4.5}>{id === "pm" ? "Primeiro-ministro" : NOME_PASTA[id]}</text>
                {unidos(l).map((m) => { const x = X(m.inicio), w = X(m.fins ?? hoje) - x, nomes = [m.nome, apelidos(m.nome), m.nome.split(" ").slice(-1)[0]], cabe = nomes.find((n) => n.length * 6.6 + 12 < w); return <g key={m.nome + m.inicio} className={`barra ${sx(m.sexo)}${m.nome === quem ? " eleita" : ""}`} onClick={() => setQuem(m.nome)} data-dica={`${m.nome}\n${l.filter((z) => z.nome === m.nome && z.inicio >= m.inicio && (!m.fins || z.inicio < m.fins)).map((z) => z.cargo).filter((z, j, r) => r.indexOf(z) === j).join("\n")}\n${dia(m.inicio)} a ${m.fins ? dia(m.fins) : "hoje"} (${duracao(t(m.fins ?? hoje) - t(m.inicio))})`}><rect x={x + 1} y={y + ab} width={Math.max(2, w - 2)} height={21} rx={4} />{cabe && <text x={x + 8} y={y + ab + 15}>{cabe}</text>}</g>; })}
              </g>
            );
          })}
        </svg>
      </div>
      <ul className="gvn-chave"><li className="f"><i />Mulheres</li><li className="m"><i />Homens</li><li><u />Tomada de posse</li></ul>
      <p className="parlamento-nota">{FONTE}</p>
    </section>
  );
}

/** Quantas pessoas diferentes tiveram cada pasta: uma cara por pessoa, contadas em fila, da pasta com mais mudanças à que tem menos. */
function Contagem({ d, quem, setQuem }: { d: DadosGovernos; quem: string; setQuem: (n: string) => void }) {
  const l = useMemo(() => {
    const m = new Map<string, Map<string, Cargo[]>>();
    for (const c of d.governos.flatMap((g) => g.membros)) if (c.tipo === "ministro" && pasta(c) !== "outra") { const k = pasta(c), q = m.get(k) ?? new Map<string, Cargo[]>(); q.set(c.nome, [...(q.get(c.nome) ?? []), c]); m.set(k, q); }
    return [...m].map(([id, q]) => ({ id, gente: [...q.values()].sort((a, b) => a[0].inicio.localeCompare(b[0].inicio)) })).sort((a, b) => b.gente.length - a.gente.length || ORDEM.indexOf(a.id) - ORDEM.indexOf(b.id));
  }, [d]), max = l[0].gente.length, topo = l.filter((x) => x.gente.length === max);
  return (
    <section className="parlamento-seccao" aria-labelledby="gvn-contagem">
      <TituloSeccao id="gvn-contagem">{topo.length === 1 ? `${NOME_PASTA[topo[0].id]}: ${max} ministros desde ${d.governos[0].inicio.slice(0, 4)}` : `Quantos ministros teve cada pasta desde ${d.governos[0].inicio.slice(0, 4)}`}<Info sobre="esta contagem"><Ler>Cada cara é uma pessoa diferente que teve a pasta desde 26 de novembro de 2015, da primeira à atual. Quem saiu e voltou conta uma vez. Os ministérios mudam de nome e de matérias: cada linha junta os que tratam do mesmo. Quem não tem uma fotografia oficial que o site possa usar aparece com as iniciais.</Ler></Info></TituloSeccao>
      <ol className="gvn-contagem">
        {l.map(({ id, gente }) => <li key={id}><b>{NOME_PASTA[id]}</b><span>{gente.map((c, i) => { const n = c[0].nome, atual = c.some((x) => !x.fim); return <button key={n} type="button" className={`${sx(c[0].sexo)}${n === quem ? " eleito" : ""}${atual ? " atual" : ""}`} style={{ "--i": i } as React.CSSProperties} aria-pressed={n === quem} aria-label={n} onClick={() => setQuem(n)} data-dica={`${n}\n${c.map((x) => `${dia(x.inicio)} a ${x.fim ? dia(x.fim) : "hoje"}`).join("\n")}`}><Cara nome={n} foto={d.fotos[n]} lado={44} /></button>; })}</span><em>{gente.length}</em></li>)}
      </ol>
      <ul className="gvn-chave"><li className="f"><i />Mulheres</li><li className="m"><i />Homens</li><li className="atual"><i />Tem a pasta hoje</li></ul>
      <p className="parlamento-nota">{FONTE}</p>
    </section>
  );
}

function Tempo({ P, d, quem, setQuem }: { P: Pessoa[]; d: DadosGovernos; quem: string; setQuem: (n: string) => void }) {
  const [caixa, W] = useLargura<HTMLDivElement>(1180), max = Math.ceil(P[0].dias / 365.25), saiu = P.filter((p) => !p.agora), dois = saiu.filter((p) => p.dias < 730.5).length, X = (v: number) => (v / 365.25 / max) * W;
  // Uma coluna por meio ano; dentro dela, de baixo para cima, do menor para o maior tempo
  const { pts, A, R } = useMemo(() => {
    const larg = W / (max * 2), porLinha = W < 620 ? 2 : 4, lado = (larg - (W < 620 ? 3 : 8)) / porLinha, cont = new Map<number, number>(), pts = [...P].sort((a, b) => a.dias - b.dias).map((p): [Pessoa, number, number] => { const c = Math.min(max * 2 - 1, Math.floor(p.dias / 182.625)), n = cont.get(c) ?? 0; cont.set(c, n + 1); return [p, c * larg + (larg - lado * porLinha) / 2 + lado * ((n % porLinha) + 0.5), lado * (Math.floor(n / porLinha) + 0.5)]; });
    return { pts, A: Math.max(...pts.map((q) => q[2])) + lado / 2 + 30, R: lado / 2 - (W < 620 ? 0.8 : 1.6) };
  }, [P, W, max]);
  const sel = pts.find((q) => q[0].nome === quem);
  return (
    <section className="parlamento-seccao" aria-labelledby="gvn-tempo">
      <TituloSeccao id="gvn-tempo">{dois} dos {saiu.length} que já saíram ficaram menos de dois anos<Info sobre="o tempo no Governo"><Ler>Cada bola é uma pessoa e está no tempo que passou no Governo: mais à direita, mais anos. Onde as bolas se empilham, houve muita gente a ficar o mesmo tempo. As que só têm contorno ainda lá estão.</Ler>Cada bola é uma pessoa, na coluna do tempo que passou no Governo desde 26 de novembro de 2015, somando todos os cargos. Cada coluna vale seis meses. As datas são as das nomeações e exonerações oficiais, não as dos pedidos de demissão. Não conta o tempo em Governos anteriores. As bolas vazias são de quem está hoje no Governo, e o seu tempo ainda corre.</Info></TituloSeccao>
      <div ref={caixa} className="gvn-tempo">
        <svg data-denso width={W} height={A + 26} viewBox={`0 0 ${W} ${A + 26}`} role="group" aria-label="Tempo no Governo de cada pessoa">
          {Array.from({ length: max + 1 }, (_, i) => <g key={i}><path className="ano" d={`M${X(i * 365.25)} 0V${A}`} /><text x={X(i * 365.25)} y={A + 18} textAnchor={i === 0 ? "start" : i === max ? "end" : "middle"}>{i === 0 ? "0" : i === 1 ? "1 ano" : W < 620 && i % 2 ? "" : `${i} anos`}</text></g>)}
          {pts.map(([p, x, y]) => <circle key={p.nome} className={`${sx(p.sexo)}${p.agora ? " agora" : ""}${p.nome === quem ? " eleita" : ""}`} cx={x} cy={A - y} r={R} onClick={() => setQuem(p.nome)} data-dica={`${p.nome}\n${duracao(p.dias)}${p.agora ? ", e continua" : ""}\n${p.cargos.slice(-2).map((c) => c.cargo).join("\n")}`} />)}
          {sel && <g className="fio"><path d={`M${sel[1]} 18V${A - sel[2] - R - 2}`} /><text className="nome" x={Math.min(Math.max(sel[1], 80), W - 90)} y={12} textAnchor="middle">{quem}</text></g>}
        </svg>
      </div>
      <ul className="gvn-chave"><li className="f"><i />Mulheres</li><li className="m"><i />Homens</li><li className="vazia"><i />Está hoje no Governo</li></ul>
      <p className="parlamento-nota">{FONTE}</p>
    </section>
  );
}

function Mulheres({ d, M, k, setK }: { d: DadosGovernos; M: string[]; k: number; setK: (k: number) => void }) {
  const [caixa, W] = useLargura<HTMLDivElement>(1180), hoje = d.atualizado.slice(0, 10), todos = useMemo(() => d.governos.flatMap((g) => g.membros), [d]), i0 = t(M[0]), X = (y: string) => ((t(y) - i0) / (t(hoje) - i0)) * W, A = 230, Y = (v: number) => A - (v / 60) * A;
  const v = useMemo(() => M.map((x) => { const l = todos.filter((c) => presente(c, x)), f = (z: Cargo[]) => { const n = new Map(z.map((c) => [c.nome, c.sexo])), q = [...n.values()].filter((s) => s === "F").length; return { q, n: n.size, p: (q / n.size) * 100 }; }; return { tudo: f(l), min: f(l.filter((c) => c.tipo !== "se")) }; }), [M, todos]);
  const passos = (c: "tudo" | "min") => M.map((x, i) => `${i ? "H" : "M"}${X(x).toFixed(1)}${i ? "" : ` ${Y(v[0][c].p).toFixed(1)}`}${i ? `V${Y(v[i][c].p).toFixed(1)}` : ""}`).join("") + `H${W}`, z = v[k];
  return (
    <section className="parlamento-seccao" aria-labelledby="gvn-mulheres">
      <TituloSeccao id="gvn-mulheres">{z.tudo.q} mulheres em {z.tudo.n} membros do Governo, a {dia(M[k])}<Info sobre="esta conta"><Ler>A altura das linhas é a parte de mulheres: a cor de vinho em todo o Governo e a preta só entre os ministros. O tracejado são os 50 %, onde haveria tantas mulheres como homens.</Ler>Mulheres em cada cem membros do Governo, em cada data em que o elenco mudou: no conjunto, e só entre o primeiro-ministro e os ministros.</Info></TituloSeccao>
      <div ref={caixa} className="gvn-mulheres">
        <svg data-denso width={W} height={A + 26} viewBox={`0 0 ${W} ${A + 26}`} role="group" aria-label="Percentagem de mulheres no Governo desde 2015">
          {[0, 25, 50].map((q) => <g key={q}><path className={`nivel${q === 50 ? " meta" : ""}`} d={`M0 ${Y(q)}H${W}`} /><text x={2} y={Y(q) - 5}>{q}{"\u00a0"}%</text></g>)}
          <path className="area" d={`${passos("tudo")}V${A}H0Z`} /><path className="tudo" d={passos("tudo")} /><path className="min" d={passos("min")} />
          {M.map((x, i) => { const a = X(x), b = i < M.length - 1 ? X(M[i + 1]) : W; return <rect key={x} className={`alvo${i === k ? " agora" : ""}`} x={a} width={Math.max(3, b - a)} y={0} height={A} onClick={() => setK(i)} data-dica={`A partir de ${dia(x)}\n${v[i].tudo.q} mulheres em ${v[i].tudo.n} membros (${Math.round(v[i].tudo.p)} %)\n${v[i].min.q} em ${v[i].min.n} à mesa do Conselho de Ministros (${Math.round(v[i].min.p)} %)`} />; })}
          {Array.from({ length: Number(hoje.slice(0, 4)) - 2015 }, (_, i) => 2016 + i).filter((_, i) => W >= 620 || i % 2 === 0).map((a) => <text key={a} x={X(`${a}-01-01`)} y={A + 18} textAnchor={X(`${a}-01-01`) < 18 ? "start" : "middle"} dx={X(`${a}-01-01`) < 18 ? -X(`${a}-01-01`) : 0}>{a}</text>)}
        </svg>
      </div>
      <ul className="gvn-chave linhas"><li className="tudo"><i />Todos os membros do Governo</li><li className="min"><i />Primeiro-ministro e ministros</li></ul>
      <p className="parlamento-nota" data-sem-imagem>Os chefes do Governo desde 1820 estão em <Link href="/chefes-do-governo">Dois séculos de governos</Link>.</p>
      <p className="parlamento-nota">{FONTE}</p>
    </section>
  );
}
