"use client";

/** A abertura da página da ONU: quem vota como Portugal na Assembleia Geral, ano a ano, no mundo visto do Polo Norte. */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { BandeiraPais } from "@/components/BandeiraPais";
import { Info } from "@/components/Info";
import { MundoPolar } from "@/components/onu/MundoPolar";
import { TituloSeccao } from "@/components/TituloSeccao";
import { eraMembro, type MapaMundoONU, nomeNoAno, quemVotava } from "@/lib/onuVotosTipos";

type Ano = Record<string, [number, number]>;
const pct = (x: [number, number]) => (x[0] / x[1]) * 100, MIN = 5;
/** Do quase branco (nunca vota como Portugal) ao azul‑escuro (vota sempre igual). */
const BASE = [[207, 225, 251], [122, 172, 245], [23, 100, 242], [11, 34, 87]] as const;
export function tom(p: number): string { const x = Math.max(0, Math.min(0.9999, p / 100)) * 3, i = Math.floor(x), f = x - i, a = BASE[i], b = BASE[i + 1]; return `rgb(${a.map((v, k) => Math.round(v + (b[k] - v) * f)).join(" ")})`; }

export function Mundo({ mapa, anos, atual, inicial, fonte }: { mapa: MapaMundoONU; anos: number[]; /** O último ano completo. */ atual: number; inicial: Ano; fonte: React.ReactNode }) {
  const [k, setK] = useState(anos.indexOf(atual)), [tudo, setTudo] = useState<Record<number, Ano> | null>(null), [quem, setQuem] = useState<string | null>(null), [anda, setAnda] = useState(false), pediu = useRef(false), ano = anos[k], d = ano === atual ? inicial : tudo?.[ano];
  const pedir = useCallback(() => { if (pediu.current) return; pediu.current = true; fetch("/dados/onu/acordo.json").then((r) => r.json()).then(setTudo).catch(() => { pediu.current = false; }); }, []);
  useEffect(() => { const h = setTimeout(pedir, 2500); return () => clearTimeout(h); }, [pedir]);
  useEffect(() => { if (!anda || !tudo) return; if (k >= anos.length - 1) { setAnda(false); return; } const h = setTimeout(() => setK(k + 1), 330); return () => clearTimeout(h); }, [anda, tudo, k, anos.length]);
  const lista = useMemo(() => Object.entries(d ?? {}).filter(([, x]) => x[1] >= MIN).map(([c, x]) => [c, pct(x)] as const).sort((a, b) => b[1] - a[1]), [d]), mais = lista.slice(0, 5), menos = lista.slice(-5).reverse();
  const pintar = useCallback((iso: string) => {
    if (iso === "PT") return { estado: ano >= 1955 ? "pt" : undefined, dica: "<b>Portugal</b>" }; const c = quemVotava(iso, ano), x = d?.[c], nome = `<b>${nomeNoAno(c, ano)}</b>`;
    if (x && x[1] >= MIN) return { cor: tom(pct(x)), dica: `${nome} votou como Portugal em ${x[0]} de ${x[1]} votações, ${Math.round(pct(x))} %` };
    return { estado: "fora", dica: `${nome} ${eraMembro(c, ano) ? `votou poucas vezes em ${ano}` : `não era membro em ${ano}`}` };
  }, [d, ano]);
  const x = quem ? d?.[quem] : undefined;
  const Fila = ({ nome, l }: { nome: string; l: (readonly [string, number])[] }) => <div className="ou-fila"><h3>{nome}</h3><ul>{l.map(([c, p]) => <li key={c}><button type="button" onClick={() => setQuem(c)} aria-pressed={quem === c} aria-label={`${nomeNoAno(c, ano)}: ${Math.round(p)} %`} data-dica={nomeNoAno(c, ano)}><BandeiraPais pais={c} largura={40} redonda /><b>{Math.round(p)} %</b></button></li>)}</ul></div>;
  return (
    <section className="ou-mundo" data-fundo="azul" aria-labelledby="quem-vota">
      <div className="ou-mundo-texto">
        <h1 data-sem-imagem="">Portugal na ONU</h1>
        <p className="ou-lema" data-sem-imagem="">Portugal entrou nas Nações Unidas a 14 de dezembro de 1955.</p>
        <TituloSeccao id="quem-vota" ler={<>O mapa é o mundo visto do Polo Norte. Quanto mais escuro o país, maior a percentagem de votos iguais aos de Portugal nesse ano. Arraste para rodar o mapa e mova a barra para mudar o ano.</>}>Votos iguais aos de Portugal</TituloSeccao>
        <p className="ou-como">Na Assembleia Geral, cada país tem um voto. Quanto mais escuro o país no mapa, maior a percentagem de votos iguais aos de Portugal.<Info sobre="este mapa">Conta as resoluções da Assembleia Geral adotadas por votação registada em que os dois países votaram: a favor, contra ou abstenção. As adotadas por consenso, que são a maioria, não têm votos registados e não estão incluídas. O mapa abrange do Polo Norte aos 60 graus sul e tem as fronteiras atuais.</Info></p>
        <div className="ou-ano" aria-live={anda ? "off" : "polite"}><b>{ano}</b>
          {x && quem ? <p><strong>{nomeNoAno(quem, ano)}</strong> votou como Portugal em {x[0]} das {x[1]} votações em que participaram os dois.</p> : quem && !x ? <p><strong>{nomeNoAno(quem, ano)}</strong> {eraMembro(quem, ano) ? "não teve votações em comum com Portugal neste ano." : "ainda não era membro da ONU."}</p> : mais.length > 0 && <p>Portugal votou como {doPais(mais[0][0], ano)} em {Math.round(mais[0][1])} % das votações e como {doPais(menos[0][0], ano)} em {Math.round(menos[0][1])} %.</p>}
        </div>
        <div className="ou-filas"><Fila nome="Mais vezes igual" l={mais} /><Fila nome="Menos vezes igual" l={menos} /></div>
        <div className="ou-tempo" data-sem-imagem="">
          <button type="button" onClick={() => { pedir(); if (anda) { setAnda(false); return; } if (k >= anos.length - 1) setK(0); setAnda(true); }} aria-label={anda ? "Parar" : "Ver em cada ano"}><svg viewBox="0 0 24 24" aria-hidden="true">{anda ? <path d="M7 6h3.4v12H7zM13.6 6H17v12h-3.4z" /> : <path d="M8 5.2v13.6a.7.7 0 0 0 1.07.6l10.7-6.8a.7.7 0 0 0 0-1.2L9.07 4.6A.7.7 0 0 0 8 5.2z" />}</svg></button>
          <label><span className="sr-only">Ano</span><input type="range" min={0} max={anos.length - 1} value={k} onPointerDown={pedir} onFocus={pedir} onChange={(e) => { setAnda(false); setK(+e.target.value); }} aria-valuetext={String(ano)} style={{ "--p": k / (anos.length - 1) } as React.CSSProperties} /></label>
          <p aria-hidden="true"><span>{anos[0]}</span><span>{anos.at(-1)}</span></p>
        </div>
        <p className="org-fonte">{fonte}</p>
      </div>
      <div className="ou-globo">
        <MundoPolar mapa={mapa} pintar={pintar} escolhido={quem} onEscolher={(c) => setQuem(quem === quemVotava(c, ano) ? null : quemVotava(c, ano))} inicio={-28} gira rotulo={`O mundo visto do Polo Norte, com a percentagem de votos de cada país iguais aos de Portugal em ${ano}`} />
        <p className="ou-escala" aria-hidden="true"><span>0 %</span><i /><span>100 %</span></p>
      </div>
    </section>
  );
}
const F = new Set("AF AL DE AO SA AR AM AU AT BE BY BO BA BG CI HR DK SK SI ES EE ET FI FR GE GH GR GN GW GQ GY HU IN ID IE IS IT JM JO LV LR LY LT MK MY MR MG MN NA NI NG NO NZ PL RO RU SE CH SY SO TZ TH TN TR UA UG VE ZM CF CD CG ZA KR KP DO CR CO CS SU YU DD".split(" ")), P = new Set("US NL AE PH BS MV SB SC KM".split(" ")), SEM = new Set("AO PT IL MC AD LI SM CU CV MZ ST TL MT CY MA VU TO TV NR KI MU MG SG FJ DJ HN".split(" "));
/** O nome com o artigo: «a Eslovénia», «os Estados Unidos», «Cuba». */
function doPais(c: string, ano: number): string { const n = nomeNoAno(c, ano); return SEM.has(c) ? n : `${P.has(c) ? (["BS", "MV", "SB", "SC", "PH", "KM"].includes(c) ? "as" : "os") : F.has(c) ? "a" : "o"} ${n}`; }
