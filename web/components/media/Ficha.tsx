"use client";

/** A ficha de um canal, de uma rádio ou de uma publicação: o que é, em nome de quem está registado, quem detém essa entidade e as contas que entregou. */
import { LogoCanal, temLogo } from "@/components/LogoCanal";
import { acessoTv, canalPrincipal, chaveOrgao, conteudo, curto, type EmpresaMin, euros, mhz, num, type Orgao, semEmissao, TIPOS } from "@/lib/comunicacaoSocial";

import { Cabos } from "./Cabos";

export const virgula = (f: number) => f.toFixed(1).replace(".", ",");
/** Um número entre 0 e n−1 que é sempre o mesmo para o mesmo nome (o aspeto do cabeçalho). */
/** Um nome como «Portugal.Mundo.Empresas» só pode mudar de linha a seguir a um ponto. */
const partes = (n: string) => n.replace(/\.(?=\p{L}{3})/gu, ".\u200b");
export const semente = (n: string, m: number) => [...n].reduce((s, c) => (s * 31 + c.charCodeAt(0)) % 9973, 11) % m;
export const naInternet = (o: Orgao) => o.t === 3 || (o.t === 0 && o.s === "Online");

/** O televisor, o rádio, a primeira página ou a janela do navegador, com o nome do órgão. */
function Aparelho({ o }: { o: Orgao }) {
  const f = mhz(o.r), logo = temLogo(o.n);
  if (o.t === 2 || (o.t === 3 && o.k === "Televisivo")) return <div className="mds-tv" key={o.n}><div>{logo ? <LogoCanal canal={o.n} fundo="cor" area={9500} largura={230} altura={96} /> : <b>{o.n}</b>}</div><i /></div>;
  if (o.t === 1) return (
    <div className="mds-radio" key={o.n}><div className="mds-grelha" /><div className="mds-visor">
      <span>{logo ? <LogoCanal canal={o.n} fundo="cor" area={5200} largura={190} altura={52} /> : <b>{o.n}</b>}</span>
      <svg viewBox="0 0 200 26" aria-hidden="true">{Array.from({ length: 42 }, (_, k) => <path key={k} d={`M${4 + k * 4.68} 24v${k % 8 ? -7 : -13}`} />)}{f && <path className="mds-agulha" style={{ "--f": (f - 87.5) / 20.5 } as React.CSSProperties} d="M4 25V2" />}</svg>
      <em>{f ? `${virgula(f)} MHz` : o.a === "Local" ? "FM" : `Rede ${(o.a ?? "").toLowerCase()}`}</em>
    </div></div>
  );
  if (naInternet(o)) return <div className="mds-janela" key={o.n}><i /><b data-e={semente(o.n, 5)}>{partes(o.n)}</b></div>;
  return <div className="mds-pagina" key={o.n}><b data-e={semente(o.n, 5)}>{partes(o.n)}</b><i /><i /><i /></div>;
}

