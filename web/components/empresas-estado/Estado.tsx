"use client";

/** Os setores ao longo dos anos, o dinheiro entre o Estado e as empresas, a lista de empresas e a carteira de participações. */
import { useMemo, useState } from "react";

import { Info, Ler } from "@/components/Info";
import Link from "@/components/Ligacao";
import { ListaPendente } from "@/components/ListaPendente";
import { Seletor } from "@/components/Seletor";
import { TituloSeccao } from "@/components/TituloSeccao";
import { type Bolha, type DadosEmpresasEstado, type GrupoSetor, type ItemCarteira, num, pct } from "@/lib/empresasEstado";
import { euros, eurosExtenso } from "@/lib/euros";
import { chave } from "@/lib/nomes";
import { useLargura } from "@/lib/useLargura";
import { useVisto } from "@/lib/useVisto";

const GRUPOS: [GrupoSetor, string, string][] = [["saude", "Saúde", "Hospitais e unidades locais de saúde"], ["transportes", "Transportes", "Comboios, metros, aviões, portos, estradas e ferrovia"], ["outras", "Outros setores", "Água, cultura, comunicação, imobiliário e serviços"], ["financeiras", "Empresas financeiras", "Caixa Geral de Depósitos, Parpública, Banco de Fomento e outras"]];
type MedidaAno = "rl" | "vn" | "trab";

/** Quatro painéis com a mesma escala: um por setor, com uma coluna por ano. */
export function Evolucao({ ev, fonte, provisorio }: { ev: DadosEmpresasEstado["evolucao"]; fonte: string; provisorio: number }) {
  const [med, setMed] = useState<MedidaAno>("rl"), [sel, setSel] = useState(ev.anos.length - 1), [ref, visto] = useVisto<HTMLDivElement>(0.2), todos = GRUPOS.flatMap(([g]) => ev[g][med]).filter((v): v is number => v !== null), lo = Math.min(0, ...todos), hi = Math.max(0, ...todos), A = 190, y = (v: number) => ((hi - v) / (hi - lo)) * A, f = (v: number) => (med === "trab" ? num(v) : euros(v * 1e6)), k = ev.saude[med][sel] === null ? ev.saude[med].findLastIndex((v) => v !== null) : sel, ano = ev.anos[k], tot = GRUPOS.reduce((s, [g]) => s + (ev[g][med][k] ?? 0), 0);
  return (
    <section className="ees-seccao" aria-labelledby="ees-evolucao">
      <TituloSeccao id="ees-evolucao" fonte={fonte}>
        Evolução por setor, de {ev.anos[0]} a {ev.anos.at(-1)}
        <Info sobre="estes gráficos"><Ler>Cada quadro é um setor e cada coluna é um ano. Os quatro quadros têm a mesma escala, por isso as alturas comparam‑se entre si. {med === "rl" ? "As colunas azuis são lucros e as vermelhas são prejuízos." : ""} Toque numa coluna para ver o ano.</Ler>São os totais do Conselho das Finanças Públicas. Os valores de {provisorio} são os do relatório intercalar, que não tem o número de trabalhadores. Em 2024, os centros de saúde passaram para as unidades locais de saúde: parte da subida desse ano na saúde vem daí.</Info>
      </TituloSeccao>
      <div className="ees-escolhas"><Seletor legenda="Mostrar" valor={med} onMudar={(v) => setMed(v as MedidaAno)} opcoes={[{ valor: "rl", rotulo: "Resultado líquido", curto: "Resultado" }, { valor: "vn", rotulo: "Volume de negócios", curto: "Negócios" }, { valor: "trab", rotulo: "Trabalhadores" }]} /></div>
      <p className="ees-frase" aria-live="polite">Em {ano}, as empresas do Estado {med === "rl" ? <>tiveram, em conjunto, {tot >= 0 ? "um lucro" : "um prejuízo"} de <b data-n={tot < 0 || undefined}>{eurosExtenso(Math.abs(tot) * 1e6)}</b></> : med === "vn" ? <>tiveram <b>{eurosExtenso(tot * 1e6)}</b> de volume de negócios</> : <>tinham <b>{num(tot)} trabalhadores</b></>}.</p>
      <div className="ees-paineis" ref={ref} data-visto={visto ? "" : undefined}>{GRUPOS.map(([g, nome, quem]) => { const v = ev[g][med]; return (
        <figure key={g}><figcaption><b>{nome}</b><span>{quem}</span></figcaption><strong data-n={(v[k] ?? 0) < 0 || undefined}>{v[k] === null ? "Sem dados" : f(v[k]!)}</strong>
          <div className="ees-colunas" style={{ height: A } as React.CSSProperties}><i className="ees-zero" style={{ top: Math.round(y(0)) }} />{v.map((x, i) => <button key={ev.anos[i]} type="button" aria-pressed={i === k} onClick={() => setSel(i)} disabled={x === null} aria-label={`${ev.anos[i]}: ${x === null ? "sem dados" : f(x)}`} data-dica={x === null ? undefined : `${ev.anos[i]}\n${f(x)}`}>{x !== null && <i data-n={x < 0 || undefined} style={{ top: Math.min(y(0), y(x)), height: Math.max(2, Math.abs(y(x) - y(0))), "--i": i } as React.CSSProperties} />}</button>)}</div>
          <div className="ees-anos">{ev.anos.map((a, i) => <span key={a} data-sel={i === k || undefined}>{String(a).slice(2)}</span>)}</div>
        </figure>); })}</div>
    </section>
  );
}

