"use client";

/**
 * Os contratos de cada câmara municipal num ano: procurar o concelho e ordenar pelo valor, pelo
 * número de contratos ou pela parte em ajuste direto.
 */
import { useMemo, useState } from "react";

import Link from "@/components/Ligacao";
import { ListaPendente } from "@/components/ListaPendente";

export interface LinhaMunicipio { nome: string; slug: string | null; n: number; valor: number; ajuste: number }

const euros = (v: number) => {
  if (v >= 1e9) return `${(v / 1e9).toLocaleString("pt-PT", { maximumFractionDigits: 2 })}\u00a0mil\u00a0M€`;
  if (v >= 1e6) return `${(v / 1e6).toLocaleString("pt-PT", { maximumFractionDigits: 1 })}\u00a0M€`;
  return `${Math.round(v / 1e3).toLocaleString("pt-PT")}\u00a0mil\u00a0€`;
};
const semAcentos = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

export function TabelaMunicipios({ linhas }: { linhas: LinhaMunicipio[] }) {
  const [procura, setProcura] = useState("");
  const [ordem, setOrdem] = useState("valor");
  const [todas, setTodas] = useState(false);
  const lista = useMemo(() => {
    const q = semAcentos(procura.trim());
    const f = linhas.filter((l) => !q || semAcentos(l.nome).includes(q));
    const chave = ordem as "valor" | "n" | "ajuste";
    return ordem === "nome" ? [...f].sort((a, b) => a.nome.localeCompare(b.nome, "pt")) : [...f].sort((a, b) => b[chave] - a[chave]);
  }, [linhas, procura, ordem]);
  const max = Math.max(...linhas.map((l) => l.valor), 1);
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
            { valor: "valor", rotulo: "Valor" },
            { valor: "n", rotulo: "Número de contratos" },
            { valor: "ajuste", rotulo: "Parte em ajuste direto" },
            { valor: "nome", rotulo: "Nome" },
          ]}
        />
      </div>
      <ol className="ct-mun-lista">
        {visiveis.map((l) => (
          <li key={l.nome}>
            <span className="ct-mun-nome">{l.slug ? <Link href={`/concelhos/${l.slug}`}>{l.nome}</Link> : l.nome}</span>
            <span className="ct-mun-barra" aria-hidden="true"><span style={{ width: `${(l.valor / max) * 100}%` }} /></span>
            <span className="ct-mun-valor">{euros(l.valor)}</span>
            <span className="ct-mun-n">{l.n.toLocaleString("pt-PT")} contratos</span>
            <span className="ct-mun-ajuste">{Math.round(l.ajuste)}&nbsp;% em ajuste direto</span>
          </li>
        ))}
      </ol>
      {!todas && !procura && lista.length > 20 && (
        <button type="button" className="oe-mais" onClick={() => setTodas(true)}>Mostrar os {lista.length} concelhos</button>
      )}
    </div>
  );
}
