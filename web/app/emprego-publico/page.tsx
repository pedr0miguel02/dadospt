import type { Metadata } from "next";

import "@/app/historias/historias.css";
import "./empregoPublico.css";

import { Filas } from "@/components/empregopublico/Filas";
import { Portas } from "@/components/empregopublico/Portas";
import { Praca } from "@/components/empregopublico/Praca";
import { Profissoes } from "@/components/empregopublico/Profissoes";
import { Info } from "@/components/Info";
import Link from "@/components/Ligacao";
import { Pagina } from "@/components/Pagina";
import { PartilharPagina } from "@/components/PartilharPagina";
import { CORPO_HOMEM, CORPO_MULHER } from "@/components/Pictogramas";
import { cartaoEmpregoPublico } from "@/lib/cartoes/pessoas";
import { dadosEmpregoPublico } from "@/lib/empregoPublico";
import { NOME_TRIMESTRE } from "@/lib/empregoPublicoTipos";

export const metadata: Metadata = {
  title: "Emprego público: trabalhadores, profissões e salários",
  description: "Número de trabalhadores da administração central, regional e local, por profissão e sexo, remuneração média, entradas e saídas em cada ano, desde 2011.",
  alternates: { canonical: "/emprego-publico" },
};

const MESES: Record<string, string> = { "01": "janeiro", "04": "abril", "07": "julho", "10": "outubro" };

export default function EmpregoPublico() {
  const d = dadosEmpregoPublico(), [aS, mS] = d.mesSalario.split("-"), ultimo = NOME_TRIMESTRE(d.trimestres.at(-1)!);
  const fonte = (que: React.ReactNode) => <>Fonte: DGAEP, <a href={d.excel}>Síntese Estatística do Emprego Público</a>, {que}</>;
  return (
    <Pagina>
      <div className="pagina-emprego-publico">
        <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true"><defs>
          <symbol id="ep-mulher" viewBox="0 0 24 48"><circle cx="12" cy="5.6" r="4.9" /><path d={CORPO_MULHER} /></symbol>
          <symbol id="ep-homem" viewBox="0 0 24 48"><circle cx="12" cy="5.6" r="4.9" /><path d={CORPO_HOMEM} /></symbol>
          <symbol id="ep-bengala" viewBox="0 0 28 48" overflow="visible"><circle cx="13.5" cy="7.2" r="4.9" /><path d={CORPO_HOMEM} transform="translate(-1 1)" /><path d="M20.5 27.5h3.2a2 2 0 0 1 2 2V47" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" /></symbol>
        </defs></svg>
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho"><Link href="/">Portugal</Link><span aria-hidden="true">/</span><Link href="/temas/emprego-e-rendimentos">Emprego e rendimentos</Link></nav>
          <PartilharPagina cartao={cartaoEmpregoPublico(d)} />
        </div>
        <Praca trimestres={d.trimestres} vistas={d.vistas} total={d.total} fonte={fonte(<>quadros 1.1, 1.5 e 1.6</>)}>
          <h1>Emprego público</h1>
          <p className="ep-intro">Trabalhadores da administração central, regional e local, por profissão, com salários, entradas e saídas.<Info sobre="quem conta">São os postos de trabalho das administrações públicas: a central, com os hospitais e as escolas, as regiões autónomas, as autarquias e a Segurança Social. Uma pessoa com dois empregos públicos é contada duas vezes. Não estão incluídos {d.empresas.toLocaleString("pt-PT", { useGrouping: "always" })} trabalhadores das empresas públicas não financiadas pelo Orçamento, como a Caixa Geral de Depósitos, e os da Assembleia da República e da Presidência, cujos dados a DGAEP não recolhe.</Info></p>
        </Praca>
        <Profissoes carreiras={d.carreiras} anos={d.anos} anosSalario={d.anosSalario} mediaBase={d.mediaBase.at(-1)!} mediaGanho={d.mediaGanho.at(-1)!} minimo={d.minimo} mes={`${MESES[mS]} de ${aS}`} fonte={fonte(<>quadros 1.5, 1.6 e 1.12. Pessoas no fim de {ultimo}; salários de {MESES[mS]} de {aS}</>)} />
        <Portas fluxos={d.fluxos} fonte={fonte(<>quadro 1.8. Cada figura é arredondada a 5 mil pessoas</>)} />
        <Filas areas={d.areas} fonte={fonte(<>quadro 1.1, dos fins de dezembro de 2011 e de {ultimo}. As áreas são as do Governo atual</>)} />
      </div>
    </Pagina>
  );
}
