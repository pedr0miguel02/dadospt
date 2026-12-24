/**
 * Os infográficos de pessoas, mulheres e homens, escola, trabalho e turismo. Cada um lê as séries
 * oficiais na compilação e escreve o título e a frase a partir dos números; as únicas contas são as
 * que se descrevem no próprio infográfico (somas, diferenças, partes de 100).
 */
import Link from "@/components/Ligacao";

import { Info } from "@/components/Info";
import { Contador } from "@/components/infograficos/Animacoes";
import { Crianca, Estudante, EstudanteMulher, Homem, Moeda, Mulher, Nota, Parcial, Pessoa } from "@/components/Pictogramas";
import { Revelar } from "@/components/Revelar";
import { MESES, MESES_CURTOS } from "@/lib/calendario";
import { numero } from "@/lib/formato";
import { abandono, analfabetismo, cem, diplomadas, fecundidade, ganhoPorSexo, migracoes, nascerMorrer, pobreza, salarioMinimo, sexoPorIdade, turismo, vidaPorSexo } from "@/lib/infograficos";
import { periodoLongo } from "@/lib/periodos";

import { Cabeca, Fonte, maiuscula } from "./Comuns";

const n = (v: number) => numero(v, 0);
const pct = (v: number, casas = 1) => `${numero(v, casas)} %`;
const euros = (v: number, casas = 0) => `${numero(v, casas)} €`;
/** 1,3 em vez de 1,30; 2,99 fica 2,99. */
const curto = (v: number) => numero(v, Math.round(v * 100) % 10 === 0 ? 1 : 2);
const mesLongo = (p: string) => periodoLongo(p, "mensal");
const css = (o: Record<string, string | number>) => o as React.CSSProperties;

/* --- Pessoas ------------------------------------------------------------------------------------ */

export function PainelFilhos() {
  const f = fecundidade();
  if (!f) return null;
  const ms = f.marcos;
  const pri = ms[0];
  const ult = ms[ms.length - 1];
  const max = Math.ceil(Math.max(2.1, ...ms.map((x) => x.v)));
  return (
    <Revelar como="section" className="ig ig-filhos" aria-labelledby="i-filhos">
      <div className="ig-texto">
        <Cabeca tema="populacao" nomeTema="Natalidade" id="i-filhos" titulo={`Em ${ult.p}, o número médio de filhos por mulher foi de ${curto(ult.v)}; em ${pri.p}, era de ${curto(pri.v)}`} />
        <p className="ig-frase">Para cada geração substituir a anterior, seriam precisos cerca de 2,1 filhos por mulher: a linha a tracejado.</p>
        <Fonte fonte={f.fonte} periodo={`índice sintético de fecundidade, ${ult.p}`} slug="fecundidade" />
      </div>
      <div className="ig-grafico">
        <ol className="filhos" style={css({ "--max": max })} aria-label={ms.map((x) => `${x.p}: ${curto(x.v)} filhos por mulher`).join("; ")}>
          {ms.map((x, k) => (
            <li key={x.p} data-ultimo={k === ms.length - 1 ? "" : undefined} style={css({ "--i": k })}>
              <span className="filhos-ano">{x.p}</span>
              <Mulher className="filhos-mae picto-mulher" />
              <span className="filhos-criancas" data-primeira={k === 0 ? "" : undefined}>
                {Array.from({ length: max }, (_, j) => (
                  <Parcial key={j} parte={x.v - j} className="filhos-crianca"><Crianca /></Parcial>
                ))}
              </span>
              <b className="filhos-valor">{curto(x.v)}</b>
            </li>
          ))}
        </ol>
      </div>
    </Revelar>
  );
}

/** Um setor de coroa circular, de `a0` a `a1` graus (0 = topo, sentido dos ponteiros), entre os raios r0 e r1. */
function setor(a0: number, a1: number, r0: number, r1: number): string {
  const p = (a: number, r: number) => {
    const t = ((a - 90) * Math.PI) / 180;
    return `${(r * Math.cos(t)).toFixed(2)} ${(r * Math.sin(t)).toFixed(2)}`;
  };
  const grande = a1 - a0 > 180 ? 1 : 0;
  return `M${p(a0, r0)}L${p(a0, r1)}A${r1} ${r1} 0 ${grande} 1 ${p(a1, r1)}L${p(a1, r0)}A${r0} ${r0} 0 ${grande} 0 ${p(a0, r0)}Z`;
}