const TIPOS = [["i", "Indemnizações e compensações"], ["c", "Capital"], ["e", "Empréstimos"]] as const;
/** O que o Estado recebeu e o que entregou em cada ano e, ao lado, quem recebeu no ano escolhido. */
export function Esforco({ d, nomes, fonte }: { d: Pick<DadosEmpresasEstado, "esforco" | "destino">; nomes: Record<string, string>; fonte: string }) {
  const e = d.esforco, [k, setK] = useState(e.anos.length - 1), [ref, visto] = useVisto<HTMLDivElement>(0.2), max = Math.max(...e.paga), ano = e.anos[k], partes = [e.indemnizacoes[k], e.capital[k], e.emprestimos[k]];
  const quem = d.destino.map((x) => ({ ...x, l: x.v[String(ano)], t: x.v[String(ano)].reduce((a, b) => a + b, 0) })).filter((x) => x.t > 0).sort((a, b) => (a.nome === "Outras empresas" ? 1 : b.nome === "Outras empresas" ? -1 : b.t - a.t)), mq = Math.max(...quem.map((x) => x.t));
  return (
    <section className="ees-seccao" aria-labelledby="ees-esforco">
      <TituloSeccao id="ees-esforco" fonte={fonte}>
        Dinheiro entre o Estado e as suas empresas
        <Info sobre="estes valores"><Ler>Em cada ano, a barra azul é o que o Estado recebeu em dividendos. A barra às cores é o que o Estado entregou às empresas, separado por tipo. Escolha um ano para ver, em baixo, quanto recebeu cada empresa.</Ler>As <b>indemnizações</b> pagam serviços públicos que a empresa é obrigada a prestar. O <b>capital</b> é dinheiro que o Estado põe na empresa como dono: aumentos de capital, cobertura de prejuízos e, na CP em 2023, o perdão de dívida antiga. Os <b>empréstimos</b> têm de ser devolvidos. Os dividendos incluem os do Banco de Portugal. Não inclui os pagamentos dos cuidados de saúde nem as taxas e contribuições que as empresas cobram.</Info>
      </TituloSeccao>
      <p className="ees-frase" aria-live="polite">Em {ano}, o Estado entregou às suas empresas <b>{eurosExtenso(e.paga[k] * 1e6)}</b> e recebeu <b data-t="d">{eurosExtenso(e.recebe[k] * 1e6)}</b> em dividendos. A diferença é de {eurosExtenso((e.paga[k] - e.recebe[k]) * 1e6)}.</p>
      <div ref={ref} data-visto={visto ? "" : undefined} className="ees-troca">
        <ul className="ees-chave"><li><i data-t="d" />Recebido em dividendos</li>{TIPOS.map(([t, n]) => <li key={t}><i data-t={t} />{n}</li>)}</ul>
        <div className="ees-balanco" role="group" aria-label="Escolher o ano">{e.anos.map((a, i) => <button key={a} type="button" aria-pressed={i === k} onClick={() => setK(i)}><b>{a}</b><span className="ees-l"><em>{euros(e.recebe[i] * 1e6)}</em><i data-t="d" style={{ "--w": e.recebe[i] / max, "--i": i } as React.CSSProperties} /></span><span className="ees-r">{([["c", e.capital[i]], ["e", e.emprestimos[i]], ["i", e.indemnizacoes[i]]] as const).map(([t, v]) => <i key={t} data-t={t} data-dica={`${TIPOS.find((x) => x[0] === t)![1]}, ${a}\n${euros(v * 1e6)}`} style={{ "--w": v / max, "--i": i } as React.CSSProperties} />)}<em>{euros(e.paga[i] * 1e6)}</em></span></button>)}</div>
        <h3 className="ees-sub">Quem recebeu em {ano}</h3>
        <ul className="ees-quem">{quem.map((x, i) => <li key={x.nome} style={{ "--i": i } as React.CSSProperties}><span>{x.ids.length === 1 && nomes[x.ids[0]] ? <Link href={`/empresas-do-estado/${x.ids[0]}`}>{x.nome}</Link> : x.nome}</span><div>{([["c", x.l[1]], ["e", x.l[2]], ["i", x.l[0]]] as const).filter(([, v]) => v > 0).map(([t, v]) => <i key={t} data-t={t} data-dica={`${x.nome}\n${TIPOS.find((z) => z[0] === t)![1]}: ${euros(v * 1e6)}`} style={{ "--w": v / mq } as React.CSSProperties} />)}<b>{euros(x.t * 1e6)}</b></div></li>)}</ul>
        <span className="sr-only">{TIPOS.map(([, n], i) => `${n}: ${euros(partes[i] * 1e6)}`).join("; ")}</span>
      </div>
    </section>
  );
}

