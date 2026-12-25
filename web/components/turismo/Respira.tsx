"use client";

/** O país a encher e a esvaziar: um círculo por concelho, do tamanho das noites dormidas em cada mês, e o ano inteiro do concelho escolhido. */
import { useMemo, useState } from "react";

import { Correr } from "@/components/graficos/Correr";
import { Info, Ler } from "@/components/Info";
import { ListaPendente } from "@/components/ListaPendente";
import { MapaZoom } from "@/components/MapaZoom";
import { Rolo } from "@/components/Rolo";
import { TituloSeccao } from "@/components/TituloSeccao";
import { mesCurto, MESES, mesLongo, num } from "@/lib/turismo";

export interface LugarMes { c: string; n: string; x: number; y: number; v: (number | null)[] }
export function Respira({ meses, lugares, base, caixas, vista }: { meses: string[]; lugares: LugarMes[]; /** O contorno do país, num só traço. */ base: string; caixas: (readonly number[])[]; vista: readonly [number, number, number, number] }) {
  const verao = meses.lastIndexOf(`${meses[meses.length - 1].slice(0, 4)}-08`), [k, setK] = useState(verao < 0 ? meses.length - 1 : verao), [c, setC] = useState("0801"), e = lugares.find((l) => l.c === c)!, maior = useMemo(() => Math.max(...lugares.flatMap((l) => l.v.map((v) => v ?? 0))), [lugares]);
  const total = lugares.reduce((s, l) => s + (l.v[k] ?? 0), 0), m = Number(meses[k].slice(5)) - 1, raio = (v: number | null) => (v ? Math.max(0.7, Math.sqrt(v / maior) * 27) : 0);
  // O último ano com os doze meses de cada concelho
  const ano = useMemo(() => { const a = [...new Set(meses.map((x) => x.slice(0, 4)))].filter((x) => meses.filter((y) => y.startsWith(x)).length === 12).pop()!; return { a, i: meses.indexOf(`${a}-01`) }; }, [meses]), doze = e.v.slice(ano.i, ano.i + 12), topo = Math.max(...doze.map((v) => v ?? 0), 1), cheio = doze.indexOf(topo), sabe = doze.filter((v): v is number => v !== null), vazio = doze.indexOf(Math.min(...sabe)), vezes = topo / Math.max(1, Math.min(...sabe));
  // O tom do mês: do azul do inverno ao amarelo do verão
  const calor = Math.max(0, Math.cos(((m - 7) / 12) * 2 * Math.PI));
  return (
    <section className="tur-respira" data-fundo="azul" aria-labelledby="tur-meses">
      <TituloSeccao id="tur-meses">Enche no verão, esvazia no inverno<Info sobre="este mapa"><Ler>Quanto maior o círculo, mais noites se dormiram nesse concelho nesse mês. Mova a barra ou carregue em tocar para ver os meses passarem. As colunas são os doze meses do concelho escolhido, com o mês do mapa a amarelo.</Ler>Cada círculo é um concelho e a área é o número de noites dormidas nesse mês nos estabelecimentos de alojamento turístico, por portugueses e estrangeiros. Os concelhos com poucos estabelecimentos têm os números protegidos por segredo estatístico em alguns meses e desaparecem do mapa. O último mês ainda é provisório.</Info></TituloSeccao>
      <Correr anos={meses.map(mesCurto)} k={k} setK={setK} ms={330} rotulo="Mês" />
      <div className="tur-respira-corpo">
        <MapaZoom vista={vista} max={9} role="group" aria-label={`Noites dormidas em cada concelho em ${mesLongo(meses[k])}`}>
          {caixas.map((b) => <rect key={b.join()} className="tur-caixa" x={b[0]} y={b[1]} width={b[2]} height={b[3]} rx={6} />)}
          <path d={base} className="tur-terra" />
          {lugares.map((l) => <circle key={l.c} cx={l.x} cy={l.y} r={raio(l.v[k]).toFixed(2)} className="tur-bolha" data-sel={l.c === c || undefined} style={{ fill: `color-mix(in oklab, #ffc72e ${Math.round(28 + calor * 72)}%, #a9c9ff)` }} onClick={() => setC(l.c)} data-dica={`${l.n}\n${l.v[k] === null ? "Dado confidencial" : `${num(l.v[k]!)} noites em ${mesLongo(meses[k])}`}`} />)}
        </MapaZoom>
        <div>
          <p className="tur-total" aria-live="polite"><b><Rolo texto={num(total / 1e6, 1)} sempre /></b><span>milhões de noites em {mesLongo(meses[k])}</span></p>
          <h3><ListaPendente rotulo="Concelho" mostrarRotulo={false} valor={c} onMudar={setC} procurar opcoes={lugares.map((l) => ({ valor: l.c, rotulo: l.n }))} /></h3>
          <ol className="tur-doze">{doze.map((v, i) => <li key={i} data-agora={i === m || undefined} data-dica={v === null ? `${MESES[i]}: dado confidencial` : `${MESES[i]} de ${ano.a}: ${num(v)} noites`} onClick={() => setK(ano.i + i)}><i style={{ height: `${((v ?? 0) / topo) * 150}px` }} /><span>{MESES[i][0].toUpperCase()}</span></li>)}</ol>
          <p className="tur-frase">{sabe.length === 12 && vezes >= 1.3 ? <>Em {MESES[cheio]} de {ano.a} dormiram lá <b>{num(vezes, vezes < 10 ? 1 : 0)} vezes</b> mais pessoas do que em {MESES[vazio]}.</> : sabe.length < 12 ? "Alguns meses estão protegidos por segredo estatístico." : `Em ${ano.a}, teve quase tanta gente no inverno como no verão.`}</p>
        </div>
      </div>
    </section>
  );
}
