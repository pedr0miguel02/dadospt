"use client";

/** A ficha de uma empresa: de onde vem o resultado, a evolução, o que tem e o que deve, e o lugar entre as outras. */
import { useState } from "react";

import { Cascata, type Degrau } from "@/components/graficos/Cascata";
import { Correr } from "@/components/graficos/Correr";
import { Info, Ler } from "@/components/Info";
import Link from "@/components/Ligacao";
import { ListaPendente } from "@/components/ListaPendente";
import { Seletor } from "@/components/Seletor";
import { TituloSeccao } from "@/components/TituloSeccao";
import { type CampoEmpresa, escala, num, pct } from "@/lib/empresasEstado";
import { euros, eurosExtenso } from "@/lib/euros";
import { useAnimadoLista } from "@/lib/useAnimado";
import { useLargura } from "@/lib/useLargura";
import { useVisto } from "@/lib/useVisto";

type V = Record<CampoEmpresa, (number | null)[]>;
const f = (v: number, c: CampoEmpresa) => (c === "trab" ? num(v) : euros(v));

/** Para onde vai o dinheiro de um ano: do volume de negócios ao resultado líquido, em cascata. */
export function DeOndeVem({ v, anos, nome, saude, fonte }: { v: V; anos: number[]; nome: string; saude: boolean; fonte: string }) {
  const com = anos.map((_, i) => i).filter((i) => (["vn", "pes", "fse", "cmv", "ebitda", "ebit", "rl"] as const).every((c) => v[c][i] !== null)), [p, setP] = useState(com.length - 1);
  if (!com.length) return null;
  const k = com[p], x = (c: CampoEmpresa) => v[c][k]!, outros = x("ebitda") - (x("vn") - x("pes") - x("fse") - x("cmv")), degraus: Degrau[] = [
    { nome: "Volume de negócios", valor: x("vn"), total: true }, { nome: "Pessoal", valor: -x("pes") }, { nome: "Serviços externos", valor: -x("fse") }, ...(x("cmv") ? [{ nome: "Mercadorias e materiais", valor: -x("cmv") }] : []),
    { nome: outros >= 0 ? "Subsídios e outros ganhos" : "Outros gastos, menos outros ganhos", valor: outros }, { nome: "Desgaste e perda de valor", valor: x("ebit") - x("ebitda") }, { nome: "Juros e impostos", valor: x("rl") - x("ebit") }, { nome: x("rl") < 0 ? "Prejuízo" : "Lucro", valor: x("rl"), total: true },
  ].filter((d) => d.total || Math.abs(d.valor) >= 500);
  return (
    <section className="ees-seccao" aria-labelledby="eef-conta">
      <TituloSeccao id="eef-conta" fonte={fonte}>
        Do volume de negócios ao resultado em {anos[k]}
        <Info sobre="esta conta"><Ler>Lê‑se de cima para baixo. A primeira barra é o que a empresa vendeu. As barras vermelhas são gastos, que tiram ao valor, e as verdes são ganhos, que somam. A última barra é o que sobrou (lucro) ou faltou (prejuízo).</Ler>O <b>desgaste e perda de valor</b> são as depreciações dos edifícios e equipamentos e outras perdas de valor registadas nas contas. Os <b>serviços externos</b> são, por exemplo, eletricidade, reparações e trabalhos feitos por outras empresas.{saude ? " Nas empresas da saúde, o volume de negócios é quase todo pago pelo Orçamento do Estado, pelos cuidados prestados aos utentes do SNS." : ""}</Info>
      </TituloSeccao>
      {com.length > 1 && <div className="ees-escolhas"><Correr anos={com.map((i) => anos[i])} k={p} setK={setP} ms={1600} /></div>}
      <p className="ees-frase" aria-live="polite">Em {anos[k]}, {nome} teve {x("rl") < 0 ? "um prejuízo" : "um lucro"} de <b data-n={x("rl") < 0 || undefined}>{eurosExtenso(Math.abs(x("rl")))}</b>{x("vn") > 0 && <>, com um volume de negócios de {eurosExtenso(x("vn"))}</>}. O pessoal custou {eurosExtenso(x("pes"))}{(v.trab[k] ?? 0) > 0 && x("pes") > 0 && <>, em média {eurosExtenso(x("pes") / v.trab[k]!)} por trabalhador</>}.</p>
      <Cascata degraus={degraus} formatar={euros} rotulo={`Do volume de negócios ao resultado de ${nome} em ${anos[k]}`} />
    </section>
  );
}