export function PainelNascerMorrer() {
  const d = nascerMorrer();
  if (!d) return null;
  const R0 = 62;
  const R1 = 196;
  const topo = Math.ceil(Math.max(...d.meses.map((m) => Math.max(m.nasc, m.obitos))) / 5000) * 5000;
  const raio = (v: number) => R0 + ((R1 - R0) * v) / topo;
  const diff = d.obitos - d.nasc;
  const pior = d.meses.reduce((a, b) => (b.obitos > a.obitos ? b : a));
  const pri = d.meses[0];
  const ult = d.meses[d.meses.length - 1];
  const grelha = Array.from({ length: topo / 5000 }, (_, k) => (k + 1) * 5000);
  return (
    <Revelar como="section" className="ig ig-rosa" aria-labelledby="i-rosa">
      <div className="ig-texto">
        <Cabeca
          tema="populacao"
          nomeTema="Nascer e morrer"
          id="i-rosa"
          titulo={diff > 0 ? `Nos últimos 12 meses, morreram mais ${n(diff)} pessoas do que as que nasceram` : `Nos últimos 12 meses, nasceram mais ${n(-diff)} pessoas do que as que morreram`}
        />
        <p className="ig-frase">
          De {mesLongo(pri.p)} a {mesLongo(ult.p)}: {n(d.nasc)} nascimentos e {n(d.obitos)} óbitos. O mês com mais óbitos foi {mesLongo(pior.p)}, com {n(pior.obitos)}.
        </p>
        <Fonte fonte={d.fonte} periodo="nascimentos e óbitos por mês" slug="nascimentos" rotulo="Ver os nascimentos" />
      </div>
      <div className="ig-grafico">
        <figure className="rosa" aria-label={`Nascimentos e óbitos por mês: ${d.meses.map((m) => `${mesLongo(m.p)}, ${n(m.nasc)} nascimentos e ${n(m.obitos)} óbitos`).join("; ")}.`}>
          <div className="rosa-desenho">
            <svg viewBox="-235 -235 470 470" aria-hidden="true">
              {grelha.map((g) => <circle key={g} className="rosa-grelha" r={raio(g)} />)}
              {d.meses.map((m, k) => {
                const a = k * 30;
                const mes = Number(m.p.slice(5, 7));
                const t = ((a + 15 - 90) * Math.PI) / 180;
                return (
                  <g key={m.p} style={css({ "--i": k })}>
                    <path className="rosa-fatia rosa-nasc" d={setor(a + 2.5, a + 14.5, R0, raio(m.nasc))}><title>{`${mesLongo(m.p)}: ${n(m.nasc)} nascimentos`}</title></path>
                    <path className="rosa-fatia rosa-obitos" d={setor(a + 15.5, a + 27.5, R0, raio(m.obitos))}><title>{`${mesLongo(m.p)}: ${n(m.obitos)} óbitos`}</title></path>
                    <text className="rosa-mes" x={(R1 + 20) * Math.cos(t)} y={(R1 + 20) * Math.sin(t)} dominantBaseline="middle" textAnchor="middle">{MESES_CURTOS[mes - 1].replace(".", "")}</text>
                  </g>
                );
              })}
            </svg>
            <div className="rosa-centro">
              <span className="rosa-c-nasc"><b><Contador valor={d.nasc} /></b>nascimentos</span>
              <span className="rosa-c-obitos"><b><Contador valor={d.obitos} /></b>óbitos</span>
            </div>
          </div>
          <figcaption className="ig-legenda">
            <span><i className="rosa-q rosa-nasc" />Nascimentos</span>
            <span><i className="rosa-q rosa-obitos" />Óbitos</span>
            <span>Cada pétala é um mês. Os círculos marcam {grelha.slice(0, -1).map((g) => n(g / 1000)).join(", ")}{grelha.length > 1 ? " e " : ""}{n(grelha[grelha.length - 1] / 1000)} mil</span>
          </figcaption>
        </figure>
      </div>
    </Revelar>
  );
}

