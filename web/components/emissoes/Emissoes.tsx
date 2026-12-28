"use client";

/**
 * As emissões de cada fábrica, central e companhia aérea portuguesa, ano a ano: o mapa (a área de cada círculo é o que a instalação
 * emitiu), as camadas por setor, que servem de régua dos anos, e a lista das que mais emitem, que troca de ordem à medida que os anos passam.
 */
import { Info, Ler } from "@/components/Info";
import { TituloSeccao } from "@/components/TituloSeccao";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { AreasEmpilhadas, type Camada } from "@/components/graficos/AreasEmpilhadas";
import { LinhaAnos } from "@/components/graficos/LinhaAnos";
import { MapaZoom } from "@/components/MapaZoom";
import type { DadosEmissoes, Instalacao } from "@/lib/emissoesTipos";
import { LUGARES_PONTOS } from "@/lib/lugaresMapa";
import { MAPA_TEMPO, ponto } from "@/lib/mapaTempo";
import { useAnimado } from "@/lib/useAnimado";

const COR: Record<string, { cor: number; fundo: string }> = {
  energia: { cor: 1, fundo: "var(--cat-5)" }, refinacao: { cor: 2, fundo: "var(--s-castanho)" }, cimento: { cor: 3, fundo: "var(--cat-0)" }, aviacao: { cor: 4, fundo: "var(--cat-4)" }, papel: { cor: 5, fundo: "var(--cat-2)" },
  vidro: { cor: 6, fundo: "var(--cat-1)" }, ceramica: { cor: 6, fundo: "var(--cat-3)" }, quimica: { cor: 6, fundo: "var(--cat-6)" }, metal: { cor: 6, fundo: "var(--tinta-3)" }, maritimo: { cor: 6, fundo: "var(--s-oliva)" },
};
const ORDEM = ["energia", "refinacao", "cimento", "aviacao", "papel", "vidro", "ceramica", "quimica", "metal", "maritimo"];
const n0 = (v: number) => Math.round(v).toLocaleString("pt-PT", { useGrouping: "always" }).replace(/\s/g, " ");
const mt = (v: number) => (v >= 1e6 ? `${(v / 1e6).toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: 1, maximumFractionDigits: 1 })} Mt` : v >= 1e4 ? `${n0(v / 1e3)} mil t` : `${n0(v)} t`);
const parte = (i: Instalacao) => (i.lat! < 34 ? "30" : i.lon! < -20 ? "20" : "11");

