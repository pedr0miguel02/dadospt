"use client";

/** Todas as câmaras: procurar o concelho e ordenar pela dívida, pelo prazo de pagamentos ou pelo nome. */
import { useMemo, useState } from "react";

import Link from "@/components/Ligacao";
import { ListaPendente } from "@/components/ListaPendente";

export interface LinhaCamara { nome: string; slug: string; divida: number | null; limite: number | null; acima: boolean; pmp: number | null }

const euros = (v: number) => (v >= 1e9
  ? `${(v / 1e9).toLocaleString("pt-PT", { maximumFractionDigits: 2 })} mil M€`
  : v >= 1e6
    ? `${(v / 1e6).toLocaleString("pt-PT", { maximumFractionDigits: 1, minimumFractionDigits: 1 })} M€`
    : `${Math.round(v / 1e3).toLocaleString("pt-PT").replace(/\s/g, " ")} mil €`);
const semAcentos = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

export function TabelaCamaras({ linhas, ano, trimestre }: { linhas: LinhaCamara[]; ano: string; trimestre: string }) {
  const [procura, setProcura] = useState("");
  const [ordem, setOrdem] = useState("divida");
  const [todas, setTodas] = useState(false);
  const lista = useMemo(() => {
    const q = semAcentos(procura.trim());
    const f = linhas.filter((l) => !q || semAcentos(l.nome).includes(q));
    if (ordem === "nome") return [...f].sort((a, b) => a.nome.localeCompare(b.nome, "pt"));
    const chave = ordem as "divida" | "pmp";
    return [...f].sort((a, b) => (b[chave] ?? -1) - (a[chave] ?? -1));
  }, [linhas, procura, ordem]);
  const maxDiv = Math.max(...linhas.map((l) => l.divida ?? 0), 1);
  const visiveis = todas || procura ? lista : lista.slice(0, 20);
  return (
    <div className="ct-municipios">
      <div className="oe-filtros">
        <label className="ct-procura">
          <span className="sr-only">Procurar concelho</span>
          <input type="search" placeholder="Procurar concelho" value={procura} onChange={(e) => setProcura(e.target.value)} />
        </label>
        <ListaPendente
          rotulo="Ordenar"
          valor={ordem}
          onMudar={setOrdem}
          opcoes={[
            { valor: "divida", rotulo: "Dívida total" },
            { valor: "pmp", rotulo: "Prazo de pagamentos" },
            { valor: "nome", rotulo: "Nome" },
          ]}
        />
      </div>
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
      {!todas && !procura && lista.length > 20 && (
        <button type="button" className="oe-mais" onClick={() => setTodas(true)}>Mostrar as {lista.length} câmaras</button>
      )}
    </div>
  );
}