const SERIES: [CampoEmpresa, string, string][] = [["rl", "Resultado líquido", "Resultado"], ["vn", "Volume de negócios", "Negócios"], ["trab", "Trabalhadores", "Pessoal"], ["pes", "Gastos com pessoal", "Salários"], ["div", "Dividendos", "Dividendos"]];
/** Uma coluna por ano, com o valor escrito em cima. */
export function EvolucaoEmpresa({ v, anos, nome, quebra, fonte }: { v: V; anos: number[]; nome: string; quebra?: number; fonte: string }) {
  const ha = SERIES.filter(([c]) => v[c].some((x) => x)), [c, setC] = useState<CampoEmpresa>(ha[0][0]), s = v[c], [caixa, L] = useLargura<HTMLDivElement>(700), [ref, visto] = useVisto<HTMLDivElement>(0.2), A = 250, topo = 26, base = 30, val = s.map((x) => x ?? 0), hi = Math.max(0, ...val), lo = Math.min(0, ...val), amp = hi - lo || 1, H = A - topo - base - (lo < 0 ? 18 : 0), y = (n: number) => topo + ((hi - n) / amp) * H, an = useAnimadoLista(val), w = L / anos.length, larg = Math.min(86, w * 0.64), iq = quebra ? anos.indexOf(quebra) : -1, [de, ate] = [s.findIndex((x) => x !== null), s.findLastIndex((x) => x !== null)];
  return (
    <section className="ees-seccao" aria-labelledby="eef-evolucao">
      <TituloSeccao id="eef-evolucao" fonte={fonte}>
        Evolução desde {anos[de]}
        <Info sobre="este gráfico"><Ler>Cada coluna é um ano, com o valor escrito em cima ou em baixo. As colunas azuis são valores positivos e as vermelhas são negativos. Um ano sem coluna não tem dados na fonte.</Ler>{quebra ? `A linha tracejada marca ${quebra}, o ano em que a unidade local de saúde juntou o hospital e os centros de saúde: os valores antes e depois não são diretamente comparáveis. ` : ""}Quando a fonte corrigiu um valor num relatório mais recente, usa‑se o mais recente.</Info>
      </TituloSeccao>
      <div className="ees-escolhas"><Seletor legenda="Mostrar" valor={c} onMudar={(x) => setC(x as CampoEmpresa)} opcoes={ha.map(([id, n, curto]) => ({ valor: id, rotulo: n, curto }))} /></div>
      <div ref={ref}><div ref={caixa}><svg viewBox={`0 0 ${L} ${A}`} width={L} height={A} className="eef-colunas" data-visto={visto ? "" : undefined} data-p={L < 420 || undefined} role="img" aria-label={`${ha.find(([id]) => id === c)![1]} de ${nome}: ${anos.map((a, i) => `${a}: ${s[i] === null ? "sem dados" : f(s[i]!, c)}`).join("; ")}`}>
        {iq > 0 && s[iq] !== null && s[iq - 1] !== null && <line className="eef-quebra" x1={iq * w} x2={iq * w} y1={4} y2={A - base} />}
        {anos.map((a, i) => { const n = an[i] ?? 0, neg = (s[i] ?? 0) < 0; return <g key={a} style={{ "--i": i } as React.CSSProperties} data-dica={s[i] === null ? undefined : `${a}\n${f(s[i]!, c)}`}>{s[i] !== null ? <><rect data-n={neg || undefined} x={(i + 0.5) * w - larg / 2} width={larg} y={Math.min(y(0), y(n))} height={Math.max(2, Math.abs(y(n) - y(0)))} rx={6} /><text className="v" x={Math.max(f(s[i]!, c).length * 3.5, Math.min(L - f(s[i]!, c).length * 3.5, (i + 0.5) * w))} y={neg ? y(n) + 17 : y(n) - 8} textAnchor="middle">{f(s[i]!, c)}</text></> : <text className="v" x={(i + 0.5) * w} y={y(0) - 8} textAnchor="middle" data-sem="">sem dados</text>}<text x={(i + 0.5) * w} y={A - 6} textAnchor="middle">{a}</text></g>; })}
        <line className="eef-zero" x1={0} x2={L} y1={y(0)} y2={y(0)} />
      </svg></div></div>
      {de !== ate && s[de]! !== 0 && c !== "rl" && <p className="ees-frase eef-depois">De {anos[de]} a {anos[ate]}, {{ vn: "o volume de negócios", trab: "o número de trabalhadores", pes: "a despesa com pessoal", div: "o valor dos dividendos" }[c as "vn"]} {s[ate]! >= s[de]! ? "aumentou" : "diminuiu"} {pct(Math.abs(s[ate]! / s[de]! - 1) * 100, 0)}.</p>}
    </section>
  );
}

