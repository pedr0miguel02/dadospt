"use client";

/**
 * O mapa de um indicador com os filtros que o INE tem nele (sexo, idade, tipo…). Os filtros leem-se nos metadados do INE quando a
 * secção se aproxima do ecrã. A escolha de partida é a da página: a combinação cujo valor do país é o que o mapa já mostra. Se
 * nenhuma for, não há filtros (o mapa junta mais do que um indicador ou é uma conta publicada de outra forma).
 */
import { useEffect, useRef, useState } from "react";

import { ListaPendente } from "@/components/ListaPendente";
import { PorTerritorio } from "@/components/PorTerritorio";
import { Seletor } from "@/components/Seletor";
import type { MapaDados } from "@/lib/dados";
import { metadadosINE } from "@/lib/filtrosLer";
import { categoriaPorOmissao, frequenciaDe, lerValores, mapaINE, type MetaINE, periodoDoSite } from "@/lib/ine";

import "./porDentro.css";

interface Base { meta: MetaINE; escolhas: Record<number, string>; fator: number }

async function descobrir(dados: MapaDados, varcd: string): Promise<Base | null> {
  const meta = await metadadosINE(varcd);
  const dims = meta.dims.slice(2);
  if (!dims.some((d) => d.categorias.length > 1) || dims.reduce((a, d) => a * d.categorias.length, 1) > 6000) return null;
  const p = dados.periodos[dados.periodos.length - 1], total = dados.total[p];
  const cod = [...meta.dims[0].categorias].reverse().find((c) => periodoDoSite(c.cod, c.nome)?.periodo === p)?.cod;
  if (!cod || total === undefined || !frequenciaDe(meta)) return null;
  const linhas = await lerValores(meta, { 2: ["PT"] }, [cod]);
  const omissao = Object.fromEntries(dims.map((d) => [d.num, categoriaPorOmissao(d)]));
  const servem = linhas.flatMap((l) => {
    if (l.valor === null || dims.some((d) => d.categorias.length > 1 && l.cats[d.num] === undefined)) return [];
    const fator = l.valor === total ? 1 : l.valor && total ? 10 ** Math.round(Math.log10(total / l.valor)) : 0;
    if (!fator || ![1, 1e3, 1e6].includes(fator) || Math.abs(l.valor * fator - total) > Math.abs(total) * 1e-6) return [];
    return [{ fator, escolhas: Object.fromEntries(dims.map((d) => [d.num, l.cats[d.num] ?? d.categorias[0].cod])), n: dims.filter((d) => l.cats[d.num] === omissao[d.num]).length }];
  }).sort((a, b) => b.n - a.n);
  // Só há filtros se a combinação da página for certa (uma só, ou a que tem todos os totais)
  if (!servem.length || (servem.length > 1 && servem[0].n === servem[1].n)) return null;
  return { meta, escolhas: servem[0].escolhas, fator: servem[0].fator };
}

export function MapaFiltros({ dados, nome }: { dados: MapaDados; nome: string }) {
  const varcd = /ine\.pt\/xurl\/indx\/(\d{7})/.exec(dados.url)?.[1] ?? null;
  const raiz = useRef<HTMLDivElement>(null);
  const [base, setBase] = useState<Base | null>(null);
  const [escolhas, setEscolhas] = useState<Record<number, string>>({});
  const [outro, setOutro] = useState<MapaDados | null>(null);
  const [estado, setEstado] = useState<"" | "a-ler" | "sem" | "erro">("");
  useEffect(() => {
    const el = raiz.current;
    if (!varcd || !el) return;
    let vivo = true;
    const obs = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      obs.disconnect();
      descobrir(dados, varcd).then((b) => { if (vivo && b) { setBase(b); setEscolhas(b.escolhas); } }).catch(() => undefined);
    }, { rootMargin: "500px" });
    obs.observe(el);
    return () => { vivo = false; obs.disconnect(); };
  }, [dados, varcd]);

  const mudado = !!base && Object.keys(base.escolhas).some((k) => base.escolhas[Number(k)] !== escolhas[Number(k)]);
  useEffect(() => {
    if (!base || !mudado) { setOutro(null); setEstado(""); return; }
    const c = new AbortController();
    const nomes = base.meta.dims.slice(2).filter((d) => escolhas[d.num] !== base.escolhas[d.num]).map((d) => d.categorias.find((x) => x.cod === escolhas[d.num])?.nome).filter(Boolean).join(", ");
    setEstado("a-ler");
    mapaINE(base.meta, escolhas, dados.nivel, dados.frequencia, c.signal).then((m) => {
      if (c.signal.aborted) return;
      if (!m) { setEstado("sem"); return; }
      const f = (o: Record<string, number>) => (base.fator === 1 ? o : Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v * base.fator])));
      setOutro({ ...m, nome: dados.nome && nomes ? `${dados.nome} (${nomes})` : dados.nome, unidade: dados.unidade, casas: dados.casas, ambito: dados.ambito, versao: dados.versao, valores: Object.fromEntries(Object.entries(m.valores).map(([p, v]) => [p, f(v)])), total: f(m.total) });
      setEstado("");
    }).catch(() => { if (!c.signal.aborted) setEstado("erro"); });
    return () => c.abort();
  }, [base, escolhas, mudado, dados]);

  const dims = base?.meta.dims.slice(2).filter((d) => d.categorias.length > 1) ?? [];
  const rotulos = mudado ? dims.filter((d) => escolhas[d.num] !== base!.escolhas[d.num]).map((d) => d.categorias.find((x) => x.cod === escolhas[d.num])?.nome).filter(Boolean) : [];
  return (
    <div ref={raiz}>
      {dims.length > 0 && (
        <div className="efi-barra efi-mapa">
          <p className="efi-titulo"><svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M1.500 4h13M4 8h8M6.500 12h3" /></svg>Filtros</p>
          <div className="efi-lista">
            {dims.map((d) => (
              <div key={d.num} className="efi-filtro" data-mudado={escolhas[d.num] !== base!.escolhas[d.num] || undefined}>
                {d.categorias.length <= 4 && d.categorias.every((c) => c.nome.length < 22)
                  ? <Seletor legenda={d.nome} opcoes={d.categorias.map((c) => ({ valor: c.cod, rotulo: c.nome }))} valor={escolhas[d.num]} onMudar={(v) => setEscolhas((a) => ({ ...a, [d.num]: v }))} />
                  : <ListaPendente rotulo={d.nome} procurar={d.categorias.length > 12} opcoes={d.categorias.map((c) => ({ valor: c.cod, rotulo: c.nome }))} valor={escolhas[d.num]} onMudar={(v) => setEscolhas((a) => ({ ...a, [d.num]: v }))} />}
              </div>
            ))}
            {estado && <p className="efi-estado" role="status">{estado === "a-ler" ? "A ler no INE" : estado === "sem" ? "O INE não publica esta combinação por área." : "O INE não respondeu. O mapa mostra os valores da página."}</p>}
          </div>
        </div>
      )}
      <div className="efi-mapa-corpo" data-a-ler={estado === "a-ler" || undefined}>
        <PorTerritorio key={rotulos.join("|")} dados={outro ?? dados} nome={outro && rotulos.length ? `${dados.nome ?? nome} (${rotulos.join(", ")})` : nome} />
      </div>
    </div>
  );
}
