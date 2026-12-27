"use client";

/** A eletricidade em cada concelho do continente: consumo por mês, autoconsumo, postos de carregamento e interrupções. O lugar escolhido vale para as três secções. */
import { useEffect, useMemo, useState } from "react";

import { Correr } from "@/components/graficos/Correr";
import { MapaValores } from "@/components/graficos/MapaValores";
import { Info, Ler } from "@/components/Info";
import Link from "@/components/Ligacao";
import { ListaPendente } from "@/components/ListaPendente";
import { Rolo } from "@/components/Rolo";
import { Seletor } from "@/components/Seletor";
import { TituloSeccao } from "@/components/TituloSeccao";
import { type CalendarioEnergia, classeDe, duracao, type EnergiaConcelhos as Dados, type EnergiaLugar, face, FONTE_EREDES, limites, MES, mesLongo, lugarEntre, num, porDia, potencia, PT, trimestre, vezes } from "@/lib/energiaConcelhosTipos";
import { deLugar } from "@/lib/lugares";
import { useVisto } from "@/lib/useVisto";

import { MapaLuzes } from "./MapaLuzes";
import { Aldeia, LinhaConsumo, LinhaSerie, Mostradores, Pilhas, RelogioAno } from "./pecas";

import "./energia.css";

export type NomesConcelhos = Record<string, { nome: string; slug: string }>;

function Escala({ l, f, unidade }: { l: number[]; f: (v: number) => string; unidade: string }) {
  return <div className="enc-escala" data-sem-movimento=""><span>{unidade}</span><ol>{[0, 1, 2, 3, 4].map((i) => <li key={i}><i className={`mapa-${i + 1}`} />{i === 0 ? `menos de ${f(l[0])}` : i === 4 ? `${f(l[3])} ou mais` : `${f(l[i - 1])} a ${f(l[i])}`}</li>)}</ol></div>;
}

/** Os cinco concelhos com o valor mais alto e os cinco com o mais baixo. */
function Extremos({ valores, f, nomes, lugar, setLugar }: { valores: Record<string, number>; f: (v: number) => string; nomes: NomesConcelhos; lugar: string; setLugar: (c: string) => void }) {
  const l = Object.entries(valores).sort((a, b) => b[1] - a[1]), maior = l[0]?.[1] || 1;
  const lista = (t: string, x: [string, number][]) => <div><h4>{t}</h4><ol>{x.map(([c, v]) => <li key={c}><button type="button" aria-pressed={c === lugar} onClick={() => setLugar(c)} style={{ "--v": v / maior } as React.CSSProperties}><span>{nomes[c]?.nome}</span><b>{f(v)}</b></button></li>)}</ol></div>;
  return l.length ? <div className="enc-extremos" data-sem-movimento="">{lista("Valores mais altos", l.slice(0, 5))}{lista("Valores mais baixos", l.slice(-5).reverse())}</div> : <div className="enc-extremos" />;
}

export function EnergiaConcelhos({ cal, pais, nomes, frases }: { cal: CalendarioEnergia; pais: EnergiaLugar; nomes: NomesConcelhos; frases: React.ReactNode }) {
  const [ref, visto] = useVisto<HTMLDivElement>(0), [todos, setTodos] = useState<Dados | null>(null), [lugar, setLugar] = useState(PT);
  useEffect(() => { if (visto && !todos) fetch("/dados/energia-concelhos.json").then((r) => (r.ok ? r.json() : Promise.reject())).then(setTodos).catch(() => undefined); }, [visto, todos]);
  const x = (lugar !== PT && todos?.[lugar]) || pais, eu = x !== pais, nome = eu ? nomes[lugar].nome : "Portugal continental", em = eu ? `No concelho ${deLugar(nome)}` : "No continente", soNomes = useMemo(() => Object.fromEntries(Object.entries(nomes).map(([c, n]) => [c, n.nome])), [nomes]);
  const escolher = <ListaPendente rotulo="Lugar" valor={lugar} onMudar={setLugar} procurar opcoes={[{ valor: PT, rotulo: "Portugal continental" }, ...Object.entries(nomes).sort((a, b) => a[1].nome.localeCompare(b[1].nome, "pt")).map(([valor, n]) => ({ valor, rotulo: n.nome }))]} />;
  const titulo = <h3>{eu ? <Link href={`/concelhos/${nomes[lugar].slug}`}>{nome}</Link> : nome}</h3>;
  const comum = { terras: nomes, todos, lugar, setLugar, x, eu, nome, em, pais, cal, escolher, titulo };
  return (
    <div className="enc" ref={ref}>
      <Consumo {...comum} nomes={soNomes} />
      <Solares {...comum} />
      <Cortes {...comum} />
      {frases}
    </div>
  );
}
interface Comum { terras: NomesConcelhos; todos: Dados | null; lugar: string; setLugar: (c: string) => void; x: EnergiaLugar; eu: boolean; nome: string; em: string; pais: EnergiaLugar; cal: CalendarioEnergia; escolher: React.ReactNode; titulo: React.ReactNode }