/** Duas barras à mesma escala: em cima, o que a empresa tem; em baixo, o que deve e o que é seu. Com capital próprio negativo, a dívida passa além do que tem. */
export function Balanco({ v, anos, nome, fonte }: { v: V; anos: number[]; nome: string; fonte: string }) {
  const com = anos.map((_, i) => i).filter((i) => (["ativo", "cp", "pas"] as const).every((c) => v[c][i] !== null)), [p, setP] = useState(com.length - 1), [ref, visto] = useVisto<HTMLDivElement>(0.2), k = com[p] ?? 0;
  if (!com.length) return null;
  const max = Math.max(...com.map((i) => Math.max(v.ativo[i]!, v.pas[i]!))), a = v.ativo[k]!, c = v.cp[k]!, d = v.pas[k]!, neg = c < 0, w = (x: number) => ({ "--w": Math.max(0, x) / max }) as React.CSSProperties;
  return (
    <section className="ees-seccao" aria-labelledby="eef-balanco">
      <TituloSeccao id="eef-balanco" fonte={fonte}>
        O que tem e o que deve em {anos[k]}
        <Info sobre="o balanço"><Ler>A barra de cima é tudo o que a empresa tem: edifícios, equipamentos, dinheiro e o que lhe devem. A barra de baixo mostra de quem é esse valor: a parte vermelha são dívidas e a parte azul é o capital próprio. Quando a dívida é maior do que o que a empresa tem, a barra vermelha passa além da de cima e a diferença, a tracejado, é o que falta.</Ler>As dívidas (o passivo) incluem empréstimos, contas por pagar a fornecedores e, em muitas empresas públicas, subsídios recebidos para obras, que ficam registados como passivo.</Info>
      </TituloSeccao>
      {com.length > 1 && <div className="ees-escolhas"><Correr anos={com.map((i) => anos[i])} k={p} setK={setP} ms={1600} /></div>}
      <p className="ees-frase" aria-live="polite">Em {anos[k]}, {nome} tinha <b>{eurosExtenso(a)}</b> e devia <b data-n="">{eurosExtenso(d)}</b>. {neg ? <>Faltavam {eurosExtenso(-c)} para pagar tudo: o capital próprio era negativo.</> : <>O capital próprio era de {eurosExtenso(c)}, {pct((c / a) * 100, 0)} do que tinha.</>}</p>
      <div className="eef-balanco" ref={ref} data-visto={visto ? "" : undefined}>
        <div><span>O que tem (ativo)<b>{euros(a)}</b></span><div className="eef-barra"><i data-c="ativo" style={w(a)} data-dica={`O que tem\n${euros(a)}`} />{neg && <i data-c="falta" style={w(-c)} data-dica={`O que falta\n${euros(-c)}`} />}</div></div>
        <div><span className="eef-dois"><span><u data-c="pas" />O que deve (passivo)<b>{euros(d)}</b></span><span><u data-c="cp" data-n={neg || undefined} />Capital próprio<b data-n={neg || undefined}>{euros(c)}</b></span></span><div className="eef-barra"><i data-c="pas" style={w(d)} data-dica={`O que deve\n${euros(d)}`} />{!neg && <i data-c="cp" style={w(c)} data-dica={`Capital próprio\n${euros(c)}`} />}</div></div>
      </div>
    </section>
  );
}

export interface Outra { id: string; curto: string; setor: string; v: Record<"rl" | "vn" | "trab" | "cp", number | null> }
const POSICAO: [keyof Outra["v"], string, number][] = [["rl", "Resultado líquido", 1e6], ["vn", "Volume de negócios", 1e6], ["trab", "Trabalhadores", 20], ["cp", "Capital próprio", 1e7]];
/** O lugar da empresa entre as outras: uma régua por medida, com um traço por empresa. */
export function Posicao({ id, nome, ano, todas, setor, fonte }: { id: string; nome: string; ano: number; todas: Outra[]; setor: string; fonte: string }) {
  const [so, setSo] = useState("todas"), l = so === "todas" ? todas : todas.filter((e) => e.setor === setor), [ref, visto] = useVisto<HTMLDivElement>(0.2), eu = todas.find((e) => e.id === id)!;
  const linhas = POSICAO.filter(([c]) => eu.v[c] !== null).map(([c, n, b]) => { const s = l.filter((e) => e.v[c] !== null).sort((x, y) => y.v[c]! - x.v[c]!), xs = s.map((e) => escala(e.v[c]!, b)), lo = Math.min(...xs), hi = Math.max(...xs), x = (v: number) => (hi === lo ? 50 : ((escala(v, b) - lo) / (hi - lo)) * 100); return { c, n, s, x, lugar: s.findIndex((e) => e.id === id) + 1, zero: lo < 0 && hi > 0 ? ((0 - lo) / (hi - lo)) * 100 : null }; });
  if (!linhas.length) return null;
  return (
    <section className="ees-seccao" aria-labelledby="eef-lugar">
      <TituloSeccao id="eef-lugar" fonte={fonte}>
        Comparação com as outras empresas do Estado
        <Info sobre="esta comparação"><Ler>Em cada linha há um traço por empresa, do valor mais baixo, à esquerda, para o mais alto, à direita. O traço grande é {nome}. O número da direita é o lugar na ordem, do valor mais alto para o mais baixo. Passe pelos traços para ver as outras empresas.</Ler>As distâncias estão comprimidas nos valores altos, para se distinguirem as empresas pequenas. A linha fina vertical é o zero. São os valores de {ano}.</Info>
      </TituloSeccao>
      <div className="ees-escolhas"><Seletor legenda="Comparar com" valor={so} onMudar={setSo} opcoes={[{ valor: "todas", rotulo: "Todas" }, { valor: "setor", rotulo: "Mesmo setor" }]} /></div>
      <div className="eef-reguas" ref={ref} data-visto={visto ? "" : undefined}>{linhas.map((r) => <div key={r.c}><span>{r.n}<b>{f(eu.v[r.c]!, r.c)}</b></span><div className="eef-regua">{r.zero !== null && <u style={{ left: `${r.zero.toFixed(2)}%` }} />}{r.s.map((e, i) => <i key={e.id} data-eu={e.id === id || undefined} data-dica={`${e.curto}\n${f(e.v[r.c]!, r.c)}`} style={{ left: `${r.x(e.v[r.c]!).toFixed(2)}%`, "--i": i } as React.CSSProperties} />)}</div><em>{num(r.lugar)}.º <small>de {num(r.s.length)}</small></em></div>)}</div>
    </section>
  );
}

