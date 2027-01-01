"use client";

/**
 * Os contratos das câmaras municipais, ano a ano: o total de todas em grande, a régua dos anos e a lista das câmaras do ano escolhido.
 * O endereço guarda o ano (?ano=2019). Os outros anos só se pedem quando alguém os escolhe.
 */
import { useCallback, useEffect, useState } from "react";

import { TabelaMunicipios } from "@/components/contratos/TabelaMunicipios";
import { Info, Ler } from "@/components/Info";
import { TituloSeccao } from "@/components/TituloSeccao";
import type { AnoCamaras, LinhaMunicipio } from "@/lib/camarasPorAnoTipos";
import { enderecoAtual, guardarEndereco } from "@/lib/endereco";
import { pedirJson } from "@/lib/pedirJson";

import { Ambito } from "./Nivel";
import "@/components/graficos/mosaico.css";
import "./portada.css";

const NB = "\u00a0";
const n = (x: number) => x.toLocaleString("pt-PT", { useGrouping: "always" }).replace(/\s/g, NB);
const pc = (a: number, b: number) => `${(b ? (a / b) * 100 : 0).toLocaleString("pt-PT", { maximumFractionDigits: 0 })}${NB}%`;
const mil = (v: number) => (v / 1e9).toLocaleString("pt-PT", { maximumFractionDigits: 1, minimumFractionDigits: 1 });
const css = (v: Record<string, string | number>) => v as React.CSSProperties;

export function CamarasPorAno({ anos, inicial, children }: {
  anos: AnoCamaras[]; inicial: LinhaMunicipio[];
  /** A nota com a fonte, por baixo da lista. */
  children: React.ReactNode;
}) {
  const ultimo = anos[anos.length - 1].ano;
  const [ano, setAno] = useState(ultimo), [todos, setTodos] = useState<Record<string, LinhaMunicipio[]> | null>(null), [erro, setErro] = useState(false);
  const pedir = useCallback(() => { setErro(false); pedirJson<Record<string, LinhaMunicipio[]>>("/dados/contratos/camaras-anos.json").then(setTodos).catch(() => setErro(true)); }, []);
  const escolher = useCallback((a: number, guardar = true) => {
    setAno(a);
    if (a !== ultimo) pedir();
    if (!guardar) return;
    const u = enderecoAtual();
    if (a === ultimo) u.searchParams.delete("ano"); else u.searchParams.set("ano", String(a));
    guardarEndereco(u);
  }, [pedir, ultimo]);
  useEffect(() => {
    const p = Number(new URLSearchParams(window.location.search).get("ano"));
    if (p && anos.some((x) => x.ano === p)) escolher(p, false);
  }, [anos, escolher]);
  const i = anos.findIndex((x) => x.ano === ano), a = anos[i], max = Math.max(...anos.map((x) => x.valor)), linhas = ano === ultimo ? inicial : todos?.[ano] ?? null;
  const ligacao = (x: number) => ({ href: x === ultimo ? "/contratos/camaras" : `/contratos/camaras?ano=${x}`, onClick: (e: React.MouseEvent) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); escolher(x); } });
  const passo = (x: AnoCamaras | undefined, d: string) => (x ? <a {...ligacao(x.ano)} aria-label={`Ver ${x.ano}`}><svg viewBox="0 0 20 20" aria-hidden="true"><path d={d} /></svg></a> : <span aria-hidden="true" />);
  return (
    <>
      <section className="ctp" aria-labelledby="cm-ano">
        <div className="ctp-texto">
          <div className="ctp-passo">{passo(anos[i - 1], "M12.5 4 6.5 10l6 6")}<h2 id="cm-ano">{ano}</h2>{passo(anos[i + 1], "m7.5 4 6 6-6 6")}</div>
          <p className="ctp-valor" aria-live="polite"><b>{mil(a.valor)}</b><span>mil milhões de euros em {n(a.n)} contratos das {n(a.camaras)} câmaras</span></p>
          <dl className="ctp-numeros">
            <div><dt>Ajuste direto</dt><dd>{pc(a.ajusteN, a.n)}</dd><dd>dos contratos e {pc(a.ajusteValor, a.valor)} do valor</dd></div>
            <div><dt>Peso no país</dt><dd>{pc(a.valor, a.pais)}</dd><dd>do valor de todos os contratos públicos do ano</dd></div>
          </dl>
        </div>
        <div className="ctp-lado">
          <nav className="ctp-anos" aria-label="Escolher o ano">
            {anos.map((x, k) => (
              <a key={x.ano} {...ligacao(x.ano)} aria-current={x.ano === ano ? "true" : undefined} style={css({ "--h": x.valor / max, "--i": k })} data-dica={`${x.ano}: ${mil(x.valor)}${NB}mil${NB}M€\n${n(x.n)} contratos`}>
                <span className="ctp-coluna"><b>{mil(x.valor)}</b><i><u style={{ flexGrow: 1 - x.ajusteValor / Math.max(x.valor, 1), background: "var(--mz-azul)" }} /><u style={{ flexGrow: x.ajusteValor / Math.max(x.valor, 1), background: "var(--mz-amarelo)" }} /></i></span>
                <small><span>{String(x.ano).slice(0, 2)}</span>{String(x.ano).slice(2)}</small>
              </a>
            ))}
          </nav>
          <ul className="ctp-grupos" aria-label={`O valor de ${ano}, pela forma de contratar`}>
            <li><i style={{ background: "var(--mz-azul)" }} />Outros procedimentos <b>{pc(a.valor - a.ajusteValor, a.valor)}</b></li>
            <li><i style={{ background: "var(--mz-amarelo)" }} />Ajuste direto <b>{pc(a.ajusteValor, a.valor)}</b></li>
          </ul>
        </div>
      </section>

      <section className="parlamento-seccao" aria-labelledby="cm-lista">
        <TituloSeccao id="cm-lista">
          Contratos de cada câmara em {ano}
          <Info sobre="os contratos de cada câmara"><Ler>Cada barra é uma câmara e o comprimento é o valor dos contratos. À direita está a parte do valor contratada por ajuste direto. Pode ordenar por outra medida ou procurar um concelho.</Ler>São os contratos em que a entidade que contrata é o município. Não incluem as empresas municipais, os serviços municipalizados e as freguesias, que registam os seus contratos em nome próprio.</Info>
        </TituloSeccao>
        <Ambito nivel="camaras">Uma linha por câmara municipal, contratos assinados em {ano}</Ambito>
        <p className="lp-intro">Escolha uma câmara para ver os contratos dela, um a um, na página do município.</p>
        {linhas ? <TabelaMunicipios linhas={linhas} /> : erro ? <p className="ct-vazio" role="alert">Não foi possível carregar as câmaras de {ano}. <button type="button" className="ct-mais" onClick={pedir}>Tentar de novo</button></p> : <p className="ct-vazio">A carregar as câmaras de {ano}…</p>}
        {children}
      </section>
    </>
  );
}
