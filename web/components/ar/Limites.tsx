"use client";

/**
 * O que a lei limita, contado no ano civil: uma linha por regra, uma bola por estação e o limite como uma parede. Quem passa a parede
 * muda de cor. O botão troca os limites em vigor pelos de 2030, e as bolas e a parede mudam de sítio.
 */
import { useMemo, useState } from "react";

import { useLargura } from "@/lib/useLargura";
import { Info, Ler } from "@/components/Info";
import { Seletor } from "@/components/Seletor";
import { TituloSeccao } from "@/components/TituloSeccao";
import { numero } from "@/lib/formato";
import { type DadosAr, POLUENTES, REGRAS, type Regra } from "@/lib/qualidadeArTipos";

type Quando = "hoje" | "em2030";
const R = 5;
const POR_NOME = { NO2: "o dióxido de azoto", PM10: "as partículas PM10", "PM2.5": "as partículas PM2,5", O3: "o ozono" };
const casas = (u: Regra["unidade"]) => (u === "µg/m³" ? 1 : 0);
const conta = (v: number, u: Regra["unidade"]) => `${numero(v, casas(u))} ${v === 1 && u === "dias" ? "dia" : v === 1 && u === "horas" ? "hora" : u}`;

/** As bolas empilham-se quando o valor é parecido, da base (y = 0) para cima. */
function empilhar(l: { c: string; v: number }[], x: (v: number) => number) {
  const postas: { c: string; v: number; x: number; y: number }[] = [];
  for (const e of [...l].sort((a, b) => a.v - b.v)) {
    const px = x(e.v); let y = -R;
    const perto = postas.filter((p) => Math.abs(p.x - px) < 2 * R);
    for (let k = 0; k < 90; k++) { if (perto.every((p) => Math.hypot(p.x - px, p.y - y) >= 2 * R - 0.4)) break; y -= 1.5; }
    postas.push({ ...e, x: px, y });
  }
  return postas;
}

