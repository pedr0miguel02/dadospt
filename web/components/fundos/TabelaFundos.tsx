"use client";

/**
 * Os fundos europeus de cada concelho: procurar o concelho e ordenar pelo PRR ou pelo Portugal 2030.
 */
import { useMemo, useState } from "react";

import Link from "@/components/Ligacao";
import { CampoEscolha, CampoProcura, PainelFiltros, type Escolhido } from "@/components/filtros/Filtros";
import { limparTexto, useFiltros } from "@/components/filtros/useFiltros";

export interface LinhaFundos {
  nome: string;
  slug: string;
  /** O distrito ou a região autónoma. */
  zona: string;
  prr: number;
  prrPago: number;
  prrProjetos: number;
  pt: number;
  ptPago: number;
  ptOperacoes: number;
}

const euros = (v: number) => {
  if (v >= 1e9) return `${(v / 1e9).toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: 2 })} mil M€`;
  if (v >= 1e6) return `${(v / 1e6).toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: 1 })} M€`;
  return `${Math.round(v / 1e3).toLocaleString("pt-PT", { useGrouping: "always" }).replace(/\s/g, " ")} mil €`;
};
const n = (x: number) => x.toLocaleString("pt-PT", { useGrouping: "always" }).replace(/\s/g, " ");
const INICIO = { concelho: "", ordem: "prr", distrito: "", minimo: "" };
const ORDENS = [{ valor: "prr", rotulo: "PRR aprovado" }, { valor: "pago", rotulo: "Percentagem do PRR já paga" }, { valor: "pt", rotulo: "Portugal 2030 aprovado" }, { valor: "nome", rotulo: "Nome" }];

export function TabelaFundos({ linhas }: { linhas: LinhaFundos[] }) {
  const { f, mudar, limpar, ativos } = useFiltros(INICIO);
  const [todas, setTodas] = useState(false);
  const lista = useMemo(() => {
    const q = limparTexto(f.concelho.trim());
    const l = linhas.filter((x) => (!q || limparTexto(x.nome).includes(q)) && (!f.distrito || x.zona === f.distrito) && (!f.minimo || x.prr >= Number(f.minimo) * 1e6));
    if (f.ordem === "nome") return l.sort((a, b) => a.nome.localeCompare(b.nome, "pt"));
    if (f.ordem === "pago") return l.sort((a, b) => (b.prr ? b.prrPago / b.prr : 0) - (a.prr ? a.prrPago / a.prr : 0));
    const chave = f.ordem as "prr" | "pt";
    return l.sort((a, b) => b[chave] - a[chave]);
  }, [linhas, f]);
  const zonas = useMemo(() => [...new Set(linhas.map((l) => l.zona))].filter(Boolean).sort((a, b) => a.localeCompare(b, "pt")), [linhas]);
  const nomes: Partial<Record<keyof typeof INICIO, string>> = { concelho: `«${f.concelho}»`, distrito: f.distrito, minimo: `PRR de ${f.minimo} M€ ou mais` };
  const escolhidos: Escolhido[] = ativos.filter((k) => nomes[k] && k !== "ordem").map((k) => ({ chave: k, texto: nomes[k]!, tirar: () => mudar({ [k]: "" }) }));
  const procura = escolhidos.length > 0;
  const maxPrr = Math.max(...linhas.map((l) => l.prr), 1);
  const maxPt = Math.max(...linhas.map((l) => l.pt), 1);
  const visiveis = todas || procura ? lista : lista.slice(0, 20);
  return (
    <div className="ct-municipios">
      <PainelFiltros
        rotulo="Filtros dos concelhos" escolhidos={escolhidos} aoLimpar={limpar}
        procura={<CampoProcura rotulo="Procurar" valor={f.concelho} exemplo="Nome do concelho" aoMudar={(concelho) => mudar({ concelho })} />}
        conta={procura ? <><b>{n(lista.length)} {lista.length === 1 ? "concelho" : "concelhos"}</b>: {euros(lista.reduce((t, l) => t + l.prr, 0))} do PRR e {euros(lista.reduce((t, l) => t + l.pt, 0))} do Portugal 2030</> : undefined}
      >
        <CampoEscolha rotulo="Ordenar por" valor={f.ordem} opcoes={ORDENS} aoMudar={(ordem) => mudar({ ordem })} />
        <CampoEscolha rotulo="Distrito ou região" valor={f.distrito} opcoes={[{ valor: "", rotulo: "Todos" }, ...zonas.map((z) => ({ valor: z, rotulo: z }))]} aoMudar={(distrito) => mudar({ distrito })} />
        <CampoEscolha rotulo="PRR aprovado" valor={f.minimo} opcoes={[{ valor: "", rotulo: "Qualquer" }, ...["10", "50", "100"].map((v) => ({ valor: v, rotulo: `${v} M€ ou mais` }))]} aoMudar={(minimo) => mudar({ minimo })} />
      </PainelFiltros>
      <div className="fu-tabela-cabeca" aria-hidden="true">
        <span>Concelho</span><span>PRR</span><span>Portugal 2030</span>
      </div>
      <ol className="fu-mun-lista">
        {visiveis.map((l) => (
          <li key={l.slug}>
            <span className="fu-mun-nome"><Link href={`/concelhos/${l.slug}`}>{l.nome}</Link></span>
            <span className="fu-mun-prog">
              <span className="fu-mun-rotulo">PRR</span>
              <span className="fu-barra" aria-hidden="true"><span style={{ width: `${(l.prr / maxPrr) * 100}%` }}><span style={{ width: `${l.prr > 0 ? (l.prrPago / l.prr) * 100 : 0}%` }} /></span></span>
              <span className="fu-mun-valor">{euros(l.prr)}<small>{euros(l.prrPago)} pagos</small><small>{n(l.prrProjetos)} projetos</small></span>
            </span>
            <span className="fu-mun-prog">
              <span className="fu-mun-rotulo">Portugal 2030</span>
              <span className="fu-barra" aria-hidden="true"><span style={{ width: `${(l.pt / maxPt) * 100}%` }}><span style={{ width: `${l.pt > 0 ? Math.min(l.ptPago / l.pt, 1) * 100 : 0}%` }} /></span></span>
              <span className="fu-mun-valor">{euros(l.pt)}<small>{euros(l.ptPago)} pagos</small><small>{n(l.ptOperacoes)} operações</small></span>
            </span>
          </li>
        ))}
      </ol>
      {!todas && !procura && lista.length > 20 && (
        <button type="button" className="oe-mais" onClick={() => setTodas(true)}>Mostrar os {lista.length} concelhos</button>
      )}
    </div>
  );
}
