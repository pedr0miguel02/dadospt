"use client";

/**
 * A sala do Parlamento Europeu, com os 21 lugares dos portugueses acesos. Ao tocar num nome (ou num lugar aceso) vê-se quem é e
 * como tem votado; ao tocar num grupo, acendem-se os lugares todos dele.
 */
import { useMemo, useState } from "react";

import { Info, Ler } from "@/components/Info";
import Link from "@/components/Ligacao";
import { TituloSeccao } from "@/components/TituloSeccao";
import { type DadosEuropeu, dec, type Eurodeputado, type GrupoPE, NOME_GRUPO, num, ORDEM_GRUPOS, partidoPE, PARTIDOS_PE, pct, pct0, slugMep } from "@/lib/europeu";
import { salaDeHoje } from "@/lib/salaEuropeia";
import { useLargura } from "@/lib/useLargura";

import { Regua, Retrato, Simbolo } from "./pecas";

type Medias = DadosEuropeu["resumo"]["medias"];
const estrelas = Array.from({ length: 12 }, (_, i) => { const a = (i * Math.PI) / 6; return [+(Math.sin(a) * 100).toFixed(1), +(-Math.cos(a) * 100).toFixed(1)]; });
const ESTRELA = "M0-8.5 2-2.7 8.1-2.6 3.2 1.1 5 6.9 0 3.4-5 6.9-3.2 1.1-8.1-2.6-2-2.7z";
export const cargoPrincipal = (m: Eurodeputado) => m.cargos.find((c) => !["membro", "suplente"].includes(c.papel)) ?? m.cargos.find((c) => c.tipo === "comissao");

