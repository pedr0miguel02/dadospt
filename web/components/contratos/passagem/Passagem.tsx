"use client";

/**
 * A passagem de ano contratada pelo Estado: o céu à meia-noite, com um fogo por contrato, o mapa dos concelhos, uma taça por ano, a contagem
 * decrescente das assinaturas e quem compra e vende. O país vem época a época num ficheiro à parte e cada concelho no seu, só quando fazem falta.
 */
import { useCallback, useEffect, useMemo, useState } from "react";

import { Correr } from "@/components/graficos/Correr";
import { Info } from "@/components/Info";
import { MapaZoom } from "@/components/MapaZoom";
import { Rolo } from "@/components/Rolo";
import { Seletor } from "@/components/Seletor";
import { TituloSeccao } from "@/components/TituloSeccao";
import { euros } from "@/lib/euros";
import { urlBase } from "@/lib/lupaTipos";
import { geometria, type Geometria } from "@/lib/mapaTerritorio";
import type { ContratoNatal, EpocaNatal, LinhaNatal, PaisNatal } from "@/lib/natalTipos";
import { type Modo, noite, type PaisPassagem, TIPOS, type VistaPassagem } from "@/lib/passagemTipos";
import { ROTULOS_CONCELHOS } from "@/lib/rotulosConcelhos";

import { Ceu } from "./Ceu";
import { Contagem } from "./Contagem";
import { IconeFogo, TRACOS } from "./Fogos";
import { Tacas } from "./Tacas";

const n0 = (v: number) => v.toLocaleString("pt-PT", { maximumFractionDigits: 0, useGrouping: "always" }), certo = (v: number) => (v < 100_000 ? `${n0(v)} €` : euros(v)), qs = (n: number) => `${n0(n)} ${n === 1 ? "contrato" : "contratos"}`;
const DIA = new Intl.DateTimeFormat("pt-PT", { timeZone: "UTC", day: "numeric", month: "short", year: "numeric" }), dia = (d: string) => DIA.format(new Date(`${d}T12:00:00Z`));
const quem = (e: ContratoNatal[6]) => (e === -1 ? "Pessoa singular" : e === -2 ? "Várias empresas" : e === -3 ? "Fornecedor de outro país" : e);
const curto = (t: string, n: number) => (t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t), LUGARES = new Map(ROTULOS_CONCELHOS.map((r) => [r[0], [r[2], r[3]] as const])), NADA: ContratoNatal[] = [], NO_CEU = 60;
/** Raio do fogo no mapa: a área é proporcional ao valor, com a mesma escala em todos os anos. */
const raio = (v: number) => Math.min(30, Math.max(1.8, Math.sqrt(v / 1_000_000) * 22));