export function PainelMigracoes() {
  const d = migracoes();
  if (!d) return null;
  const ult = d.anos[d.anos.length - 1];
  const max = Math.max(...d.anos.flatMap((a) => [a.entradas, a.saidas]));
  const h = (v: number) => `${(v / max) * 100}%`;
  return (
    <Revelar como="section" className="ig ig-migra" aria-labelledby="i-migra">
      <div className="ig-texto">
        <Cabeca tema="populacao" nomeTema="Migrações" id="i-migra" titulo={`Em ${ult.p}, ${n(ult.entradas)} pessoas vieram viver para Portugal e ${n(ult.saidas)} saíram`} />
        <p className="ig-frase">
          Imigrantes e emigrantes permanentes: quem muda de país por um ano ou mais. Os imigrantes incluem os portugueses que regressam.
          <Info sobre="o início do gráfico">O INE mudou a forma de estimar as migrações em {d.quebra}. Os valores anteriores não são comparáveis, por isso o gráfico começa nesse ano.</Info>
        </p>
        <Fonte fonte={d.fonte} periodo={`estimativas anuais, ${ult.p}`} slug="imigrantes" rotulo="Ver os imigrantes" />
      </div>
      <div className="ig-grafico">
        <ol className="migra" aria-label={d.anos.map((a) => `${a.p}: ${n(a.entradas)} imigrantes e ${n(a.saidas)} emigrantes`).join("; ")}>
          {d.anos.map((a, k) => (
            <li key={a.p} style={css({ "--i": k })}>
              <span className="migra-cima">
                <span className="migra-seta migra-entra" style={{ height: h(a.entradas) }} />
                <b className="migra-valor" style={{ bottom: `calc(${h(a.entradas)} + 6px)` }}>{n(a.entradas)}</b>
              </span>
              <span className="migra-ano">{a.p}</span>
              <span className="migra-baixo">
                <span className="migra-seta migra-sai" style={{ height: h(a.saidas) }} />
                <b className="migra-valor" style={{ top: `calc(${h(a.saidas)} + 6px)` }}>{n(a.saidas)}</b>
              </span>
            </li>
          ))}
        </ol>
        <p className="ig-legenda">
          <span><i className="migra-q migra-entra" />Chegaram (imigrantes)</span>
          <span><i className="migra-q migra-sai" />Partiram (emigrantes)</span>
        </p>
      </div>
    </Revelar>
  );
}

/* --- Mulheres e homens --------------------------------------------------------------------------- */

