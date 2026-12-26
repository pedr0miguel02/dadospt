"use client";

/** A página das creches e dos lares: um concelho escolhido vale para as três partes (as cem pessoas, o mapa e os anos). */
import { useEffect, useMemo, useState } from "react";

import { Correr } from "@/components/graficos/Correr";
import { MapaValores } from "@/components/graficos/MapaValores";
import { Info, Ler } from "@/components/Info";
import { ListaPendente } from "@/components/ListaPendente";
import { Rolo } from "@/components/Rolo";
import { Seletor } from "@/components/Seletor";
import { TituloSeccao } from "@/components/TituloSeccao";
import { enderecoAtual, guardarEndereco } from "@/lib/endereco";
import { deLugar } from "@/lib/lugares";
import { num, pct, PRINCIPAIS, RESPOSTAS, type DadosCreches, type LinhaResposta, type Principal, type Rede, type Resposta } from "@/lib/creches";
import { useAnimadoLista } from "@/lib/useAnimado";
import { useLargura } from "@/lib/useLargura";

import { Cem } from "./Cem";

type Concelhos = DadosCreches["concelhos"];
const FONTE = "Carta Social, Ministério do Trabalho, Solidariedade e Segurança Social";

/** Lugares e inscritos ao longo dos anos: a distância entre as duas linhas são os lugares por ocupar. */
function Anos({ anos, linhas, tipo }: { anos: number[]; linhas: (LinhaResposta | null)[]; tipo: Principal }) {
  const [caixa, L] = useLargura<HTMLDivElement>(720), curto = L < 520, A = curto ? 270 : 330, m = { e: 8, d: 8, c: 34, b: 34 }, [sel, setSel] = useState(anos.length - 1);
  const v = useAnimadoLista(linhas.flatMap((l) => [l?.[1] ?? 0, l?.[2] ?? 0]), 620), topo = Math.max(...v, 1) * 1.04, a0 = anos[0], a1 = anos[anos.length - 1];
  const X = (a: number) => m.e + 22 + ((L - m.e - m.d - 44) * (a - a0)) / (a1 - a0), Y = (x: number) => m.c + (A - m.c - m.b) * (1 - x / topo);
  const lug = anos.map((_, k) => v[2 * k]), ins = anos.map((_, k) => v[2 * k + 1]), fio = (l: number[]) => l.map((x, k) => `${k ? "L" : "M"}${X(anos[k]).toFixed(1)} ${Y(x).toFixed(1)}`).join("");
  const area = `${fio(lug)}${[...ins].reverse().map((x, k) => `L${X(anos[anos.length - 1 - k]).toFixed(1)} ${Y(x).toFixed(1)}`).join("")}Z`, base = `${fio(ins)}L${X(a1)} ${A - m.b}L${X(a0)} ${A - m.b}Z`;
  const s = linhas[sel], t = RESPOSTAS[tipo], larg = (k: number) => { const e = k ? (X(anos[k]) + X(anos[k - 1])) / 2 : 0, d = k < anos.length - 1 ? (X(anos[k]) + X(anos[k + 1])) / 2 : L; return [e, d - e]; };
  return (
    <div className="cre-anos">
      <div ref={caixa}>
        <svg viewBox={`0 0 ${L} ${A}`} width={L} height={A} role="img" aria-label={`Lugares e ${t.inscritos}, de ${a0} a ${a1}`}>
          <path d={base} className="cre-area" data-t="inscritos" /><path d={area} className="cre-area" data-t="livres" />
          <path d={fio(ins)} className="cre-fio" data-t="inscritos" /><path d={fio(lug)} className="cre-fio" data-t="lugares" />
          <line x1={X(anos[sel])} x2={X(anos[sel])} y1={m.c - 8} y2={A - m.b} className="cre-guia" />
          {anos.map((a, k) => <g key={a}><circle cx={X(a)} cy={Y(lug[k])} r={k === sel ? 6 : 4} className="cre-ponto" data-t="lugares" /><circle cx={X(a)} cy={Y(ins[k])} r={k === sel ? 6 : 4} className="cre-ponto" data-t="inscritos" />{(!curto || k !== 3 && k !== 5) && <text x={X(a)} y={A - 10} textAnchor="middle" className="cre-eixo" data-sel={k === sel ? "" : undefined}>{a}</text>}</g>)}
          {anos.map((a, k) => { const [x, w] = larg(k); return <rect key={a} x={x} y={0} width={w} height={A} fill="transparent" onPointerEnter={() => setSel(k)} onClick={() => setSel(k)} data-dica={linhas[k] ? `${a}\nLugares: ${num(linhas[k]![1])}\n${t.inscritos.charAt(0).toUpperCase() + t.inscritos.slice(1)}: ${num(linhas[k]![2])}\nPor ocupar: ${num(Math.max(0, linhas[k]![1] - linhas[k]![2]))}` : String(a)} />; })}
        </svg>
      </div>
      <dl className="cre-anos-valores" aria-live="polite"><div><dt>Ano</dt><dd>{anos[sel]}</dd></div><div data-t="lugares"><dt><i />Lugares</dt><dd>{num(s?.[1] ?? 0)}</dd></div><div data-t="inscritos"><dt><i />{t.inscritos.charAt(0).toUpperCase() + t.inscritos.slice(1)}</dt><dd>{num(s?.[2] ?? 0)}</dd></div><div data-t="livres"><dt><i />Por ocupar</dt><dd>{num(Math.max(0, (s?.[1] ?? 0) - (s?.[2] ?? 0)))}</dd></div></dl>
    </div>
  );
}

