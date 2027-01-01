"use client";

/**
 * O gráfico das eleições câmara a câmara: em quantas o mês antes de cada eleição teve mais contratos do que em qualquer ano sem eleições,
 * ao lado das que haveria só por coincidência, quais são, e o gráfico da câmara que se escolher.
 */
import { useEffect, useRef, useState } from "react";

import { Info } from "@/components/Info";
import { ListaEscolha } from "@/components/ListaEscolha";
import type { DadosPartidos } from "@/lib/mandatosTipos";
import { pedirJson } from "@/lib/pedirJson";
import { acimaDoAcaso, type EleicoesCamaras, type Tipo } from "@/lib/voltaCamara";

import { GraficoCamara, LerCamara, textoPartido, TIPOS } from "./GraficoCamara";

const n = (x: number) => x.toLocaleString("pt-PT", { useGrouping: "always" }), VISIVEIS = 8;
let pedido: Promise<EleicoesCamaras> | null = null;

export function CamaraACamara({ d }: { d: DadosPartidos }) {
  const [tipo, setTipo] = useState<Tipo>("t"), contas = d.eleicoes[tipo];
  const [ano, setAno] = useState(contas[contas.length - 1].ano), [todas, setTodas] = useState(false);
  const [camara, setCamara] = useState(""), [x, setX] = useState<EleicoesCamaras | null>(null), [erro, setErro] = useState(false);
  const painel = useRef<HTMLDivElement>(null), escolheu = useRef(false);
  const c = contas.find((q) => q.ano === ano) ?? contas[contas.length - 1], maximo = Math.max(...contas.map((q) => q.acima.length / q.camaras), 0.2) * 1.08;
  const nome = new Map(d.camaras.map((q) => [q.c, q.n])), dela = d.camaras.find((q) => q.c === camara);
  const abrir = (k: string) => {
    escolheu.current = true;
    setCamara(k);
    setErro(false);
    pedido ??= pedirJson<EleicoesCamaras>("/dados/contratos/eleicoes.json");
    pedido.then(setX).catch(() => { pedido = null; setErro(true); });
  };
  // Quem escolhe na lista vê logo o gráfico, que fica mais abaixo
  useEffect(() => {
    if (!camara || !x || !escolheu.current) return;
    escolheu.current = false;
    painel.current?.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, [camara, x]);
  const i = dela?.m.findIndex((m) => m[0] === ano) ?? -1, m = dela?.m[i], antes = dela?.m[i - 1];
  return (
    <div className="cac">
      <h3 className="lp-sub">Câmara a câmara<Info sobre="a comparação de cada câmara"><LerCamara /></Info></h3>
      <p className="cac-intro">A média do país esconde o que se passa em cada câmara. Aqui, cada uma compara-se só consigo própria: em quantas é que o mês antes da eleição teve mais contratos do que em qualquer ano sem eleições?</p>
      <div className="es-opcoes cac-tipo" role="group" aria-label="Contratos">{TIPOS.map(([t, r]) => <button key={t} type="button" aria-pressed={t === tipo} onClick={() => setTipo(t)}>{r}</button>)}</div>
      <ol className="cac-anos">
        {contas.map((q, j) => (
          <li key={q.ano}><button type="button" aria-pressed={q.ano === ano} onClick={() => { setAno(q.ano); setTodas(false); }}>
            <b>{q.ano}</b><span className="cac-barra"><i style={{ width: `${(100 * q.acima.length) / q.camaras / maximo}%`, "--i": j } as React.CSSProperties} /><em style={{ left: `${(100 * q.acaso) / q.camaras / maximo}%` }} /></span><span><strong>{n(q.acima.length)}</strong> de {n(q.camaras)}</span>
          </button></li>
        ))}
      </ol>
      <p className="cac-chave"><em aria-hidden="true" />Quantas seriam só por coincidência</p>
      <p className="cac-frase">Antes da eleição de {c.ano}, <b>{n(c.acima.length)}</b> das {n(c.camaras)} câmaras com contratos suficientes assinaram mais do que em qualquer ano sem eleições. Só por coincidência seriam cerca de {n(Math.round(c.acaso))}{acimaDoAcaso(c) ? ": são muito mais do que o acaso explica." : ", por isso o número não permite dizer que a eleição fez diferença."} No mês a seguir, {n(c.depois)} assinaram menos do que em qualquer desses anos.</p>
      <ul className="cac-lista">
        {(todas ? c.acima : c.acima.slice(0, VISIVEIS)).map(([k, q, a, b]) => <li key={k}><button type="button" aria-pressed={k === camara} onClick={() => abrir(k)}><span>{nome.get(k)}</span><b>{n(q)}</b><small>{a === b ? `seriam ${n(a)}` : `seriam ${n(a)} a ${n(b)}`}</small></button></li>)}
      </ul>
      {c.acima.length > VISIVEIS && <button type="button" className="cac-mais" aria-expanded={todas} onClick={() => setTodas(!todas)}>{todas ? "Mostrar menos" : `Mostrar todas (${n(c.acima.length)})`}</button>}
      <p className="cac-aviso">Estar nesta lista não é sinal de irregularidade. Pode haver fundos europeus a terminar, obras planeadas há muito ou simples acaso.</p>
      <div className="cac-escolha"><span>Ver o gráfico de outra câmara</span><ListaEscolha rotulo="Câmara" convite="Escolha uma câmara" longa valor={camara} onEscolher={abrir} opcoes={d.camaras.map((q) => ({ valor: q.c, rotulo: q.n }))} /></div>
      {camara && (
        <div ref={painel} className="cac-painel">
          {x?.camaras[camara] ? <><h4>{nome.get(camara)}, eleição de {ano}</h4><GraficoCamara d={{ anos: x.anos, eleicoes: x.eleicoes, x: x.camaras[camara] }} ano={ano} tipo={tipo} partido={m && textoPartido(m[8], antes && d.p[antes[1]][1], d.p[m[1]][1])} /></> : <p className="cac-espera" role={erro ? "alert" : undefined}>{erro ? "Não foi possível carregar estes dados." : "A carregar…"}</p>}
        </div>
      )}
    </div>
  );
}