export function Passagem({ epocas, vistas, nomes, ate }: { epocas: number[]; vistas: Record<Modo, VistaPassagem>; nomes: [string, string][]; ate: string }) {
  const u = epocas.length - 1, [k, setK] = useState(u), [modo, setModo] = useState<Modo>("so"), [lugar, setLugar] = useState("PT"), [tipo, setTipo] = useState<number | null>(null), [eleito, setEleito] = useState<string | null>(null), [pais, setPais] = useState<PaisPassagem | null>(null), [geo, setGeo] = useState<Geometria | null>(null), [fichas, setFichas] = useState<Record<string, ContratoNatal[]>>({}), [quantos, setQuantos] = useState(6);
  const nome = useMemo(() => new Map(nomes), [nomes]), vista = vistas[modo], totais = vista.totais, ano = epocas[k], e: EpocaNatal | null = pais?.[modo][ano] ?? (k === u ? vista.inicial : null);
  useEffect(() => { let vivo = true; void geometria("concelho", null, false).then((g) => { if (vivo) setGeo(g); }); fetch("/dados/passagem-de-ano/pais.json").then((r) => r.json()).then((d: PaisPassagem) => { if (vivo) setPais(d); }).catch(() => {}); return () => { vivo = false; }; }, []);
  useEffect(() => { if (lugar === "PT" || fichas[lugar]) return; let vivo = true; fetch(`/dados/passagem-de-ano/${lugar}.json`).then((r) => (r.ok ? r.json() : [])).then((d: ContratoNatal[]) => { if (vivo) setFichas((f) => ({ ...f, [lugar]: d })); }).catch(() => {}); return () => { vivo = false; }; }, [lugar, fichas]);
  const limpar = useCallback(() => { setEleito(null); setQuantos(6); }, []), escolher = useCallback((c: string) => { setLugar((l) => (l === c ? "PT" : c)); limpar(); }, [limpar]), epoca = useCallback((i: number) => { setK(i); limpar(); }, [limpar]);

  const contratos = useMemo(() => (lugar === "PT" ? e?.maiores ?? NADA : (fichas[lugar] ?? NADA).filter((c) => c[2] === ano && (modo === "tudo" || !c[8]))), [lugar, e, fichas, ano, modo]);
  const porTipo = useMemo(() => (lugar === "PT" ? totais[k] : TIPOS.map((_, i) => contratos.reduce((s, c) => (c[3] === i ? [s[0] + 1, s[1] + c[4]] : s), [0, 0]) as [number, number])), [lugar, totais, k, contratos]);
  const espera = lugar !== "PT" && !fichas[lugar], [qt, vt] = espera ? e?.mapa[lugar] ?? [0, 0] : porTipo.reduce((s, x) => [s[0] + x[0], s[1] + x[1]], [0, 0]), noCeu = useMemo(() => contratos.slice(0, NO_CEU), [contratos]), ficha = eleito ? contratos.find((c) => c[0] === eleito) : null;
  const lista = useMemo(() => (tipo === null ? contratos : contratos.filter((c) => c[3] === tipo)), [contratos, tipo]), sitio = lugar === "PT" ? "Portugal" : nome.get(lugar) ?? "";
  const semSitio = useMemo(() => { const t = totais[k].reduce((s, x) => [s[0] + x[0], s[1] + x[1]], [0, 0]); return e ? Object.values(e.mapa).reduce((s, x) => [s[0] - x[0], s[1] - x[1]], t) : [0, 0]; }, [totais, k, e]);
  const dica = useCallback((c: ContratoNatal) => `${certo(c[4])}\n${curto(c[7] || TIPOS[c[3]].nome, 90)}\n${c[5]}\n${quem(c[6])}`, []);

  return (
    <>
      <section className="parlamento-seccao psg-aceso" aria-labelledby="psg-ceu">
        <TituloSeccao id="psg-ceu">
          A passagem de ano de {noite(ano)}{lugar === "PT" ? "" : `: ${sitio}`}
          <Info sobre="o céu e o mapa">No céu, cada fogo é um contrato: a cor e a forma dizem para que serve e a área, quanto custou, à escala do maior que está no céu. No país mostram-se os {NO_CEU} maiores. No mapa, a área de cada fogo é a soma dos contratos executados no concelho, com a mesma escala em todos os anos; nos Açores rebentam depois, porque lá a meia-noite chega uma hora mais tarde. O concelho é o do local de execução que a entidade registou ou, quando uma câmara não o registou, o dessa câmara. Os outros contratos sem concelho, ou com vários, só contam no país. Valores sem IVA.</Info>
        </TituloSeccao>
        <div className="psg-noite">
          <div className="psg-comandos" data-sem-imagem>
            <label><span>Onde</span><select value={lugar} onChange={(x) => { setLugar(x.target.value); limpar(); }}><option value="PT">Todo o país</option>{nomes.map(([c, n]) => <option key={c} value={c}>{n}</option>)}</select></label>
            <Seletor legenda="Contratos" valor={modo} onMudar={(v) => { setModo(v as Modo); limpar(); }} opcoes={[{ valor: "so", rotulo: "Só da passagem de ano" }, { valor: "tudo", rotulo: "Com os que juntam o Natal" }]} />
          </div>
          <div className="psg-quadro">
            <div className="psg-valor" aria-live="polite"><b><Rolo texto={certo(vt)} sempre /></b><span>em {qs(qt)}{k === u ? `, publicados até ${dia(ate)}` : ""}</span></div>
            <Ceu chave={`${ano}${lugar}${modo}${espera || !e ? "" : "p"}`} dia={String(ano)} espera={espera || !e} contratos={noCeu} tipo={tipo} eleito={eleito} aoEscolher={(id) => setEleito((x) => (x === id ? null : id))} dica={dica} rotulo={`Os contratos da passagem de ano: ${sitio}, ${noite(ano)}`} vazio="Sem contratos no Portal BASE para esta noite" />
          </div>
          <div className="psg-epocas"><Correr anos={epocas.map(noite)} k={k} setK={epoca} ms={5200} rotulo="Passagem de ano" /></div>
          <p className="psg-ficha" data-vazia={ficha ? undefined : ""}>
            {ficha ? <><IconeFogo c={ficha[3]} t={30} /><span><a href={urlBase(ficha[0])} rel="noopener">{ficha[7] || "Contrato com uma pessoa singular"}</a><small>{ficha[5]} contratou {quem(ficha[6])}, {dia(ficha[1])}</small></span><b>{certo(ficha[4])}</b></>
              : <span>{contratos.length ? <>Cada fogo é um contrato{contratos.length > NO_CEU ? ` dos ${NO_CEU} maiores` : ""}. O maior: {certo(contratos[0][4])}, {contratos[0][5]}.</> : espera ? "" : "Escolha outro ano ou outro concelho."}</span>}
          </p>
          <div className="psg-baixo">
            <div className="psg-mapa">
              {geo ? (
                <MapaZoom vista={geo.vista} max={9} role="group" aria-label={`O valor dos contratos da passagem de ano de ${noite(ano)} em cada concelho`}>
                  {geo.caixas.map((c) => <rect key={c.codigo} className="mapa-caixa" x={c.caixa[0]} y={c.caixa[1]} width={c.caixa[2]} height={c.caixa[3]} rx={6} aria-hidden="true" />)}
                  {geo.formas.map((f) => { const x = e?.mapa[f.codigo]; return <path key={f.codigo} d={f.d} fillRule="evenodd" className={`psg-terra${f.codigo === lugar ? " eleita" : ""}`} data-dica={`${f.nome}\n${x ? `${certo(x[1])}\n${qs(x[0])}` : "Sem contratos para esta noite"}`} onClick={() => escolher(f.codigo)} />; })}
                  <g className="psg-fogos-mapa">
                    {geo.formas.map((f) => { const p = LUGARES.get(f.codigo), v = e?.mapa[f.codigo]?.[1] ?? 0, r = v ? raio(v) : 0; return p && <g key={f.codigo} className={f.codigo.startsWith("4") ? "acores" : undefined} style={{ transform: `translate(${p[0]}px, ${p[1]}px) scale(${r})` }}><circle r={1} className="halo" /><path d={TRACOS[0][0]} strokeWidth={0.05} /><path d={TRACOS[0][1]} strokeWidth={0.12} /></g>; })}
                  </g>
                </MapaZoom>
              ) : <div className="psg-espera" />}
              {semSitio[0] > 0 && <p className="psg-semsitio">Fora do mapa, sem concelho no registo ou com vários: {certo(semSitio[1])}, em {qs(semSitio[0])}.</p>}
            </div>
            <ul className="psg-tipos">
              {TIPOS.map((c, i) => <li key={c.id}><button type="button" aria-pressed={tipo === i} className={tipo !== null && tipo !== i ? "fora" : undefined} onClick={() => { setTipo(tipo === i ? null : i); limpar(); }} data-dica={`${c.nome}\n${certo(porTipo[i][1])}, em ${qs(porTipo[i][0])}\n${vt ? ((porTipo[i][1] / vt) * 100).toLocaleString("pt-PT", { maximumFractionDigits: 1 }) : 0} % do valor`}><IconeFogo c={i} t={28} /><span>{c.nome}</span><b>{certo(porTipo[i][1])}</b><i style={{ "--p": vt ? porTipo[i][1] / vt : 0, background: c.cor } as React.CSSProperties} /></button></li>)}
            </ul>
          </div>
        </div>
        {lista.length > 0 && (
          <div className="psg-lista" data-sem-imagem>
            <h3>{tipo === null ? "Os maiores contratos" : TIPOS[tipo].nome}<span>{sitio}, {noite(ano)}</span></h3>
            <ol>{lista.slice(0, quantos).map((c) => <li key={c[0]} className={c[0] === eleito ? "eleito" : undefined}><span className="fundo"><IconeFogo c={c[3]} t={26} /></span><div><a href={urlBase(c[0])} rel="noopener">{c[7] || `${TIPOS[c[3]].nome}: contrato com uma pessoa singular`}</a><p>{c[5]}<svg viewBox="0 0 16 10" width="16" height="10" role="img" aria-label="contratou"><path d="M0 5h13M9.5 1.5 13 5l-3.5 3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>{quem(c[6])}{c[8] ? <em>junta outras festas</em> : null}</p></div><b>{certo(c[4])}</b></li>)}</ol>
            {lista.length > quantos && <button type="button" onClick={() => setQuantos(quantos + 16)}>Mostrar mais {n0(Math.min(16, lista.length - quantos))}</button>}
          </div>
        )}
      </section>

      <Tacas epocas={epocas} so={vistas.so.totais} tudo={vistas.tudo.totais} k={k} setK={epoca} juntos={modo === "tudo"} />
      <Contagem dias={vistas.so.dias} comDia={vistas.so.comDia} />
      <Listas ano={ano} e={e ?? vista.inicial} desde={vista.desde} />
    </>
  );
}

function Listas({ ano, e, desde }: { ano: number; e: EpocaNatal; desde: PaisNatal["desde"] }) {
  const [tudo, setTudo] = useState(false), d = tudo ? desde : e;
  const coluna = (titulo: string, l: LinhaNatal[], empresas: boolean) => {
    const max = l[0]?.[1] ?? 1;
    return (
      <div>
        <h3>{titulo}</h3>
        <ol className={empresas ? "empresas" : undefined}>{l.slice(0, 10).map(([n, v, q, z], i) => <li key={n} data-dica={`${n}\n${certo(v)}\n${qs(q)}${z ? ` com ${n0(z)} ${z === 1 ? "entidade" : "entidades"}` : ""}`}><span className="quem">{n}</span><b>{certo(v)}</b><i><em style={{ width: `${(v / max) * 100}%`, transitionDelay: `${i * 30}ms` }} /></i><small>{qs(q)}{z ? `, ${n0(z)} ${z === 1 ? "entidade" : "entidades"}` : ""}</small></li>)}</ol>
      </div>
    );
  };
  return (
    <section className="parlamento-seccao" aria-labelledby="psg-quem">
      <TituloSeccao id="psg-quem">
        Quem paga e quem recebe, {tudo ? "desde 2012" : `em ${noite(ano)}`}
        <Info sobre="as listas">Soma do valor contratual de cada entidade e de cada empresa, sem IVA. Um contrato para vários anos conta inteiro no primeiro. Os contratos com pessoas singulares, com fornecedores de outros países e com várias empresas ao mesmo tempo não entram na lista das empresas. Muitos artistas são contratados através da empresa que os agencia.</Info>
      </TituloSeccao>
      <div className="psg-escolha" data-sem-imagem><Seletor legenda="Período" valor={tudo ? "tudo" : "ano"} onMudar={(v) => setTudo(v === "tudo")} opcoes={[{ valor: "ano", rotulo: noite(ano) }, { valor: "tudo", rotulo: "Desde 2012" }]} /></div>
      <div className="psg-listas">{coluna("Quem contratou mais", d.entidades, false)}{coluna("Quem vendeu mais", d.empresas, true)}</div>
      <p className="parlamento-nota">Fonte: IMPIC, Portal BASE.</p>
    </section>
  );
}