export function Emissoes({ dados }: { dados: DadosEmissoes }) {
  const anos = useMemo(() => dados.anos.map(String), [dados.anos]);
  const n = anos.length;
  const [k, setK] = useState(n - 1);
  const [setor, setSetor] = useState<string | null>(null);
  const [id, setId] = useState<number | null>(dados.instalacoes[0]?.id ?? null);
  const [toca, setToca] = useState(false);
  const agora = useRef(k);
  agora.current = k;
  const mudar = useCallback((q: number) => { setToca(false); setK(q); }, []);
  useEffect(() => {
    if (!toca) return;
    const t = window.setInterval(() => { if (agora.current >= n - 1) { setToca(false); return; } setK(agora.current + 1); }, 900);
    return () => window.clearInterval(t);
  }, [toca, n]);
  const camadas: Camada[] = useMemo(() => ORDEM.filter((s) => dados.setores[s]).map((s) => ({
    chave: s, nome: dados.setores[s], cor: COR[s].cor, fundo: COR[s].fundo,
    valores: dados.anos.map((_, a) => dados.instalacoes.filter((i) => i.s === s).reduce((t, i) => t + (i.v[a] ?? 0), 0)),
  })), [dados]);
  const total = camadas.reduce((t, c) => t + (!setor || c.chave === setor ? c.valores[k] ?? 0 : 0), 0);
  const vivo = useAnimado(total, 700);
  const doSetor = useMemo(() => dados.instalacoes.filter((i) => !setor || i.s === setor), [dados, setor]);
  const ordem = useMemo(() => doSetor.filter((i) => i.v[k]).sort((a, b) => b.v[k]! - a.v[k]!), [doSetor, k]);
  const topo = ordem.slice(0, 12), maxT = topo[0]?.v[k] ?? 1;
  const noMapa = useMemo(() => dados.instalacoes.filter((i) => i.lat !== undefined).sort((a, b) => Math.max(...b.v.map((v) => v ?? 0)) - Math.max(...a.v.map((v) => v ?? 0))), [dados]);
  const porSituar = useMemo(() => dados.instalacoes.filter((i) => i.lat === undefined && i.s !== "aviacao" && i.s !== "maritimo"), [dados]);
  const raio = (v: number) => Math.sqrt(v / 1e6) * 17;
  const escolhida = dados.instalacoes.find((i) => i.id === id) ?? null;
  // Uma linha por instalação que alguma vez esteve entre as doze primeiras: cada uma desliza para o seu lugar
  const corrida = useMemo(() => {
    const s = new Set<Instalacao>();
    dados.anos.forEach((_, a) => doSetor.filter((i) => i.v[a]).sort((x, y) => y.v[a]! - x.v[a]!).slice(0, 12).forEach((i) => s.add(i)));
    return [...s];
  }, [dados, doSetor]);
  const lugar = new Map(ordem.map((i, p) => [i, p]));
  return (
    <div className="emi">
      <div className="emi-cima">
        <div className="emi-lado">
          <p className="emi-total"><b>{(vivo / 1e6).toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: 1, maximumFractionDigits: 1 })}</b> <span>milhões de toneladas de CO₂ em <strong>{anos[k]}</strong>{setor ? `, ${dados.setores[setor].toLowerCase()}` : ""}</span></p>
          <AreasEmpilhadas anos={anos} camadas={camadas} atual={k} aoMudar={mudar} escolhida={setor} aoEscolher={setSetor} formatar={mt} rotulo="Emissões por setor" altura={270} passo={3} />
          <div className="emi-comandos">
            <button type="button" className="emi-tocar" aria-label={toca ? "Parar" : "Ver a evolução"} onClick={() => { if (!toca && k >= n - 1) setK(0); setToca(!toca); }}>
              <svg width="16" height="16" viewBox="0 0 18 18" aria-hidden="true">{toca ? <path d="M4 3h3.6v12H4zM10.4 3H14v12h-3.6z" /> : <path d="M4.5 2.6v12.8L15.2 9z" />}</svg>
            </button>
            <ul className="emi-setores" aria-label="Setores">
              {camadas.map((c) => (
                <li key={c.chave}><button type="button" aria-pressed={setor === c.chave} onClick={() => setSetor(setor === c.chave ? null : c.chave)} data-dica={`${c.nome}, ${anos[k]}: ${mt(c.valores[k] ?? 0)}`}><i style={{ background: c.fundo }} aria-hidden="true" />{c.nome}</button></li>
              ))}
            </ul>
          </div>
        </div>
        <figure className="emi-mapa">
          <MapaZoom vista={[0, 6, 640, 628]} max={12} lugares={LUGARES_PONTOS} role="img" aria-label={`Emissões das instalações em ${anos[k]}`}>
            {(["continente", "acores", "madeira"] as const).map((p) => <path key={p} className="emi-terra" d={MAPA_TEMPO[p].d} />)}
            {(["acores", "madeira"] as const).map((p) => { const [x, y, w, h] = MAPA_TEMPO[p].caixa; return <g key={p} className="emi-caixa"><rect x={x} y={y} width={w} height={h} rx="8" /></g>; })}
            {noMapa.map((i) => {
              const v = i.v[k] ?? 0;
              const [x, y] = ponto(parte(i), i.lat!, i.lon!);
              const fora = setor && i.s !== setor;
              return (
                <circle
                  key={i.id} cx={x} cy={y} r={v ? Math.max(raio(v), 1.6) : 0} className={`emi-ponto${fora ? " fora" : ""}${i.id === id ? " ativo" : ""}`} style={{ fill: COR[i.s]?.fundo }}
                  data-dica={`${i.n}: ${mt(v)}\n${dados.setores[i.s]}, ${i.l}, ${anos[k]}`} onClick={() => setId(i.id)}
                />
              );
            })}
          </MapaZoom>
          <figcaption>
            <span className="emi-escala" aria-hidden="true">{[2e6, 5e5, 5e4].map((v) => <span key={v}><i style={{ width: raio(v) * 1.8, height: raio(v) * 1.8 }} />{mt(v)}</span>)}</span>
            A aviação e os navios não estão representados no mapa.{porSituar.length > 0 && ` Sem localização: ${porSituar.length === 1 ? `uma instalação, a ${porSituar[0].n.replace(/\.$/, "")}` : `${porSituar.length} instalações`}.`}
          </figcaption>
        </figure>
      </div>
      <section aria-labelledby="emi-quem">
        <TituloSeccao id="emi-quem" ler={<>Cada barra é uma instalação e o comprimento corresponde às toneladas de gases com efeito de estufa emitidas nesse ano. A cor é o setor. Toque numa para ver os anos anteriores.</>}>Instalações com mais emissões{setor ? `: ${dados.setores[setor].toLowerCase()}` : ""}, em {anos[k]}</TituloSeccao>
        <div className="emi-corrida" style={{ "--linhas": Math.min(12, topo.length) } as React.CSSProperties}>
          {corrida.map((i) => {
            const p = lugar.get(i) ?? 99, v = i.v[k] ?? 0, dentro = p < 12;
            return (
              <button key={i.id} type="button" className={`emi-linha${i.id === id ? " ativa" : ""}`} data-fora={!dentro || undefined} tabIndex={dentro ? 0 : -1} aria-hidden={!dentro} style={{ "--lugar": Math.min(p, 12) } as React.CSSProperties} onClick={() => setId(i.id)} data-dica={`${i.n}: ${n0(v)} toneladas\n${dados.setores[i.s]}${i.l ? `, ${i.l}` : ""}`}>
                <span className="emi-nome">{i.n}<small>{i.l ?? dados.setores[i.s]}</small></span>
                <span className="emi-barra"><i style={{ width: `${(v / maxT) * 100}%`, background: COR[i.s]?.fundo }} /></span>
                <b>{mt(v)}</b>
              </button>
            );
          })}
        </div>
      </section>
      {escolhida && (
        <section className="emi-ficha" aria-live="polite" style={{ "--emi-cor": COR[escolhida.s]?.fundo } as React.CSSProperties}>
          <header><h2>{escolhida.n}<Info rotulo="Como se lê este gráfico"><Ler>A altura da linha são as toneladas emitidas em cada ano. Passe o rato ou toque para ver o valor.</Ler></Info></h2><p>{dados.setores[escolhida.s]}{escolhida.l ? `, ${escolhida.l}` : ""}{escolhida.t !== escolhida.n ? `. Titular: ${escolhida.t}` : ""}</p></header>
          <LinhaAnos anos={anos} linhas={[{ nome: escolhida.n, valores: escolhida.v, cor: COR[escolhida.s]?.fundo ?? "var(--cat-1)" }]} formatar={mt} rotulo={`Emissões de ${escolhida.n}`} ano={k} aoEscolher={mudar} altura={230} />
        </section>
      )}
    </div>
  );
}
