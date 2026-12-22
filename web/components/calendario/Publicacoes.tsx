"use client";

/**
 * O calendário das publicações, com filtros por tema, por fonte e pelo intervalo entre publicações. Sem filtros, os meses mais
 * distantes ficam fechados; com filtros, abrem todos, porque a lista é curta.
 */
import { IconeTema } from "@/components/IconeTema";
import Link from "@/components/Ligacao";
import { TituloSeccao } from "@/components/TituloSeccao";
import { CampoCaixa, CampoEscolha, CampoProcura, PainelFiltros, type Escolhido } from "@/components/filtros/Filtros";
import { limparTexto, procurador, useFiltros } from "@/components/filtros/useFiltros";

export interface Publicacao { slug: string; nome: string; tema: string; temaNome: string; fonte: string; frequencia: string; data: string; quando: string; periodo: string; atrasado: boolean }
export interface GrupoPublicacoes { titulo: string; itens: Publicacao[]; aberto: boolean }

const INICIO = { q: "", tema: "", fonte: "", intervalo: "", atraso: "" };
const INTERVALOS: Record<string, string> = { mensal: "Todos os meses", trimestral: "Todos os trimestres", semestral: "Todos os semestres", anual: "Todos os anos", semanal: "Todas as semanas" };

function Lista({ itens }: { itens: Publicacao[] }) {
  return (
    <ol className="calendario-lista">
      {itens.map((i) => (
        <li key={i.slug}>
          <time dateTime={i.data}>{i.quando}</time>
          <span className="calendario-nome">
            <IconeTema tema={i.tema} tamanho={16} />
            <Link href={`/indicadores/${i.slug}`}>{i.nome}</Link>
          </span>
          <span className="calendario-detalhe">
            Valor de {i.periodo}. {i.fonte}
            {i.atrasado && <span className="calendario-atraso"> Por publicar além da data habitual.</span>}
          </span>
        </li>
      ))}
    </ol>
  );
}

export function Publicacoes({ grupos }: { grupos: GrupoPublicacoes[] }) {
  const { f, mudar, limpar, ativos } = useFiltros(INICIO);
  const todos = grupos.flatMap((g) => g.itens);
  const conta = (k: "fonte" | "tema" | "frequencia") => {
    const m = new Map<string, number>();
    for (const i of todos) m.set(i[k], (m.get(i[k]) ?? 0) + 1);
    return m;
  };
  const temas = new Map(todos.map((i) => [i.tema, i.temaNome]));
  const acha = procurador(f.q);
  const passa = (i: Publicacao) => (!f.tema || i.tema === f.tema) && (!f.fonte || i.fonte === f.fonte) && (!f.intervalo || i.frequencia === f.intervalo) && (!f.atraso || i.atrasado) && (!f.q || acha(limparTexto(`${i.nome} ${i.temaNome} ${i.fonte}`)));
  const vistos = grupos.map((g) => ({ ...g, itens: g.itens.filter(passa) })).filter((g) => g.itens.length > 0);
  const nomes: Partial<Record<keyof typeof INICIO, string>> = { q: `«${f.q}»`, tema: temas.get(f.tema), fonte: f.fonte, intervalo: INTERVALOS[f.intervalo] ?? f.intervalo, atraso: "Só os que já deviam ter saído" };
  const escolhidos: Escolhido[] = ativos.filter((k) => nomes[k]).map((k) => ({ chave: k, texto: nomes[k]!, tirar: () => mudar({ [k]: "" }) }));
  const total = vistos.reduce((t, g) => t + g.itens.length, 0);
  const pt = (a: string, b: string) => a.localeCompare(b, "pt");
  return (
    <>
      <PainelFiltros
        rotulo="Filtrar o calendário" escolhidos={escolhidos} aoLimpar={limpar}
        procura={<CampoProcura rotulo="Procurar" valor={f.q} exemplo="Inflação, desemprego, rendas…" aoMudar={(q) => mudar({ q })} />}
        conta={escolhidos.length > 0 ? <b>{total} {total === 1 ? "indicador" : "indicadores"}</b> : undefined}
      >
        <CampoEscolha rotulo="Tema" valor={f.tema} opcoes={[{ valor: "", rotulo: "Todos" }, ...[...conta("tema")].map(([k, q]) => ({ valor: k, rotulo: temas.get(k)!, quantos: q })).sort((a, b) => pt(a.rotulo, b.rotulo))]} aoMudar={(tema) => mudar({ tema })} />
        <CampoEscolha rotulo="Fonte" valor={f.fonte} opcoes={[{ valor: "", rotulo: "Todas" }, ...[...conta("fonte")].sort((a, b) => pt(a[0], b[0])).map(([k, q]) => ({ valor: k, rotulo: k, quantos: q }))]} aoMudar={(fonte) => mudar({ fonte })} />
        <CampoEscolha rotulo="Sai" valor={f.intervalo} opcoes={[{ valor: "", rotulo: "Qualquer intervalo" }, ...[...conta("frequencia")].map(([k, q]) => ({ valor: k, rotulo: INTERVALOS[k] ?? k, quantos: q }))]} aoMudar={(intervalo) => mudar({ intervalo })} />
        {todos.some((i) => i.atrasado) && <CampoCaixa rotulo="Só os que já deviam ter saído" valor={!!f.atraso} aoMudar={(v) => mudar({ atraso: v ? "1" : "" })} />}
      </PainelFiltros>
      {vistos.length === 0 && <p>Nenhuma publicação com estes filtros.</p>}
      {vistos.map((g) =>
        g.aberto || escolhidos.length > 0 ? (
          <section key={g.titulo} className="calendario-grupo" aria-label={g.titulo}>
            <TituloSeccao>{g.titulo}</TituloSeccao>
            <Lista itens={g.itens} />
          </section>
        ) : (
          <details key={g.titulo} className="calendario-grupo">
            <summary><h2 className="titulo-seccao">{g.titulo}</h2><span className="calendario-conta">{g.itens.length}</span></summary>
            <Lista itens={g.itens} />
          </details>
        ),
      )}
    </>
  );
}