export function PainelVidaPorSexo() {
  const d = vidaPorSexo();
  if (!d) return null;
  const { primeiro: a, ultimo: b } = d;
  const dif = b.mulheres - b.homens;
  const lo = Math.floor(Math.min(a.mulheres, a.homens) / 10) * 10 - 10;
  const hi = Math.ceil(Math.max(b.mulheres, b.homens) / 10) * 10;
  const x = (v: number) => `${((v - lo) / (hi - lo)) * 100}%`;
  const marcas = Array.from({ length: (hi - lo) / 10 + 1 }, (_, k) => lo + k * 10);
  const linhas = [
    { chave: "mulheres", rotulo: "Mulheres", antes: a.mulheres, agora: b.mulheres, Icone: Mulher },
    { chave: "homens", rotulo: "Homens", antes: a.homens, agora: b.homens, Icone: Homem },
  ];
  return (
    <Revelar como="section" className="ig ig-regua" aria-labelledby="i-regua">
      <div className="ig-texto">
        <Cabeca
          tema="saude"
          nomeTema="Esperança de vida"
          id="i-regua"
          titulo={dif >= 0 ? `As mulheres vivem, em média, mais ${numero(dif, 1)} anos do que os homens` : `Os homens vivem, em média, mais ${numero(-dif, 1)} anos do que as mulheres`}
        />
        <p className="ig-frase">
          Esperança de vida à nascença em {b.p}: {numero(b.mulheres, 1)} anos para as mulheres e {numero(b.homens, 1)} para os homens. Em {a.p}, eram {numero(a.mulheres, 1)} e {numero(a.homens, 1)}.
        </p>
        <Fonte fonte={d.fonte} periodo={b.p} slug="esperanca-de-vida" />
      </div>
      <div className="ig-grafico">
        <div className="regua" aria-label={`Esperança de vida à nascença. Mulheres: ${numero(a.mulheres, 1)} anos em ${a.p} e ${numero(b.mulheres, 1)} em ${b.p}. Homens: ${numero(a.homens, 1)} e ${numero(b.homens, 1)}.`} role="img">
          <div className="regua-topo">
            <span className="regua-dif" style={{ left: x(Math.min(b.mulheres, b.homens)), width: `calc(${x(Math.max(b.mulheres, b.homens))} - ${x(Math.min(b.mulheres, b.homens))})` }}>
              <b>{numero(Math.abs(dif), 1)} anos</b>
            </span>
          </div>
          {linhas.map((l) => (
            <div key={l.chave} className="regua-linha" data-sexo={l.chave}>
              <span className="regua-rotulo">{l.rotulo}</span>
              <span className="regua-pista">
                <span className="regua-caminho" style={{ left: x(l.antes), width: `calc(${x(l.agora)} - ${x(l.antes)})` }} />
                <span className="regua-antes" style={css({ "--x": x(l.antes) })}><l.Icone /><small>{a.p}</small></span>
                <span className="regua-agora" style={css({ "--x": x(l.agora), "--x0": x(l.antes) })}><b>{numero(l.agora, 1)}</b><l.Icone /></span>
              </span>
            </div>
          ))}
          <p className="regua-eixo">{marcas.map((m) => <span key={m} style={{ left: x(m) }}>{m}</span>)}</p>
        </div>
        <p className="ig-legenda">Anos de vida esperados à nascença, em {a.p} (claro) e em {b.p}. O eixo começa nos {lo} anos.</p>
      </div>
    </Revelar>
  );
}

export function PainelSexoPorIdade() {
  const d = sexoPorIdade();
  if (!d) return null;
  const partes = d.grupos.map((g) => ({ ...g, m: (g.mulheres / (g.mulheres + g.homens)) * 100 }));
  // A idade a partir da qual há sempre mais mulheres do que homens
  let viragem = -1;
  for (let k = partes.length - 1; k >= 0 && partes[k].m > 50; k--) viragem = k;
  const ult = partes[partes.length - 1];
  const idade = (r: string) => r.replace(/[-–].*$/u, "").replace(/\s*anos?$/u, "");
  const em100 = cem([ult.mulheres, ult.homens])[0];
  return (
    <Revelar como="section" className="ig ig-sexo-idade" aria-labelledby="i-sexo-idade">
      <div className="ig-texto">
        <Cabeca
          tema="populacao"
          nomeTema="População"
          id="i-sexo-idade"
          titulo={viragem > 0 ? `Até aos ${Number(idade(partes[viragem].rotulo)) - 1} anos há mais homens; a partir dos ${idade(partes[viragem].rotulo)}, há mais mulheres` : `Há ${n(d.mulheres)} mulheres e ${n(d.homens)} homens a viver em Portugal`}
        />
        <p className="ig-frase">
          Com {ult.rotulo.replace("+", " ou mais")} anos, {em100} em cada 100 pessoas são mulheres. Ao todo, em {d.ano}, viviam em Portugal {n(d.mulheres)} mulheres e {n(d.homens)} homens.
        </p>
        <Fonte fonte={d.fonte} periodo={`estimativas da população residente a 31 de dezembro de ${d.ano}`} slug="populacao" />
      </div>
      <div className="ig-grafico">
        <div className="sexo-idade">
          <p className="si-quem"><Mulher className="picto-mulher" />Mulheres</p>
          <ol className="si-colunas" aria-label={partes.map((p) => `${p.rotulo} anos: ${numero(p.m, 1)} % mulheres`).join("; ")}>
            {partes.map((p, k) => (
              <li key={p.rotulo} style={css({ "--m": `${p.m}%`, "--i": k })} title={`${p.rotulo} anos: ${numero(p.m, 1)} % mulheres, ${numero(100 - p.m, 1)} % homens`}>
                <span className="si-coluna">
                  <span className="si-m" />
                  <span className="si-h" />
                  {(k === 0 || k === partes.length - 1) && <b className="si-valor">{numero(p.m, 0)}&nbsp;%</b>}
                </span>
                <span className="si-idade" data-mostrar={k % 3 === 0 || k === partes.length - 1 ? "" : undefined}>{idade(p.rotulo)}</span>
              </li>
            ))}
          </ol>
          <p className="si-quem"><Homem className="picto-homem" />Homens</p>
        </div>
        <p className="ig-legenda">Em cada grupo de cinco anos de idade, a parte de mulheres (em cima) e de homens (em baixo). A linha marca metade.</p>
      </div>
    </Revelar>
  );
}

