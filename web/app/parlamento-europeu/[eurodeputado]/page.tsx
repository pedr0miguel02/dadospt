import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Regua, Retrato, Simbolo } from "@/components/europeu/pecas";
import { Info, Ler } from "@/components/Info";
import Link from "@/components/Ligacao";
import { Pagina } from "@/components/Pagina";
import { PartilharPagina } from "@/components/PartilharPagina";
import { Rolo } from "@/components/Rolo";
import { TituloSeccao } from "@/components/TituloSeccao";
import { cartaoEurodeputado } from "@/lib/cartoes/politica";
import { type CargoPE, dec, type Eurodeputado, NOME_GRUPO, num, partidoPE, pct, pct0, SENTIDO, slugMep, URL_ASSISTENTES, urlAta, urlDoc, urlMep, urlPergunta } from "@/lib/europeu";
import { dadosEuropeu, detalheMep, mepsComPagina } from "@/lib/europeuDados";
import { dataCurta, dataLonga } from "@/lib/periodos";
import { SLUG_GP } from "@/lib/votosParlamento";

import "@/app/historias/historias.css";
import "../../parlamento/parlamento.css";
import "../europeu.css";

export const dynamicParams = false;
export const generateStaticParams = () => mepsComPagina().map((x) => ({ eurodeputado: x.slug }));
const procurar = async (params: Promise<{ eurodeputado: string }>) => { const { eurodeputado } = await params; return mepsComPagina().find((x) => x.slug === eurodeputado)?.m ?? null; };

export async function generateMetadata({ params }: { params: Promise<{ eurodeputado: string }> }): Promise<Metadata> {
  const m = await procurar(params);
  if (!m) return {};
  return {
    title: `${m.nome}, eurodeputado${m.sexo === "F" ? "a" : ""} ${partidoPE(m.partido).do}`,
    description: `As presenças, os votos, as perguntas, as comissões e os relatórios de ${m.nome} no Parlamento Europeu, com os dados abertos do Parlamento.`,
    alternates: { canonical: `/parlamento-europeu/${slugMep(m.nome)}` },
  };
}

const TITULO: Record<CargoPE["tipo"], string> = { parlamento: "Parlamento", grupo: "Grupo político", comissao: "Comissões", subcomissao: "Subcomissões", especial: "Comissões especiais", delegacao: "Delegações" };
const papel = (c: CargoPE) => (c.papel === "membro" ? "" : c.papel.replace(/^./, (x) => x.toUpperCase()));
const MOSTRA = 8;