export function Creches({ anos, nomes, continente, redes, semTaxa }: { anos: number[]; nomes: [string, string][]; continente: DadosCreches["continente"]; redes: DadosCreches["redes"]; semTaxa: DadosCreches["sem_taxa"] }) {
  const u = anos.length - 1, ano = anos[u], [dados, setDados] = useState<Concelhos | null>(null), [onde, setOnde] = useState("PT");
  const [q, setQ] = useState<Principal>("creche"), [medida, setMedida] = useState("3"), [k, setK] = useState(u), [anosDe, setAnosDe] = useState<Principal>("creche");
  useEffect(() => {
    fetch("/dados/creches.json").then((r) => (r.ok ? r.json() : Promise.reject())).then(setDados).catch(() => setDados({}));
    const c = new URLSearchParams(location.search).get("concelho"); if (c && nomes.some(([x]) => x === c)) setOnde(c);
  }, [nomes]);
  const mudar = (c: string) => { setOnde(c); const url = enderecoAtual(); if (c === "PT") url.searchParams.delete("concelho"); else url.searchParams.set("concelho", c); guardarEndereco(url); };
  const mapaNomes = useMemo(() => Object.fromEntries(nomes), [nomes]);
  // A linha de uma resposta num ano: a do concelho ou a do continente inteiro
  const linha = (t: Principal, i: number, c = onde): LinhaResposta | null => {
    if (c === "PT") { const r = redes[t][i], x = continente[t][i]; return r && [r.total[0], r.total[1], r.total[2], x?.[0] ?? null, x?.[1] ?? null]; }
    return dados?.[c]?.[t]?.[i] ?? null;
  };
  const vazia: LinhaResposta = [0, 0, 0, 0, 0], nome = onde === "PT" ? "Continente" : mapaNomes[onde], lugar = onde === "PT" ? "no continente" : `no concelho ${deLugar(nome)}`;
  const campo = Number(medida) as 3 | 4, valores = useMemo(() => Object.fromEntries(Object.entries(dados ?? {}).map(([c, x]) => { const l = x[q][k]; return [c, l && l[1] ? l[campo] ?? null : campo === 3 && l && !semTaxa[q]?.includes(anos[k]) ? 0 : null]; })), [dados, q, k, campo, semTaxa, anos]);
  // Os mesmos limites em todos os anos, para as cores se poderem comparar
  const limites = useMemo(() => {
    const t = Object.values(dados ?? {}).flatMap((x) => x[q].map((l) => (l && l[1] ? l[campo] ?? null : null))).filter((x): x is number => x !== null).sort((a, b) => a - b); if (!t.length) return [20, 40, 60, 80];
    return [0.2, 0.4, 0.6, 0.8].map((p) => Math.round(t[Math.floor(t.length * p)])).reduce<number[]>((l, x) => [...l, l.length && x <= l[l.length - 1] ? l[l.length - 1] + 1 : x], []);
  }, [dados, q, campo]);
  const t = RESPOSTAS[q], sem = semTaxa[q]?.includes(anos[k]) && campo === 3, l = linha(q, k), vs = Object.values(valores).filter((x): x is number => x !== null).sort((a, b) => b - a), v = onde === "PT" ? null : valores[onde], pos = v == null ? 0 : vs.findIndex((x) => x <= v) + 1;
  const fraseMedida = campo === 3 ? `lugares por cada 100 ${t.quem}` : "por cento dos lugares ocupados";
  return (
    <>
      <div className="cre-escolha cre-onde"><ListaPendente rotulo="Lugar" valor={onde} onMudar={mudar} procurar opcoes={[{ valor: "PT", rotulo: "Todo o continente" }, ...nomes.map(([valor, rotulo]) => ({ valor, rotulo }))]} /></div>
      <div className="cre-duas"><Cem tipo="creche" lugar={lugar} linha={linha("creche", u) ?? vazia} ano={ano} /><Cem tipo="lar" lugar={lugar} linha={linha("lar", u) ?? vazia} ano={ano} /></div>

      <section className="cre-seccao" aria-labelledby="cre-mapa">
        <TituloSeccao id="cre-mapa" fonte={FONTE}>
          Valores por concelho
          <Info sobre="o mapa"><Ler>Quanto mais escuro o concelho, maior o valor. As classes de cor são as mesmas em todos os anos. Escolha um concelho para ver os seus valores em toda a página.</Ler>A Carta Social só cobre o continente: nos Açores e na Madeira, estas respostas dependem dos governos regionais. Um valor acima de 100 significa que há mais lugares do que residentes dessa idade. Acontece em concelhos com poucas crianças ou que recebem pessoas de outros concelhos.</Info>
        </TituloSeccao>
        <div className="cre-escolha" data-sem-imagem="">
          <Seletor legenda="Ver" valor={q} onMudar={(x) => setQ(x as Principal)} opcoes={PRINCIPAIS.map((x) => ({ valor: x, rotulo: RESPOSTAS[x].plural, curto: x === "casa" ? "Em casa" : x === "dia" ? "De dia" : undefined }))} />
          <Seletor legenda="Medir" valor={medida} onMudar={setMedida} opcoes={[{ valor: "3", rotulo: "Lugares por pessoa", curto: "Lugares" }, { valor: "4", rotulo: "Ocupação" }]} info="«Lugares por pessoa» é a taxa de cobertura: lugares por cada 100 pessoas da idade a que se destinam. «Ocupação» é a percentagem dos lugares ocupados." />
        </div>
        <Correr anos={anos} k={k} setK={setK} ms={800} />
        <div className="cre-mapa-corpo">
          <MapaValores continente valores={valores} classe={(c) => { const x = valores[c]; return x == null ? undefined : limites.filter((y) => x >= y).length; }} escolhido={onde === "PT" ? null : onde} aoEscolher={mudar} rotulo={`${t.plural}: ${fraseMedida}`}
            dica={(_, x) => (x === null ? "Sem dados" : campo === 3 ? `${num(x, 1)} ${fraseMedida}, em ${anos[k]}` : `${pct(x, 1)} dos lugares ocupados, em ${anos[k]}`)}
            legenda={<ul className="cre-classes">{[0, 1, 2, 3, 4].map((i) => <li key={i}><i className={`mapa-${i + 1}`} />{i === 0 ? `Menos de ${num(limites[0])}` : i === 4 ? `${num(limites[3])} ou mais` : `${num(limites[i - 1])} a ${num(limites[i] - 1)}`}</li>)}</ul>} />
          <div className="cre-ficha" aria-live="polite">
            <h3>{nome}</h3>
            <p className="cre-ficha-grande"><b><Rolo texto={l?.[campo] == null ? "–" : num(l[campo]!, 1)} sempre /></b><span>{fraseMedida} em {anos[k]}.{v != null && ` É o ${pos}.º valor mais alto de ${num(vs.length)} concelhos; no continente, ${num(continente[q][k]![campo - 3], 1)}.`}</span></p>
            {sem && <p className="cre-nota">Em {anos[k]}, as taxas dos lares por concelho publicadas no painel da Carta Social não são coerentes com a do continente e por isso não são apresentadas.</p>}
            <dl className="cre-ficha-lista">{PRINCIPAIS.map((x) => { const y = linha(x, k), c = y?.[4] ?? 0; return <div key={x} data-sel={x === q ? "" : undefined}><dt>{RESPOSTAS[x].plural}</dt><dd><span><b>{num(y?.[1] ?? 0)}</b> lugares</span><span className="cre-barra" data-dica={y?.[1] ? `${num(y[2])} de ${num(y[1])} lugares ocupados` : "Sem lugares"}><i style={{ width: `${Math.min(100, c)}%` }} /></span><em>{y?.[1] ? pct(c, 1) : "–"}</em></dd></div>; })}</dl>
            <p className="cre-nota">A barra mostra a percentagem de lugares ocupados.</p>
          </div>
        </div>
      </section>

      <section className="cre-seccao" aria-labelledby="cre-tempo">
        <TituloSeccao id="cre-tempo" fonte={FONTE}>
          Lugares e pessoas, de {anos[0]} a {ano}
          <Info sobre="estes anos"><Ler>A linha de cima são os lugares; a de baixo, as pessoas inscritas. A faixa entre as duas corresponde aos lugares por ocupar: quanto mais estreita, maior a ocupação.</Ler>O painel da Carta Social tem os valores de 2010, 2015 e de 2020 em diante. A forma de contar mudou em 2017, 2021 e 2022, pelo que a comparação é mais fiável entre anos próximos.</Info>
        </TituloSeccao>
        <div className="cre-escolha" data-sem-imagem=""><Seletor legenda="Ver" valor={anosDe} onMudar={(x) => setAnosDe(x as Principal)} opcoes={PRINCIPAIS.map((x) => ({ valor: x, rotulo: RESPOSTAS[x].plural, curto: x === "casa" ? "Em casa" : x === "dia" ? "De dia" : undefined }))} /></div>
        <p className="cre-legenda-lugar">{RESPOSTAS[anosDe].plural}, <b>{nome}</b></p>
        <Anos anos={anos} linhas={anos.map((_, i) => linha(anosDe, i))} tipo={anosDe} />
      </section>
      <Quem redes={redes} u={u} ano={ano} de={anos[0]} />
    </>
  );
}

