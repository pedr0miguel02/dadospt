"use client";

/**
 * Os contratos de cada câmara municipal num ano: procurar o concelho e ordenar pelo valor, pelo
 * número de contratos ou pela parte em ajuste direto.
 */
import { useMemo, useState } from "react";

import Link from "@/components/Ligacao";
import { CampoEscolha, CampoProcura, PainelFiltros, type Escolhido } from "@/components/filtros/Filtros";
import { limparTexto, useFiltros } from "@/components/filtros/useFiltros";

export interface LinhaMunicipio { nome: string; slug: string | null; zona: string; n: number; valor: number; ajuste: number }
const INICIO = { concelho: "", ordem: "valor", distrito: "", ajuste: "" };
const ORDENS = [{ valor: "valor", rotulo: "Valor" }, { valor: "n", rotulo: "Número de contratos" }, { valor: "ajuste", rotulo: "Parte em ajuste direto" }, { valor: "nome", rotulo: "Nome" }];

const euros = (v: number) => {
  if (v >= 1e9) return `${(v / 1e9).toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: 2 })}\u00a0mil\u00a0M€`;
  if (v >= 1e6) return `${(v / 1e6).toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: 1 })}\u00a0M€`;
  return `${Math.round(v / 1e3).toLocaleString("pt-PT", { useGrouping: "always" })}\u00a0mil\u00a0€`;
};

export function TabelaMunicipios({ linhas }: { linhas: LinhaMunicipio[] }) {
  const { f, mudar, limpar, ativos } = useFiltros(INICIO);
  const [todas, setTodas] = useState(false);
  const lista = useMemo(() => {
    const q = limparTexto(f.concelho.trim());
    const l = linhas.filter((x) => (!q || limparTexto(x.nome).includes(q)) && (!f.distrito || x.zona === f.distrito) && (!f.ajuste || x.ajuste >= Number(f.ajuste)));
    const chave = f.ordem as "valor" | "n" | "ajuste";
    return f.ordem === "nome" ? l.sort((a, b) => a.nome.localeCompare(b.nome, "pt")) : l.sort((a, b) => b[chave] - a[chave]);
  }, [linhas, f]);
  const zonas = useMemo(() => [...new Set(linhas.map((l) => l.zona))].filter(Boolean).sort((a, b) => a.localeCompare(b, "pt")), [linhas]);
  const nomes: Partial<Record<keyof typeof INICIO, string>> = { concelho: `«${f.concelho}»`, distrito: f.distrito, ajuste: `${f.ajuste} % ou mais em ajuste direto` };
  const escolhidos: Escolhido[] = ativos.filter((k) => nomes[k] && k !== "ordem").map((k) => ({ chave: k, texto: nomes[k]!, tirar: () => mudar({ [k]: "" }) }));
  const procura = escolhidos.length > 0;
  const max = Math.max(...linhas.map((l) => l.valor), 1);
  const visiveis = todas || procura ? lista : lista.slice(0, 20);
  return (
    <div className="ct-municipios">
      <PainelFiltros
        rotulo="Filtros das câmaras" escolhidos={escolhidos} aoLimpar={limpar}
        procura={<CampoProcura rotulo="Procurar" valor={f.concelho} exemplo="Nome do concelho" aoMudar={(concelho) => mudar({ concelho })} />}
        conta={procura ? <><b>{lista.length.toLocaleString("pt-PT", { useGrouping: "always" })} {lista.length === 1 ? "câmara" : "câmaras"}</b>, {euros(lista.reduce((t, l) => t + l.valor, 0))}</> : undefined}
      >
        <CampoEscolha rotulo="Ordenar por" valor={f.ordem} opcoes={ORDENS} aoMudar={(ordem) => mudar({ ordem })} />
        <CampoEscolha rotulo="Distrito ou região" valor={f.distrito} opcoes={[{ valor: "", rotulo: "Todos" }, ...zonas.map((z) => ({ valor: z, rotulo: z }))]} aoMudar={(distrito) => mudar({ distrito })} />
        <CampoEscolha rotulo="Valor em ajuste direto" valor={f.ajuste} opcoes={[{ valor: "", rotulo: "Qualquer" }, ...["10", "25", "50"].map((v) => ({ valor: v, rotulo: `${v} % ou mais` }))]} aoMudar={(ajuste) => mudar({ ajuste })} />
      </PainelFiltros>
      <ol className="ct-mun-lista">
        {visiveis.map((l) => (
          <li key={l.nome}>
            <span className="ct-mun-nome">{l.slug ? <Link href={`/concelhos/${l.slug}#contratos-da-camara`}>{l.nome}</Link> : l.nome}</span>
            <span className="ct-mun-barra" aria-hidden="true"><span style={{ width: `${(l.valor / max) * 100}%` }} /></span>
            <span className="ct-mun-valor">{euros(l.valor)}</span>
            <span className="ct-mun-n">{l.n.toLocaleString("pt-PT", { useGrouping: "always" })} contratos</span>
            <span className="ct-mun-ajuste">{Math.round(l.ajuste)}&nbsp;% em ajuste direto</span>
          </li>
        ))}
      </ol>
      {lista.length === 0 && <p className="ct-vazio">Nenhuma câmara com estes filtros.</p>}
      {!todas && !procura && lista.length > 20 && (
        <button type="button" className="oe-mais" onClick={() => setTodas(true)}>Mostrar os {lista.length} concelhos</button>
      )}
    </div>
  );
}