export function PainelDiplomados() {
  const d = diplomadas();
  if (!d) return null;
  const [m, h] = cem([d.ultimo.v, 100 - d.ultimo.v]);
  return (
    <Revelar como="section" className="ig ig-diplomados" aria-labelledby="i-diplomados">
      <div className="ig-texto">
        <Cabeca tema="educacao" nomeTema="Ensino superior" id="i-diplomados" titulo={`Em cada 100 pessoas que terminam um curso superior, ${m} são mulheres`} />
        <p className="ig-frase">
          {maiuscula(periodoLongo(d.ultimo.p, d.freq))}.{d.sempreMaisDeMetade ? ` As mulheres são mais de metade dos diplomados em todos os anos com dados, desde ${periodoLongo(d.primeiro.p, d.freq)}.` : ""}
        </p>
        <Fonte fonte={d.fonte} periodo={periodoLongo(d.ultimo.p, d.freq)} slug="mulheres-entre-os-diplomados" />
      </div>
      <div className="ig-grafico">
        <div className="cem-sexo" role="img" aria-label={`${m} mulheres e ${h} homens em cada 100 diplomados`}>
          {Array.from({ length: 100 }, (_, k) => (
            <span key={k} className={k < m ? "cs-m" : "cs-h"} style={css({ "--i": k })}>{k < m ? <EstudanteMulher /> : <Estudante />}</span>
          ))}
        </div>
        <p className="ig-legenda ig-legenda-grande">
          <span className="cor-mulheres"><Mulher className="picto-mulher" /><b><Contador valor={m} /></b> mulheres</span>
          <span className="cor-homens"><Homem className="picto-homem" /><b><Contador valor={h} /></b> homens</span>
        </p>
      </div>
    </Revelar>
  );
}

export function PainelGanho() {
  const d = ganhoPorSexo();
  if (!d) return null;
  const elas = 100 - d.ultimo.v;
  const linhas = [
    { chave: "homens", rotulo: "Homens", valor: 100, Icone: Homem },
    { chave: "mulheres", rotulo: "Mulheres", valor: elas, Icone: Mulher },
  ];
  return (
    <Revelar como="section" className="ig ig-ganho" aria-labelledby="i-ganho">
      <div className="ig-texto">
        <Cabeca tema="emprego-e-rendimentos" nomeTema="Salários" id="i-ganho" titulo={`Por cada 100 € que os homens ganham, as mulheres ganham ${euros(elas, 2)}`} />
        <p className="ig-frase">
          Ganho médio mensal em {d.ultimo.p}. Em {d.primeiro.p}, eram {euros(100 - d.primeiro.v, 2)}: a diferença desceu de {pct(d.primeiro.v)} para {pct(d.ultimo.v)}.
          <Info sobre="esta comparação">
            Trabalhadores por conta de outrem a tempo completo, segundo os Quadros de Pessoal. Não compara o mesmo trabalho: a diferença
            reflete também a profissão, o setor e a antiguidade de cada um.
          </Info>
        </p>
        <Fonte fonte={d.fonte} periodo={d.ultimo.p} slug="disparidade-no-ganho-entre-sexos" />
      </div>
      <div className="ig-grafico">
        <div className="ganho" role="img" aria-label={`Homens: 100 €. Mulheres: ${euros(elas, 2)}.`}>
          {linhas.map((l, k) => (
            <div key={l.chave} className="ganho-linha" data-sexo={l.chave} style={css({ "--i": k })}>
              <span className="ganho-quem"><l.Icone className={`picto-${l.chave === "homens" ? "homem" : "mulher"}`} />{l.rotulo}</span>
              <span className="ganho-moedas">
                {Array.from({ length: 10 }, (_, j) => (
                  <Parcial key={j} parte={l.valor / 10 - j} className="ganho-moeda"><Moeda /></Parcial>
                ))}
              </span>
              <b className="ganho-valor">{euros(l.valor, 2)}</b>
            </div>
          ))}
        </div>
        <p className="ig-legenda">Cada moeda vale 10 €. A parte em tom claro é o que falta.</p>
      </div>
    </Revelar>
  );
}

