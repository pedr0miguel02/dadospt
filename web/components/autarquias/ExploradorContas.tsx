"use client";

/**
 * A página nacional: escolher uma câmara (ou todas) e ver de onde vem e para onde vai o seu dinheiro, e
 * depois cada rubrica aberta na árvore de decomposição.
 */
import { deLugar, prepDe } from "@/lib/lugares";
import { useMemo, useState } from "react";

import Link from "@/components/Ligacao";
import { agruparDespesas, agruparReceitas } from "@/lib/contasCamaras";

import { ArvoreContas } from "./ArvoreContas";
import { FluxoDinheiro } from "./FluxoDinheiro";

export interface CamaraContas { codigo: string; nome: string; slug: string; brasao?: boolean }

const TODAS: CamaraContas = { codigo: "portugal", nome: "Todas as câmaras", slug: "" };
const semAcentos = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

export function ExploradorContas({ ano, chavesR, chavesD, camaras, valores, inicial }: {
  ano: string;
  chavesR: string[];
  chavesD: string[];
  camaras: CamaraContas[];
  valores: Record<string, [(number | null)[], (number | null)[]]>;
  inicial: string;
}) {
  const [codigo, setCodigo] = useState(inicial);
  const [procura, setProcura] = useState("");
  const [aberto, setAberto] = useState(false);
  const opcoes = useMemo(() => [TODAS, ...camaras], [camaras]);
  const atual = opcoes.find((c) => c.codigo === codigo) ?? TODAS;
  const todas = atual.codigo === TODAS.codigo;
  const sugestoes = useMemo(() => {
    const q = semAcentos(procura.trim());
    if (!q) return [];
    return opcoes.filter((c) => semAcentos(c.nome).includes(q)).sort((a, b) => Number(!semAcentos(a.nome).startsWith(q)) - Number(!semAcentos(b.nome).startsWith(q))).slice(0, 8);
  }, [opcoes, procura]);
  const v = valores[codigo];
  const escolher = (c: CamaraContas) => { setCodigo(c.codigo); setProcura(""); setAberto(false); };
  const nome = todas ? "Todas as câmaras municipais" : `Câmara Municipal ${deLugar(atual.nome)}`;
  return (
    <div className="fx-explorador">
      <div className="fx-escolha">
        <label className="ct-procura fx-procura">
          <span className="sr-only">Escolher a câmara</span>
          <input
            type="search"
            role="combobox"
            aria-expanded={aberto && sugestoes.length > 0}
            aria-controls="fx-sugestoes"
            aria-autocomplete="list"
            placeholder={todas ? "Escolher uma câmara" : "Escolher outra câmara"}
            value={procura}
            onChange={(e) => { setProcura(e.target.value); setAberto(true); }}
            onKeyDown={(e) => { if (e.key === "Enter" && sugestoes[0]) { e.preventDefault(); escolher(sugestoes[0]); } if (e.key === "Escape") setAberto(false); }}
          />
        </label>
        {aberto && sugestoes.length > 0 && (
          <ul id="fx-sugestoes" className="fx-sugestoes" role="listbox">
            {sugestoes.map((c) => (
              <li key={c.codigo} role="option" aria-selected={c.codigo === codigo}>
                <button type="button" onClick={() => escolher(c)}>{c.nome}</button>
              </li>
            ))}
          </ul>
        )}
        <p className="fx-atual">
          {atual.brasao && <img className="fx-brasao" src={`/brasoes/${atual.codigo}.webp`} alt="" width={22} height={26} />}
          {todas
            ? <>As <b>308 câmaras municipais</b> juntas, {ano}.</>
            : <>Câmara Municipal {prepDe(atual.nome)} <b>{atual.nome}</b>, {ano}. <Link href={`/financas-das-camaras/${atual.slug}`}>Ver as contas desta câmara em detalhe</Link></>}
          {!todas && <button type="button" className="fx-todas" onClick={() => escolher(TODAS)}>Ver todas as câmaras</button>}
        </p>
      </div>
      {v && <FluxoDinheiro key={codigo} anos={[{ ano, receitas: agruparReceitas(chavesR, v[0]), despesas: agruparDespesas(chavesD, v[1]) }]} nome={nome} />}
      <h3 className="fx-arvore-titulo">Valores por rubrica</h3>
      <ArvoreContas codigo={codigo} nome={todas ? "Todas as câmaras" : atual.nome} todas={todas} />
    </div>
  );
}