function Consumo({ todos, lugar, setLugar, x, eu, nome, em, pais, cal, escolher, titulo, nomes }: Comum & { nomes: Record<string, string> }) {
  const [k, setK] = useState(0), l = useMemo(() => Object.entries(todos ?? {}).filter(([c]) => c !== PT).map(([, v]) => v), [todos]), acima = l.filter((v) => v.i[k] > 100).length, max = x.i.indexOf(Math.max(...x.i)), min = x.i.indexOf(Math.min(...x.i)), [a, b] = cal.tipico;
  return (
    <section aria-labelledby="consumo-por-concelho">
      <TituloSeccao id="consumo-por-concelho" fonte={FONTE_EREDES}>
        Consumo de eletricidade por mês em cada concelho
        <Info sobre="o consumo por concelho"><Ler>Cada luz do mapa é um concelho. Quanto maior a luz, mais eletricidade o concelho consome num ano. A cor compara o mês escolhido com a média do ano nesse mesmo concelho: azul significa um consumo abaixo da média e laranja um consumo acima. À direita, cada barra do círculo é um mês e a linha tracejada é a média do ano. Os traços brancos são os valores do continente.</Ler>O consumo é o que foi faturado em baixa tensão: habitações, comércio, pequenas empresas e iluminação das ruas. Fica de fora o consumo da indústria e dos grandes edifícios, porque uma parte é publicada sem o concelho, por proteção de dados. A eletricidade que cada casa produz e consome também não está incluída. O valor de cada mês é a média desse mês entre {a} e {b}, dividida pelo número de dias.</Info>
      </TituloSeccao>
      <div className="enc-comandos">{escolher}<Correr anos={MES} k={k} setK={setK} ms={1100} rotulo="Mês" /></div>
      <div className="enc-noite">
        <MapaLuzes d={todos} k={k} lugar={lugar} setLugar={setLugar} nomes={nomes} />
        <div className="enc-lado">
          {titulo}
          <p className="enc-frase" aria-live="polite">Em {MES[k]}, o consumo por dia fica <b>{face(x.i[k])} média do ano</b>.{l.length > 0 && <> {acima === l.length ? `Os ${l.length} concelhos estão acima da sua média.` : acima === 0 ? "Nenhum concelho está acima da sua média." : `${num(acima)} dos ${l.length} concelhos estão acima da sua média.`}</>}</p>
          <RelogioAno i={x.i} pais={eu ? pais.i : null} k={k} setK={setK} nome={nome} />
          <dl className="enc-dados"><div><dt>Média por dia</dt><dd>{porDia(x.d)}</dd></div><div><dt>Mês de maior consumo</dt><dd>{MES[max]}</dd></div><div><dt>Mês de menor consumo</dt><dd>{MES[min]}</dd></div></dl>
          <h4>{em}, consumo por dia em cada mês desde {mesLongo(cal.consumo, 0)}</h4>
          <LinhaConsumo l={x.l} de={cal.consumo} nome={nome} />
        </div>
      </div>
    </section>
  );
}