export function Ficha({ o, E, orgaos, lugares, aoEscolher, fechar }: { o: Orgao; E: EmpresaMin[]; orgaos: Orgao[] | null; lugares: Record<string, string>; aoEscolher: (o: Orgao) => void; fechar?: () => void }) {
  const e = o.o >= 0 ? E[o.o] : undefined, f = mhz(o.r), chave = chaveOrgao(o), irmaos = (orgaos ?? []).filter((q) => q.o === o.o && o.o >= 0 && chaveOrgao(q) !== chave), ordem = [...irmaos].sort((a, b) => Number(canalPrincipal(b)) - Number(canalPrincipal(a)) || Number(b.a === "Nacional") - Number(a.a === "Nacional") || (a.t === 2 ? 0 : a.t + 1) - (b.t === 2 ? 0 : b.t + 1) || a.n.localeCompare(b.n, "pt", { numeric: true }));
  // Primeiro os canais que têm ecrã na página, depois os outros
  const ditos = ordem.slice(0, 12), resto = ordem.length - ditos.length;
  // A RTP África é um canal de televisão e uma rádio: com o mesmo nome, junta‑se o tipo
  const repete = (q: Orgao) => [o, ...ordem].some((x) => x !== q && x.n === q.n);
  const contas = Object.entries(e?.c ?? {}).filter((x): x is [string, [number, number, number, number]] => x[1][0] !== "c").sort(([a], [b]) => a.localeCompare(b)), max = Math.max(1, ...contas.map(([, c]) => c[0])), ult = contas.at(-1);
  const factos: [string, string | undefined][] = [
    ["Tipo", TIPOS[o.t].um.charAt(0).toUpperCase() + TIPOS[o.t].um.slice(1)], ["Conteúdo", conteudo(o.k)], ["Acesso", o.t === 2 && !semEmissao(o) ? acessoTv(o) : undefined], ["Emissão", semEmissao(o) ? "Parada desde 1 de novembro de 2026" : undefined], ["Frequência", o.t === 1 ? (f ? `${virgula(f)} MHz` : undefined) : undefined],
    ["Periodicidade", o.t === 0 ? o.r : undefined], ["Suporte", o.t === 0 ? o.s?.replace("Papel/Online", "Papel e internet").replace(/^Online$/, "Internet") : undefined], ["Âmbito", o.a], [o.t === 1 ? "Concelho da licença" : "Concelho da sede", o.c ? lugares[o.c] : undefined], ["Registo", o.x ? "Suspenso" : undefined],
  ];
  return (
    <article className="mds-ficha" aria-label={`Ficha: ${o.n}`} aria-live="polite">
      <header><h3>{partes(o.n)}</h3>{fechar && <button type="button" className="mds-fechar" onClick={fechar} aria-label="Fechar a ficha" data-sem-imagem=""><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 5l10 10M15 5 5 15" /></svg></button>}</header>
      <div className="mds-que">
        <Aparelho o={o} />
        <dl className="mds-factos">{factos.filter(([, v]) => v).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      </div>
      <div className="mds-quem">
        <h4>Proprietário</h4>
        {o.o < 0 ? <p className="mds-dono" data-k="pessoa"><u aria-hidden="true" /><b>Uma pessoa singular</b></p> : !e ? <p className="mds-nota">A carregar os registos.</p> : <>
          <p className="mds-dono"><u aria-hidden="true" /><b>{e.n}</b></p>
          {(e.d ?? []).some((q) => q[1] > 0) ? <Cabos key={o.o} E={E} raiz={o.o} /> : <p className="mds-nota mds-recuo">{e.p ? "Não declarou participações no capital à ERC. É o caso das associações, fundações, cooperativas, paróquias e entidades públicas." : "Não entregou à ERC a declaração de quem a detém."}</p>}
        </>}
      </div>
      {(ult || ordem.length > 0) && <div className="mds-ganhos">
        {ult && <><h4>Rendimentos da empresa</h4>
          <ol>{contas.map(([a, c]) => <li key={a} data-dica={`${a}\nRendimentos: ${euros(c[0])}\nResultado líquido: ${euros(c[1])}`}><i style={{ height: `${Math.max(2, (c[0] / max) * 100)}%` }} /><span>{a.slice(2)}</span></li>)}</ol>
          <p>Em {ult[0]}: <b>{curto(ult[1][0])}</b> de rendimentos e {ult[1][1] === 0 ? "resultado nulo" : <>{ult[1][1] < 0 ? "prejuízo" : "lucro"} de <b>{curto(Math.abs(ult[1][1]))}</b></>}.{e?.m === 0 && " A comunicação social não é a atividade principal desta empresa."}</p></>}
        {ordem.length > 0 && <><h4>Também desta empresa</h4><ul className="mds-irmaos">{ditos.map((q) => <li key={chaveOrgao(q)}><button type="button" onClick={() => aoEscolher(q)}>{q.n}{repete(q) && ` (${TIPOS[q.t].um})`}</button></li>)}{resto > 0 && <li><span>{ditos.length ? "e mais " : ""}{num(resto)} {resto === 1 ? "registo" : "registos"}</span></li>}</ul></>}
      </div>}
    </article>
  );
}
