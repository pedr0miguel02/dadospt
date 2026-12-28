"use client";

/** O que mais exporta cada concelho: o mapa pinta‑se pelo setor do primeiro produto e o concelho escolhido tem a sua própria etiqueta. */
import { useMemo, useState } from "react";

import { MapaValores } from "@/components/graficos/MapaValores";
import { Info } from "@/components/Info";
import { ListaPendente } from "@/components/ListaPendente";
import { TituloSeccao } from "@/components/TituloSeccao";
import { curtos, euros, milhoes, SETORES, type ConcelhoComercio, type Setor } from "@/lib/comercioMundoTipos";

import { CodigoBarras } from "./CodigoBarras";

const CHAVES = Object.keys(SETORES) as Setor[];

export function Concelhos({ ano, concelhos, produtos, nomes, situado, fonte }: { ano: number; concelhos: Record<string, ConcelhoComercio>; produtos: Record<string, { nome: string; setor: Setor }>; nomes: Record<string, string>; situado: number; fonte: React.ReactNode }) {
  const maior = useMemo(() => Object.entries(concelhos).reduce((a, b) => (b[1].exp > a[1].exp ? b : a))[0], [concelhos]), [c, setC] = useState(maior), [pid, setPid] = useState<string | null>(null);
  const { valores, conta } = useMemo(() => { const valores: Record<string, number> = {}, conta = new Map<Setor, number>(); for (const [k, x] of Object.entries(concelhos)) { const p = x.fam[0] && produtos[x.fam[0][0]]; if (!p) continue; valores[k] = CHAVES.indexOf(p.setor); conta.set(p.setor, (conta.get(p.setor) ?? 0) + 1); } return { valores, conta: [...conta].sort((a, b) => b[1] - a[1]) }; }, [concelhos, produtos]);
  const x = concelhos[c], outros = x.exp - x.fam.reduce((s, f) => s + f[1], 0), id = pid && x.fam.some((f) => f[0] === pid) ? pid : x.fam[0]?.[0], eleito = x.fam.find((f) => f[0] === id), p = eleito && produtos[eleito[0]];
  const barras = [...x.fam.map(([f, v]) => ({ id: f, nome: produtos[f].nome, grupo: produtos[f].setor as string, v })), ...(outros > x.exp * 0.005 ? [{ id: "resto", nome: "Outros produtos", grupo: "resto", v: outros }] : [])].sort((a, b) => CHAVES.indexOf(a.grupo as Setor) - CHAVES.indexOf(b.grupo as Setor) || b.v - a.v).sort((a, b) => +(a.id === "resto") - +(b.id === "resto"));
  const lugar = Object.values(concelhos).filter((y) => y.exp > x.exp).length + 1;
  return (
    <section className="vc-concelhos" aria-labelledby="vc-concelhos">
      <TituloSeccao id="vc-concelhos" ler={<>A cor de cada concelho é a família do produto mais exportado. Escolha um concelho para ver a composição das suas exportações: cada barra é um produto e a largura é proporcional ao valor.</>}>Principal produto exportado por cada concelho</TituloSeccao>
      <p className="ep-abre vc-abre">A cor é a do produto mais exportado em cada concelho. Em {conta[0][1]} concelhos é {({ comida: "alimentação, bebidas ou tabaco", moda: "roupa, calçado ou têxteis", metais: "metal, pedra, vidro ou cerâmica", floresta: "papel, cortiça, madeira ou móveis" } as Record<string, string>)[conta[0][0]] ?? SETORES[conta[0][0]].nome.toLowerCase()}.<Info sobre="os concelhos">O INE conta as exportações no concelho da sede da empresa, e não no da fábrica: por isso Lisboa aparece com os combustíveis refinados em Sines. {Math.round(situado * 100)} de cada 100 euros exportados têm concelho; o resto é de empresas sem sede em Portugal. Quando um produto é de tão poucas empresas que as identificava, o INE não o publica.</Info></p>
      <div className="vc-terra">
        <MapaValores valores={valores} cor={(v) => SETORES[CHAVES[v]].cor} escolhido={c} aoEscolher={(k) => { setC(k); setPid(null); }} rotulo="Mapa do produto mais exportado em cada concelho" dica={(k) => { const y = concelhos[k]; return y?.fam[0] ? `${produtos[y.fam[0][0]].nome}, ${curtos(y.fam[0][1])}` : "Sem exportações publicadas"; }}
          legenda={<ul className="vc-legenda">{conta.map(([k, n]) => <li key={k}><i style={{ background: SETORES[k].cor }} />{SETORES[k].nome}<b>{n}</b></li>)}</ul>} />
        <div className="vc-ficha"><div data-sem-imagem=""><ListaPendente rotulo="Concelho" valor={c} onMudar={(k) => { setC(k); setPid(null); }} procurar opcoes={Object.keys(concelhos).filter((k) => nomes[k]).map((k) => ({ valor: k, rotulo: nomes[k] })).sort((a, b) => a.rotulo.localeCompare(b.rotulo, "pt"))} /></div>
          <div className="vc-etiqueta vc-pequena"><div className="vc-de"><p><span>De</span><b>{nomes[c]}</b></p><p><span>Para</span><b>o mundo</b></p></div>
            {barras.length > 0 && <CodigoBarras barras={barras} grupos={{ ...Object.fromEntries(Object.entries(SETORES).map(([a, b]) => [a, b.curto])), resto: "Outros" }} escolhida={id ?? null} aoEscolher={setPid} alto={150} dizer={(b) => `${b.nome}: ${euros(b.v)}`} />}
            <p className="vc-digitos" aria-live="polite">{pid === "resto" ? <><b>{milhoes(outros)}</b> milhões de euros de outros produtos</> : p && <><b>{eleito[1] >= 1 ? milhoes(eleito[1]) : Math.round(eleito[1] * 1000).toLocaleString("pt-PT", { useGrouping: "always" })}</b> {eleito[1] >= 1 ? "milhões" : "mil"} de euros: {p.nome.toLowerCase()}</>}</p></div>
          <dl><div><dt>Exportações</dt><dd>{curtos(x.exp)}</dd></div><div><dt>Importações</dt><dd>{curtos(x.imp)}</dd></div><div><dt>Posição nas exportações</dt><dd>{lugar}.º de {Object.keys(concelhos).length}</dd></div></dl>
          <ol>{x.fam.slice(0, 6).map(([f, v]) => <li key={f} data-aqui={f === id ? "" : undefined}><i style={{ background: SETORES[produtos[f].setor].cor }} /><span>{produtos[f].nome}</span><b>{curtos(v)}</b></li>)}</ol></div>
      </div>
      <p className="org-fonte">{fonte}</p>
    </section>
  );
}
