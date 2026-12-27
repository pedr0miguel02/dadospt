import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Analise } from "@/components/Analise";
import { IconeTema } from "@/components/IconeTema";
import { Info, Ler } from "@/components/Info";
import Link from "@/components/Ligacao";
import { ComunicacaoSocial, type Inicial } from "@/components/media/ComunicacaoSocial";
import { Contas, type EmpresaContas } from "@/components/media/Contas";
import type { Contagem } from "@/components/media/Concelhos";
import { Pagina } from "@/components/Pagina";
import { NavLocal } from "@/components/NavLocal";
import { PartilharPagina } from "@/components/PartilharPagina";
import { TituloSeccao } from "@/components/TituloSeccao";
import { cartaoMedia } from "@/lib/cartoes/media";
import { canalPrincipal, semEmissao } from "@/lib/comunicacaoSocial";
import { analiseMedia, anoDasContas, dadosMedia, grupos } from "@/lib/comunicacaoSocialDados";
import { dataLonga } from "@/lib/periodos";
import { concelhos } from "@/lib/territorio";

import "../parlamento/parlamento.css";
import "./comunicacao-social.css";

export const metadata: Metadata = {
  title: "Jornais, rádios e televisões: proprietários e contas",
  description: "Quem detém os canais de televisão, as rádios, os jornais e as publicações na internet em Portugal, com as rádios de cada frequência, os registos de cada concelho e as contas anuais das empresas, segundo a ERC.",
  alternates: { canonical: "/comunicacao-social" },
};

const AMBITOS = ["Nacional", "Regional", "Internacional"];
const INDICE = [["canais-de-televisao", "Televisão"], ["radios-na-banda-fm", "Rádio"], ["publicacoes-nacionais", "Jornais e revistas"], ["comunicacao-social-por-concelho", "Por concelho"], ["grupos-de-comunicacao-social", "Grupos"], ["cso-contas", "Contas"], ["cso-frases", "Resultados"]].map(([id, rotulo]) => ({ id, rotulo }));

export default async function PaginaComunicacaoSocial() {
  const d = dadosMedia();
  if (!d) notFound();
  const todos = await concelhos(), nomes = todos.map((c) => [c.codigo, c.nome] as [string, string]), E = d.empresas;
  const contagem: Contagem = {};
  for (const o of d.orgaos) if (o.c && o.t !== 2) { const x = (contagem[o.c] ??= [0, 0, 0, 0]); x[o.t === 0 ? 0 : o.t === 1 ? 1 : 2]++; if (o.t === 1 || (o.t === 0 && o.k === "Informação Geral")) x[3]++; }
  const g = grupos(d), primeiros = g.slice(0, 14).map((x) => ({ ...x, n: E[x.g].n }));
  // As empresas de que a página precisa antes de os registos chegarem: as dos canais, com quem as detém, e as das publicações
  const canais = d.orgaos.filter(canalPrincipal), redes = d.orgaos.filter((o) => o.t === 1 && o.a !== "Local").sort((a, b) => AMBITOS.indexOf(a.a ?? "") - AMBITOS.indexOf(b.a ?? "") || a.n.localeCompare(b.n, "pt")), imprensa = d.orgaos.filter((o) => o.t === 0 && o.a === "Nacional" && o.k === "Informação Geral");
  const levar = new Set<number>(), juntar = (i: number) => { if (levar.has(i)) return; levar.add(i); E[i].d?.forEach(([k]) => { if (k >= 0) juntar(k); }); }; canais.forEach((o) => juntar(o.o));
  const inicial: Inicial = { canais, parados: d.orgaos.filter(semEmissao).length, redes, imprensa, empresas: Object.fromEntries([...levar].map((i) => { const { n, d: q, c, g: t, m, p } = E[i]; return [i, { n, d: q, c, g: t, m, p }]; })) };
  const comMedia = new Set(d.orgaos.map((o) => o.o)), contas: EmpresaContas[] = E.flatMap((e, i) => (e.m && comMedia.has(i) && e.c ? [{ n: e.n, c: Object.fromEntries(Object.entries(e.c).flatMap(([a, c]) => (c[0] === "c" ? [] : [[a, [c[0], c[1]] as [number, number]]]))) }] : [])).sort((a, b) => Math.max(...Object.values(b.c).map((x) => x[0])) - Math.max(...Object.values(a.c).map((x) => x[0]))).slice(0, 40);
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
          <p className="tema-resumo">Canais de televisão, rádios, jornais e publicações na internet com registo ativo em Portugal, quem os detém e as contas de cada empresa. <Info sobre="os registos">A Entidade Reguladora para a Comunicação Social (ERC) mantém o registo de todos os órgãos de comunicação social. A Lei n.º 78/2015 obriga‑os a declarar quem detém o capital e a entregar as contas de cada ano, que a ERC publica no seu portal.</Info></p>
        </header>
        <NavLocal seccoes={INDICE} />
        <ComunicacaoSocial nomes={nomes} contagem={contagem} grupos={primeiros} inicial={inicial} ano={ate} total={d.orgaos.length} canais={d.orgaos.filter((o) => o.t === 2).length} />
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
