"use client";

/** Os aeroportos com o nome da ilha, que têm artigo próprio. */
const ILHA: Record<string, string> = { Terceira: "da Terceira", Pico: "do Pico" };
/** O painel de partidas de um aeroporto e, ao lado, o globo com as rotas dele: o mesmo aeroporto e o mesmo ano nos dois. */
import { deLugar } from "@/lib/lugares";
import { useEffect, useMemo, useRef, useState } from "react";

import { BandeiraPais } from "@/components/BandeiraPais";
import { Globo, type Arco, type Pele } from "@/components/globo/Globo";
import type { Ponto } from "@/components/globo/geo";
import { TituloSeccao } from "@/components/TituloSeccao";
import { useLargura } from "@/lib/useLargura";
import { noPainel, type Aeroporto, type Rota } from "@/lib/voosTipos";

import { Palhetas } from "./Palhetas";

const PELE: Pele = { mar: "#20242c", terra: "#454b58", fronteira: "#20242c", grelha: "rgb(255 255 255 / 0.07)", casa: "#ffc72e", carga: "#ffffff", aro: "#3a404c" }, POR_PAGINA = 10;
const n0 = (v: number) => Math.round(v).toLocaleString("pt-PT", { useGrouping: "always" }), painelNum = (v: number) => n0(v).replace(/\s/g, " ");