export function PainelLer() {
  const d = analfabetismo();
  if (!d) return null;
  const pri = d.anos[0];
  const ult = d.anos[d.anos.length - 1];
  const a0 = Number(pri.p);
  const a1 = Number(ult.p);
  const xp = (p: string) => ((Number(p) - a0) / (a1 - a0)) * 100;
  const yp = (v: number) => 100 - v;
  const linha = (k: "mulheres" | "homens") => d.anos.map((x, i) => `${i ? "L" : "M"}${(xp(x.p) * 10).toFixed(1)} ${(yp(x[k]) * 3).toFixed(1)}`).join("");
  const area = `${linha("mulheres")}${[...d.anos].reverse().map((x) => `L${(xp(x.p) * 10).toFixed(1)} ${(yp(x.homens) * 3).toFixed(1)}`).join("")}Z`;
  // Seis anos do eixo, igualmente espaçados na lista dos recenseamentos
  const marcos = [...new Set(Array.from({ length: 6 }, (_, k) => Math.round((k * (d.anos.length - 1)) / 5)))].map((i) => d.anos[i]);
  return (
    <Revelar como="section" className="ig ig-ler" aria-labelledby="i-ler">
      <div className="ig-texto">
        <Cabeca
          tema="educacao"
          nomeTema="Ler e escrever"
          id="i-ler"
          titulo={`Em ${pri.p}, ${n(pri.mulheres)} em cada 100 mulheres não sabiam ler nem escrever; em ${ult.p}, ${n(ult.mulheres)}`}
        />
        <p className="ig-frase">
          Nos homens, eram {n(pri.homens)} e {n(ult.homens)}. A zona entre as duas linhas é a diferença entre mulheres e homens, em cada recenseamento.
        </p>
        <Fonte fonte={d.fonte} periodo={`Censos de ${pri.p} a ${ult.p}, pessoas com 10 ou mais anos`} slug="analfabetismo" />
      </div>
      <div className="ig-grafico">
        <div className="ler" role="img" aria-label={d.anos.map((x) => `${x.p}: mulheres ${numero(x.mulheres, 1)} %, homens ${numero(x.homens, 1)} %`).join("; ")}>
          <svg viewBox="0 0 1000 300" preserveAspectRatio="none" aria-hidden="true">
            {[0, 25, 50, 75, 100].map((v) => <line key={v} className="lg-grelha" x1="0" x2="1000" y1={yp(v) * 3} y2={yp(v) * 3} />)}
            <path className="ler-area" d={area} />
            <path className="ler-linha ler-m" d={linha("mulheres")} pathLength={1} />
            <path className="ler-linha ler-h" d={linha("homens")} pathLength={1} />
          </svg>
          {[0, 25, 50, 75, 100].map((v) => <span key={v} className="lg-y" style={{ top: `${yp(v)}%` }}>{v}</span>)}
          <span className="ler-ponta" data-sexo="mulheres" style={{ left: "0%", top: `${yp(pri.mulheres)}%` }}><b>{pct(pri.mulheres, 0)}</b></span>
          <span className="ler-ponta" data-sexo="homens" style={{ left: "0%", top: `${yp(pri.homens)}%` }}><b>{pct(pri.homens, 0)}</b></span>
          <span className="ler-fim" data-sexo="mulheres" style={{ top: `${yp(ult.mulheres)}%` }}><Mulher className="picto-mulher" /><b>{pct(ult.mulheres, 0)}</b></span>
          <span className="ler-fim" data-sexo="homens" style={{ top: `${yp(ult.homens)}%` }}><Homem className="picto-homem" /><b>{pct(ult.homens, 0)}</b></span>
        </div>
        <p className="lg-x ler-x">{marcos.map((x) => <span key={x.p} style={{ left: `${xp(x.p)}%` }}>{x.p}</span>)}</p>
        <p className="ig-legenda">
          <span className="cor-mulheres"><i className="ler-q ler-m" />Mulheres</span>
          <span className="cor-homens"><i className="ler-q ler-h" />Homens</span>
          <span>% que não sabe ler nem escrever</span>
        </p>
      </div>
    </Revelar>
  );
}

