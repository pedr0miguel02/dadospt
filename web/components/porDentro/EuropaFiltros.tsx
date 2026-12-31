"use client";

/**
 * A comparação entre os países da União Europeia com os mesmos filtros do gráfico da evolução (sexo, idade, escalão de consumo…). Abre com
 * os valores da página; ao escolher outra categoria, aqui ou no gráfico de cima, lê no Eurostat os valores de todos os países. A escolha
 * pode ir no endereço (?ue-nrg_cons=KWH_LT1000), para se partilhar.
 */
import { useEffect, useMemo, useState, type ReactNode } from "react";

import { Info } from "@/components/Info";
import { ListaPendente } from "@/components/ListaPendente";
import { Seletor } from "@/components/Seletor";
import type { IndicadorEuropeu } from "@/lib/dados";
import { nomeGeo } from "@/lib/eurostat";
import { lerEurostat, PAISES, type Escolhas, type Lida } from "@/lib/filtrosLer";
import { minuscula } from "@/lib/texto";
import { porEscalao, type FiltroFonte, type FiltrosIndicador } from "@/lib/filtrosTipos";

import { baseDe, EVENTO_ESCOLHAS } from "./EvolucaoFiltros";
import "./porDentro.css";

/** Os nomes das categorias foram escritos a pensar em Portugal: entre países, dizem outra coisa. */
const ENTRE_PAISES: Record<string, string> = {
  "citizen.NAT": "Com a nacionalidade do país", "ind_type.CC_NAT": "Com a nacionalidade do país", "c_birth.NAT": "Nascidos no próprio país", "c_birth.FOR": "Nascidos noutro país",
};
const nomeEntrePaises = (f: FiltroFonte, cod: string, nome: string) =>
  ENTRE_PAISES[`${f.id}.${cod}`] ?? (f.id === "na_item" ? nome.replace(/ \((IRS|IRC|IMI|IMT|ISV)\)$/, "") : nome);

/** O período mais recente em que Portugal e quase todos os países com esta categoria têm valor, como na comparação da página. */
export function comparacaoDe(base: IndicadorEuropeu, lidas: Map<string, Lida>): IndicadorEuropeu | null {
  const valor = new Map([...lidas].map(([c, l]) => [c, new Map(l.pontos.filter((p) => p[1] !== null).map((p) => [p[0], p[1] as number]))]));
  const pt = valor.get("PT");
  if (!pt) return null;
  const outros = PAISES.filter((c) => valor.get(c)?.size);
  const minimo = Math.max(9, Math.ceil(outros.length * 0.85));
  const periodo = [...pt.keys()].sort().reverse().find((p) => outros.filter((c) => valor.get(c)!.has(p)).length >= minimo);
  if (!periodo) return null;
  const nome = (c: string) => base.paises.find((p) => p.codigo === c)?.nome ?? nomeGeo(c);
  const com = (c: string) => ({ codigo: c, nome: nome(c), valor: valor.get(c)!.get(periodo)! });
  // Sem média da União na comparação da página (nas contagens, seria a soma dos países), também não há aqui
  const ue = base.referencia && valor.get("EU27_2020")?.has(periodo) ? com("EU27_2020") : null;
  return { ...base, periodo, paises: ["PT", ...outros].filter((c) => valor.get(c)!.has(periodo)).map(com).concat(ue ?? []), semValor: outros.filter((c) => !valor.get(c)!.has(periodo)).map(nome), referencia: ue };
}

