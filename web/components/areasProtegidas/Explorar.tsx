"use client";

/** Mapa das áreas protegidas e a ficha da que se escolhe, com o terreno dela recortado em três dimensões. */
import { useMemo } from "react";

import { Info, Ler } from "@/components/Info";
import Link from "@/components/Ligacao";
import { ListaPendente, type OpcaoLista } from "@/components/ListaPendente";
import { MapaZoom } from "@/components/MapaZoom";
import { BlocoTerreno } from "@/components/relevo/BlocoTerreno";
import { type Area, areaTexto, type DadosAreas, GRUPOS, grupoDe, nomeInteiro } from "@/lib/areasProtegidasTipos";
import { alturaDoCume, metros } from "@/lib/relevo";

export interface IlhaForma { id: string; nome: string; caixa: [number, number, number, number] }
export type Lugares = Record<string, { nome: string; slug: string }>;

const MIN = 5.5;
/** Uma área no mapa: a forma e, se for pequena, uma bola que se vê e se acerta com o dedo. */
function NoMapa({ a, escolhida, onEscolher, pequena = MIN }: { a: Area; escolhida: boolean; onEscolher: (id: string) => void; pequena?: number }) {
  const [x0, y0, x1, y1] = a.caixa, p = Math.max(x1 - x0, y1 - y0) < pequena;
  return (
    <g className="ap-area" data-grupo={grupoDe(a.tipo)} data-escolhida={escolhida ? "" : undefined} data-dica={`${nomeInteiro(a)}${a.ha !== null ? `\n${areaTexto(a.ha)}` : ""}`} onClick={() => onEscolher(a.id)}>
      <use href={`#ap-${a.id}`} />
      {p && <circle cx={(x0 + x1) / 2} cy={(y0 + y1) / 2} r={pequena * 0.52} />}
    </g>
  );
}

