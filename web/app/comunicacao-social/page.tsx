import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Analise } from "@/components/Analise";
import { IconeTema } from "@/components/IconeTema";
import { Info, Ler } from "@/components/Info";
import Link from "@/components/Ligacao";
import { ComunicacaoSocial, type Inicial } from "@/components/media/ComunicacaoSocial";
import { Contas, type EmpresaContas } from "@/components/media/Contas";
import type { Contagem } from "@/components/media/Quiosque";
import { Pagina } from "@/components/Pagina";
import { PartilharPagina } from "@/components/PartilharPagina";
import { TituloSeccao } from "@/components/TituloSeccao";
import { cartaoMedia } from "@/lib/cartoes/media";
import { analiseMedia, anoDasContas, dadosMedia, grupos } from "@/lib/comunicacaoSocialDados";
import { dataLonga } from "@/lib/periodos";
import { concelhos } from "@/lib/territorio";

import "../parlamento/parlamento.css";
import "./comunicacao-social.css";

export const metadata: Metadata = {
  title: "Jornais, rádios e televisões: proprietários e contas",
  description: "Jornais, rádios, canais de televisão e publicações online com registo ativo em cada concelho, quem detém cada empresa e as contas anuais, segundo a ERC.",
  alternates: { canonical: "/comunicacao-social" },
};

const DIAS = ["Diária", "Diária (dias úteis)", "Bissemanal", "Semanal", "Quinzenal", "Mensal"];

export default async function PaginaComunicacaoSocial() {
  const d = dadosMedia();
  if (!d) notFound();
  const todos = await concelhos(), nomes = todos.map((c) => [c.codigo, c.nome] as [string, string]), E = d.empresas;
  const contagem: Contagem = {};
  for (const o of d.orgaos) if (o.c && o.t !== 2) { const x = (contagem[o.c] ??= [0, 0, 0, 0]); x[o.t === 0 ? 0 : o.t === 1 ? 1 : 2]++; if (o.t === 1 || (o.t === 0 && o.k === "Informação Geral")) x[3]++; }
  const g = grupos(d), primeiros = g.slice(0, 14).map((x) => ({ ...x, n: E[x.g].n }));
  // A cadeia com que a página abre: a do grupo com mais registos
  const conta = new Map<number, number>(); for (const o of d.orgaos) if (o.o >= 0 && (E[o.o].g ?? o.o) === g[0].g) conta.set(o.o, (conta.get(o.o) ?? 0) + 1);
  const sel = [...conta].sort((a, b) => b[1] - a[1])[0][0], levar = new Set<number>(), juntar = (i: number) => { if (levar.has(i)) return; levar.add(i); E[i].d?.forEach(([k]) => { if (k >= 0) juntar(k); }); }; juntar(sel);
  const nacionais = [...d.orgaos.filter((o) => o.t === 0 && o.a === "Nacional" && o.k === "Informação Geral" && o.s?.includes("Papel") && DIAS.includes(o.r ?? "")), ...d.orgaos.filter((o) => o.t === 1 && o.a === "Nacional"), ...d.orgaos.filter((o) => o.t === 2 && /livre$/.test(o.r ?? ""))];
  for (const o of nacionais) if (o.o >= 0) levar.add(o.o);
  const inicial: Inicial = { orgaos: d.orgaos.filter((o) => o.o === sel), empresas: Object.fromEntries([...levar].map((i) => { const { n, d: q, c, g: t, m, p } = E[i]; return [i, { n, d: q, c, g: t, m, p }]; })), nacionais, sel };
  const comMedia = new Set(d.orgaos.map((o) => o.o)), contas: EmpresaContas[] = E.flatMap((e, i) => (e.n && e.m && comMedia.has(i) && e.c ? [{ n: e.n, c: Object.fromEntries(Object.entries(e.c).flatMap(([a, c]) => (c[0] === "c" ? [] : [[a, [c[0], c[1]] as [number, number]]]))) }] : [])).sort((a, b) => Math.max(...Object.values(b.c).map((x) => x[0])) - Math.max(...Object.values(a.c).map((x) => x[0]))).slice(0, 40);
  const ate = anoDasContas(d), anos = [...new Set(contas.flatMap((e) => Object.keys(e.c)))].sort().filter((a) => a <= ate && contas.filter((e) => e.c[a]).length >= 15);
  return (
    <Pagina>
      <div className="pagina-med">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho"><Link href="/">Portugal</Link><span aria-hidden="true">/</span><Link href="/eleicoes">Política</Link></nav>
          <PartilharPagina cartao={cartaoMedia(d, Object.fromEntries(nomes))} />
        </div>
        <header className="tema-cabeca">
          <IconeTema tema="comunicacao-social" tamanho={72} classe="tema-icone" />
          <h1>Jornais, rádios e televisões</h1>
          <p className="tema-resumo">Órgãos de comunicação social com registo ativo em cada concelho, as entidades que os detêm e as contas que apresentam. <Info sobre="os registos">A Entidade Reguladora para a Comunicação Social (ERC) mantém o registo de todos os órgãos de comunicação social. A Lei n.º 78/2015 obriga‑os a declarar quem detém o capital e a entregar as contas de cada ano, que a ERC publica no seu portal.</Info></p>
        </header>
        <ComunicacaoSocial nomes={nomes} contagem={contagem} grupos={primeiros} inicial={inicial} />
        <section className="cso-seccao" aria-labelledby="cso-contas">
          <TituloSeccao id="cso-contas" fonte="ERC, contas declaradas pelas entidades">
            Contas das maiores empresas
            <Info sobre="as contas"><Ler>As 15 entidades com mais rendimentos em cada ano. A barra azul são os rendimentos. À direita, a barra verde é um lucro e a vermelha um prejuízo.</Ler>São entidades com órgãos registados e que têm a comunicação social como atividade principal. Os valores são os que cada entidade entregou à ERC, da empresa e não do grupo. Os rendimentos incluem todas as receitas: publicidade, assinaturas, vendas, contribuição para o audiovisual e outras. As barras do resultado têm uma escala própria, comprimida, para se verem os valores pequenos.</Info>
          </TituloSeccao>
          <Contas l={contas} anos={anos} />
        </section>
        <section className="cso-seccao" aria-labelledby="cso-frases"><TituloSeccao id="cso-frases" fonte="ERC">Principais resultados</TituloSeccao><Analise itens={analiseMedia(d, Object.fromEntries(nomes))} /></section>
        <p className="parlamento-nota nota-fim">
          Fonte: <a href={d.listas}>ERC, listas de registos ativos</a> a {dataLonga(d.ate)} e <a href={d.portal}>ERC, participações e contas declaradas</a>, consultado até {dataLonga(d.atualizado.slice(0, 10))}. As contas são as declaradas por cada entidade. Ver também <Link href="/publicidade-do-estado">Publicidade do Estado</Link>, <Link href="/partidos-na-televisao">Partidos nos noticiários</Link> e <Link href="/sondagens">Sondagens</Link>.
        </p>
      </div>
    </Pagina>
  );
}
