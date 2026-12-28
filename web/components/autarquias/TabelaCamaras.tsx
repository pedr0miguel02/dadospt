"use client";

/** Todas as câmaras: procurar o concelho e ordenar pela dívida, pelo prazo de pagamentos ou pelo nome. */
import { useMemo, useState } from "react";

import Link from "@/components/Ligacao";
import { CampoCaixa, CampoEscolha, CampoProcura, PainelFiltros, type Escolhido } from "@/components/filtros/Filtros";
import { limparTexto, useFiltros } from "@/components/filtros/useFiltros";

export interface LinhaCamara { nome: string; slug: string; zona: string; divida: number | null; limite: number | null; acima: boolean; pmp: number | null }

const euros = (v: number) => (v >= 1e9
  ? `${(v / 1e9).toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: 2 })} mil M€`
  : v >= 1e6
    ? `${(v / 1e6).toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: 1, minimumFractionDigits: 1 })} M€`
    : `${Math.round(v / 1e3).toLocaleString("pt-PT", { useGrouping: "always" }).replace(/\s/g, " ")} mil €`);
const INICIO = { concelho: "", ordem: "divida", distrito: "", prazo: "", acima: "" };
const ORDENS = [{ valor: "divida", rotulo: "Dívida total" }, { valor: "pmp", rotulo: "Prazo de pagamentos" }, { valor: "nome", rotulo: "Nome" }];

export function TabelaCamaras({ linhas, ano, trimestre }: { linhas: LinhaCamara[]; ano: string; trimestre: string }) {
  const { f, mudar, limpar, ativos } = useFiltros(INICIO);
  const [todas, setTodas] = useState(false);
  const lista = useMemo(() => {
    const q = limparTexto(f.concelho.trim());
    const l = linhas.filter((x) => (!q || limparTexto(x.nome).includes(q)) && (!f.distrito || x.zona === f.distrito) && (!f.prazo || (x.pmp ?? 0) > Number(f.prazo)) && (!f.acima || x.acima));
    if (f.ordem === "nome") return l.sort((a, b) => a.nome.localeCompare(b.nome, "pt"));
    const chave = f.ordem as "divida" | "pmp";
    return l.sort((a, b) => (b[chave] ?? -1) - (a[chave] ?? -1));
  }, [linhas, f]);
  const zonas = useMemo(() => [...new Set(linhas.map((l) => l.zona))].filter(Boolean).sort((a, b) => a.localeCompare(b, "pt")), [linhas]);
  const nomes: Partial<Record<keyof typeof INICIO, string>> = { concelho: `«${f.concelho}»`, distrito: f.distrito, prazo: `Paga em mais de ${f.prazo} dias`, acima: "Acima do limite da dívida" };
  const escolhidos: Escolhido[] = ativos.filter((k) => nomes[k] && k !== "ordem").map((k) => ({ chave: k, texto: nomes[k]!, tirar: () => mudar({ [k]: "" }) }));
  const procura = escolhidos.length > 0;
  const maxDiv = Math.max(...linhas.map((l) => l.divida ?? 0), 1);
  const visiveis = todas || procura ? lista : lista.slice(0, 20);
  return (
    <div className="ct-municipios">
      <PainelFiltros
        rotulo="Filtros das câmaras" escolhidos={escolhidos} aoLimpar={limpar}
        procura={<CampoProcura rotulo="Procurar" valor={f.concelho} exemplo="Nome do concelho" aoMudar={(concelho) => mudar({ concelho })} />}
        conta={procura ? <b>{lista.length} {lista.length === 1 ? "câmara" : "câmaras"}</b> : undefined}
      >
        <CampoEscolha rotulo="Ordenar por" valor={f.ordem} opcoes={ORDENS} aoMudar={(ordem) => mudar({ ordem })} />
        <CampoEscolha rotulo="Distrito ou região" valor={f.distrito} opcoes={[{ valor: "", rotulo: "Todos" }, ...zonas.map((z) => ({ valor: z, rotulo: z }))]} aoMudar={(distrito) => mudar({ distrito })} />
        <CampoEscolha rotulo="Prazo de pagamentos" valor={f.prazo} opcoes={[{ valor: "", rotulo: "Qualquer" }, ...["30", "60", "90"].map((v) => ({ valor: v, rotulo: `Mais de ${v} dias` }))]} aoMudar={(prazo) => mudar({ prazo })} />
        <CampoCaixa rotulo="Só acima do limite da dívida" valor={!!f.acima} aoMudar={(v) => mudar({ acima: v ? "1" : "" })} />
      </PainelFiltros>
      <div className="cm-tabela-cabeca" aria-hidden="true">
        <span>Concelho</span><span>Dívida total em {ano}</span><span>Prazo médio em {trimestre}</span>
      </div>
      <ol className="cm-lista">
        {visiveis.map((l) => (
          <li key={l.slug}>
            <span className="cm-lista-nome"><Link href={`/financas-das-camaras/${l.slug}`}>{l.nome}</Link></span>
            <span className="cm-lista-divida">
              <span className="ct-mun-barra" aria-hidden="true"><span style={{ width: `${((l.divida ?? 0) / maxDiv) * 100}%` }} /></span>
              <span className="cm-lista-valor">
                {l.divida !== null ? euros(l.divida) : "sem dados"}
                {l.acima && <small className="cm-marca">acima do limite</small>}
              </span>
            </span>
            <span className={`cm-lista-pmp${(l.pmp ?? 0) > 90 ? " acima-90" : (l.pmp ?? 0) > 60 ? " acima-60" : ""}`}>
              {l.pmp !== null ? <>{l.pmp}<small> dias</small></> : "sem dados"}
            </span>
          </li>
        ))}
      </ol>
      {lista.length === 0 && <p className="ct-vazio">Nenhuma câmara com estes filtros.</p>}
      {!todas && !procura && lista.length > 20 && (
        <button type="button" className="oe-mais" onClick={() => setTodas(true)}>Mostrar as {lista.length} câmaras</button>
      )}
    </div>
  );
}