function Solares({ terras, todos, lugar, setLugar, x, eu, nome, em, pais, cal, escolher, titulo }: Comum) {
  const [q, setQ] = useState("sol"), nm = pais.s.length, np = cal.postos.length, [ks, setKs] = useState(nm - 1), [kp, setKp] = useState(np - 1), sol = q === "sol", k = sol ? ks : kp, campo = sol ? "r" : "h";
  const meses = useMemo(() => pais.s.map((_, i) => mesLongo(cal.autoconsumo, i)), [pais, cal]), tri = useMemo(() => cal.postos.map((p) => trimestre(p)), [cal]);
  const l = useMemo(() => Object.entries(todos ?? {}).filter(([c]) => c !== PT), [todos]), valores = useMemo(() => Object.fromEntries(l.map(([c, v]) => [c, v[campo][k]])), [l, campo, k]), lim = useMemo(() => (l.length ? limites(l.map(([, v]) => v[campo].at(-1)!), sol ? 1 : 0) : [1, 2, 3, 4]), [l, campo, sol]);
  const v = x[campo][k], pos = eu ? lugarEntre(v, Object.values(valores)) : "", quando = sol ? meses[k] : tri[k], unid = sol ? "instalações de autoconsumo por 100 contratos de eletricidade" : "pontos de ligação por 10 mil habitantes";
  return (
    <section aria-labelledby="autoconsumo-por-concelho">
      <TituloSeccao id="autoconsumo-por-concelho" fonte={FONTE_EREDES}>
        {sol ? "Painéis solares para autoconsumo em cada concelho" : "Postos de carregamento de veículos elétricos em cada concelho"}
        <Info sobre={sol ? "o autoconsumo" : "os postos de carregamento"}>
          {sol ? <><Ler>No mapa, quanto mais escuro o concelho, mais instalações de autoconsumo tem por cada 100 contratos de eletricidade. As cores têm os mesmos limites em todos os meses. À direita, as cem casas são cem contratos e as que têm painel no telhado são as instalações de autoconsumo.</Ler>Contam as unidades de produção para autoconsumo ligadas à rede da E-REDES com contrato ativo no último dia do mês, em casas, empresas e edifícios públicos. Em novembro de 2026, 99,99&nbsp;% eram solares. Não contam as instalações sem ligação à rede.</>
            : <><Ler>No mapa, quanto mais escuro o concelho, mais pontos de ligação tem por cada 10 mil habitantes. À direita, cada pilha é um trimestre: quanto mais cheia, mais pontos de ligação havia no concelho.</Ler>Contam os pontos de ligação à rede da E-REDES que servem postos de carregamento. Um posto pode ter mais do que uma tomada. A população é a média de {cal.populacao}, do INE, em todos os trimestres.</>}
        </Info>
      </TituloSeccao>
      <div className="enc-comandos">{escolher}<Seletor legenda="Ver" valor={q} onMudar={setQ} opcoes={[{ valor: "sol", rotulo: "Painéis solares" }, { valor: "posto", rotulo: "Postos de carregamento", curto: "Postos" }]} />{sol ? <Correr key="s" anos={meses} k={ks} setK={setKs} ms={170} rotulo="Mês" /> : <Correr key="p" anos={tri} k={kp} setK={setKp} ms={500} rotulo="Trimestre" />}</div>
      <div className="enc-duas">
        <MapaValores continente valores={valores} classe={(c) => (valores[c] === undefined ? undefined : classeDe(valores[c], lim))} escolhido={eu ? lugar : null} aoEscolher={(c) => setLugar(c === lugar ? PT : c)} rotulo={`${unid}, ${quando}`}
          dica={(c, y) => (y === null ? "Sem dados" : `${num(y, 1)} ${unid}\n${sol ? `${num(todos![c].s[k])} instalações` : `${num(todos![c].p[k])} pontos de ligação`}, ${quando}`)} legenda={<Escala l={lim} f={(y) => num(y, sol ? 1 : 0)} unidade={sol ? "Instalações por 100 contratos" : "Pontos por 10 mil habitantes"} />} />
        <div className="enc-lado">
          {titulo}
          <p className="enc-grande"><b><Rolo texto={num(v, 1)} sempre /></b><span>{unid}, {sol ? "no fim de " : "no "}{quando}.{eu && ` ${pos} No continente são ${num(pais[campo][k], 1)}.`}</span></p>
          {sol ? <><Aldeia v={v} nome={nome} /><h4>{em}, instalações de autoconsumo no fim de cada mês</h4><LinhaSerie v={x.s} k={ks} rotulos={meses} unidade="Instalações de autoconsumo" nome={nome} /><p className="enc-nota">Potência instalada em {meses[nm - 1]}: {potencia(x.w)}.</p></>
            : <><h4>{em}, pontos de ligação em cada trimestre</h4><Pilhas key={lugar} v={x.p} postos={cal.postos} k={kp} setK={setKp} /></>}
          <Extremos valores={valores} f={(y) => num(y, 1)} nomes={terras} lugar={lugar} setLugar={setLugar} />
        </div>
      </div>
    </section>
  );
}