export function Explorar({ d, ilhas, id, onEscolher, lugares }: { d: DadosAreas; ilhas: IlhaForma[]; id: string; onEscolher: (id: string) => void; lugares: Lugares }) {
  const a = d.areas.find((x) => x.id === id) ?? d.areas[0], acores = a.regiao === "acores";
  const opcoes: OpcaoLista[] = useMemo(() => {
    const nome = (x: Area) => (x.regiao === "acores" ? `Ilha ${nomeInteiro(x).split("Ilha ")[1]}` : x.nome), regiao = { continente: "", madeira: ", na Madeira", acores: ", nos Açores" };
    return GRUPOS.flatMap((g) => d.areas.filter((x) => grupoDe(x.tipo) === g.id).sort((x, y) => x.nome.localeCompare(y.nome, "pt")).map((x) => ({ valor: x.id, rotulo: nome(x), grupo: g.plural, detalhe: `${x.tipo}${regiao[x.regiao]}` })));
  }, [d]);
  const ordem = (r: Area["regiao"]) => d.areas.filter((x) => x.regiao === r).sort((x, y) => (y.ha ?? 0) - (x.ha ?? 0));
  const [cx0, cy0, cx1, cy1] = d.caixa, mad = ilhas.filter((i) => i.id === "madeira" || i.id === "porto-santo"), az = ilhas.filter((i) => !mad.includes(i));
  // Na Madeira, a caixa das duas ilhas com as Desertas; as Selvagens ficam 250 km a sul e escolhem-se na lista
  const doMar = ordem("madeira").filter((x) => !/selvagens/.test(x.id)), mc = [Math.min(...doMar.map((x) => x.caixa[0])), Math.min(...doMar.map((x) => x.caixa[1])), Math.max(...doMar.map((x) => x.caixa[2])), Math.max(...doMar.map((x) => x.caixa[3]))];
  const outra = () => { let k = id; while (k === id) k = d.areas[Math.floor(Math.random() * d.areas.length)].id; onEscolher(k); };
  const fogos = Object.entries(a.ardeu), ardido = fogos.reduce((t, [, v]) => t + v, 0), pior = fogos.sort((x, y) => y[1] - x[1])[0], anos = Array.from({ length: d.fogos[1] - d.fogos[0] + 1 }, (_, i) => d.fogos[0] + i), maxF = Math.max(1, ...Object.values(a.ardeu));
  const vive = a.vive.map((v) => d.especies.find((e) => e.id === v)!).filter(Boolean);
  return (
    <section className="ap-heroi" data-fundo="verde" aria-label="Mapa das áreas protegidas">
      <div className="ap-mapas">
        <MapaZoom className="ap-mapa" vista={`${cx0 - 6} ${cy0 - 6} ${cx1 - cx0 + 12} ${cy1 - cy0 + 12}`} max={10} role="img" aria-label={`Mapa do continente com ${ordem("continente").length} áreas protegidas`}>
          <use href="#ap-continente" className="ap-terra" />
          {ordem("continente").map((x) => <NoMapa key={x.id} a={x} escolhida={x.id === id} onEscolher={onEscolher} />)}
        </MapaZoom>
        <div className="ap-ilhas">
          <svg viewBox={`${mc[0] - 3} ${mc[1] - 3} ${mc[2] - mc[0] + 6} ${mc[3] - mc[1] + 6}`} role="img" aria-label="Mapa das áreas protegidas da Madeira, do Porto Santo e das Desertas">
            {mad.map((i) => <use key={i.id} href={`#ap-ilha-${i.id}`} className="ap-terra" />)}{doMar.map((x) => <NoMapa key={x.id} a={x} escolhida={x.id === id} onEscolher={onEscolher} pequena={3} />)}
          </svg>
          <div className="ap-acores">{az.map((i) => { const [x0, y0, x1, y1] = i.caixa, x = d.areas.find((k) => k.id === `acores-${i.id}`)!; return <button key={i.id} type="button" aria-pressed={x.id === id} aria-label={nomeInteiro(x)} data-dica={nomeInteiro(x)} onClick={() => onEscolher(x.id)}><svg viewBox={`${x0 - 1} ${y0 - 1} ${x1 - x0 + 2} ${y1 - y0 + 2}`} style={{ width: `${(x1 - x0 + 2) * 1.02}px` }} aria-hidden="true"><use href={`#ap-ilha-${i.id}`} className="ap-area" data-escolhida={x.id === id ? "" : undefined} /></svg></button>; })}</div>
        </div>
        <ul className="ap-legenda">{GRUPOS.map((g) => <li key={g.id}><i data-grupo={g.id} />{g.plural}</li>)}</ul>
      </div>
      <div className="ap-ficha">
        <div className="ap-comandos"><ListaPendente rotulo="Área protegida" opcoes={opcoes} valor={id} onMudar={onEscolher} procurar mostrarRotulo={false} /><button type="button" className="ap-outra" onClick={outra}>Outra</button></div>
        <h2>{nomeInteiro(a)}<Info rotulo="Como se lê este mapa"><Ler>Escolha uma área no mapa: as cores indicam se é parque, reserva, paisagem protegida ou monumento natural. Ao lado aparece o terreno em três dimensões e, por baixo, a área ardida em cada ano.</Ler></Info></h2>
        <BlocoTerreno id={acores ? `c-${a.id.slice(7)}` : `a-${a.id}`} rotulo={`O terreno da área ${nomeInteiro(a)} em três dimensões`} cume={a.cume?.[1]} altura={a.cume ? alturaDoCume(a.cume) : null} />
        <dl className="ap-factos">
          {a.ha !== null && <div><dt>Área</dt><dd>{areaTexto(a.ha)}</dd></div>}
          <div><dt>Desde</dt><dd>{a.ano}</dd></div>
          {a.cume && <div><dt>Altitudes</dt><dd>{a.min < 2 ? 0 : metros(a.min).replace(/\s?m$/, "")} a {metros(a.cume[0])}</dd></div>}
          {a.mar !== null && a.mar >= 5 && <div><dt>No mar</dt><dd>{a.mar} %</dd></div>}
          {a.concelhos.length > 0 && <div className="ap-largo"><dt>{a.concelhos.length === 1 ? "Concelho" : "Concelhos"}</dt><dd>{a.concelhos.map((c, i) => <span key={c}>{i > 0 && ", "}{lugares[c] ? <Link href={`/concelhos/${lugares[c].slug}`}>{lugares[c].nome}</Link> : c}</span>)}</dd></div>}
          <div className="ap-largo"><dt>Diploma</dt><dd>{a.dip}</dd></div>
          {vive.length > 0 && <div className="ap-largo"><dt>Entre as espécies registadas</dt><dd>{vive.map((e, i) => <span key={e.id}>{i > 0 && " "}<span className="ap-junto">{e.nome.toLowerCase()}{i < vive.length - 1 && ","}</span></span>)}</dd></div>}
        </dl>
      </div>
      {a.regiao === "continente" && a.ha! > 20 && a.mar! < 60 && (ardido >= 1 ? (
          <div className="ap-fogo"><p>Desde {d.fogos[0]}, arderam <b>{areaTexto(ardido)}</b>{ardido / a.ha! >= 0.1 && <>, o equivalente a <b>{(ardido / a.ha!) >= 1 ? `${(ardido / a.ha!).toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: 1 })} vezes` : `${Math.round((ardido / a.ha!) * 100)} %`}</b> {ardido / a.ha! >= 1 ? "a área" : "da área"}</>}. O pior ano foi {pior[0]}.</p>
            <svg viewBox={`0 0 ${anos.length * 8} 60`} preserveAspectRatio="none" role="img" aria-label={`Área ardida por ano, de ${d.fogos[0]} a ${d.fogos[1]}`}>{anos.map((y, i) => { const v = a.ardeu[y] ?? 0; return <rect key={y} x={i * 8 + 1} width={6} y={v ? 58 - (v / maxF) * 54 : 56.5} height={v ? (v / maxF) * 54 + 2 : 3} rx={1} data-sem={v ? undefined : ""} data-dica={`${y}: ${v ? `${areaTexto(v)}, ${((v / a.ha!) * 100).toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: 1 })} % da área` : "não ardeu"}`} />; })}</svg>
            <p className="ap-fogo-anos"><span>{d.fogos[0]}</span><span>{d.fogos[1]}</span></p></div>
        ) : <p className="ap-fogo-nada">Não há registo de incêndios nesta área desde {d.fogos[0]}.</p>)}
    </section>
  );
}
