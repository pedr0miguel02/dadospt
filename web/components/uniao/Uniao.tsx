"use client";

/**
 * A União Europeia num relance: o fundo é a própria bandeira, e as doze estrelas acendem-se nota a nota quando se
 * ouve o hino. O som é feito no navegador (Web Audio) e só toca quando se carrega no botão.
 */
import { useEffect, useRef, useState } from "react";

import { BandeiraPais } from "@/components/BandeiraPais";
import { Info } from "@/components/Info";
import Link from "@/components/Ligacao";
import { TituloSeccao } from "@/components/TituloSeccao";
import { hojeLisboa } from "@/lib/calendario";
import { ANDAMENTO, calendarioDoHino, frequencia, HINO } from "@/lib/hinoUE";
import { presidenciaDoConselho } from "@/lib/presidenciaUE";

const ESTRELAS = Array.from({ length: 12 }, (_, k) => { const a = (k * 30 - 90) * (Math.PI / 180); return [Math.cos(a) * 120, Math.sin(a) * 120] as const; });
/** Uma estrela de cinco pontas de raio 20, direita, com o traçado oficial (o pentagrama regular). */
const PONTAS = Array.from({ length: 10 }, (_, k) => { const r = k % 2 ? 20 * 0.381966 : 20, a = (k * 36 - 90) * (Math.PI / 180); return `${(Math.cos(a) * r).toFixed(2)} ${(Math.sin(a) * r).toFixed(2)}`; }).join("L");

interface Preside { cargo: string; nome: string; pais: string; url: string }

/** Uma nota: duas ondas suaves, uma à oitava de baixo, que entram depressa e se apagam devagar. */
function toca(ctx: AudioContext, saida: AudioNode, nota: number, quando: number, dura: number) {
  const g = ctx.createGain(); g.connect(saida);
  g.gain.setValueAtTime(0, quando); g.gain.linearRampToValueAtTime(0.9, quando + 0.02); g.gain.exponentialRampToValueAtTime(0.34, quando + dura * 0.7); g.gain.linearRampToValueAtTime(0, quando + dura + 0.12);
  for (const [tipo, oitava, peso] of [["triangle", 1, 0.5], ["sine", 2, 0.12], ["sine", 0.5, 0.3]] as const) {
    const o = ctx.createOscillator(), p = ctx.createGain(); o.type = tipo; o.frequency.value = frequencia(nota) * oitava; p.gain.value = peso; o.connect(p).connect(g); o.start(quando); o.stop(quando + dura + 0.15);
  }
}

