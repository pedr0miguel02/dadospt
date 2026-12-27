import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Balanco, DeOndeVem, DoEstado, EvolucaoEmpresa, OutraEmpresa, Posicao } from "@/components/empresas-estado/Ficha";
import { IconeTema } from "@/components/IconeTema";
import { Info, Ler } from "@/components/Info";
import Link from "@/components/Ligacao";
import { Pagina } from "@/components/Pagina";
import { PartilharPagina } from "@/components/PartilharPagina";
import { TituloSeccao } from "@/components/TituloSeccao";
import { cartaoEmpresaEstado } from "@/lib/cartoes/novas";
import { type EmpresaEstado, num, pct } from "@/lib/empresasEstado";
import { contratosDe, dadosEmpresasEstado } from "@/lib/empresasEstadoDados";
import { euros, eurosExtenso } from "@/lib/euros";
import { dataLonga } from "@/lib/periodos";

import "../../parlamento/parlamento.css";
import "../empresasEstado.css";

export const dynamicParams = false;
export const generateStaticParams = () => (dadosEmpresasEstado()?.empresas ?? []).map((e) => ({ id: e.id }));
type Params = { params: Promise<{ id: string }> };
const daEmpresa = async (params: Params["params"]) => { const { id } = await params, d = dadosEmpresasEstado(), e = d?.empresas.find((x) => x.id === id); return d && e ? { d, e } : null; };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const x = await daEmpresa(params);
  if (!x) return {};
  const { d, e } = x, u = e.v.rl.findLastIndex((v) => v !== null), r = u < 0 ? null : e.v.rl[u]!;
  return { title: `${e.curto}: contas da empresa`, description: `${e.faz}${r === null ? "" : ` Em ${d.anos[u]} teve ${r < 0 ? "um prejuízo" : "um lucro"} de ${eurosExtenso(Math.abs(r))}.`} Resultado, volume de negócios, trabalhadores, dívidas e dinheiro recebido do Estado, desde ${d.anos[0]}.`.slice(0, 300), alternates: { canonical: `/empresas-do-estado/${e.id}` } };
}

/** «a CP», «o Metropolitano de Lisboa»: o artigo, para as frases. */
const artigo = (e: EmpresaEstado) => (/^(Metro|Porto|Teatro|Banco|Circuito|IPO|SIMAB|IGCP|Arco)/.test(e.curto) ? (e.curto.startsWith("Portos") || e.curto === "Museus e Monumentos de Portugal" ? "os" : "o") : /^(Museus)/.test(e.curto) ? "os" : /^(Parques)/.test(e.curto) ? "a" : "a");

