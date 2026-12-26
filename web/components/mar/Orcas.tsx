"use client";

/** As orcas que se cruzaram com barcos, nos avisos do Instituto Hidrográfico: o sítio de cada uma e os meses em que aparecem. */
import { useMemo, useState } from "react";

import { Info, Ler } from "@/components/Info";
import { type Caixa, MapaZoom } from "@/components/MapaZoom";
import { Seletor } from "@/components/Seletor";
import { TituloSeccao } from "@/components/TituloSeccao";
import type { Orca } from "@/lib/mar";

const MESES = ["Jan.", "Fev.", "Mar.", "Abr.", "Mai.", "Jun.", "Jul.", "Ago.", "Set.", "Out.", "Nov.", "Dez."], VISTA: Caixa = [740, -700, 520, 790];
const dia = (d: string) => new Intl.DateTimeFormat("pt-PT", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${d}T00:00:00Z`));

export function Orcas({ lista, portugal, outros }: { lista: Orca[]; portugal: string; outros: string }) {
  const anos = useMemo(() => [...new Set(lista.map((o) => o.d.slice(0, 4)))].sort(), [lista]), [ano, setAno] = useState("todos"), [mes, setMes] = useState<number | null>(null);
  const doAno = lista.filter((o) => ano === "todos" || o.d.startsWith(ano)), vis = doAno.filter((o) => mes === null || Number(o.d.slice(5, 7)) === mes + 1), por = MESES.map((_, m) => { const q = doAno.filter((o) => Number(o.d.slice(5, 7)) === m + 1); return [q.filter((o) => o.i).length, q.filter((o) => !o.i).length]; }), max = Math.max(1, ...por.map(([a, b]) => a + b));
  const ultima = lista.reduce((a, b) => (b.d > a.d ? b : a)), toques = vis.filter((o) => o.i).length;
  return (
    <section className="oce-seccao" aria-labelledby="oce-orcas">
      <TituloSeccao id="oce-orcas" fonte="Instituto Hidrográfico, avisos à navegação">Encontros entre orcas e embarcações<Info sobre="as orcas"><Ler>Cada ponto é um encontro com orcas: a vermelho quando houve contacto com o barco e a azul quando houve apenas avistamento. As colunas mostram o número por mês.</Ler>Desde 2020, um pequeno grupo de orcas ibéricas aproxima-se de veleiros e empurra o leme. O Instituto Hidrográfico avisa os navegantes sempre que alguém comunica um encontro. Uma interação é quando a orca toca no barco; um avistamento é quando passa perto sem contacto. A lista é a dos avisos à navegação e atualiza-se todos os dias. Os poucos avisos com coordenadas em terra não estão incluídos.</Info></TituloSeccao>
      <div className="oce-orcas">
        <MapaZoom vista={VISTA} max={10} role="img" aria-label="Mapa dos encontros com orcas ao largo do continente" className="oce-orcas-mapa">
          <g transform="rotate(7.8 1110 -350)"><path d={outros} className="oce-outra-terra" /><path d={portugal} className="oce-terra" />
          {vis.filter((o) => o.x > 640).map((o, k) => <circle key={`${o.d}-${k}`} cx={o.x} cy={o.y} r="5.5" className="oce-orca" data-i={o.i} data-dica={`${o.i ? "Interação com um barco" : "Avistamento"}\n${dia(o.d)}`} />)}</g>
        </MapaZoom>
        <div className="oce-orcas-lado">
          <svg viewBox="0 0 260 120" className="oce-orca-desenho" aria-hidden="true"><path d="M252 62c-6-30-52-44-104-42-6-14-14-20-26-20 4 10 4 18 0 26-40 8-72 22-92 26C18 44 8 42 0 44c6 6 8 12 6 20-2 6-2 12 0 18 8-6 16-14 28-16 30 22 84 34 134 30 44-2 80-14 84-34z" fill="#0b1626" /><path d="M250 70c-8 14-34 22-66 24-30 2-64-2-92-10 34 0 48-4 62-14 14 8 40 10 58 4 14-4 28-6 38-4z" fill="#fff" /><path d="M196 44c10-6 24-4 30 2-8 6-22 6-30-2z" fill="#fff" /><path d="M150 84c-6 14-18 24-34 28 0-14 4-24 14-32z" fill="#0b1626" /><path d="M112 30c10 2 22 2 32-2-8 8-22 10-32 2z" fill="#8b98ab" /><circle cx="224" cy="52" r="2.6" fill="#fff" /></svg>
          <p className="oce-orcas-frase" aria-live="polite"><b>{toques}</b> {toques === 1 ? "interação" : "interações"} com barcos e <b>{vis.length - toques}</b> {vis.length - toques === 1 ? "avistamento" : "avistamentos"}{mes !== null ? ` em ${["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"][mes]}` : ""}{ano === "todos" ? ` desde ${anos[0]}` : ` ${mes !== null ? "de" : "em"} ${ano}`}.</p>
          <Seletor legenda="Ano" valor={ano} onMudar={setAno} opcoes={[{ valor: "todos", rotulo: "Todos" }, ...anos.map((a) => ({ valor: a, rotulo: a, curto: `'${a.slice(2)}` }))]} />
          <div className="oce-meses">{por.map(([a, b], m) => <button key={m} type="button" aria-pressed={mes === m} onClick={() => setMes(mes === m ? null : m)} data-dica={`${MESES[m]}\n${a} ${a === 1 ? "interação" : "interações"}\n${b} ${b === 1 ? "avistamento" : "avistamentos"}`}><i style={{ height: `${(b / max) * 100}%` }} /><i data-i="1" style={{ height: `${(a / max) * 100}%` }} /><span>{MESES[m][0]}</span></button>)}</div>
          <p className="oce-chave"><span data-i="1">Interação</span><span data-i="0">Avistamento</span></p>
          <p className="oce-nota">O encontro mais recente foi a {dia(ultima.d)}.</p>
        </div>
      </div>
    </section>
  );
}
