"use client";

/** O terreno de um concelho do continente ou de uma ilha, em três dimensões, com o ponto mais alto e o lugar que ocupa no país. */
import { useMemo, useState } from "react";

import { Info, Ler } from "@/components/Info";
import Link from "@/components/Ligacao";
import { ListaPendente, type OpcaoLista } from "@/components/ListaPendente";
import { Rolo } from "@/components/Rolo";
import { TituloSeccao } from "@/components/TituloSeccao";
import { BlocoTerreno } from "@/components/relevo/BlocoTerreno";
import { alturaDoCume, type Cume, ESCALA_TERRA, metros } from "@/lib/relevo";

export interface Sitio { id: string; slug: string | null; nome: string; grupo: string; cume: Cume; min: number; media: number | null; acima700: number | null }
const n0 = (v: number) => v.toLocaleString("pt-PT", { maximumFractionDigits: 0 });

export function DoConcelho({ sitios }: { sitios: Sitio[] }) {
  const [id, setId] = useState("c-0503"), s = sitios.find((x) => x.id === id) ?? sitios[0];
  const cont = useMemo(() => sitios.filter((x) => x.media !== null), [sitios]), opcoes: OpcaoLista[] = useMemo(() => sitios.map((x) => ({ valor: x.id, rotulo: x.nome, grupo: x.grupo })), [sitios]);
  const posicao = s.media === null ? null : cont.filter((x) => x.media! > s.media!).length + 1, porAlto = useMemo(() => [...cont].sort((a, b) => b.media! - a.media!), [cont]);
  const maior = porAlto[0].media!, outro = () => { let k = id; while (k === id) k = sitios[Math.floor(Math.random() * sitios.length)].id; setId(k); };
  return (
    <section className="rl-concelho" aria-labelledby="rl-concelho">
      <TituloSeccao id="rl-concelho">O terreno do seu concelho<Info sobre="o terreno"><Ler>É o concelho em três dimensões: arraste para o rodar. A cor é a altitude, do verde, mais baixo, ao castanho, mais alto. A altura está exagerada para se ver o relevo.</Ler>O ponto mais alto é o ponto cotado mais alto da altimetria de 1:50 000 da Direção-Geral do Território. Quando o modelo europeu Copernicus mostra um cume mais de 12 metros acima, que não tem cota, usa-se a altitude do modelo, arredondada a cinco metros, e escreve-se «cerca de». As médias são do modelo. Nos Açores e na Madeira mostra-se cada ilha inteira. As alturas do desenho estão aumentadas.</Info></TituloSeccao>
      <div className="rl-concelho-comandos" data-sem-imagem=""><ListaPendente rotulo="Concelho ou ilha" opcoes={opcoes} valor={s.id} onMudar={setId} procurar mostrarRotulo={false} /><button type="button" className="rl-outro" onClick={outro}>Outro ao acaso</button></div>
      <div className="rl-concelho-grelha">
        <BlocoTerreno id={s.id} rotulo={`O terreno de ${s.nome} em três dimensões. O ponto mais alto tem ${alturaDoCume(s.cume)}.`} cume={s.cume[1]} altura={alturaDoCume(s.cume)} preguica />
        <div className="rl-ficha">
          <p className="rl-ficha-nome">{s.nome}</p>
          <p className="rl-ficha-alto"><b><Rolo texto={`${s.cume[4] === 1 ? "≈ " : ""}${n0(s.cume[0])} m`} /></b><span>{s.cume[1] ? `no ponto mais alto, ${s.cume[1]}` : "no ponto mais alto"}</span></p>
          {s.media !== null ? <>
            <dl><div><dt>Ponto mais baixo</dt><dd>{metros(s.min)}</dd></div><div><dt>Altitude média</dt><dd>{metros(s.media)}</dd></div><div><dt>Acima dos 700 metros</dt><dd>{n0(s.acima700!)} %</dd></div></dl>
            <div className="rl-lugar"><p>É o <b>{posicao}.º</b> concelho mais alto dos {cont.length} do continente, pela altitude média.</p>
              <div className="rl-escada" aria-hidden="true">{porAlto.map((x) => <i key={x.id} style={{ height: `${Math.max(3, (x.media! / maior) * 100)}%` }} data-este={x.id === s.id ? "" : undefined} data-dica={`${x.nome}: ${metros(x.media!)}`} onClick={() => setId(x.id)} />)}</div></div>
            <p className="rl-ficha-liga" data-sem-imagem=""><Link href={`/concelhos/${s.slug}`}>Todos os números deste concelho</Link></p>
          </> : <p className="rl-ficha-ilha">É a ilha inteira, com todos os concelhos.</p>}
        </div>
      </div>
      <div className="rl-escala"><span style={{ background: ESCALA_TERRA }} /><p><span>{metros(0)}</span><span>{metros(1000)}</span><span>{metros(2000)}</span></p></div>
    </section>
  );
}
