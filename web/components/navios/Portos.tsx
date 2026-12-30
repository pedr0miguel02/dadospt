"use client";

/** Quem está e quem vem a caminho dos portos de Lisboa, do Funchal, do Caniçal e do Porto Santo, segundo as administrações dos portos. */
import { useState } from "react";

import { BandeiraPais } from "@/components/BandeiraPais";
import { TituloSeccao } from "@/components/TituloSeccao";
import { nomePais } from "@/lib/paisesMundo";

import { nomeDe } from "./frota";
import { Perfil } from "./Perfil";
import { cabecaDia, chaveNome, demorada, diaDe, horaDe, PORTOS, quando, type Escala, type Familia, type Porto, type Portos } from "./escalas";

const NB = "\u00a0", TODOS = Object.keys(PORTOS) as Porto[];
/** Junta por chave, pela ordem em que aparecem. */
function juntar(v: Escala[], k: (e: Escala) => string): [string, Escala[]][] {
  const m = new Map<string, Escala[]>();
  for (const e of v) m.set(k(e), [...(m.get(k(e)) ?? []), e]);
  return [...m];
}
const Rota = ({ e }: { e: Escala }) => (e.de || e.para ? <span className="nau-rota">{e.de ?? "origem por indicar"}<svg viewBox="0 0 24 10" aria-label="para" role="img"><path d="M1 5h20M17 1.500L21 5l-4 3.500" /></svg>{e.para ?? "destino por indicar"}</span> : null);

function Nome({ e, vivos, ver }: { e: Escala; vivos: Map<string, string>; ver: (id: string) => void }) {
  const id = (e.imo && vivos.get(e.imo)) || vivos.get(chaveNome(e.nome)), b = e.bandeira ? <BandeiraPais pais={e.bandeira} largura={20} /> : null, n = nomeDe(e);
  return <b className="nau-nome" title={e.bandeira ? `Bandeira: ${nomePais(e.bandeira)}` : undefined}>{b}{id ? <button type="button" onClick={() => ver(id)} aria-label={`Ver ${n} no mapa`}>{n}<svg viewBox="0 0 24 24" aria-hidden="true" data-sem-imagem=""><path d="M12 21s6.500-6 6.500-11.200A6.500 6.500 0 0 0 5.500 9.800C5.500 15 12 21 12 21zM12 7.500a2.300 2.300 0 1 0 0 4.600 2.300 2.300 0 1 0 0-4.600" /></svg></button> : n}</b>;
}