function Linha({ regra, quando, valores, nomes, est, mede, onEscolher }: { regra: Regra; quando: Quando; mede: boolean; valores: Record<string, Record<string, number>>; nomes: Record<string, string>; est: string; onEscolher: (c: string) => void }) {
  const [caixa, larg] = useLargura<HTMLDivElement>(560), L = Math.max(240, larg);
  const r = regra[quando] ?? regra.em2030, vigora = quando === "em2030" || regra.hoje !== null;
  const l = Object.entries(valores).filter(([, v]) => v[r.campo] !== undefined).map(([c, v]) => ({ c, v: v[r.campo] }));
  // O mesmo eixo para os dois limites: vê-se a parede a aproximar-se das bolas
  const maior = Math.max((regra.hoje?.limite ?? regra.em2030.limite) * 1.12, ...Object.values(valores).map((v) => Math.max(v[regra.em2030.campo] ?? 0, regra.hoje ? v[regra.hoje.campo] ?? 0 : 0)));
  const inteira = regra.unidade !== "µg/m³", x = (v: number) => (!inteira ? R + 2 + (v / maior) * (L - 2 * R - 6) : v <= 0 ? 16 : 40 + ((v - 1) / Math.max(1, maior - 1)) * (L - 48));
  // Nas contagens, as estações com zero vão juntas numa pastilha com o número
  const zeros = inteira ? l.filter((e) => e.v === 0) : [], bolas = empilhar(l.filter((e) => !inteira || e.v > 0), x), CHAO = Math.max(56, 6 - Math.min(0, ...bolas.map((b) => b.y - R))), ALTO = CHAO + 14;
  const parede = x(r.limite) + (!inteira ? 0 : (x(2) - x(1)) / 2);
  const acima = l.filter((e) => e.v > r.limite).length, minha = l.find((e) => e.c === est);
  return (
    <li data-acima={acima && vigora ? "" : undefined} data-vigora={vigora ? "" : undefined}>
      <div className="lim-texto">
        <h3>{regra.nome}</h3>
        <p>{vigora ? r.texto : `Sem limite até 2030. ${r.texto} a partir daí`}</p>
        <p className="lim-veredicto">{!vigora ? null : acima ? <><b>{acima}</b> de {l.length} {acima === 1 ? "acima" : "acima"}</> : <><b>Nenhuma</b> das {l.length} acima</>}</p>
      </div>
      <div className="lim-fita" ref={caixa}>
        <svg width={L} height={ALTO + 16} viewBox={`0 0 ${L} ${ALTO + 16}`} role="img" aria-label={`${regra.nome}: ${acima} de ${l.length} estações acima de ${r.limite} ${regra.unidade}`}>
          <rect className="lim-fora" x={0} y={0} height={CHAO + 2} width={L} style={{ transform: `translateX(${parede}px)` }} />
          <line className="lim-chao" x1={0} x2={L} y1={CHAO + 2} y2={CHAO + 2} />
          {zeros.length > 0 && <g className="lim-zeros" data-minha={minha?.v === 0 ? "" : undefined} data-dica={`${zeros.length} ${zeros.length === 1 ? "estação" : "estações"} sem nenhum caso`}><rect x={1} y={CHAO - 22} width={30} height={20} rx={10} /><text x={16} y={CHAO - 7.5} textAnchor="middle">{zeros.length}</text></g>}
          {bolas.map((b) => (
            <circle key={b.c} className="lim-bola" r={R - 0.5} data-fora={b.v > r.limite && vigora ? "" : undefined} data-minha={b.c === est ? "" : undefined}
              style={{ transform: `translate(${b.x}px, ${CHAO + b.y}px)` }} data-dica={`${nomes[b.c]}: ${conta(b.v, regra.unidade)}`} onClick={() => onEscolher(b.c)} />
          ))}
          <g className="lim-parede" style={{ transform: `translateX(${parede}px)` }}><line y1={0} y2={CHAO + 6} /></g>
          <text className="lim-eixo" x={inteira ? 16 : 0} textAnchor={inteira ? "middle" : "start"} y={ALTO + 10}>0</text>
          <text className="lim-limite" y={ALTO + 10} textAnchor={parede > L - 60 ? "end" : "middle"} style={{ transform: `translateX(${parede > L - 60 ? L : parede}px)` }}>{`${r.limite} ${regra.unidade}`}</text>
        </svg>
        <p className="lim-minha">{minha ? <>{nomes[est]}: <b>{conta(minha.v, regra.unidade)}</b></> : <>{nomes[est]}: {mede ? "medições insuficientes para o cálculo" : `não mede ${POR_NOME[regra.pol]}`}</>}</p>
      </div>
    </li>
  );
}

