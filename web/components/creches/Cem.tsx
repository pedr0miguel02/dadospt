"use client";

/** Cem crianças e cem pessoas mais velhas: a mochila pendurada tem lugar, o cabide vazio está livre, a mochila cinzenta ficou sem lugar. */
import { ComoLer } from "@/components/Info";
import { cem, num, pct, RESPOSTAS, type LinhaResposta } from "@/lib/creches";
import { Rolo } from "@/components/Rolo";
import { useVisto } from "@/lib/useVisto";

type Estado = "ocupado" | "livre" | "sem";
const CORES = ["#1764f2", "#f2593d", "#ffc72e", "#0e9384", "#8db6fa"];

function Mochila({ e, k }: { e: Estado; k: number }) {
  return (
    <svg viewBox="0 0 40 46" aria-hidden="true">
      {e !== "sem" && <><path d="M20 3v5" className="cre-cabide" /><circle cx={20} cy={9.5} r={3} className="cre-gancho" /></>}
      {e !== "livre" && <g className="cre-mochila" style={e === "ocupado" ? ({ "--m": CORES[(k * 7 + Math.floor(k / 10) * 3) % 5] } as React.CSSProperties) : undefined}>
        <path d="M15 17v-2.5a5 5 0 0 1 10 0V17" className="cre-alca" /><path d="M9 26c0-6 4-10 11-10s11 4 11 10v13a5 5 0 0 1-5 5H14a5 5 0 0 1-5-5z" /><path d="M14 31.5a2.5 2.5 0 0 1 2.5-2.5h7a2.5 2.5 0 0 1 2.5 2.5V37a2 2 0 0 1-2 2h-8a2 2 0 0 1-2-2z" className="cre-bolso" />
      </g>}
    </svg>
  );
}
function Poltrona({ e }: { e: Estado }) {
  return (
    <svg viewBox="0 0 40 46" aria-hidden="true">
      {e !== "sem" && <g className="cre-poltrona" data-livre={e === "livre" ? "" : undefined}><path d="M9 14a7 7 0 0 1 7-7h8a7 7 0 0 1 7 7v20H9z" /><path d="M11 42v3M29 42v3" className="cre-perna" /></g>}
      {e !== "livre" && <g className="cre-gente" data-sem={e === "sem" ? "" : undefined}><circle cx={20} cy={e === "sem" ? 17 : 15} r={5.4} /><path d={e === "sem" ? "M9.5 40V35a10.5 10.5 0 0 1 21 0v5z" : "M12.5 38v-7a7.5 7.5 0 0 1 15 0v7z"} /></g>}
      {e !== "sem" && <g className="cre-poltrona" data-frente="" data-livre={e === "livre" ? "" : undefined}><path d="M4 25a4 4 0 0 1 8 0v7h16v-7a4 4 0 0 1 8 0v13a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4z" /></g>}
    </svg>
  );
}

export function Cem({ tipo, lugar, linha, ano, nivel: H = "h2" }: { /** O nível do título: «h3» dentro de uma secção que já tem o seu. */ nivel?: "h2" | "h3"; tipo: "creche" | "lar"; /** «no continente», «em Lisboa» */ lugar: string; linha: LinhaResposta; ano: number }) {
  const [ref, visto] = useVisto<HTMLDivElement>(0.12), t = RESPOSTAS[tipo], cob = linha[3] ?? 0, uso = linha[4] ?? 0, c = cem(cob, uso), Peca = tipo === "creche" ? Mochila : Poltrona;
  const estado = (k: number): Estado => (k < c.ocupados ? "ocupado" : k < c.ocupados + c.livres ? "livre" : "sem");
  const livres = Math.max(0, linha[1] - linha[2]), quem = tipo === "creche" ? "crianças" : "pessoas";
  const nomes: [Estado, string, number][] = [["ocupado", "Lugar ocupado", c.ocupados], ["livre", "Lugar livre", c.livres], ["sem", "Sem lugar", c.sem]];
  return (
    <section className="cre-cem" data-tipo={tipo} aria-labelledby={`cre-${tipo}`}>
      <H id={`cre-${tipo}`}>{t.plural}</H>
      <p className="cre-grande"><b><Rolo texto={num(cob, cob < 10 ? 1 : 0)} sempre /></b><span>{linha[1] ? <>{Math.abs(cob - 1) < 0.05 ? "lugar" : "lugares"} {t.em} por cada 100 {t.quem}, {lugar}</> : <>Não há nenhuma creche {lugar}, segundo a Carta Social</>}</span></p>
      <div ref={ref} className="cre-parede" data-visto={visto ? "" : undefined} role="img" aria-label={`De cada 100 ${t.quem}: ${c.ocupados} ocupam um lugar, há mais ${c.livres} lugares livres e ${c.sem} ficam sem lugar`}>
        {Array.from({ length: 100 }, (_, k) => <span key={k} data-e={estado(k)} style={{ "--k": k } as React.CSSProperties}><Peca key={estado(k)} e={estado(k)} k={k} /></span>)}
      </div>
      <ul className="cre-chave">{nomes.map(([e, n, v]) => <li key={e} data-e={e}><Peca e={e} k={0} />{n}<b>{v}</b></li>)}<li className="cre-ler"><ComoLer>{tipo === "creche" ? "Cada figura representa uma em cada cem crianças com menos de 3 anos. As mochilas a cores são as crianças inscritas numa creche. Os cabides vazios são lugares livres. As mochilas cinzentas são as crianças para as quais não existe lugar." : "Cada figura representa uma em cada cem pessoas com 75 ou mais anos. As figuras sentadas são pessoas que vivem num lar. As poltronas vazias são lugares livres. As figuras cinzentas são as pessoas para as quais não existe lugar."}</ComoLer></li></ul>
      <dl>
        <div><dt>{linha[0] === 1 ? t.nome : t.plural}</dt><dd>{num(linha[0])}</dd></div>
        <div><dt>Lugares</dt><dd>{num(linha[1])}</dd></div>
        <div><dt>{t.inscritos.charAt(0).toUpperCase() + t.inscritos.slice(1)}</dt><dd>{num(linha[2])}</dd></div>
        <div><dt>Ocupação</dt><dd>{linha[1] ? pct(uso, 1) : "–"}</dd></div>
      </dl>
      <p className="cre-nota">{linha[1] ? livres > 0 ? <>No fim de {ano} havia <b>{num(livres)} {livres === 1 ? "lugar livre" : "lugares livres"}</b>{cob > 100 ? <>, e mais lugares do que {quem} dessa idade a viver no concelho</> : null}.</> : <>No fim de {ano} não havia lugares livres.</> : <>É o único concelho do continente sem creche.</>}</p>
    </section>
  );
}