/** Lugares por tipo de entidade de cada resposta: instituições de solidariedade e públicas, ou empresas. */
function Quem({ redes, u, ano, de }: { redes: DadosCreches["redes"]; u: number; ano: number; de: number }) {
  const l = (Object.keys(RESPOSTAS) as Resposta[]).map((k) => ({ k, r: redes[k][u] as Rede, antes: redes[k][0] })).filter((x) => x.r).sort((a, b) => b.r.total[1] - a.r.total[1]);
  return (
    <section className="cre-seccao" aria-labelledby="cre-quem">
      <TituloSeccao id="cre-quem" fonte={FONTE}>
        Lugares por tipo de entidade
        <Info sobre="as duas redes"><Ler>Cada barra representa os lugares de um tipo de resposta social. A parte azul é de instituições de solidariedade ou públicas; a laranja é de empresas. O traço preto marca a parte das empresas em {de}: se a parte laranja ultrapassa esse traço, o peso das empresas aumentou.</Ler>A rede solidária e pública junta as instituições de solidariedade social, a Santa Casa da Misericórdia de Lisboa, outras entidades sem fins lucrativos, os serviços públicos e os serviços sociais das empresas. A rede privada lucrativa são as empresas.</Info>
      </TituloSeccao>
      <ul className="cre-chave2"><li><i data-r="solidaria" />Solidária e pública</li><li><i data-r="lucrativa" />Empresas</li></ul>
      <ul className="cre-redes">{l.map(({ k, r, antes }) => { const p = (r.lucrativa[1] / r.total[1]) * 100, p0 = antes?.total[1] ? (antes.lucrativa[1] / antes.total[1]) * 100 : null; return (
        <li key={k}><span><b>{RESPOSTAS[k].nome}</b><small>{RESPOSTAS[k].oque}</small></span>
          <span className="cre-rede" data-dica={`${RESPOSTAS[k].nome}, ${ano}\nSolidária e pública: ${num(r.solidaria[1])} lugares\nEmpresas: ${num(r.lucrativa[1])} lugares`}><i data-r="solidaria" style={{ width: `${100 - p}%` }} /><i data-r="lucrativa" style={{ width: `${p}%` }} />{p0 !== null && <em style={{ left: `${100 - p0}%` }} />}</span>
          <strong>{pct(p, 1)}<small>de empresas</small></strong><strong>{num(r.total[1])}<small>lugares</small></strong><strong>{pct((r.total[2] / r.total[1]) * 100, 1)}<small>ocupados</small></strong></li>); })}</ul>
    </section>
  );
}