export default async function FichaEmpresa({ params }: Params) {
  const x = await daEmpresa(params);
  if (!x) notFound();
  const { d, e } = x, art = artigo(e), plural = art === "os", nome = plural ? `a ${e.curto === "Museus e Monumentos de Portugal" ? "empresa Museus e Monumentos de Portugal" : `administração dos ${e.curto.replace(/^Portos/, "portos")}`}` : `${art} ${e.curto}`, u = d.anos.length - 1, setor = Object.fromEntries(d.setores)[e.setor], CFP = "Conselho das Finanças Públicas";
  const dest = d.destino.find((z) => z.ids.includes(e.id)), c = contratosDe(e.nif), k = e.v.rl.findLastIndex((v) => v !== null), trab = e.v.trab.findLastIndex((v) => v !== null), estado = e.carteira?.pct ?? e.pct;
  const lista = [...d.empresas].sort((a, b) => a.curto.localeCompare(b.curto, "pt")).map((z) => ({ id: z.id, curto: z.curto, setor: z.setor })), todas = d.empresas.map((z) => ({ id: z.id, curto: z.curto, setor: z.setor, v: { rl: z.v.rl[u], vn: z.v.vn[u], trab: z.v.trab[u], cp: z.v.cp[u] } }));
  return (
    <Pagina>
      <div className="pagina-ees">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho"><Link href="/">Portugal</Link><span aria-hidden="true">/</span><Link href="/empresas-do-estado">Empresas do Estado</Link></nav>
          <PartilharPagina cartao={cartaoEmpresaEstado(d, e, setor)} />
        </div>
        <header className="tema-cabeca eef-cabeca">
          <IconeTema tema="empresas-do-estado" tamanho={72} classe="tema-icone" />
          <h1>{e.curto}</h1>
          <p className="tema-resumo">{e.faz}</p>
          <OutraEmpresa id={e.id} lista={lista} setores={d.setores} />
        </header>
        <dl className="eef-dados">
          {k >= 0 && <div data-n={e.v.rl[k]! < 0 || undefined}><dt>{e.v.rl[k]! < 0 ? "Prejuízo" : "Lucro"} em {d.anos[k]}</dt><dd>{euros(Math.abs(e.v.rl[k]!))}</dd></div>}
          {trab >= 0 && <div><dt>Trabalhadores em {d.anos[trab]}</dt><dd>{num(e.v.trab[trab]!)}</dd></div>}
          {estado !== null && <div><dt>Participação do Estado<Info sobre="a participação">Percentagem do capital que pertence ao Estado ou a outras entidades públicas{e.acionista ? `. O dono direto é: ${e.acionista}` : ""}.</Info></dt><dd>{e.id === "banco-portugues-de-fomento" ? "100\u00a0%" : pct(estado)}</dd></div>}
          {e.carteira ? <div><dt>Capital social<Info sobre="o capital social">Capital da empresa a {dataLonga(d.carteira.data)}, na carteira de participações do Estado.</Info></dt><dd>{euros(e.carteira.capital)}</dd></div> : e.v.cap.some((v) => v) && <div><dt>Capital social em {d.anos[e.v.cap.findLastIndex((v) => v !== null)]}</dt><dd>{euros(e.v.cap[e.v.cap.findLastIndex((v) => v !== null)]!)}</dd></div>}
        </dl>
        <p className="eef-nome">{e.nome} Setor: {setor.toLowerCase().replace("estado", "Estado")}.{e.contas === "grupo" ? " As contas são as do grupo, com as empresas que lhe pertencem." : ""}{e.epr ? " Conta para o défice e para a dívida pública." : e.epr === false ? " Não conta para o défice nem para a dívida pública." : ""}</p>
        {e.notas.length > 0 && <p className="eef-aviso"><b>Valores em falta.</b> {e.notas.join(" ")} Por isso, esses valores não são apresentados.</p>}
        <DeOndeVem v={e.v} anos={d.anos} nome={nome} saude={e.setor === "saude"} fonte={CFP} />
        <EvolucaoEmpresa v={e.v} anos={d.anos} nome={nome} quebra={e.quebra} fonte={CFP} />
        <Balanco v={e.v} anos={d.anos} nome={nome} fonte={CFP} />
        <Posicao id={e.id} nome={nome} ano={d.anos[u]} todas={todas} setor={e.setor} fonte={CFP} />
        {dest && <DoEstado anos={d.esforco.anos} v={d.esforco.anos.map((a) => dest.v[String(a)])} nome={nome} varias={dest.ids.length > 1} fonte={`${CFP}, com dados do Ministério das Finanças`} />}
        {c && e.nif && <section className="ees-seccao" aria-labelledby="eef-contratos">
          <TituloSeccao id="eef-contratos" fonte="Portal BASE (IMPIC)">Contratos públicos da empresa<Info sobre="estes contratos"><Ler>Cada número é o valor somado dos contratos de um ano. Por baixo está quantos foram.</Ler>São os contratos que a empresa celebrou como compradora e que estão no Portal BASE, de {c.anos[0].ano} a {c.anos.at(-1)!.ano}. O valor não inclui o IVA.</Info></TituloSeccao>
          <p className="ees-frase">De {c.anos[0].ano} a {c.anos.at(-1)!.ano}, {nome} celebrou <b>{num(c.n)} contratos</b>, no valor de <b>{eurosExtenso(c.valor)}</b>.</p>
          <ul className="eef-contratos">{c.anos.map((a) => <li key={a.ano}><span>{a.ano}</span><b>{euros(a.valor)}</b><small>{num(a.n)} contratos</small></li>)}</ul>
          <p className="eef-ligacao"><Link href={`/contratos/lupa?nif=${e.nif}`}>Ver a análise dos contratos</Link></p>
        </section>}
        {e.grupo.length > 0 && <section className="ees-seccao" aria-labelledby="eef-grupo">
          <TituloSeccao id="eef-grupo" fonte={CFP}>Empresas que lhe pertencem<Info sobre="o grupo"><Ler>A barra cheia é a parte da empresa que pertence ao grupo: a barra completa é 100 %.</Ler>Empresas em que {nome} tem a maioria do capital, no fim de {d.anos[u]}, e a percentagem que tem de cada uma.</Info></TituloSeccao>
          <ul className="eef-grupo">{e.grupo.map((g) => <li key={g.nome}><span>{bonito(g.nome)}</span><b>{pct(g.pct)}</b><i style={{ "--w": g.pct / 100 } as React.CSSProperties} /></li>)}</ul>
        </section>}
        <p className="parlamento-nota nota-fim">Fontes: {d.relatorios.filter((r) => r.anos.some((a) => e.v.rl[d.anos.indexOf(a)] !== null)).map((r, i) => <span key={r.url}>{i ? ", " : "Conselho das Finanças Públicas, fichas individuais de "}<a href={r.url}>{r.anos[0]}‑{r.anos.at(-1)}</a></span>)}; Entidade do Tesouro e Finanças, <a href="https://dados.gov.pt/pt/datasets/carteira-de-participacoes-do-estado/">carteira de participações do Estado</a>{c ? "; IMPIC, Portal BASE" : ""}. Lidos a {dataLonga(d.atualizado.slice(0, 10))}.</p>
      </div>
    </Pagina>
  );
}

/** Os nomes em maiúsculas da lista da fonte, escritos com maiúsculas só nas iniciais. */
const bonito = (t: string) => { const [a, ...b] = t.split(/\s+[-–]\s+/), m = (s: string) => (s === s.toUpperCase() && s.length > 6 ? s.toLowerCase().replace(/(^|[\s-])(\p{L})(\p{L}*)/gu, (x, e: string, i: string, r: string) => (["de", "da", "do", "das", "dos", "e"].includes(i + r) ? x : `${e}${i.toUpperCase()}${r}`)).replace(/\b(Sa|Ace)\b/g, (x) => x.toUpperCase()) : s); return [m(a), ...b.map(m)].join(" – "); };