/** O que o Estado entregou à empresa em cada ano, por tipo. */
export function DoEstado({ anos, v, nome, varias, fonte }: { anos: number[]; v: [number, number, number][]; nome: string; varias: boolean; fonte: string }) {
  const [ref, visto] = useVisto<HTMLUListElement>(0.2), t = v.map((x) => x.reduce((a, b) => a + b, 0)), m = Math.max(...t), soma = t.reduce((a, b) => a + b, 0), tipos = ([["c", "Capital", 1], ["e", "Empréstimos", 2], ["i", "Indemnizações e compensações", 0]] as const).filter(([, , i]) => v.some((x) => x[i] > 0));
  return (
    <section className="ees-seccao" aria-labelledby="eef-estado">
      <TituloSeccao id="eef-estado" fonte={fonte}>
        Dinheiro recebido do Estado
        <Info sobre="estes valores"><Ler>Cada linha é um ano. O comprimento da barra é o que o Estado entregou à empresa, separado por tipo.</Ler>O capital é dinheiro que o Estado põe na empresa como dono. As indemnizações pagam serviços públicos que a empresa é obrigada a prestar. Os empréstimos têm de ser devolvidos. Não inclui taxas que a empresa cobra aos consumidores nem pagamentos por serviços vendidos ao Estado.{varias ? " A fonte só tem o valor conjunto da OPART e dos dois teatros nacionais." : ""}</Info>
      </TituloSeccao>
      <p className="ees-frase">De {anos[0]} a {anos.at(-1)}, {varias ? "a OPART e os teatros nacionais D. Maria II e São João receberam, em conjunto," : `${nome} recebeu do Estado`} <b>{eurosExtenso(soma * 1e6)}</b>.</p>
      <ul className="ees-chave">{tipos.map(([c, n]) => <li key={c}><i data-t={c} />{n}</li>)}</ul>
      <ul className="ees-quem eef-ano" ref={ref} data-visto={visto ? "" : undefined}>{anos.map((a, i) => <li key={a} style={{ "--i": i } as React.CSSProperties}><span>{a}</span><div>{tipos.filter(([, , j]) => v[i][j] > 0).map(([c, n, j]) => <i key={c} data-t={c} data-dica={`${n}, ${a}\n${euros(v[i][j] * 1e6)}`} style={{ "--w": v[i][j] / m } as React.CSSProperties} />)}<b>{t[i] ? euros(t[i] * 1e6) : "0 €"}</b></div></li>)}</ul>
    </section>
  );
}

/** Saltar para outra empresa. */
export function OutraEmpresa({ id, lista, setores }: { id: string; lista: { id: string; curto: string; setor: string }[]; setores: [string, string][] }) {
  const nome = Object.fromEntries(setores);
  return <div className="eef-outra" data-sem-imagem=""><ListaPendente rotulo="Ver outra empresa" procurar valor={id} onMudar={(x) => { if (x !== id) document.getElementById(`ir-${x}`)?.click(); }} opcoes={setores.flatMap(([s]) => lista.filter((e) => e.setor === s).map((e) => ({ valor: e.id, rotulo: e.curto, grupo: nome[s] })))} /><nav hidden aria-hidden="true">{lista.map((e) => <Link key={e.id} id={`ir-${e.id}`} href={`/empresas-do-estado/${e.id}`} tabIndex={-1} prefetch={false}>{e.curto}</Link>)}</nav></div>;
}
