"use client";

/** Escolhe‑se um país na calçada e tudo muda com ele: a bandeira e o hino, o que o liga a Portugal e o lugar que tem entre os nove. */
import { useEffect, useMemo, useRef, useState } from "react";

import { LinhaAnos } from "@/components/graficos/LinhaAnos";
import { Pano } from "@/components/organizacoes/Pano";
import { TituloSeccao } from "@/components/TituloSeccao";
import { useHino } from "@/components/uniao/tocar";
import { SOM } from "@/lib/hinosDados";
import { SOM_LUSOFONO } from "@/lib/hinosLusofonos";
import { LUSOS, type Luso, type MapaLuso, type MedidaLuso, type Relacao, type Serie } from "@/lib/lusofoniaTipos";

import { Calcada } from "./Calcada";
import { Mapa } from "./Mapa";
import { Pedras } from "./Pedras";

const n0 = (v: number) => Math.round(v).toLocaleString("pt-PT", { useGrouping: "always" }), n1 = (v: number) => v.toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: v < 10 ? 1 : 0 });
const milhoes = (v: number) => (v >= 1 ? `${n1(v)} ${v < 2 ? "milhão" : "milhões"} de euros` : v > 0 ? `${n0(v * 1000)} mil euros` : "nada");
const ultimo = (s: Serie) => { for (let i = s.v.length - 1; i >= 0; i--) if (s.v[i] !== null) return { ano: s.anos[i], v: s.v[i]!, i }; return null; };
/** Uma série a partir do primeiro valor conhecido. */
const desde = (s: Serie): Serie => { const i = s.v.findIndex((x) => x !== null); return i < 0 ? s : { anos: s.anos.slice(i), v: s.v.slice(i) }; };

