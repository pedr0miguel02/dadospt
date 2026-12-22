/** Desenhos fixos da página dos jovens e da casa: cem casas por ano, conforme quem é o dono, e as famílias jovens donas da casa na Zona Euro. */
import { ficheiroBandeira, larguraBandeira } from "@/lib/bandeiras";
import { cemPartes } from "@/lib/desenho";
import { percentagem } from "@/lib/euros";
import { PAISES_UE } from "@/lib/paisesUE";

export const REGIMES = [{ nome: "Dono, com empréstimo", cor: 1 }, { nome: "Dono, sem empréstimo", cor: 4 }, { nome: "Inquilino", cor: 3 }, { nome: "Casa cedida, sem renda", cor: 5 }];
const CASA = "M7 0.8 13.4 6.4H11.8V13H2.2V6.4H0.6Z";

export function CemCasas({ blocos }: { blocos: { fonte: string; ano: number; partes: number[] }[] }) {
  const grupos = [...new Set(blocos.map((b) => b.fonte))];
  return (
    <div className="cs100">
      {grupos.map((g) => (
        <div key={g} className="cs100-grupo">
          <h3>{g === "Censos" ? "Pelos Censos" : "Pelo inquérito às famílias"}</h3>
          <ul>
            {blocos.filter((b) => b.fonte === g).map((b) => {
              const cores = b.partes.flatMap((v, i) => Array.from({ length: v }, () => REGIMES[i].cor));
              return (
                <li key={b.ano}>
                  <b>{b.ano}</b>
                  <svg viewBox="0 0 160 160" role="img" aria-label={`${b.ano}: ${b.partes.map((v, i) => `${REGIMES[i].nome.toLowerCase()}, ${v}`).join("; ")}, em cada 100.`}>{cores.map((c, i) => <path key={i} d={CASA} transform={`translate(${Math.floor(i / 10) * 16 + 1} ${(i % 10) * 16 + 1})`} className={`cs100-casa gc-${c}`} />)}</svg>
                  <p>{b.partes.map((v, i) => <span key={i} className={`gc-${REGIMES[i].cor}`}><i />{v}</span>)}</p>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
      <ul className="cs100-legenda">{REGIMES.map((r) => <li key={r.nome}><span className={`gc-ponto gc-${r.cor}`} />{r.nome}</li>)}</ul>
    </div>
  );
}

/** De cada cem jovens que vivem com os pais, o que fazem. */
const SITUACOES = [{ nome: "Trabalham a tempo inteiro", cor: 1 }, { nome: "Trabalham a tempo parcial", cor: 4 }, { nome: "Desempregados", cor: 3 }, { nome: "Estudam", cor: 2 }, { nome: "Outra situação", cor: 0 }];
export function OQueFazem({ ano, pt, ue }: { ano: string; pt: number[]; ue?: number[] }) {
  const cem = cemPartes(pt);
  const cores = SITUACOES.flatMap((s, i) => Array.from({ length: cem[i] }, () => s.cor));
  return (
    <div className="oqf">
      <svg viewBox="0 0 400 104" role="img" aria-label={`De cada 100 jovens que vivem com os pais, em ${ano}: ${SITUACOES.map((s, i) => `${s.nome.toLowerCase()}, ${cem[i]}`).join("; ")}.`}>
        {cores.map((c, i) => { const [x, y] = [Math.floor(i / 5) * 20 + 10, (i % 5) * 20.5 + 3]; return <g key={i} className={`gc-${c}`}><circle cx={x} cy={y + 4.4} r={4} className="oqf-p" /><path d={`M${x - 6} ${y + 17.6}a6 7.6 0 0 1 12 0z`} className="oqf-p" /></g>; })}
      </svg>
      <ul>{SITUACOES.map((s, i) => <li key={s.nome}><span className={`gc-ponto gc-${s.cor}`} /><span>{s.nome}</span><b>{percentagem(pt[i])}</b>{ue && <small>UE: {percentagem(ue[i])}</small>}</li>)}</ul>
    </div>
  );
}

/** Do primeiro inquérito ao último: a bandeira é o valor de agora e o ponto o de 2010. */
export function DonosDaCasa({ vagas }: { vagas: Record<string, Record<string, number>> }) {
  const [a0, a1] = [Object.keys(vagas)[0], Object.keys(vagas).at(-1)!];
  const nome = (c: string) => (c === "EA" ? "Zona Euro" : PAISES_UE.find((p) => p.codigo === c)?.nome ?? c);
  const linhas = Object.entries(vagas[a1]).filter(([c]) => c === "EA" || PAISES_UE.some((p) => p.codigo === c)).sort((x, y) => y[1] - x[1]);
  return (
    <div className="dc">
      <p className="dc-legenda"><span><i className="antes" />{a0}</span><span><i className="agora" />{a1}, na bandeira</span></p>
      <ol>
        {linhas.map(([c, v]) => {
          const antes = vagas[a0][c];
          return (
            <li key={c} className={c === "PT" ? "pt" : c === "EA" ? "ea" : undefined}>
              <span className="dc-nome">{nome(c)}</span>
              <span className="dc-pista" aria-hidden="true">
                {antes !== undefined && <><i className={v < antes ? "dc-fio desce" : "dc-fio sobe"} style={{ left: `${Math.min(v, antes)}%`, width: `${Math.abs(v - antes)}%` }} /><i className="dc-antes" style={{ left: `${antes}%` }} /></>}
                <span className="dc-agora" style={{ left: `${v}%` }}>{ficheiroBandeira(c) ? <img src={ficheiroBandeira(c)!} width={larguraBandeira(c, 16)} height={16} alt="" loading="lazy" /> : <span className="dc-euro">€</span>}</span>
              </span>
              <span className="dc-valor"><b>{percentagem(v)}</b><small>{antes === undefined ? "" : `${percentagem(antes)} em ${a0}`}</small></span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