export function Uniao({ presidentes, doEuro, hoje }: { presidentes: Preside[]; doEuro: number; hoje: string }) {
  const [nota, setNota] = useState(-1), [dia, setDia] = useState(hoje), [nasceu, setNasceu] = useState(false), parar = useRef<(() => void) | null>(null), ceu = useRef<SVGSVGElement>(null), toca_ = nota >= 0, roda = presidenciaDoConselho(dia);
  // A entrada das estrelas acaba e sai: a imagem de partilha copia a página e voltaria a começá-la
  useEffect(() => { setDia(hojeLisboa()); const h = setTimeout(() => setNasceu(true), 1700); return () => { clearTimeout(h); parar.current?.(); }; }, []);
  const ouvir = () => {
    if (parar.current) { parar.current(); return; }
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext; if (!Ctx) return;
    const ctx = new Ctx(), geral = ctx.createGain(), { inicio, fim } = calendarioDoHino(), t0 = ctx.currentTime + 0.12; let quadro = 0, k = -1;
    geral.gain.value = 0.32; geral.connect(ctx.destination); void ctx.resume();
    HINO.forEach(([n, d], i) => toca(ctx, geral, n, t0 + inicio[i], (d * 60) / ANDAMENTO));
    const acaba = () => { cancelAnimationFrame(quadro); parar.current = null; document.removeEventListener("visibilitychange", escondeu); geral.gain.setTargetAtTime(0, ctx.currentTime, 0.04); setTimeout(() => void ctx.close(), 260); setNota(-1); };
    const escondeu = () => { if (document.hidden) acaba(); };
    // As estrelas seguem o relógio do som, não o do ecrã
    const segue = () => { const t = ctx.currentTime - t0; if (t > fim) { acaba(); return; } let q = k; while (q + 1 < inicio.length && inicio[q + 1] <= t) q++; if (q !== k) { k = q; setNota(q); const e = ceu.current?.children[q % 12]?.firstElementChild; if (e && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) e.animate([{ transform: "scale(1.75)" }, { transform: "scale(1.12)" }], { duration: 420, easing: "cubic-bezier(0.2, 0.9, 0.3, 1)" }); } quadro = requestAnimationFrame(segue); };
    parar.current = acaba; document.addEventListener("visibilitychange", escondeu); setNota(0); quadro = requestAnimationFrame(segue);
  };
  return (
    <section className="uni" data-fundo="azul" aria-labelledby="uni">
      <div className="uni-texto">
        <TituloSeccao id="uni">A União Europeia</TituloSeccao>
        <p className="uni-abre">Começou com seis países, em 1951. Hoje são 27, com mais de 450 milhões de habitantes, e Portugal é um deles desde 1 de janeiro de 1986.</p>
        <dl>
          <div><dt>Bandeira</dt><dd>Doze estrelas em círculo, sinal de unidade. O número não é o dos países.<Info sobre="a bandeira">Foi criada em 1955 pelo Conselho da Europa, uma organização diferente da União, que tem 46 países e trata dos direitos humanos. A União, então Comunidade Europeia, adotou-a em 1985.</Info></dd></div>
          <div><dt>Hino</dt><dd>Hino à Alegria, da Nona Sinfonia de Beethoven, de 1823. Não tem letra.<Info sobre="o hino">É símbolo da União desde 1985. O poema de Schiller que Beethoven pôs em música ficou de fora: o hino é só a música. O que se ouve aqui é essa melodia tocada pelo próprio navegador, e não a gravação oficial.</Info></dd></div>
          <div><dt>Lema</dt><dd>Unida na diversidade</dd></div>
          <div><dt>Dia da Europa</dt><dd>9 de maio, dia em que Robert Schuman propôs, em 1950, a união do carvão e do aço.</dd></div>
          <div><dt>Moeda</dt><dd>O euro, em {doEuro} dos 27 países</dd></div>
        </dl>
      </div>
      <div className="uni-bandeira">
        <svg ref={ceu} data-nasce={nasceu ? undefined : ""} viewBox="-165 -165 330 330" role="img" aria-label="Doze estrelas douradas em círculo, sobre azul">
          {ESTRELAS.map(([x, y], k) => <g key={k} transform={`translate(${x.toFixed(2)} ${y.toFixed(2)})`}><path d={`M${PONTAS}Z`} className="uni-estrela" style={{ "--k": k } as React.CSSProperties} data-acesa={toca_ && nota % 12 === k ? "" : undefined} data-espera={toca_ && nota % 12 !== k ? "" : undefined} /></g>)}
        </svg>
        <button type="button" className="uni-tocar" onClick={ouvir} data-sem-imagem=""><svg viewBox="0 0 24 24" aria-hidden="true">{toca_ ? <path d="M7 6h3.4v12H7zM13.6 6H17v12h-3.4z" /> : <path d="M8 5.2v13.6a.7.7 0 0 0 1.07.6l10.7-6.8a.7.7 0 0 0 0-1.2L9.07 4.6A.7.7 0 0 0 8 5.2z" />}</svg><span>{toca_ ? "Parar" : "Ouvir o hino"}</span></button>
      </div>
      <div className="uni-quem">
        <div className="uni-quem-topo"><h3>Quem preside</h3><Link href="/edificios-da-uniao" className="uni-ligacao" data-sem-imagem="">Visitar os edifícios<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10h11M10.5 5l5 5-5 5" /></svg></Link></div>
        <ul>
          {presidentes.map((p) => <li key={p.nome}><BandeiraPais pais={p.pais} largura={44} redonda /><p><a href={p.url}>{p.nome}</a><span>{p.cargo}</span></p></li>)}
          {roda && <li key="roda"><BandeiraPais pais={roda.codigo} largura={44} redonda /><p><b>{roda.nome}</b><span>Conselho da União, até {roda.ate}</span></p><Info sobre="a presidência do Conselho">Os ministros dos 27 países reúnem‑se no Conselho da União, que muda de presidência de seis em seis meses.{roda.seguinte && ` A seguir vem ${roda.seguinte}.`} Portugal presidiu pela última vez no primeiro semestre de 2021.</Info></li>}
        </ul>
      </div>
      <p className="uni-fonte">Fonte: União Europeia (<a href="https://european-union.europa.eu/principles-countries-history/symbols_pt">símbolos</a> e <a href="https://european-union.europa.eu/institutions-law-budget/leadership/presidents_pt">presidentes</a>) e Decisão (UE) 2016/1316 do Conselho</p>
    </section>
  );
}