export function EscalasPortos({ portos, falha, vivos, ver }: { portos: Portos | null; falha: boolean; vivos: Map<string, string>; ver: (id: string) => void }) {
  const [porto, setPorto] = useState<Porto>("lisboa"), [aba, setAba] = useState<"porto" | "chegadas">("porto"), [tudo, setTudo] = useState(false);
  const agora = horaDe(portos?.t ?? 0), m = portos?.[porto], aqui = (m?.porto ?? []).filter((e) => !demorada(e, agora)), longas = (m?.porto ?? []).filter((e) => demorada(e, agora)), vem = m?.chegadas ?? [];
  // Cada cais com os navios que lá estão, primeiro os que têm mais
  const cais = juntar(aqui, (e) => e.sitio).sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0], "pt")), dias = juntar(vem, (e) => (e.chega ?? "").slice(0, 10));
  const conta = (p: Porto) => (portos?.[p] ? portos[p].porto.filter((e) => !demorada(e, agora)).length + portos[p].chegadas.length : null);
  return (
    <section className="nau-portos" aria-labelledby="nau-portos">
      <TituloSeccao id="nau-portos" fonte="Fonte: Administração do Porto de Lisboa e Administração dos Portos da Região Autónoma da Madeira" ler={<>No porto estão os navios com a escala a decorrer; nas chegadas, os que têm escala marcada: em Lisboa para os próximos 14 dias, na Madeira para as datas que os portos publicam. No Porto de Lisboa, cada navio está desenhado à escala do comprimento registado, e por isso dois navios podem comparar-se a olho. A forma é a do tipo de navio, e não a do próprio navio. O nome com um marcador abre o navio no mapa em direto.</>}>Nos portos</TituloSeccao>
      <div className="nau-escolhas" data-sem-imagem="">
        <div className="nau-abas" role="group" aria-label="Porto">{TODOS.map((p) => <button key={p} type="button" aria-pressed={porto === p} onClick={() => setPorto(p)}>{PORTOS[p].nome}{conta(p) !== null ? <small>{conta(p)}</small> : null}</button>)}</div>
        <div className="nau-abas" role="group" aria-label="Navios a mostrar"><button type="button" aria-pressed={aba === "porto"} onClick={() => setAba("porto")}>No porto{m ? <small>{aqui.length}</small> : null}</button><button type="button" aria-pressed={aba === "chegadas"} onClick={() => setAba("chegadas")}>Chegadas previstas{m ? <small>{vem.length}</small> : null}</button></div>
      </div>
      {!m ? <p className="nau-nada" role="status">{portos || falha ? "O porto não respondeu. A página volta a tentar daqui a dez minutos." : "A receber as escalas…"}</p>
        : aba === "porto" ? (
          <div key={porto} className="nau-cais" data-tudo={tudo || cais.length < 5 || undefined}>
            {cais.map(([sitio, v], i) => (
              <div key={sitio} className="nau-doca" style={{ "--i": i } as React.CSSProperties}>
                <h3>{sitio}</h3>
                <ul>{v.map((e) => (
                  <li key={`${e.nome}${e.chega}`} data-com={e.comprimento ? "" : undefined}>
                    {e.comprimento ? <Perfil familia={e.familia as Familia} comprimento={e.comprimento} /> : null}
                    <div><Nome e={e} vivos={vivos} ver={ver} />
                      {e.tipo ? <span>{e.tipo}, {e.comprimento}{NB}m</span> : null}
                      <Rota e={e} />
                      <span>{e.chegou ? "Entrou" : "Chegada"} {quando(e.chegou ?? e.chega!, agora)}</span>
                      {e.parte && e.parte > agora ? <span>Parte {quando(e.parte, agora)}</span> : null}
                    </div>
                  </li>))}</ul>
              </div>))}
            <button type="button" className="nau-mais" onClick={() => setTudo(true)} data-sem-imagem="">Mostrar os {aqui.length} navios, em {cais.length} cais e terminais</button>
            {!aqui.length && <p className="nau-nada">Nenhum navio com escala a decorrer {PORTOS[porto].em}.</p>}
            {longas.length ? <details className="nau-longas"><summary>Há mais de dois meses no porto: {longas.length} embarcações</summary>
              <ul>{longas.map((e) => <li key={`${e.nome}${e.chega}`}><Nome e={e} vivos={vivos} ver={ver} /><span>{[e.tipo, `desde ${diaDe(e.chegou!, agora)}`].filter(Boolean).join(", ")}</span>{e.motivo ? <span>{e.motivo}</span> : null}</li>)}</ul></details> : null}
          </div>
        ) : (
          <div key={`${porto}c`} className="nau-dias" data-tudo={tudo || dias.length < 5 || undefined}>
            {dias.map(([d, v], i) => (
              <div key={d} className="nau-dia" style={{ "--i": Math.min(i, 8) } as React.CSSProperties}><h3>{cabecaDia(d, agora)}</h3>
                <ol>{v.map((e) => (
                  <li key={`${e.nome}${e.chega}`}><time dateTime={e.chega!}>{e.chega!.slice(11, 16)}</time>
                    <div><Nome e={e} vivos={vivos} ver={ver} /><Rota e={e} /></div>
                    <span>{e.sitio}{e.tipo ? <small>{e.tipo}, {e.comprimento}{NB}m</small> : null}</span><span>{e.parte ? <>Parte {quando(e.parte, agora)}</> : null}</span>
                    {e.comprimento ? <Perfil familia={e.familia as Familia} comprimento={e.comprimento} /> : null}
                  </li>))}</ol></div>))}
            <button type="button" className="nau-mais" onClick={() => setTudo(true)} data-sem-imagem="">Mostrar as {vem.length} chegadas</button>
            {!vem.length && <p className="nau-nada">Nenhuma chegada marcada {PORTOS[porto].em}.</p>}
          </div>)}
      {portos ? <p className="nau-hora">Escalas lidas às {new Date(portos.t).toLocaleTimeString("pt-PT", { hour: "2-digit", minute: "2-digit" })}</p> : null}
    </section>
  );
}