export function EuropaFiltros({ base, dados, children }: {
  base: IndicadorEuropeu; dados: FiltrosIndicador;
  /** A lista dos países: recebe a comparação, a categoria escolhida (se não for a da página) e o que juntar ao endereço da partilha. */
  children: (ind: IndicadorEuropeu, escolha: string | null, endereco: string) => ReactNode;
}) {
  const omissao = useMemo<Escolhas>(() => Object.fromEntries(dados.filtros.map((f) => [f.id, baseDe(dados, f)])), [dados]);
  const [escolhas, setEscolhas] = useState<Escolhas>(omissao);
  const [lido, setLido] = useState<{ chave: string; ind: IndicadorEuropeu } | null>(null);
  const [estado, setEstado] = useState<"" | "a ler" | "erro" | "sem valores">("");
  const [tentativa, setTentativa] = useState(0);
  const mudados = dados.filtros.filter((f) => escolhas[f.id] !== omissao[f.id]);
  const chave = JSON.stringify(escolhas);

  useEffect(() => {
    const p = new URLSearchParams(window.location.search), novas: Escolhas = {};
    for (const f of dados.filtros) {
      const v = p.get(`ue-${f.id}`) ?? p.get(`f-${f.id}`);
      if (v && f.categorias.some((c) => c.cod === v)) novas[f.id] = v;
    }
    if (Object.keys(novas).length) setEscolhas((e) => ({ ...e, ...novas }));
    const ouvir = (e: Event) => setEscolhas((antes) => ({ ...antes, ...(e as CustomEvent<Escolhas>).detail }));
    window.addEventListener(EVENTO_ESCOLHAS, ouvir);
    return () => window.removeEventListener(EVENTO_ESCOLHAS, ouvir);
  }, [dados]);

  useEffect(() => {
    const o = dados.origem;
    if (chave === JSON.stringify(omissao) || o.tipo !== "eurostat") { setEstado(""); setLido(null); return; }
    let vivo = true;
    setEstado("a ler");
    // A mesma lista de países do gráfico da evolução: se ele já leu esta categoria, não se pede outra vez
    lerEurostat(o, dados.filtros, escolhas, "geo", ["PT", "EU27_2020", ...PAISES]).then(
      (lidas) => {
        if (!vivo) return;
        const ind = comparacaoDe(base, lidas);
        if (ind) { setLido({ chave, ind }); setEstado(""); } else setEstado("sem valores");
      },
      () => { if (vivo) setEstado("erro"); },
    );
    return () => { vivo = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave, tentativa]);

  const nomes = (f: FiltroFonte) => porEscalao(f, f.categorias).map((c) => ({ valor: c.cod, rotulo: nomeEntrePaises(f, c.cod, c.nome), grupo: c.grupo }));
  const escolher = (id: string, cod: string) => setEscolhas((e) => ({ ...e, [id]: cod }));
  const curto = (f: FiltroFonte) => f.categorias.length <= 4 && f.categorias.reduce((s, c) => s + c.nome.length, 0) <= 46;
  const deLa = mudados.length > 0 && lido !== null;
  const escolha = deLa ? mudados.map((f, i) => { const n = nomeEntrePaises(f, escolhas[f.id], f.categorias.find((c) => c.cod === escolhas[f.id])?.nome ?? ""); return i ? minuscula(n) : n; }).join(", ") : null;

  return (
    <div className="efi efi-ue">
      <div className="efi-barra" role="group" aria-label="Filtros da comparação entre países">
        <p className="efi-titulo">
          <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d="M2.5 5h15M5.5 10h9M8.5 15h3" /></svg>
          Filtros
          <Info sobre="estes filtros">Compara os países só nesta categoria. A escolha feita no gráfico da evolução passa também para aqui.</Info>
        </p>
        <div className="efi-lista">
          {dados.filtros.map((f) => (
            <div key={f.id} className="efi-filtro" data-mudado={escolhas[f.id] !== omissao[f.id] || undefined}>
              {curto(f)
                ? <Seletor legenda={f.nome} opcoes={nomes(f)} valor={escolhas[f.id]} onMudar={(v) => escolher(f.id, v)} />
                : <ListaPendente rotulo={f.nome} procurar={f.categorias.length > 12} opcoes={nomes(f)} valor={escolhas[f.id]} onMudar={(v) => escolher(f.id, v)} />}
            </div>
          ))}
          {mudados.length > 0 && <button type="button" className="efi-repor" onClick={() => setEscolhas(omissao)}>Repor os filtros</button>}
        </div>
      </div>
      {estado === "erro" && <p className="efi-aviso" role="alert">O Eurostat não respondeu a tempo. <button type="button" onClick={() => setTentativa((t) => t + 1)}>Tentar novamente</button></p>}
      {estado === "sem valores" && <p className="efi-aviso" role="status">O Eurostat não publica esta categoria para países suficientes. Escolha outra.</p>}
      {estado !== "sem valores" && (
        <div className="efi-grafico" data-ler={estado === "a ler" || undefined} aria-busy={estado === "a ler"}>
          {children(deLa ? lido.ind : base, escolha, deLa ? mudados.map((f) => `ue-${f.id}=${encodeURIComponent(escolhas[f.id])}`).join("&") : "")}
        </div>
      )}
    </div>
  );
}
