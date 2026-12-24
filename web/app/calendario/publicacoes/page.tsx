import { IconeTema } from "@/components/IconeTema";
import type { Metadata } from "next";
import Link from "@/components/Ligacao";

import { Publicacoes, type GrupoPublicacoes, type Publicacao } from "@/components/calendario/Publicacoes";
import { Pagina } from "@/components/Pagina";
import { paginas } from "@/lib/dados";
import { NOME_TEMA } from "@/lib/temas";
import { compararNomes } from "@/lib/ordem";
import { anterior, dataCurta, dataHora, periodoLongo } from "@/lib/periodos";
import type { Frequencia } from "@/lib/tipos";
import { Info } from "@/components/Info";

import { cartaoPublicacoes } from "@/lib/cartoes/dia";
import { PartilharPagina } from "@/components/PartilharPagina";
export const metadata: Metadata = {
  title: "Calendário de publicações",
  description: "Quando se espera o próximo valor de cada indicador oficial sobre Portugal: datas indicativas, semana a semana.",
  alternates: { canonical: "/calendario/publicacoes" },
};

const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const DIAS = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
const DIA = 86_400_000;

/** Dia de hoje em Lisboa, à meia-noite UTC (para comparar com as datas "AAAA-MM-DD"). */
function hojeEmLisboa(): number {
  const p = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Lisbon", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  return Date.parse(`${p}T00:00:00Z`);
}

function grupos(): { lista: GrupoPublicacoes[]; total: number } {
  const hoje = hojeEmLisboa();
  const diaSemana = (new Date(hoje).getUTCDay() + 6) % 7; // 0 = segunda
  const fimSemana = hoje + (6 - diaSemana) * DIA;
  const fimProxima = fimSemana + 7 * DIA;

  const itens: Publicacao[] = [];
  for (const { slug, ficheiro: f } of paginas()) {
    // Os indicadores diários saem todos os dias úteis: não cabem num calendário.
    if (f.frequencia === "diaria") continue;
    const data = f.datas.proxima_publicacao_esperada;
    const ultimo = f.datas.ultimo_periodo;
    if (!data || !ultimo) continue;
    itens.push({
      slug, nome: f.nome, tema: f.tema, temaNome: NOME_TEMA[f.tema] ?? f.tema, fonte: f.fonte.entidade, frequencia: f.frequencia, data: data.slice(0, 10), quando: quando(data.slice(0, 10)),
      periodo: periodoLongo(anterior(ultimo, f.frequencia as Frequencia, -1), f.frequencia as Frequencia),
      atrasado: f.estado === "atrasado",
    });
  }
  itens.sort((a, b) => (a.data !== b.data ? (a.data < b.data ? -1 : 1) : compararNomes(a.nome, b.nome)));

  const dia = (i: Publicacao) => Date.parse(`${i.data}T00:00:00Z`);
  const lista: GrupoPublicacoes[] = [
    { titulo: "A qualquer momento", itens: itens.filter((i) => dia(i) <= hoje), aberto: true },
    { titulo: "Esta semana", itens: itens.filter((i) => dia(i) > hoje && dia(i) <= fimSemana), aberto: true },
    { titulo: "Próxima semana", itens: itens.filter((i) => dia(i) > fimSemana && dia(i) <= fimProxima), aberto: true },
  ];
  const resto = itens.filter((i) => dia(i) > fimProxima);
  const porMes = new Map<string, Publicacao[]>();
  for (const i of resto) porMes.set(i.data.slice(0, 7), [...(porMes.get(i.data.slice(0, 7)) ?? []), i]);
  [...porMes.entries()].forEach(([mes, xs], k) => {
    const [a, m] = mes.split("-").map(Number);
    lista.push({ titulo: `${MESES[m - 1].replace(/^./, (c) => c.toUpperCase())} de ${a}`, itens: xs, aberto: k === 0 });
  });
  return { lista: lista.filter((g) => g.itens.length > 0), total: itens.length };
}

function quando(data: string): string {
  const d = new Date(`${data}T12:00:00Z`);
  return `${DIAS[d.getUTCDay()]}, ${dataCurta(data).replace(/ \d{4}$/, "")}`;
}

export default function Calendario() {
  const cartao = cartaoPublicacoes();
  const { lista, total } = grupos();
  return (
    <Pagina>
      <div className="pagina-calendario">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho">
            <Link href="/">Portugal</Link>
            <Link href="/calendario">Calendário</Link>
          </nav>
          {cartao && <PartilharPagina cartao={cartao} />}
        </div>
        <header className="tema-cabeca">
          <IconeTema tema="calendario" tamanho={72} classe="tema-icone" />
          <h1>Calendário de publicações</h1>
          <p className="tema-resumo">
            Quando se espera o próximo valor de cada um dos {total} indicadores com publicação regular.
            <Info sobre="as datas">
              As datas são indicativas: correspondem ao dia a partir do qual a fonte costuma publicar o valor seguinte, segundo o
              intervalo habitual entre o fim de cada período e a sua publicação. Não substituem os calendários oficiais das fontes,
              como o <a href="https://ec.europa.eu/eurostat/news/release-calendar">calendário do Eurostat</a>. Calendário calculado a{" "}
              {dataHora(new Date().toISOString())}.
            </Info>
          </p>
        </header>
        <Publicacoes grupos={lista} />
      </div>
    </Pagina>
  );
}