const ORDENS = [["nome", "Nome"], ["rl", "Resultado"], ["vn", "Volume de negócios"], ["trab", "Trabalhadores"], ["cp", "Capital próprio"]] as const;
/** Todas as empresas, com pesquisa, setor e ordem. */
export function Lista({ anos, setores, empresas, fonte }: { anos: number[]; setores: [string, string][]; empresas: Bolha[]; fonte: string }) {
  const u = anos.length - 1, [q, setQ] = useState(""), [s, setS] = useState(""), [o, setO] = useState<(typeof ORDENS)[number][0]>("rl"), [todas, setTodas] = useState(false), nomeSetor = Object.fromEntries(setores), abs = empresas.map((e) => Math.abs(e.v.rl[u] ?? 0)).sort((a, b) => b - a), m = abs[0] > 3 * abs[1] ? abs[1] : abs[0], cortadas = empresas.filter((e) => Math.abs(e.v.rl[u] ?? 0) > m).map((e) => e.curto);
  const l = useMemo(() => empresas.filter((e) => (!s || e.setor === s) && (!q || chave(e.curto).includes(chave(q)))).sort((a, b) => (o === "nome" ? a.curto.localeCompare(b.curto, "pt") : (b.v[o][u] ?? -Infinity) - (a.v[o][u] ?? -Infinity))), [empresas, q, s, o, u]), vis = todas || q || s ? l : l.slice(0, 15), v = (x: number | null, t: "e" | "n") => (x === null ? "s. d." : t === "n" ? num(x) : euros(x));
  return (
    <section className="ees-seccao" aria-labelledby="ees-lista">
      <TituloSeccao id="ees-lista" fonte={fonte}>
        Lista de empresas, com os valores de {anos[u]}
        <Info sobre="esta lista"><Ler>Cada linha é uma empresa. A barra mostra o resultado de {anos[u]}: azul para a direita se foi lucro, vermelha para a esquerda se foi prejuízo. {cortadas.length > 0 && <>A barra de {cortadas.join(", ")} tem um corte, porque o valor é muito maior do que os outros. </>}Toque no nome para abrir a ficha.</Ler>Estão as empresas controladas pelo Estado, com exceção das que pertencem a outra empresa do Estado, que estão na ficha da empresa‑mãe. Não estão as empresas das regiões autónomas nem as das câmaras municipais. «s. d.» quer dizer que não há dados.</Info>
      </TituloSeccao>
      <div className="ees-filtros" data-sem-imagem=""><label className="ees-procura"><svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.5" cy="8.5" r="5.5" /><path d="m13 13 4.500 4.500" /></svg><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nome da empresa" aria-label="Procurar uma empresa" /></label><ListaPendente rotulo="Setor" valor={s} onMudar={setS} opcoes={[{ valor: "", rotulo: "Todos" }, ...setores.map(([id, n]) => ({ valor: id, rotulo: n }))]} /><ListaPendente rotulo="Ordenar" valor={o} onMudar={(x) => setO(x as typeof o)} opcoes={ORDENS.map(([id, n]) => ({ valor: id, rotulo: n }))} /></div>
      <p className="sr-only" aria-live="polite">{l.length} empresas</p>
      {l.length ? <ul className="ees-tabela"><li className="cab" aria-hidden="true"><span>Empresa</span><span>Trabalhadores</span><span>Volume de negócios</span><span>Capital próprio</span><span>Resultado</span></li>{vis.map((e) => { const r = e.v.rl[u], w = r === null ? 0 : Math.min(1, Math.abs(r) / m); return (
        <li key={e.id}><Link href={`/empresas-do-estado/${e.id}`}><b>{e.curto}</b><small>{nomeSetor[e.setor]}</small></Link><span data-r="Trabalhadores">{v(e.v.trab[u], "n")}</span><span data-r="Negócios">{v(e.v.vn[u], "e")}</span><span data-r="Capital próprio" data-n={(e.v.cp[u] ?? 0) < 0 || undefined}>{v(e.v.cp[u], "e")}</span><span className="ees-r2" data-n={(r ?? 0) < 0 || undefined}><i data-corta={r !== null && Math.abs(r) > m ? "" : undefined} style={{ "--w": w } as React.CSSProperties} /><em>{v(r, "e")}</em></span></li>); })}</ul> : <p className="ees-frase">Nenhuma empresa corresponde à pesquisa.</p>}
      {!todas && !q && !s && l.length > 15 && <button type="button" className="ees-mais" onClick={() => setTodas(true)} data-sem-imagem="">Ver as {l.length} empresas</button>}
    </section>
  );
}

