"use client";

/** Situação de cada hospital: o mapa com o tamanho da lista de cada um, a cor pela parte fora do prazo, e uma sala de espera de cem lugares para o escolhido. */
import { useMemo, useState } from "react";

import { ListaPendente } from "@/components/ListaPendente";
import { MapaZoom } from "@/components/MapaZoom";
import { Rolo } from "@/components/Rolo";
import { Seletor } from "@/components/Seletor";
import { Info, Ler } from "@/components/Info";
import { TituloSeccao } from "@/components/TituloSeccao";
import { type Cuidado, type HospitalEspera, mesLongo, mesNome, nomeULS, num, ONDE, pct } from "@/lib/espera";
import { MAPA_TEMPO, ponto } from "@/lib/mapaTempo";
import { LUGARES_PONTOS } from "@/lib/lugaresMapa";

const VISTA = [296, 8, 328, 622] as const;
/** Cinco tons, do mais claro ao mais escuro: quanto mais escuro, maior a parte fora do prazo. */
const TONS: Record<Cuidado, { ate: number[]; cor: string[] }> = {
  cirurgia: { ate: [15, 25, 35, 45], cor: ["#f7c9bb", "#f4a48e", "#ec7355", "#c43f22", "#7d1f0c"] },
  consulta: { ate: [30, 40, 50, 60], cor: ["#f7c9bb", "#f4a48e", "#ec7355", "#c43f22", "#7d1f0c"] },
};
const tom = (q: Cuidado, v: number) => TONS[q].cor[TONS[q].ate.findIndex((a) => v < a) === -1 ? 4 : TONS[q].ate.findIndex((a) => v < a)];

