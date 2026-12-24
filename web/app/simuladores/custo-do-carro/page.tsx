import { deLugar } from "@/lib/lugares";
import type { Metadata } from "next";

import Link from "@/components/Ligacao";
import { IconeTema } from "@/components/IconeTema";
import { Pagina } from "@/components/Pagina";
import { SimuladorCustoCarro, type ConcelhoCusto, type Energia, type PrecoMedio } from "@/components/simuladores/CustoCarro";
import { OutrosSimuladores } from "@/components/simuladores/Outros";
import { SetaMetodo } from "@/components/simuladores/SetaMetodo";
import { dadosCombustiveis } from "@/lib/combustiveis";
import { lerSerie } from "@/lib/dados";
import { ANO_TAXAS } from "@/lib/iucCalc";
import { dataLonga } from "@/lib/periodos";
import { concelhos as listaConcelhos, DISTRITOS } from "@/lib/territorio";

import { PartilharPagina } from "@/components/PartilharPagina";
import { ComPartilha } from "@/components/simuladores/PartilharResultado";
export const metadata: Metadata = {
  title: "Quanto custa ter carro: simulador do custo por ano e por quilómetro",
  description: "Some o combustível, o IUC, a prestação do crédito, o seguro e a manutenção e veja quanto custa ter carro por ano, por mês e por quilómetro, com os preços dos combustíveis de hoje.",
  alternates: { canonical: "/simuladores/custo-do-carro" },
};

function medio(id: string): PrecoMedio | undefined {
  const f = lerSerie(id);
  const obs = f?.observacoes.filter((o) => o.valor !== null);
  const ult = obs?.at(-1);
  if (!f || !ult || ult.valor === null) return undefined;
  return { valor: ult.valor, periodo: dataLonga(ult.periodo), fonte: f.fonte.entidade, url: f.fonte.url ?? "" };
}

export default async function PaginaCustoCarro() {
  const cartao = { titulo: "Quanto custa ter carro em Portugal", endereco: "lusometro.pt/simuladores/custo-do-carro", ficheiro: "simulador-custo-do-carro" };
  const medios: Partial<Record<Energia, PrecoMedio>> = {};
  const g = medio("pt.energia.gasolina"), d = medio("pt.energia.gasoleo");
  if (g) medios.gasolina95 = g;
  if (d) medios.gasoleo = d;
  const comb = dadosCombustiveis();
  const usados = new Set(comb?.postos.map((p) => p.c) ?? []);
  const concelhos: ConcelhoCusto[] = (await listaConcelhos()).filter((c) => usados.has(c.codigo)).map((c) => ({
    codigo: c.codigo, nome: c.nome, distrito: `Distrito ${deLugar(DISTRITOS.find((x) => x.codigo === c.distrito)?.nome ?? "")}`,
  }));
  return (
    <Pagina>
      <div className="pagina-sim">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho">
            <Link href="/">Portugal</Link>
            <span aria-hidden="true">/</span>
            <Link href="/simuladores" className="caminho-tema"><IconeTema tema="simuladores" tamanho={16} />Simuladores</Link>
          </nav>
          <PartilharPagina simulador={cartao} />
        </div>
        <header className="tema-cabeca">
          <IconeTema tema="custo-carro" tamanho={72} classe="tema-icone" />
          <h1>Quanto custa ter carro</h1>
          <p className="tema-resumo">
            O combustível ao preço de hoje, o IUC, a prestação do crédito e as outras despesas, somados: quanto custa um carro por ano, por
            mês e por quilómetro.
          </p>
        </header>

        <ComPartilha simulador={cartao}><SimuladorCustoCarro medios={medios} concelhos={concelhos} /></ComPartilha>

        <details className="sim-secao sim-metodo">
          <summary><h2 id="sim-metodo">Como se calcula</h2><SetaMetodo /></summary>
          <div className="sim-notas-texto">
            <ul>
              <li>Combustível por ano = quilómetros × consumo ÷ 100 × preço por litro (ou por kWh, num elétrico).</li>
              <li>
                O preço médio do país é o da {g?.fonte ?? "Comissão Europeia"} (Weekly Oil Bulletin), da semana mais recente. O do concelho é o
                do posto mais barato, tal como o posto o comunicou à Direção-Geral de Energia e Geologia (<Link href="/combustiveis">ver todos os
                postos</Link>).
              </li>
              <li>O IUC usa as taxas de {ANO_TAXAS} do <Link href="/simuladores/iuc">simulador do IUC</Link>, para um automóvel ligeiro de passageiros.</li>
              <li>O custo por quilómetro é o total do ano a dividir pelos quilómetros.</li>
            </ul>
            <p className="sim-fonte">
              Fontes: {g ? <a href={g.url}>{g.fonte}</a> : "Comissão Europeia"} (preço médio), Direção-Geral de Energia e Geologia (preço em cada
              posto) e Autoridade Tributária e Aduaneira (IUC).
            </p>
          </div>
        </details>

        <OutrosSimuladores atual="/simuladores/custo-do-carro" />
      </div>
    </Pagina>
  );
}