export function Painel({ anos, aeroportos, rotas, origens, nomes, fonte }: { anos: number[]; aeroportos: Record<string, Aeroporto>; rotas: Rota[]; origens: string[]; nomes: Record<string, string>; fonte: React.ReactNode }) {
  const fim = anos.length - 1, [de, setDe] = useState(origens[0]), [k, setK] = useState(fim), [pag, setPag] = useState(0), [eleito, setEleito] = useState<string | null>(null), [anda, setAnda] = useState(false), [ref, W] = useLargura<HTMLDivElement>(700);
  const regua = useRef<HTMLDivElement>(null);
  // No telemóvel a régua dos anos não cabe toda: anda até ao ano escolhido
  useEffect(() => { const r = regua.current, b = r?.children[k] as HTMLElement | undefined; if (r && b) r.scrollTo({ left: b.offsetLeft - r.offsetLeft - (r.clientWidth - b.offsetWidth) / 2, behavior: "smooth" }); }, [k]);
  useEffect(() => { if (!anda) return; const t = setInterval(() => setK((x) => { if (x >= fim) { setAnda(false); return x; } return x + 1; }), 1300); return () => clearInterval(t); }, [anda, fim]);
  const lista = useMemo(() => rotas.filter((r) => r.de === de && r.v[k] > 0).sort((a, b) => b.v[k] - a.v[k]), [rotas, de, k]), total = lista.reduce((s, r) => s + r.v[k], 0), paginas = Math.max(1, Math.ceil(lista.length / POR_PAGINA)), p = Math.min(pag, paginas - 1);
  const casa = aeroportos[de], cp = useMemo<Ponto>(() => [casa.lon, casa.lat], [casa]), topo = lista.map((r) => r.para).join();
  const arcos = useMemo<Arco[]>(() => { const m = rotas.filter((r) => r.de === de && r.v[k] > 0), maior = Math.max(...m.map((r) => r.v[k]), 1); return m.map((r) => ({ id: r.para, de: cp, para: [aeroportos[r.para].lon, aeroportos[r.para].lat] as Ponto, peso: Math.max(0.9, 4.6 * Math.sqrt(r.v[k] / maior)), cor: "#ffc72e" })); }, [rotas, de, k, cp, aeroportos]);
  const olhar = useMemo<Ponto>(() => { const q = eleito ? aeroportos[eleito] : null; return q ? [(q.lon + cp[0]) / 2, Math.max(-20, Math.min(55, (q.lat + cp[1]) / 2 + 4))] : [cp[0] + (cp[0] < -14 ? 6 : 12), 38]; }, [eleito, aeroportos, cp]);
  const paises = new Map<string, number>(); for (const r of lista) paises.set(aeroportos[r.para].pais, (paises.get(aeroportos[r.para].pais) ?? 0) + r.v[k]);
  const estreito = W < 560, letras = estreito ? 13 : 17, ult = k === fim, escolhe = (a: string) => { setDe(a); setPag(0); setEleito(null); };
  const muda = (r: Rota) => { if (!k) return ""; const a = r.v[k - 1]; if (a < 1000) return ""; const x = Math.round((r.v[k] / a - 1) * 100); return x > 999 ? "+999%" : `${x > 0 ? "+" : x < 0 ? "−" : ""}${Math.abs(x)}%`; };
  return (
    <section className="vo-painel" data-fundo="marinho" aria-labelledby="vo-painel">
      <TituloSeccao id="vo-painel" ler={<>Cada linha é um destino, com os passageiros do ano, os voos por dia e a variação anual. No globo, cada arco é uma dessas rotas, com uma espessura proporcional ao número de passageiros. Escolha o aeroporto e o ano.</>}>{`${lista.length} ${lista.length === 1 ? "destino" : "destinos"} a partir ${ILHA[casa.nome] ?? deLugar(casa.nome)}, em ${anos[k]}`}</TituloSeccao>
      <div className="vo-placas" role="radiogroup" aria-label="Aeroporto" data-sem-imagem="">{origens.map((a) => <button key={a} type="button" role="radio" aria-checked={a === de} onClick={() => escolhe(a)}><b>{aeroportos[a].iata}</b>{aeroportos[a].nome}</button>)}</div>
      <div className="vo-dois">
        <div className="vo-quadro" ref={ref}>
          <div className="vo-topo" aria-hidden="true"><span>Destino</span><span>Passageiros</span>{!estreito && <span>{ult ? "Voos/dia" : ""}</span>}<span>{W < 760 ? "Variação" : "Variação anual"}</span></div>
          <ol start={p * POR_PAGINA + 1}>{Array.from({ length: POR_PAGINA }, (_, i) => { const r = lista[p * POR_PAGINA + i], a = r && aeroportos[r.para]; return (
            <li key={i}><button type="button" disabled={!r} aria-pressed={!!r && r.para === eleito} onClick={() => r && setEleito(r.para === eleito ? null : r.para)}>
              <span className="sr-only">{r ? `${a!.nome}, ${nomes[a!.pais] ?? ""}: ${n0(r.v[k])} passageiros${ult && r.voos ? `, ${(r.voos / 365).toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: 1 })} voos por dia, nos dois sentidos` : ""}` : "Linha vazia"}</span>
              <em aria-hidden="true">{a && <BandeiraPais pais={a.pais} largura={estreito ? 18 : 24} />}</em>
              <Palhetas texto={a ? noPainel(a) : ""} n={letras} atraso={i * 45} /><Palhetas texto={r ? painelNum(r.v[k]) : ""} n={9} atraso={i * 45 + 90} direita />{!estreito && <Palhetas texto={r && ult ? (r.voos / 365).toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: 1, maximumFractionDigits: 1 }) : ""} n={4} atraso={i * 45 + 140} direita />}<Palhetas texto={r ? muda(r) : ""} n={5} atraso={i * 45 + 180} direita classe={!r || muda(r) === "0%" ? "vo-igual" : muda(r).startsWith("−") ? "vo-desce" : "vo-sobe"} /></button></li>); })}</ol>
          <div className="vo-paginas" data-sem-imagem=""><button type="button" onClick={() => setPag((p + paginas - 1) % paginas)} aria-label="Destinos anteriores">←</button><span>{p + 1} de {paginas}</span><button type="button" onClick={() => setPag((p + 1) % paginas)} aria-label="Mais destinos">→</button></div>
        </div>
        <div className="vo-mundo"><Globo arcos={arcos} pele={PELE} olhar={olhar} lado={620} carga="aviao" chave={`${de}-${topo.length}`} escolhido={eleito} centro={undefined}
          cor={(iso) => (iso === "PT" ? "#8d7a3a" : paises.has(iso) ? "#6b7384" : undefined)} dizer={(iso) => (paises.has(iso) ? `${nomes[iso]}: ${n0(paises.get(iso)!)} passageiros` : null)} rotulo={`Globo com as ${lista.length} rotas de ${casa.nome} em ${anos[k]}`} />
          <p className="vo-soma"><b>{n0(total)}</b> passageiros nestas rotas em {anos[k]}, entre chegadas e partidas</p></div>
      </div>
      <div className="vo-tempo" data-sem-imagem=""><button type="button" onClick={() => { if (anda) { setAnda(false); return; } if (k >= fim) setK(0); setAnda(true); }} aria-label={anda ? "Parar" : `Ver de ${anos[0]} até ${anos[fim]}`}><svg viewBox="0 0 24 24" aria-hidden="true">{anda ? <path d="M7 5h4v14H7zM13 5h4v14h-4z" /> : <path d="M8 5v14l11-7z" />}</svg></button>
        <div ref={regua} role="radiogroup" aria-label="Ano">{anos.map((a, i) => <button key={a} type="button" role="radio" aria-checked={i === k} onClick={() => { setAnda(false); setK(i); }}>{a}</button>)}</div></div>
      <p className="org-fonte">{fonte}</p>
    </section>
  );
}