export function Sala({ meps, lugares, total, medias }: { meps: Eurodeputado[]; lugares: Record<GrupoPE, number>; total: number; medias: Medias }) {
  const [quem, setQuem] = useState<number | null>(null), [grupo, setGrupo] = useState<GrupoPE | null>(null), [ref, L] = useLargura<HTMLDivElement>(1100), sala = useMemo(() => salaDeHoje(lugares, meps), [lugares, meps]);
  const k = L < 760 ? 1000 / L : 1000 / (L * 0.62), eu = quem === null ? null : meps[quem], ativos = ORDEM_GRUPOS.filter((g) => meps.some((m) => m.grupo === g && !m.ate));
  const ordem = (g: GrupoPE) => meps.map((m, i) => ({ m, i })).filter((x) => x.m.grupo === g && !x.m.ate).sort((a, b) => PARTIDOS_PE.findIndex((p) => p.sigla === a.m.partido) - PARTIDOS_PE.findIndex((p) => p.sigla === b.m.partido) || a.m.nome.localeCompare(b.m.nome, "pt"));
  const tocar = (i: number) => { setGrupo(null); setQuem((q) => (q === i ? null : i)); }, abrir = (g: GrupoPE) => { setQuem(null); setGrupo((x) => (x === g ? null : g)); };
  const cor = (m: number) => partidoPE(meps[m].partido).escuro, g = grupo ?? eu?.grupo ?? null, cargo = eu && cargoPrincipal(eu), deles = grupo ? ordem(grupo) : [];
  return (
    <section className="eur-sala" data-fundo="marinho" aria-labelledby="eur-quem">
      <TituloSeccao id="eur-quem" fonte="Parlamento Europeu (dados abertos)">{meps.filter((m) => !m.ate).length} lugares em {total}<Info sobre="a sala"><Ler>Cada ponto é um eurodeputado, sentado na fatia do seu grupo político, da esquerda para a direita. Os pontos acesos são os eleitos em Portugal. O lugar exato dentro de cada grupo é ilustrativo: os dados abertos do Parlamento Europeu dizem o grupo de cada um, não a cadeira.</Ler></Info></TituloSeccao>
      <div className="eur-sala-corpo" ref={ref}>
        <div className="eur-hemi" data-escolha={g ? "" : undefined}>
          <svg viewBox="0 0 1000 520" role="img" aria-label={`Os ${total} lugares do Parlamento Europeu: ${ORDEM_GRUPOS.map((x) => `${NOME_GRUPO[x].nome} ${lugares[x]}`).join(", ")}`}>
            <g className="eur-coroa" transform="translate(500 436) scale(0.84)">{estrelas.map(([x, y], i) => <path key={i} d={ESTRELA} transform={`translate(${x} ${y})`} style={{ "--i": i } as React.CSSProperties} />)}</g>
            {sala.map((s, i) => s.m === undefined && <circle key={i} cx={s.x.toFixed(1)} cy={s.y.toFixed(1)} r={(s.r * 0.86).toFixed(1)} data-par={ORDEM_GRUPOS.indexOf(s.g) % 2 || undefined} data-aceso={s.g === g || undefined} onClick={() => abrir(s.g)} />)}
            {sala.map((s, i) => { const m = s.m; return m === undefined ? null : <g key={i} className="eur-luz" data-eu={m === quem || undefined} data-fora={(quem !== null && m !== quem) || (grupo !== null && s.g !== grupo) || undefined} style={{ "--cor": cor(m), "--i": m } as React.CSSProperties} onClick={() => tocar(m)} data-dica={`${meps[m].nome}, ${partidoPE(meps[m].partido).nome}`}><circle cx={s.x.toFixed(1)} cy={s.y.toFixed(1)} r={Math.max(s.r * 2.2, 20 * Math.min(k, 1.8)).toFixed(1)} className="eur-alvo" /><circle cx={s.x.toFixed(1)} cy={s.y.toFixed(1)} r={(s.r * 1.42).toFixed(1)} /></g>; })}
          </svg>
          <p aria-hidden="true"><b key={g ?? "todos"}>{grupo ? lugares[grupo] : meps.filter((m) => !m.ate).length}</b></p>
        </div>
        <div className="eur-quem" aria-live="polite" key={quem ?? grupo ?? "todos"}>
          {eu ? <>
            <div className="eur-quem-nome"><Retrato nome={eu.nome} partido={eu.partido} foto={eu.foto} tamanho={92} /><div><h3>{eu.nome}</h3><p>{partidoPE(eu.partido).nome}, {NOME_GRUPO[eu.grupo].no}{cargo ? <><br />{cargo.papel === "membro" ? `${cargo.curto}` : `${cargo.papel.replace(/^./, (c) => c.toUpperCase())}: ${cargo.curto}`}</> : null}</p></div></div>
            <Regua nome="Esteve nas sessões plenárias" valor={pct(eu.sessoes[0], eu.sessoes[1])} texto={pct0(eu.sessoes[0], eu.sessoes[1])} media={medias.sessoes} dica={`${eu.sessoes[0]} de ${eu.sessoes[1]} sessões\nMédia do Parlamento: ${dec(medias.sessoes)} %`} />
            <Regua nome="Votou nas votações nominais" valor={pct(...eu.votos)} texto={pct0(...eu.votos)} media={medias.votos} dica={`${num(eu.votos[0])} de ${num(eu.votos[1])} votações\nMédia do Parlamento: ${dec(medias.votos)} %`} />
            <Regua nome="Votou como o seu grupo" valor={pct(...eu.leal)} texto={pct0(...eu.leal)} dica={`${num(eu.leal[0])} de ${num(eu.leal[1])} votações`} />
            <Link href={`/parlamento-europeu/${slugMep(eu.nome)}`} className="eur-abrir" data-sem-imagem="">Abrir a página de {eu.nome.split(" ")[0]}</Link>
          </> : grupo ? <>
            <h3>{NOME_GRUPO[grupo].nome}</h3>
            <p>{lugares[grupo]} dos {total} eurodeputados, {pct0(lugares[grupo], total)} da sala. {deles.length === 0 ? "Nenhum é português." : deles.length === 1 ? "Um é português." : `${deles.length} são portugueses.`}</p>
          </> : <>
            <h3>Os portugueses repartem‑se por {ativos.length} dos {ORDEM_GRUPOS.length - 1} grupos</h3>
            <p>No Parlamento Europeu, os eleitos não se sentam por país: juntam‑se aos partidos de outros países com ideias próximas.<span data-sem-imagem=""> Toque num nome ou num ponto aceso.</span></p>
            <ul className="eur-legenda">{PARTIDOS_PE.filter((p) => meps.some((m) => m.partido === p.sigla && !m.ate)).map((p) => <li key={p.sigla} style={{ "--cor": p.escuro } as React.CSSProperties}><i /><Simbolo partido={p.sigla} altura={18} /><b>{meps.filter((m) => m.partido === p.sigla && !m.ate).length}</b></li>)}</ul>
          </>}
        </div>
      </div>
      <div className="eur-bancadas">{ativos.map((x) => (
        <div key={x} style={{ "--n": ordem(x).length } as React.CSSProperties}>
          <button type="button" className="eur-bancada" aria-pressed={grupo === x} onClick={() => abrir(x)}><b>{NOME_GRUPO[x].curto}</b><span>{lugares[x]} lugares</span></button>
          <ul>{ordem(x).map(({ m, i }) => <li key={m.id}><button type="button" aria-pressed={quem === i} onClick={() => tocar(i)}><Retrato nome={m.nome} partido={m.partido} foto={m.foto} tamanho={50} /><span>{m.nome}</span></button></li>)}</ul>
        </div>))}
      </div>
    </section>
  );
}
