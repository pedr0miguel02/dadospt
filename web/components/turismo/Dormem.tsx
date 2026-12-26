"use client";

/** Escolhe-se um país e vê-se onde é que quem vem de lá dorme; escolhe-se um concelho e vê-se quem lá dorme. */
import { useEffect, useMemo, useState } from "react";

import { BandeiraPais } from "@/components/BandeiraPais";
import { MapaValores } from "@/components/graficos/MapaValores";
import { Info, Ler } from "@/components/Info";
import { ListaPendente } from "@/components/ListaPendente";
import { TituloSeccao } from "@/components/TituloSeccao";
import { type DadosTurismo, ESCOLHER_PAIS, GENTE, num, pct } from "@/lib/turismo";

const LIMITES = [1000, 10000, 50000, 250000];
export function Dormem({ ano, paises, concelhos, nomes }: { ano: number; paises: DadosTurismo["paises"]; concelhos: DadosTurismo["concelhos"]; nomes: Record<string, string> }) {
  const [p, setP] = useState("GB"), [c, setC] = useState("0801"), i = paises.findIndex((x) => x[0] === p);
  useEffect(() => { const ouve = (e: Event) => setP((e as CustomEvent<string>).detail); window.addEventListener(ESCOLHER_PAIS, ouve); return () => window.removeEventListener(ESCOLHER_PAIS, ouve); }, []);
  const valores = useMemo(() => Object.fromEntries(Object.entries(concelhos).map(([k, l]) => [k, l[i]])), [concelhos, i]), soma = Object.values(valores).reduce<number>((s, v) => s + (v ?? 0), 0), topo = useMemo(() => Object.entries(valores).filter(([k, v]) => v && nomes[k]).sort((a, b) => b[1]! - a[1]!), [valores, nomes]);
  const la = concelhos[c] ?? [], totalLa = la.reduce<number>((s, v) => s + (v ?? 0), 0), quem = paises.map((x, j) => ({ c: x[0], n: x[1], v: la[j] ?? 0 })).filter((x) => x.v > 0 && x.c !== "ZZ").sort((a, b) => b.v - a.v).slice(0, 7), classe = (k: string) => { const v = valores[k]; return v ? LIMITES.filter((x) => v >= x).length : undefined; };
  return (
    <section className="tur-dormem" id="tur-dormem" aria-labelledby="tur-onde">
      <TituloSeccao id="tur-onde">Dormidas de {GENTE[p] ?? "estrangeiros"} por concelho<Info sobre="este mapa"><Ler>Escolha um país. No mapa, quanto mais escuro o concelho, mais dormidas de residentes nesse país. As barras são os concelhos com mais dormidas. Na caixa pode escolher um concelho para ver o país de residência dos hóspedes.</Ler>As dormidas de {ano} em cada concelho, por país de residência dos hóspedes. Inclui os hotéis, o alojamento local com dez ou mais camas e o turismo rural. As unidades mais pequenas não estão incluídas, pelo que o número real é superior.</Info></TituloSeccao>
      <div className="tur-paises">{paises.filter((x) => x[0] !== "ZZ").slice(0, 9).map(([k, n]) => <button key={k} type="button" aria-pressed={k === p} onClick={() => setP(k)} aria-label={n} data-dica={n}><BandeiraPais pais={k} largura={30} redonda /></button>)}<ListaPendente rotulo="País" valor={p} onMudar={setP} procurar opcoes={paises.filter((x) => x[0] !== "ZZ").map(([k, n]) => ({ valor: k, rotulo: n }))} /></div>
      <div className="tur-dormem-corpo">
        <MapaValores valores={valores} classe={classe} escolhido={c} aoEscolher={setC} rotulo={`Dormidas de residentes em ${paises[i][1]}`} dica={(_, v) => (v === null ? "Dado confidencial" : v === 0 ? "Nenhuma dormida" : `${num(v)} noites em ${ano}`)}
          legenda={<ul className="tur-classes">{[0, 1, 2, 3, 4].map((j) => <li key={j}><i className={`mapa-${j + 1}`} />{j === 0 ? "Menos de mil noites" : j === 4 ? "250 mil ou mais" : ["", "1 a 10 mil", "10 a 50 mil", "50 a 250 mil"][j]}</li>)}</ul>} />
        <div className="tur-listas">
          <div><h3>{num(soma)} noites em {ano}</h3><ol className="tur-barras">{topo.slice(0, 7).map(([k, v]) => <li key={k} data-sel={k === c || undefined}><button type="button" onClick={() => setC(k)}>{nomes[k]}</button><i><em style={{ width: `${((v! / topo[0][1]!) * 100).toFixed(1)}%` }} /></i><b>{pct((v! / soma) * 100)}</b></li>)}</ol></div>
          <div className="tur-la"><h3>Hóspedes por país de residência em<ListaPendente rotulo="Concelho" mostrarRotulo={false} valor={c} onMudar={setC} procurar opcoes={Object.entries(nomes).filter(([k]) => concelhos[k]).sort((a, b) => a[1].localeCompare(b[1], "pt")).map(([k, n]) => ({ valor: k, rotulo: n }))} /></h3>
            {totalLa ? <ol className="tur-barras" data-la="">{quem.map((x) => <li key={x.c} data-sel={x.c === p || undefined}><button type="button" onClick={() => setP(x.c)}><BandeiraPais pais={x.c} largura={20} />{x.n}</button><i><em style={{ width: `${((x.v / quem[0].v) * 100).toFixed(1)}%` }} /></i><b>{pct((x.v / totalLa) * 100)}</b></li>)}</ol> : <p>Sem dormidas registadas em {ano}.</p>}</div>
        </div>
      </div>
    </section>
  );
}