/** A carteira do Tesouro: as participações grandes em retângulos com a área do valor, as pequenas em títulos de papel. */
export function Carteira({ c, data, fonte }: { c: DadosEmpresasEstado["carteira"]; data: string; fonte: string }) {
  const [caixa, L] = useLargura<HTMLDivElement>(1160), [ref, visto] = useVisto<HTMLDivElement>(0.1), itens = c.grupos.flatMap((g) => g.itens.map((i) => ({ ...i, grupo: g.nome, n: g.n }))), nacionais = itens.filter((i) => !i.n.startsWith("3") && !i.n.startsWith("4")), grandes = nacionais.filter((i) => i.valor >= 5e6).sort((a, b) => b.valor - a.valor), pequenas = nacionais.filter((i) => (i.pct ?? 100) < 5 && i.titulos).sort((a, b) => b.valor - a.valor), total = nacionais.reduce((s, i) => s + i.valor, 0), A = L < 560 ? 520 : L < 900 ? 440 : 400;
  const saude = grandes.filter((i) => i.grupo === "Saúde"), todos = [...grandes.filter((i) => i.grupo !== "Saúde").map((i) => ({ nome: curto(i.nome), valor: i.valor, pct: i.pct, nota: "" })), { nome: "Hospitais e unidades locais de saúde", valor: saude.reduce((s, i) => s + i.valor, 0), pct: 100, nota: `${saude.length} entidades` }].sort((a, b) => b.valor - a.valor), n = L < 560 ? 6 : L < 900 ? 8 : 11, resto = todos.slice(n), valorResto = total - todos.slice(0, n).reduce((s, i) => s + i.valor, 0), blocos = [...todos.slice(0, n), { nome: `Outras ${nacionais.length - saude.length - n + 1} participações`, valor: valorResto, pct: undefined, nota: resto.slice(0, 6).map((i) => `${i.nome}: ${euros(i.valor)}`).join("\n") }].sort((a, b) => b.valor - a.valor), quadro = quadrados(blocos, L, A);
  return (
    <section className="ees-seccao" aria-labelledby="ees-carteira">
      <TituloSeccao id="ees-carteira" fonte={fonte}>
        Participações do Estado a {data}
        <Info sobre="a carteira"><Ler>A área de cada retângulo é o valor da participação do Estado no capital da empresa. A cor mais escura é a das participações mais altas. Passe por um retângulo para ver o valor e a percentagem.</Ler>É o valor nominal: o que está escrito nas ações, que não é o preço por que se podiam vender. Só estão as participações que o Estado tem diretamente, através da Entidade do Tesouro e Finanças. As empresas da Parpública, como a Águas de Portugal, contam dentro da Parpública.</Info>
      </TituloSeccao>
      <p className="ees-frase">O Estado tem diretamente <b>{eurosExtenso(total)}</b> em participações de {nacionais.length} empresas e fundos em Portugal. Em {pequenas.length} delas tem menos de 5 % do capital.</p>
      <div ref={ref}><div ref={caixa} className="ees-arvore" data-visto={visto ? "" : undefined} style={{ height: A } as React.CSSProperties}>{quadro.map((q, i) => { const cabe = q.w > 74 && q.h > 34 + 17 * Math.ceil((q.b.nome.length * 7) / (q.w - 23)) && Math.max(...q.b.nome.split(" ").map((x) => x.length)) * 7.4 + 24 < q.w && euros(q.b.valor).length * 7.9 + 23 < q.w; return <div key={q.b.nome} data-dica={`${q.b.nome}\n${euros(q.b.valor)}${q.b.pct !== undefined ? `\n${pct(q.b.pct)} do capital` : ""}${q.b.nota ? `\n${q.b.nota}` : ""}`} data-tom={q.b.nome.startsWith("Outras ") ? 1 : q.b.valor >= 5e9 ? 5 : q.b.valor >= 1e9 ? 4 : q.b.valor >= 2e8 ? 3 : q.b.valor >= 5e7 ? 2 : 1} style={{ left: Math.round(q.x), top: Math.round(q.y), width: Math.round(q.x + q.w) - Math.round(q.x) - 3, height: Math.round(q.y + q.h) - Math.round(q.y) - 3, "--i": i } as React.CSSProperties}>{cabe && <><span style={{ WebkitLineClamp: Math.max(1, Math.floor((q.h - 34) / 17)) } as React.CSSProperties}>{q.b.nome}</span><b>{euros(q.b.valor)}</b></>}</div>; })}</div></div>
      <h3 className="ees-sub">Participações com menos de 5 % do capital</h3>
      <ul className="ees-titulos">{pequenas.map((i) => <li key={i.nome}><b>{num(i.titulos!, Number.isInteger(i.titulos) ? 0 : 2)}</b><small>{i.titulos === 1 ? "ação" : /fundo|fcr/i.test(i.nome) ? "unidades" : "ações"}</small><span>{curto(i.nome)}</span><em>{valorPequeno(i)}</em></li>)}</ul>
    </section>
  );
}
const valorPequeno = (i: ItemCarteira) => `${i.valor < 1000 ? `${num(i.valor)}\u00a0€` : euros(i.valor)} de valor nominal${(i.pct ?? 0) >= 0.05 ? `, ${pct(i.pct!)} do capital` : ""}`;
const curto = (t: string) => t.replace(/^(CP|TTSL|APDL|APL|APS|APSS|APA|EDM|EDIA|Metro|OPART|SPMS|AICEP|SIRESP|IHRU) - /, (m, s: string) => (["CP", "TTSL", "EDIA", "EDM", "AICEP", "SIRESP", "OPART"].includes(s) ? `${s} – ` : "")).replace(/,? S\.? ?A\.?R?\.?L?\.?$|,? SA(RL)?$|, E\.P\.E\.?$|, IP$|, SGPS$|, SGPS, S\.A$/g, "").replace(/ - (Sociedade|Soc\.|Participações|Organismo|Gestão|Serviços|Estaleiros|Energias) .*$/, "").replace("Infraestuturas", "Infraestruturas").replace("Admnistração", "Administração").replace(/^(CP|TTSL|EDIA|EDM|AICEP|SIRESP|OPART) – .*$/, (m, s: string) => ({ CP: "CP – Comboios de Portugal", TTSL: "Transtejo Soflusa", EDIA: "EDIA – Alqueva", EDM: "EDM – Desenvolvimento Mineiro" })[s] ?? s).trim();