export function Limites({ d, est, onEscolher }: { d: DadosAr; est: string; onEscolher: (c: string) => void }) {
  const [quando, setQuando] = useState<Quando>("hoje"), a = d.ano;
  const nomes = useMemo(() => Object.fromEntries(Object.entries(d.estacoes).map(([c, e]) => [c, e.nome])), [d]);
  if (!a || !Object.keys(a.contas.PM10 ?? {}).length) return null;
  const [y, m, dd] = a.ate.split("-").map(Number), ate = new Intl.DateTimeFormat("pt-PT", { day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, dd)));
  // Por poluente, quantas estações passaram pelo menos uma das regras em causa
  const fora = POLUENTES.map((p) => {
    const s = new Set<string>();
    for (const g of REGRAS.filter((x) => x.pol === p.id)) { const q = g[quando]; if (q) for (const [c, v] of Object.entries(a.contas[p.id])) if ((v[q.campo] ?? 0) > q.limite) s.add(c); }
    return { p, n: s.size };
  });
  const passaram = fora.filter((f) => f.n), limpos = fora.filter((f) => !f.n);
  const nome = (f: (typeof fora)[number]) => POR_NOME[f.p.id];
  const junta = (l: string[]) => (l.length > 1 ? `${l.slice(0, -1).join(", ")} e ${l[l.length - 1]}` : l[0]);
  const oz = Object.values(a.contas.O3 ?? {}), horas180 = oz.reduce((t, v) => t + v.h180, 0), estacoes180 = oz.filter((v) => v.h180).length, horas240 = oz.reduce((t, v) => t + v.h240, 0);
  return (
    <section className="parlamento-seccao lim" aria-labelledby="ar-limites">
      <TituloSeccao id="ar-limites">
        Estações acima dos limites legais em {a.ano}
        <Info sobre="os limites"><Ler>Cada linha é um limite da lei e cada ponto uma estação. O traço vermelho é o limite. Os pontos à direita do traço, na zona rosada, são as estações que ultrapassaram o limite legal.</Ler>Os limites em vigor são os do Decreto-Lei n.º 102/2010; os de 2030, os da Diretiva (UE) 2024/2881. Contam-se de 1 de janeiro a {ate}, só nas estações com medições em 75 % das horas ou mais. Um dia conta com 18 horas
          medidas; no ozono, o que conta é o máximo diário das médias de oito horas, e o valor-alvo da lei compara-se com a média de três anos. As medições ainda não estão validadas e a lei permite descontar os dias com poeiras do Norte de África. Por isso, estes resultados não substituem a avaliação oficial, que a Agência Portuguesa do Ambiente publica no ano seguinte.
        </Info>
      </TituloSeccao>
      <div className="lim-topo">
        <p className="lim-resposta" aria-live="polite" key={quando}>
          {passaram.length === 0 ? <>Até {ate}, <b>nenhuma estação ultrapassou</b> {quando === "hoje" ? "os limites em vigor" : "os limites de 2030"}.</> : <>
            {quando === "hoje" ? `Até ${ate}, ` : "Com os limites de 2030, "}{passaram.map((f, i) => <span key={f.p.id}>{i > 0 && (i === passaram.length - 1 ? " e " : ", ")}{nome(f)} <b>{i > 0 ? "" : f.p.id.startsWith("PM") ? (quando === "hoje" ? "ultrapassaram o limite " : "ultrapassariam o limite ") : quando === "hoje" ? (f.p.id === "O3" ? <>ultrapassou os 25 dias do <span className="lim-junto">valor-alvo</span> </> : "ultrapassou o limite ") : "ultrapassaria o limite "}em {f.n} {f.n === 1 ? "estação" : "estações"}</b></span>)}.
            {limpos.length > 0 && <> {quando === "hoje" ? "Dentro do limite" : "Dentro do limite"}: {junta(limpos.map(nome))}.</>}
          </>}
        </p>
        <Seletor legenda="Limites" valor={quando} onMudar={(v) => setQuando(v as Quando)} opcoes={[{ valor: "hoje", rotulo: "Em vigor" }, { valor: "em2030", rotulo: "De 2030" }]} />
      </div>
      <p className="lim-chave"><span><i />Uma estação</span><span><i data-fora="" />Estação acima do limite</span><span><i data-minha="" />A estação escolhida</span></p>
      <ul className="lim-regras">{REGRAS.map((r) => <Linha key={r.id} regra={r} quando={quando} valores={a.contas[r.pol] ?? {}} nomes={nomes} est={est} mede={Boolean(d.valores[r.pol]?.[est])} onEscolher={onEscolher} />)}</ul>
      {horas180 > 0 && <p className="lim-aviso">O ozono também tem um limiar de aviso à população: 180 µg/m³ numa hora. Em {a.ano}, foi ultrapassado em <b>{estacoes180} estações</b>, em {numero(horas180, 0)} medições de uma hora. {horas240 ? `O limiar de alerta, de 240 µg/m³, foi ultrapassado ${numero(horas240, 0)} vezes.` : "O limiar de alerta, de 240 µg/m³, nunca foi passado."}</p>}
    </section>
  );
}