/* --- Escola, trabalho e dinheiro ------------------------------------------------------------------ */

export function PainelEscola() {
  const d = abandono();
  if (!d) return null;
  const ms = d.marcos;
  const pri = ms[0];
  const ult = ms[ms.length - 1];
  return (
    <Revelar como="section" className="ig ig-escola" aria-labelledby="i-escola">
      <div className="ig-texto">
        <Cabeca tema="educacao" nomeTema="Escola" id="i-escola" titulo={`Em ${pri.p}, ${n(pri.v)} em cada 100 jovens saíam cedo da escola; em ${ult.p}, ${numero(ult.v, 1)}`} />
        <p className="ig-frase">Jovens dos 18 aos 24 anos que não terminaram o ensino secundário e não estão a estudar nem em formação.</p>
        <Fonte fonte={d.fonte} periodo={ult.p} slug="abandono-escolar-precoce" />
      </div>
      <div className="ig-grafico">
        <ol className="filas" aria-label={ms.map((x) => `${x.p}: ${numero(x.v, 1)} %`).join("; ")}>
          {ms.map((x, k) => (
            <li key={x.p} data-ultimo={k === ms.length - 1 ? "" : undefined} style={css({ "--i": k })}>
              <span className="filas-ano">{x.p}</span>
              <span className="filas-icones filas-20">
                {Array.from({ length: 20 }, (_, j) => (
                  <Parcial key={j} parte={x.v / 5 - j} className="fila-pic"><Estudante /></Parcial>
                ))}
              </span>
              <b className="filas-valor">{pct(x.v, 1)}</b>
            </li>
          ))}
        </ol>
        <p className="ig-legenda">Cada figura são 5 jovens em cada 100. A cor mostra os que saíram cedo da escola.</p>
      </div>
    </Revelar>
  );
}

export function PainelSalarioMinimo() {
  const d = salarioMinimo();
  if (!d) return null;
  const ms = d.marcos;
  const pri = ms[0];
  const ult = ms[ms.length - 1];
  const notas = Math.ceil(Math.max(...ms.map((x) => x.v)) / 100);
  const ano = (p: string) => p.slice(0, 4);
  return (
    <Revelar como="section" className="ig ig-notas" aria-labelledby="i-notas">
      <div className="ig-texto">
        <Cabeca tema="emprego-e-rendimentos" nomeTema="Trabalho" id="i-notas" titulo={`O salário mínimo é de ${euros(ult.v)} por mês em ${ano(ult.p)}; em ${ano(pri.p)}, era de ${euros(pri.v)}`} />
        <p className="ig-frase">
          Em euros de cada ano, sem descontar a subida dos preços. Para comparar o poder de compra, use o simulador da{" "}
          <Link href="/simuladores/inflacao">inflação</Link>.
        </p>
        <Fonte fonte={d.fonte} periodo={periodoLongo(ult.p, d.freq)} slug="salario-minimo" />
      </div>
      <div className="ig-grafico">
        <ol className="filas" aria-label={ms.map((x) => `${ano(x.p)}: ${euros(x.v)}`).join("; ")}>
          {ms.map((x, k) => (
            <li key={x.p} data-ultimo={k === ms.length - 1 ? "" : undefined} style={css({ "--i": k })}>
              <span className="filas-ano">{ano(x.p)}</span>
              <span className="filas-icones filas-notas" style={css({ "--n": notas })}>
                {Array.from({ length: notas }, (_, j) => (
                  <Parcial key={j} parte={x.v / 100 - j} className="fila-nota"><Nota /></Parcial>
                ))}
              </span>
              <b className="filas-valor">{euros(x.v)}</b>
            </li>
          ))}
        </ol>
        <p className="ig-legenda">Cada nota vale 100 €.</p>
      </div>
    </Revelar>
  );
}