/** Retângulos com a área pedida, o mais quadrados possível (algoritmo «squarified»). */
function quadrados<T extends { valor: number }>(l: T[], L: number, A: number): { b: T; x: number; y: number; w: number; h: number }[] {
  const total = l.reduce((s, i) => s + i.valor, 0), k = (L * A) / total, saida: { b: T; x: number; y: number; w: number; h: number }[] = [];
  let x = 0, y = 0, w = L, h = A, fila: T[] = [];
  const pior = (f: T[], lado: number) => { const s = f.reduce((a, i) => a + i.valor, 0) * k, mx = Math.max(...f.map((i) => i.valor)) * k, mn = Math.min(...f.map((i) => i.valor)) * k; return Math.max((lado * lado * mx) / (s * s), (s * s) / (lado * lado * mn)); };
  const pousar = () => { const s = fila.reduce((a, i) => a + i.valor, 0) * k; if (w >= h) { const c = s / h; let yy = y; for (const i of fila) { const hh = (i.valor * k) / c; saida.push({ b: i, x, y: yy, w: c, h: hh }); yy += hh; } x += c; w -= c; } else { const c = s / w; let xx = x; for (const i of fila) { const ww = (i.valor * k) / c; saida.push({ b: i, x: xx, y, w: ww, h: c }); xx += ww; } y += c; h -= c; } fila = []; };
  for (const i of l) { const lado = Math.min(w, h); if (fila.length && pior([...fila, i], lado) > pior(fila, lado)) pousar(); fila.push(i); }
  if (fila.length) pousar();
  return saida;
}