export function Hospitais({ hospitais, meses }: { hospitais: HospitalEspera[]; meses: string[] }) {
  const u = meses.length - 1, [q, setQ] = useState<Cuidado>("cirurgia"), [nome, setNome] = useState("São José");
  const l = useMemo(() => hospitais.flatMap((h) => {
    const [x, y] = ponto("11", h.lat, h.lon), c = h.c[h.c.length - 1];
    if (q === "cirurgia") { const t = h.t[u], d = h.d[u]; return t && d !== null ? [{ h, x, y, n: t, fora: ((t - d) / t) * 100 }] : []; }
    return c && c[2] >= 100 ? [{ h, x, y, n: c[2], fora: ((c[2] - c[3]) / c[2]) * 100 }] : [];
  }).sort((a, b) => b.n - a.n), [hospitais, q, u]);
  const s = l.find((o) => o.h.n === nome) ?? l[0], maior = l[0].n, r = (n: number) => 3.2 + Math.sqrt(n / maior) * 13.5, cadeiras = Math.round(s.fora), c = s.h.c[s.h.c.length - 1];
  const serie = s.h.t, topo = Math.max(...serie.map((v) => v ?? 0), 1), W = 520, H = 92, X = (i: number) => (i / (serie.length - 1)) * W, Y = (v: number) => H - 6 - (v / topo) * (H - 14);
  const linha = (v: (number | null)[]) => v.flatMap((o, i) => (o === null ? [] : [`${X(i).toFixed(1)} ${Y(o).toFixed(1)}`])).join("L");
  return (
    <section className="esp-hospitais" aria-labelledby="esp-onde">
      <TituloSeccao id="esp-onde">Situação de cada hospital<Info sobre="os hospitais"><Ler>Cada círculo é um hospital. O tamanho corresponde ao número de inscritos e a cor à percentagem com o prazo ultrapassado: quanto mais escura, maior. Escolha um hospital: das cem cadeiras, as vermelhas são os inscritos que esperam há mais tempo do que o prazo legal.</Ler>Cada círculo é uma unidade local de saúde ou um instituto de oncologia, desenhado no hospital principal; várias juntam dois ou três hospitais. Nas cirurgias, são considerados os inscritos no fim do mês e os que têm o prazo ultrapassado. Nas consultas, o SNS só publica as realizadas: a página mostra a percentagem das primeiras consultas de especialidade feitas depois do prazo. Os Açores e a Madeira não estão incluídos, porque têm serviços de saúde próprios.</Info></TituloSeccao>
      <div className="esp-escolha">
        <Seletor legenda="Ver" valor={q} onMudar={(v) => setQ(v as Cuidado)} opcoes={[{ valor: "cirurgia", rotulo: "Cirurgias" }, { valor: "consulta", rotulo: "Primeiras consultas" }]} />
        <ListaPendente rotulo="Hospital" valor={s.h.n} onMudar={setNome} procurar opcoes={[...l].sort((a, b) => nomeULS(a.h).localeCompare(nomeULS(b.h), "pt")).map((o) => ({ valor: o.h.n, rotulo: nomeULS(o.h), detalhe: ONDE[o.h.n] }))} />
      </div>
      <div className="esp-grelha">
        <div className="esp-mapa">
          <MapaZoom vista={VISTA} max={10} lugares={LUGARES_PONTOS} role="group" aria-label="Mapa dos hospitais do SNS">
            <path className="esp-terra" d={MAPA_TEMPO.continente.d} />
            {l.map((o) => (
              <g key={o.h.n} className="esp-bola" data-sel={o.h.n === s.h.n || undefined} role="button" tabIndex={0} aria-label={nomeULS(o.h)} aria-pressed={o.h.n === s.h.n} onClick={() => setNome(o.h.n)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setNome(o.h.n); } }}
                data-dica={`${nomeULS(o.h)}: ${num(o.n)} ${q === "cirurgia" ? "inscritos" : "primeiras consultas"}, ${pct(o.fora)} fora do prazo`} style={{ transform: `translate(${o.x.toFixed(2)}px, ${o.y.toFixed(2)}px) scale(var(--zoom-p, 1))` }}>
                <circle r={r(o.n).toFixed(2)} fill={tom(q, o.fora)} />
              </g>
            ))}
          </MapaZoom>
          <ul className="esp-tons" aria-label="Parte fora do prazo">{TONS[q].cor.map((k, i) => <li key={k}><i style={{ background: k }} />{i === 0 ? `Menos de ${TONS[q].ate[0]} %` : i === 4 ? `${TONS[q].ate[3]} % ou mais` : `${TONS[q].ate[i - 1]} a ${TONS[q].ate[i]} %`}</li>)}</ul>
        </div>
        <div className="esp-sala" aria-live="polite">
          <h3>{nomeULS(s.h)}{ONDE[s.h.n] && <small>{ONDE[s.h.n]}</small>}</h3>
          <p className="esp-dez"><b><Rolo texto={pct(s.fora)} sempre /></b><span>{q === "cirurgia" ? "dos inscritos para cirurgia têm o prazo ultrapassado" : "das primeiras consultas fizeram-se depois do prazo"}</span></p>
          <svg className="esp-cadeiras" viewBox="0 0 400 176" role="img" aria-label={`Em cada 100 ${q === "cirurgia" ? "inscritos" : "consultas"}, ${cadeiras} fora do prazo`}>
            {Array.from({ length: 100 }, (_, i) => { const x = (i % 20) * 20 + 2, y = Math.floor(i / 20) * 35 + 2; return <path key={i} data-fora={i < cadeiras || undefined} style={{ transitionDelay: `${(i % 20) * 9 + Math.floor(i / 20) * 24}ms` }} d={`M${x + 2} ${y}h12a3 3 0 0 1 3 3v12h-18v-12a3 3 0 0 1 3-3zM${x - 1} ${y + 17}h18v6h-3v6h-3v-6h-6v6h-3v-6h-3z`} />; })}
          </svg>
          {q === "cirurgia" ? <>
            <dl className="esp-factos"><div><dt>Inscritos em {mesLongo(meses[u])}</dt><dd>{num(s.n)}</dd></div><div><dt>Fora do prazo</dt><dd>{num(s.h.t[u]! - s.h.d[u]!)}</dd></div></dl>
            <figure className="esp-linha"><figcaption><span><i />Inscritos</span><span><i data-fora />Fora do prazo</span></figcaption>
              <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={`Inscritos entre ${mesLongo(meses[0])} e ${mesLongo(meses[u])}`}>
                <path className="esp-l1" d={`M${linha(serie)}`} /><path className="esp-l2" d={`M${linha(serie.map((v, i) => (v === null || s.h.d[i] === null ? null : v - s.h.d[i]!)))}`} />
                {serie.map((v, i) => <rect key={i} x={X(i) - W / serie.length / 2} y={0} width={W / serie.length} height={H} fill="transparent" data-dica={v === null ? undefined : `${mesLongo(meses[i])}: ${num(v)} inscritos, ${num(v - (s.h.d[i] ?? 0))} fora do prazo`} />)}
              </svg><p><span>{mesLongo(meses[0])}</span><span>{mesLongo(meses[u])}</span></p></figure>
          </> : <>
            <dl className="esp-factos"><div><dt>Primeiras consultas de janeiro a {mesNome(c[1])} de {c[0]}</dt><dd>{num(c[2])}</dd></div><div><dt>Depois do prazo</dt><dd>{num(c[2] - c[3])}</dd></div></dl>
            <ol className="esp-anos">{s.h.c.map((a) => <li key={a[0]}><span>{a[0]}</span><i><b style={{ width: pct(((a[2] - a[3]) / a[2]) * 100, 1).replace(",", ".").replace(/\s/g, "") }} /></i><strong>{pct(((a[2] - a[3]) / a[2]) * 100)}</strong></li>)}</ol>
            <p className="esp-nota">Parte das primeiras consultas de cada ano feitas depois do prazo.</p>
          </>}
        </div>
      </div>
    </section>
  );
}