export function PainelPobreza() {
  const d = pobreza();
  if (!d) return null;
  const v = d.taxa.v;
  return (
    <Revelar como="section" className="ig ig-pobreza" aria-labelledby="i-pobreza">
      <div className="ig-texto">
        <Cabeca tema="emprego-e-rendimentos" nomeTema="Rendimentos" id="i-pobreza" titulo={`Em cada 100 pessoas, ${numero(v, 1)} vivem em risco de pobreza`} />
        <p className="ig-frase">
          {d.limiar
            ? `São as que têm um rendimento abaixo de ${euros(d.limiar.v / 12)} por mês (${euros(d.limiar.v)} por ano), no caso de quem vive sozinho. `
            : ""}
          Inquérito de {d.taxa.p}, com os rendimentos do ano anterior e depois das pensões e de outros apoios sociais.
        </p>
        <Fonte fonte={d.fonte} periodo={d.taxa.p} slug="risco-de-pobreza" />
      </div>
      <div className="ig-grafico">
        <div className="cem-pessoas" role="img" aria-label={`${numero(v, 1)} em cada 100 pessoas em risco de pobreza`}>
          {Array.from({ length: 100 }, (_, k) => (
            <Parcial key={k} parte={v - k} className="cp-pessoa"><Pessoa /></Parcial>
          ))}
        </div>
        <p className="ig-legenda ig-legenda-grande"><span><b><Contador valor={v} casas={1} /></b> em cada 100 pessoas</span></p>
      </div>
    </Revelar>
  );
}

/* --- Turismo ------------------------------------------------------------------------------------- */

export function PainelTurismo() {
  const d = turismo();
  if (!d) return null;
  const max = d.max.v;
  const fmt = (v: number) => numero(v, 1);
  return (
    <Revelar como="section" className="ig ig-turismo" aria-labelledby="i-turismo">
      <div className="ig-texto">
        <Cabeca
          tema="economia"
          nomeTema="Turismo"
          id="i-turismo"
          titulo={`${maiuscula(mesLongo(d.topo12.p))} teve ${fmt(d.topo12.v)} milhões de hóspedes; ${MESES[Number(d.fundo12.p.slice(5, 7)) - 1]}, ${fmt(d.fundo12.v)} milhões`}
        />
        <p className="ig-frase">Hóspedes nos alojamentos turísticos, mês a mês, desde {d.grelha[0].ano}. Quanto mais escuro, mais hóspedes: vê-se o verão de cada ano e a quebra de 2020.</p>
        <Fonte fonte={d.fonte} periodo={mesLongo(d.ultimo.p)} slug="turismo" />
      </div>
      <div className="ig-grafico">
        <div className="calor" role="img" aria-label={`Hóspedes por mês. O máximo foi em ${mesLongo(d.max.p)}, com ${fmt(d.max.v)} milhões.`}>
          <span />
          {MESES_CURTOS.map((m) => <span key={m} className="calor-mes">{m.replace(".", "")}</span>)}
          {d.grelha.map((linha, k) => (
            <div key={linha.ano} className="calor-linha" style={css({ "--i": k })}>
              <span className="calor-ano">{linha.ano}</span>
              {linha.meses.map((v, j) => (
                <span
                  key={j}
                  className="calor-q"
                  data-vazio={v === null ? "" : undefined}
                  data-max={v === max ? "" : undefined}
                  style={v === null ? undefined : css({ "--v": `${Math.round((v / max) * 100)}%` })}
                  title={v === null ? undefined : `${MESES[j]} de ${linha.ano}: ${fmt(v)} milhões`}
                />
              ))}
            </div>
          ))}
        </div>
        <p className="ig-legenda calor-legenda">
          <span>Menos</span>
          <span className="calor-escala" aria-hidden="true" />
          <span>{fmt(max)} milhões</span>
        </p>
      </div>
    </Revelar>
  );
}