export default async function PaginaEurodeputado({ params }: { params: Promise<{ eurodeputado: string }> }) {
  const m = await procurar(params), d = dadosEuropeu();
  if (!m || !d) notFound();
  const x = detalheMep(d, m), md = d.resumo.medias, p = partidoPE(m.partido), g = NOME_GRUPO[m.grupo], a = m.sexo === "F" ? "a" : "", nome1 = m.nome.split(" ")[0];
  const idade = m.nascimento ? Math.floor((Date.parse(d.atualizado) - Date.parse(m.nascimento)) / 31557600000) : null, tipos = (Object.keys(TITULO) as CargoPE["tipo"][]).map((t) => ({ t, cs: m.cargos.filter((c) => c.tipo === t) })).filter((y) => y.cs.length), todos = mepsComPagina(), i = todos.findIndex((y) => y.m === m), antes = todos[(i + todos.length - 1) % todos.length], depois = todos[(i + 1) % todos.length];
  const media21 = (f: (o: Eurodeputado) => number) => Math.round(d.meps.reduce((s, o) => s + f(o), 0) / d.meps.length);
  return (
    <Pagina>
      <div className="pagina-europeu">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho"><Link href="/">Portugal</Link><span aria-hidden="true">/</span><Link href="/parlamento-europeu">Parlamento Europeu</Link></nav>
          <PartilharPagina cartao={cartaoEurodeputado(d, m)} />
        </div>
        <header className="eur-cabeca" data-fundo="marinho">
          <Retrato nome={m.nome} partido={m.partido} foto={m.foto} tamanho={132} simbolo={false} />
          <div>
            <h1>{m.nome}</h1>
            <p><Simbolo partido={m.partido} altura={24} /><span>{SLUG_GP[p.gp] ? <Link href={`/parlamento/${SLUG_GP[p.gp]}`}>{p.nome}</Link> : p.nome}, {g.no}.{idade ? ` ${idade} anos.` : ""} {m.mandatos > 1 ? `Está no ${m.mandatos}.º mandato europeu.` : "É o primeiro mandato europeu."}{m.ate ? ` Saiu a ${dataLonga(m.ate)}.` : ""}</span></p>
          </div>
        </header>

        <section className="eur-pessoa" aria-labelledby="eur-presenca">
          <TituloSeccao id="eur-presenca">Presença e votos<Info sobre="estes números"><Ler>Cada barra enche‑se até à percentagem deste eurodeputado e o traço é o valor do meio entre todos. Cada quadradinho é uma sessão: azul esteve presente, amarelo faltou com justificação, vazio não consta entre os presentes.</Ler>As presenças são as das atas das sessões plenárias; não dizem porque alguém faltou, e quem está em missão, doente ou de licença pode não aparecer. As votações são as nominais, em que fica registado o voto de cada um. O traço em cada régua é a média de todos os eurodeputados.</Info></TituloSeccao>
          <div className="eur-reguas">
            <Regua nome="Esteve nas sessões plenárias" valor={pct(m.sessoes[0], m.sessoes[1])} texto={pct0(m.sessoes[0], m.sessoes[1])} media={md.sessoes} dica={`${m.sessoes[0]} de ${m.sessoes[1]} sessões\nMédia do Parlamento: ${dec(md.sessoes)} %`} />
            <Regua nome="Votou nas votações nominais" valor={pct(...m.votos)} texto={pct0(...m.votos)} media={md.votos} dica={`${num(m.votos[0])} de ${num(m.votos[1])} votações\nMédia do Parlamento: ${dec(md.votos)} %`} />
            <Regua nome="Votou como a maioria do seu grupo" valor={pct(...m.leal)} texto={pct0(...m.leal)} dica={`${num(m.leal[0])} de ${num(m.leal[1])} votações`} />
          </div>
          <h3 className="eur-sub">As {m.sessoes[1]} sessões, uma a uma</h3>
          <div className="eur-muro" role="img" aria-label={`Presente em ${m.sessoes[0]} de ${m.sessoes[1]} sessões plenárias`}>{x.sessoes.map((s) => <i key={s.data} data-v={s.v} data-dica={`${dataLonga(s.data)}, ${s.local === "E" ? "Estrasburgo" : "Bruxelas"}\n${s.v === "1" ? "Presente" : s.v === "e" ? "Ausência justificada" : "Não consta entre os presentes"}`} />)}</div>
          <p className="eur-chave"><span><i data-v="1" />Presente</span>{m.sessoes[2] > 0 && <span><i data-v="e" />Ausência justificada</span>}<span><i data-v="0" />Não consta entre os presentes</span></p>
        </section>

        <section className="eur-feito" data-fundo="ceu" aria-labelledby="eur-trabalho">
          <TituloSeccao id="eur-trabalho">O que fez em plenário e fora dele<Info sobre="estas contas">Contam desde julho de 2024. As intervenções são as dos debates em plenário. As perguntas são as escritas, à Comissão Europeia ou ao Conselho, contadas para todos os que as assinam. São números de atividade: não dizem se foi útil nem substituem o trabalho em comissão, que os dados abertos não contam.</Info></TituloSeccao>
          <dl>
            <div><dt>{m.falas[0] === 1 ? "intervenção em debates" : "intervenções em debates"}</dt><dd><Rolo texto={num(m.falas[0])} sempre /></dd><dd className="eur-media">Média dos portugueses: {media21((o) => o.falas[0])}</dd></div>
            <div><dt>{m.perguntas[0] === 1 ? "pergunta escrita" : "perguntas escritas"}</dt><dd><Rolo texto={num(m.perguntas[0])} sempre /></dd><dd className="eur-media">Média de todo o Parlamento: {dec(md.perguntas, 0)}</dd></div>
            <div><dt>{m.relatorios === 1 ? "relatório como relator" : "relatórios como relator"}{a}</dt><dd><Rolo texto={num(m.relatorios)} sempre /></dd><dd className="eur-media">Média de todo o Parlamento: {dec(md.relatorios)}</dd></div>
          </dl>
        </section>

        {tipos.length > 0 && <section className="eur-cargos" aria-labelledby="eur-onde"><TituloSeccao id="eur-onde">Onde trabalha</TituloSeccao><div>{tipos.map(({ t, cs }) => <div key={t}><h3>{TITULO[t]}</h3><ul>{cs.map((c) => <li key={c.nome} data-suplente={c.papel === "suplente" || undefined}>{c.curto}{papel(c) && <small>{papel(c)}</small>}</li>)}</ul></div>)}</div></section>}

        <section className="eur-diferente" aria-labelledby="eur-contra">
          <TituloSeccao id="eur-contra">{x.diferente.length ? `Quando votou diferente do seu grupo` : `Votou sempre como o seu grupo nos textos inteiros`}<Info sobre="esta lista">Só as votações finais de um texto. A posição do grupo é a da maioria dos seus eurodeputados que votaram.</Info></TituloSeccao>
          {x.diferente.length > 0 && <><p className="eur-frase">Foi em <b>{x.diferente.length}</b> das votações finais.{x.diferente.length > MOSTRA ? ` Estas são as ${MOSTRA} mais recentes.` : ""}</p>
            <ul className="eur-desvios">{x.diferente.slice(0, MOSTRA).map((v, k) => <li key={k}><time dateTime={v.data}>{dataCurta(v.data)}</time><a href={(v.doc && urlDoc(v.doc)) || urlAta(v.data)}>{v.titulo}</a><span><b data-v={v.voto}>{SENTIDO[v.voto].nome}</b>{v.grupo && <small>O grupo: {SENTIDO[v.grupo].nome.toLowerCase()}</small>}</span></li>)}</ul></>}
        </section>

        {x.relatorios.length > 0 && <section className="eur-relatorios" aria-labelledby="eur-seus"><TituloSeccao id="eur-seus">Os seus relatórios</TituloSeccao><ul>{x.relatorios.map((r) => <li key={r.doc}><a href={urlDoc(r.doc) ?? undefined} className="eur-rel-titulo">{r.titulo}</a><small>{r.comissao}, {dataLonga(r.data)}</small></li>)}</ul></section>}

        {x.perguntas.length > 0 && <section className="eur-perguntas" aria-labelledby="eur-pergunta"><TituloSeccao id="eur-pergunta">O que perguntou<Info sobre="as perguntas">Perguntas escritas à Comissão Europeia, ao Conselho e a outras instituições. A resposta aparece no Parlamento Europeu, na página da pergunta.</Info></TituloSeccao>
          <p className="eur-frase"><b>{m.perguntas[1]}</b> das {num(m.perguntas[0])} perguntas que assinou já têm resposta.{x.perguntas.length > MOSTRA ? ` Estas são as ${MOSTRA} mais recentes.` : ""}</p>
          <ul className="eur-desvios">{x.perguntas.slice(0, MOSTRA).map((q) => <li key={q.id}><time dateTime={q.data}>{dataCurta(q.data)}</time><a href={urlPergunta(q.id)}>{q.titulo}</a><span><b data-r={q.respondida || undefined}>{q.respondida ? "Respondida" : "Por responder"}</b>{q.outros > 0 && <small>{q.outros === 1 ? "Com outro eurodeputado" : `Com outros ${q.outros} eurodeputados`}</small>}</span></li>)}</ul></section>}

        <nav className="eur-vizinhos" aria-label="Outros eurodeputados">{[antes, depois].map((y, k) => <Link key={y.slug} href={`/parlamento-europeu/${y.slug}`} data-lado={k ? "dir" : "esq"}><Retrato nome={y.m.nome} partido={y.m.partido} foto={y.m.foto} tamanho={48} /><span>{y.m.nome}</span></Link>)}</nav>
        <p className="parlamento-nota nota-fim">Fonte: Parlamento Europeu, <a href="https://data.europarl.europa.eu/pt/home">portal de dados abertos</a>, licença CC BY 4.0. {m.foto && <>Fotografia © União Europeia, fonte: Parlamento Europeu. </>}{nome1} tem também uma <a href={urlMep(m.id)}>página no sítio do Parlamento Europeu</a>, com os contactos e as declarações de interesses. Os nomes de quem trabalha com cada eurodeputado estão na <a href={URL_ASSISTENTES}>lista oficial de assistentes</a>.</p>
      </div>
    </Pagina>
  );
}