function Cortes({ terras, todos, lugar, setLugar, x, eu, nome, pais, cal, escolher, titulo }: Comum) {
  const [k, setK] = useState(cal.cortes.length - 1), ano = cal.cortes[k], l = useMemo(() => Object.entries(todos ?? {}).filter(([c]) => c !== PT), [todos]), valores = useMemo(() => Object.fromEntries(l.map(([c, v]) => [c, v.m[k]])), [l, k]);
  const pos = eu ? lugarEntre(x.m[k], Object.values(valores)) : "", lim = [30, 60, 90, 150];
  return (
    <section aria-labelledby="interrupcoes-por-concelho">
      <TituloSeccao id="interrupcoes-por-concelho" fonte={FONTE_EREDES}>
        Tempo sem eletricidade em cada concelho em {ano}
        <Info sobre="as interrupções"><Ler>No mapa, quanto mais escuro o concelho, mais tempo cada cliente esteve sem eletricidade nesse ano, em média. À direita, cada relógio é um ano e a parte escura é o tempo sem eletricidade. Uma volta completa são 12 horas. Se o tempo for superior, o que passa das 12 horas aparece a azul no centro. O traço laranja é a média do continente.</Ler>É a duração média das interrupções com mais de 3 minutos por cliente de baixa tensão, previstas ou acidentais. Não inclui os acontecimentos que a Entidade Reguladora dos Serviços Energéticos classifica como excecionais, entre eles o apagão de 28 de abril de 2025. A média do continente é calculada a partir dos valores dos concelhos e do número de contratos de cada um.</Info>
      </TituloSeccao>
      <div className="enc-comandos">{escolher}<Correr anos={cal.cortes} k={k} setK={setK} ms={900} /></div>
      <div className="enc-duas">
        <MapaValores continente valores={valores} classe={(c) => (valores[c] === undefined ? undefined : classeDe(valores[c], lim))} escolhido={eu ? lugar : null} aoEscolher={(c) => setLugar(c === lugar ? PT : c)} rotulo={`Minutos sem eletricidade por cliente em ${ano}`}
          dica={(c, y) => (y === null ? "Sem dados" : `${duracao(y)} sem eletricidade por cliente em ${ano}\n${vezes(todos![c].f[k])} por cliente`)} legenda={<Escala l={lim} f={(y) => num(y)} unidade="Minutos por cliente" />} />
        <div className="enc-lado">
          {titulo}
          <p className="enc-grande"><b className="enc-tempo">{duracao(x.m[k])}</b><span>sem eletricidade por cliente em {ano}, em {vezes(x.f[k])}.{eu && ` ${pos} A média do continente é ${duracao(pais.m[k])}.`}</span></p>
          <Mostradores m={x.m} f={x.f} pais={eu ? pais.m : null} anos={cal.cortes} k={k} setK={setK} nome={nome} />
          <Extremos valores={valores} f={duracao} nomes={terras} lugar={lugar} setLugar={setLugar} />
        </div>
      </div>
    </section>
  );
}