export function Lusofonia({ mapas, relacoes, medidas, fontes }: { mapas: Record<Luso, MapaLuso>; relacoes: Record<Luso, Relacao>; medidas: MedidaLuso[]; fontes: Record<"pais" | "mapa" | "relacoes" | "medidas", React.ReactNode> }) {
  const [c, setC] = useState<Luso>("BR"), f = LUSOS[c], r = relacoes[c], sopro = useRef(0), som = useMemo(() => (c === "PT" ? SOM.PT : SOM_LUSOFONO[c]), [c]);
  const { toca, falhou, tocar, parar, mudar } = useHino(`/hinos/${c.toLowerCase()}.m4a`, (s) => { sopro.current = +(som[Math.floor(s * 10)] ?? 0) / 9; });
  useEffect(() => { if (!toca) sopro.current = 0; }, [toca]);
  const escolher = (x: Luso) => { if (x === c) return; setC(x); mudar(`/hinos/${x.toLowerCase()}.m4a`); };
  const casa = c === "PT", rs = desde(r.residentes), re = ultimo(r.residentes), ex = ultimo(r.exp)!, im = ultimo(r.imp)!, vo = ultimo(r.voos)!, on = desde(r.onu), ou = ultimo(r.onu);
  return (
    <>
      <Calcada escolhido={c} aoEscolher={escolher} sopro={sopro} />
      <section className="lu-pais" aria-labelledby="lu-pais">
        <TituloSeccao id="lu-pais">{f.nome}</TituloSeccao>
        <div className="lu-palco">
          <Pano iso={c} nome={f.de} sopro={sopro} />
          <div><button type="button" className="lu-tocar" data-sem-imagem="" onClick={() => (toca ? parar() : tocar())} aria-label={toca ? "Parar o hino" : `Ouvir o hino ${f.de}`}><svg viewBox="0 0 24 24" aria-hidden="true">{toca ? <path d="M7 6h3.4v12H7zM13.6 6H17v12h-3.4z" /> : <path d="M8 5v14l11-7z" />}</svg><span><small>Hino</small>{f.hino}</span></button>
            {falhou && <p role="status">Não foi possível reproduzir este hino.</p>}
            <dl key={c}><div><dt>Capital</dt><dd>{f.capital}</dd></div><div><dt>{casa ? "Independência" : "Independência"}</dt><dd>{f.independencia}</dd></div><div><dt>{f.lingua.includes(" ") ? "Línguas oficiais" : "Língua oficial"}</dt><dd>{f.lingua}</dd></div><div><dt>Moeda</dt><dd>{f.moeda}</dd></div></dl></div>
        </div>
        <p className="org-fonte">{fontes.pais}</p>
      </section>
      <Mapa c={c} mapas={mapas} aoEscolher={escolher} fonte={fontes.mapa} />
      <section className="lu-lacos" aria-labelledby="lu-lacos">
        <TituloSeccao id="lu-lacos" ler={<>Cada gráfico tem a sua escala e mostra uma relação entre os dois países em cada ano. Passe o rato ou toque para ver os valores.</>}>{casa ? "Portugal e os outros oito países" : `Portugal e ${f.o}`}</TituloSeccao>
        <div className="lu-quatro">
          <div><h3>Residentes em Portugal</h3><p><b>{re ? n0(re.v) : "–"}</b> {casa ? "pessoas com a nacionalidade de um dos oito" : `pessoas com nacionalidade ${f.gentio}`} viviam em Portugal no começo de {re?.ano}.</p>
            <LinhaAnos anos={rs.anos} linhas={[{ nome: "Residentes", valores: rs.v, cor: "var(--lu-tinta)" }]} formatar={n0} rotulo={casa ? "Residentes em Portugal com a nacionalidade de um dos oito países" : `Residentes em Portugal com nacionalidade ${f.gentio}`} altura={180} /></div>
          <div><h3>Comércio de bens</h3><p>Em {ex.ano}, Portugal exportou {f.a} <b>{milhoes(ex.v)}</b> em bens e importou <b>{milhoes(im.v)}</b>.</p>
            <LinhaAnos anos={r.exp.anos} linhas={[{ nome: "Exportações", valores: r.exp.v, cor: "var(--lu-tinta)" }, { nome: "Importações", valores: r.imp.v, cor: "var(--lu-forte)" }]} formatar={(v) => `${n1(v)} M€`} rotulo={`Exportações e importações de bens entre Portugal e ${casa ? "os outros oito países" : f.o}, em milhões de euros`} altura={180} area={false} /></div>
          <div><h3>Passageiros aéreos</h3>{vo.v > 0 ? <><p><b>{n0(vo.v)}</b> passageiros voaram entre Portugal e {casa ? "esses países" : f.o} em {vo.ano}, nos dois sentidos.</p>
            <LinhaAnos anos={r.voos.anos} linhas={[{ nome: "Passageiros", valores: r.voos.v, cor: "var(--lu-tinta)" }]} formatar={n0} rotulo={`Passageiros entre Portugal e ${casa ? "os outros oito países" : f.o}`} altura={180} /></> : <p>Não há voos diretos registados em {vo.ano}.</p>}</div>
          <div><h3>Votações na ONU</h3><p>{casa ? <>Em {ou?.ano}, os outros oito países votaram da mesma forma que Portugal em <b>{n0(ou?.v ?? 0)}&nbsp;%</b> das votações da Assembleia Geral, em média.</> : <>Em {ou?.ano}, {f.o} votou da mesma forma que Portugal em <b>{n0(ou?.v ?? 0)}&nbsp;%</b> das votações da Assembleia Geral.</>}</p>
            <LinhaAnos anos={on.anos} linhas={[{ nome: "Votos iguais", valores: on.v, cor: "var(--lu-tinta)" }]} formatar={(v) => `${n0(v)}\u00a0%`} rotulo={`Percentagem de votos iguais aos de Portugal na Assembleia Geral da ONU: ${f.nome}`} altura={180} /></div>
        </div>
        <p className="org-fonte">{fontes.relacoes}</p>
      </section>
      <Pedras medidas={medidas} escolhido={c} aoEscolher={escolher} fonte={fontes.medidas} />
    </>
  );
}
