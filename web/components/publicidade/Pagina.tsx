"use client";

/** A página de anúncios: cada anúncio é um meio e o espaço que ocupa é proporcional ao valor que recebeu do Estado. */
import { useEffect, useMemo, useState } from "react";

import { Info, Ler } from "@/components/Info";
import { ListaPendente } from "@/components/ListaPendente";
import { LogoCanal, temLogo } from "@/components/LogoCanal";
import { Rolo } from "@/components/Rolo";
import { TituloSeccao } from "@/components/TituloSeccao";
import { arrumar, type Campanha, curto, type DadosPublicidade, extenso, MEIOS, mesCurto, NOME_MEIO, num, pct, type TipoMeio } from "@/lib/publicidade";
import { useLargura } from "@/lib/useLargura";

export type Base = Pick<DadosPublicidade, "entidades" | "orgaos" | "campanhas">;
const FONTE = "ERC, relatórios mensais da publicidade institucional do Estado", VAZIA: Base = { entidades: [], orgaos: [], campanhas: [] };
/** Cinco maneiras de compor o nome, como numa página com anúncios de casas diferentes. */
const estilo = (n: string) => [...n].reduce((s, c) => (s * 31 + c.charCodeAt(0)) % 997, 7) % 5;
const somar = <T,>(l: T[], f: (x: T) => [number, number][]) => { const m = new Map<number, number>(); for (const x of l) for (const [k, v] of f(x)) m.set(k, (m.get(k) ?? 0) + v); return [...m].sort((a, b) => b[1] - a[1] || a[0] - b[0]); };

export function PaginaAnuncios({ anos, inicial, ate }: { anos: number[]; inicial: Base; ate: string }) {
  const [d, setD] = useState<Base>(inicial), [ano, setAno] = useState("todos"), [ent, setEnt] = useState("todas"), [meio, setMeio] = useState<number | null>(null), [tudo, setTudo] = useState(20), [q, setQ] = useState(""), [aberta, setAberta] = useState<number | null>(null);
  useEffect(() => { void fetch("/dados/publicidade-estado.json").then((r) => (r.ok ? r.json() : Promise.reject())).then(setD).catch(() => setD(inicial)); }, [inicial]);
  const [caixa, L] = useLargura<HTMLDivElement>(1160), estreito = L < 700, A = estreito ? Math.round(L * 1.62) : Math.min(760, Math.round(L * 0.6)), cabem = estreito ? 24 : L < 1000 ? 44 : 64;
  const l = useMemo(() => d.campanhas.filter((c) => (ano === "todos" || c.m.startsWith(ano)) && (ent === "todas" || c.e === Number(ent))), [d, ano, ent]);
  const total = l.reduce((s, c) => s + c.t, 0), meios = useMemo(() => somar(l, (c) => c.l), [l]), pago = meios.reduce((s, x) => s + x[1], 0), tipo = (k: number): TipoMeio => d.orgaos[k].tipo;
  // Os que cabem na página; os outros ficam numa coluna de classificados, com o espaço que lhes cabe
  const resto = useMemo(() => meios.slice(cabem).filter(([, x]) => x > 0), [meios, cabem]), vResto = resto.reduce((s, x) => s + x[1], 0), parte = pago ? vResto / pago : 0, lado = parte ? (estreito ? Math.round(A * parte) : Math.round(L * parte)) : 0;
  const caixas = useMemo(() => arrumar(meios.slice(0, cabem).filter(([, x]) => x > 0).map(([k, v]) => ({ k, v })), estreito ? L : L - lado, estreito ? A - lado : A).sort((x, y) => x.k - y.k), [meios, cabem, L, A, lado, estreito]);
  // Nos classificados cabem nomes inteiros: contam-se os que enchem as linhas e diz-se quantos ficam de fora
  const largo = estreito ? L : lado, alto = (estreito ? lado : A) - (estreito || largo > 190 ? 74 : 98), letra = 6.3, folga = Math.max(0, Math.floor(alto / 17.4)) * Math.floor((largo - 26) / letra) * 0.88 - 26, nomes: string[] = [];
  for (const [k] of resto) { const n = d.orgaos[k].nome.replace(/ (\d+)$/, "\u00a0$1"); if (nomes.reduce((s, x) => s + x.length + 2, 0) + n.length > folga) break; nomes.push(n); }
  const entidades = useMemo(() => d.entidades.map((e, k) => ({ valor: String(k), rotulo: e.nome })).sort((a, b) => a.rotulo.localeCompare(b.rotulo, "pt")), [d]);
  const quem = somar(l, (c) => (meio === null ? [[c.e, c.t]] : c.l.filter(([k]) => k === meio).map(([, v]) => [c.e, v]))), maxQ = quem[0]?.[1] ?? 1, somaQ = quem.reduce((s, x) => s + x[1], 0);
  const doMeio = meio === null ? [] : anos.map((a) => ({ a, v: d.campanhas.filter((c) => c.m.startsWith(String(a)) && (ent === "todas" || c.e === Number(ent))).reduce((s, c) => s + c.l.reduce((x, [k, v]) => x + (k === meio ? v : 0), 0), 0) })), maxA = Math.max(...doMeio.map((x) => x.v), 1);
  const sem = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase(), achadas = l.filter((c) => (!q || sem(`${c.n} ${d.entidades[c.e].nome} ${d.entidades[c.e].curto}`).includes(sem(q))) && (meio === null || c.l.some(([k]) => k === meio))).sort((a, b) => b.t - a.t);
  const periodo = ano === "todos" ? `janeiro de 2021 a ${ate}` : ano === String(anos.at(-1)) ? `janeiro a ${ate}` : ano;
  const limpar = () => { setMeio(null); setTudo(20); setAberta(null); };
  return (
    <>
      <section className="pub-principal" aria-labelledby="pub-meios">
        <TituloSeccao id="pub-meios" fonte={FONTE}>
          Meios que receberam publicidade do Estado
          <Info sobre="a página de anúncios"><Ler>Cada anúncio é um jornal, uma rádio, um canal ou outro meio. O espaço que ocupa na página é proporcional ao valor que recebeu. A cor indica o tipo de meio. Escolha um anúncio para ver que entidades lhe compraram publicidade.</Ler>Os valores são os dos planos de meios das campanhas nos relatórios mensais da ERC, sem IVA. Estes relatórios têm menos campanhas do que os relatórios anuais: o total de cada ano está na secção seguinte. A RTP Notícias chamou‑se RTP3 até 12 de outubro de 2025 e está na página com o nome de hoje. O valor de cada meio inclui a compra de espaço e, em algumas campanhas, custos de produção e de agência.</Info>
        </TituloSeccao>
        <div className="pub-filtros">
          <div className="pub-anos" role="group" aria-label="Ano">{["todos", ...anos.map(String)].map((a) => <button key={a} type="button" aria-pressed={ano === a} onClick={() => { setAno(a); limpar(); }}>{a === "todos" ? `${anos[0]} a ${anos.at(-1)}` : a}</button>)}</div>
          <ListaPendente rotulo="Entidade" valor={ent} onMudar={(v) => { setEnt(v); limpar(); }} procurar opcoes={[{ valor: "todas", rotulo: "Todas as entidades" }, ...entidades]} />
        </div>
        <div className="pub-jornal">
          <div className="pub-cabecalho"><span>{ent === "todas" ? "Todas as entidades" : d.entidades[Number(ent)]?.nome}</span><strong><Rolo texto={total >= 1e6 ? num(total / 1e6, 2) : num(total)} /> {total >= 1e6 ? "milhões de euros" : "euros"}</strong><span>{(periodo.charAt(0).toUpperCase() + periodo.slice(1)).replace(/ de (?=20)/g, "\u00a0de\u00a0")}<br />{num(l.length)} {l.length === 1 ? "campanha" : "campanhas"}</span></div>
          <div className="pub-folha" ref={caixa} style={{ height: A }} data-sem-movimento="">
            {caixas.map((c) => { const o = { ...d.orgaos[c.k], nome: d.orgaos[c.k].nome.replace(/ (\d+)$/, "\u00a0$1") }, letras = Math.max(...o.nome.split(/[ -]+/).map((p) => p.length)), letra = estilo(o.nome) === 1 || o.nome === o.nome.toUpperCase() ? 0.76 : 0.63, tamanho = (h: number) => Math.min(64, (c.w - 14) / (letras * letra), h / (Math.min(o.nome.split(" ").length, Math.ceil((o.nome.length * 0.6 * 14) / Math.max(30, c.w - 14))) * 1.05)), comValor = c.h > 54 && (c.h > 90 || tamanho(c.h - 32) >= 10.5), corpo = tamanho(c.h - (comValor ? 32 : 10)), mostra = corpo >= 9.5 && c.h > 17, logo = temLogo(d.orgaos[c.k].nome) && c.w > 76 && c.h > 40; return (
              <button key={c.k} type="button" className="pub-anuncio" data-t={o.tipo} data-e={estilo(o.nome)} aria-pressed={meio === c.k} aria-label={`${o.nome}: ${extenso(c.v)}`} onClick={() => { setMeio(meio === c.k ? null : c.k); setAberta(null); setTudo(20); }} data-dica={`${o.nome}\n${extenso(c.v)}\n${pct((c.v / pago) * 100, 1)} do valor`} style={{ transform: `translate(${c.x}px, ${c.y}px)`, width: c.w, height: c.h }}>
                {logo ? <LogoCanal canal={d.orgaos[c.k].nome} alt="" fundo="cor" area={Math.min(16000, c.w * c.h * 0.15)} largura={Math.min(220, c.w - 22)} altura={Math.min(110, c.h - (c.h > 74 ? 40 : 14))} /> : mostra && <b style={{ fontSize: Math.max(10, corpo) }}>{o.nome}</b>}{(logo ? c.h > 54 : mostra && comValor) && (c.w - 16) / curto(c.v).length > 5.9 && <small style={{ fontSize: Math.min(13.8, (c.w - 16) / (curto(c.v).length * 0.57)) }}>{curto(c.v)}</small>}
              </button>); })}
            {lado > 0 && <div className="pub-classificados" style={estreito ? { left: 0, right: 0, bottom: 0, height: lado } : { right: 0, top: 0, bottom: 0, width: lado }}><h3>Outros {num(resto.length)} meios</h3><b>{curto(vResto)}</b>{nomes.length > 0 && <p>{nomes.join(", ")}{resto.length > nomes.length ? ` e\u00a0mais\u00a0${num(resto.length - nomes.length)}.` : "."}</p>}</div>}
          </div>
          <ul className="pub-chave">{MEIOS.map((t) => { const v = meios.reduce((s, [k, x]) => s + (tipo(k) === t ? x : 0), 0); return <li key={t} data-t={t}><i />{NOME_MEIO[t]} <b>{pct(pago ? (v / pago) * 100 : 0)}</b></li>; })}</ul>
        </div>
        <div className="pub-detalhe" data-meio={meio !== null || undefined}>
          <div>
            <h3>{meio === null ? "Entidades com mais publicidade" : `Entidades que compraram publicidade: ${d.orgaos[meio].nome}`}</h3>
            <ol className="pub-quem">{quem.slice(0, 10).map(([k, v]) => <li key={k}><span>{d.entidades[k].nome}</span><i aria-hidden="true"><u style={{ width: `${(v / maxQ) * 100}%` }} /></i><b>{curto(v)}</b></li>)}</ol>
            {quem.length > 10 && <p className="pub-nota">E mais {num(quem.length - 10)} entidades, com {curto(quem.slice(10).reduce((s, x) => s + x[1], 0))}. O total é {curto(somaQ)}.</p>}
          </div>
          {meio !== null && <div><h3>Por ano</h3><ol className="pub-poranos">{doMeio.map((x) => <li key={x.a}><b>{x.v ? curto(x.v) : "0\u00a0€"}</b><i style={{ height: `calc((100% - 52px) * ${(x.v / maxA).toFixed(4)})` }} /><span>{x.a}</span></li>)}</ol><button type="button" className="pub-mais" onClick={() => setMeio(null)}>Ver todos os meios</button></div>}
        </div>
      </section>

      <section className="pub-seccao" aria-labelledby="pub-campanhas">
        <TituloSeccao id="pub-campanhas" fonte={FONTE}>
          Campanhas, por valor
          <Info sobre="a lista"><Ler>As campanhas estão da mais cara para a mais barata. Escolha uma campanha para ver quanto recebeu cada meio.</Ler>A lista segue o ano, a entidade e o meio escolhidos em cima. O mês é o do relatório da ERC, que pode ser posterior à campanha.</Info>
        </TituloSeccao>
        <div className="pub-procura" data-sem-imagem=""><input type="search" value={q} onChange={(e) => { setQ(e.target.value); setTudo(20); }} placeholder="Procurar campanha ou entidade" aria-label="Procurar campanha ou entidade" /><span aria-live="polite">{num(achadas.length)} {achadas.length === 1 ? "campanha" : "campanhas"}</span></div>
        <ul className="pub-lista">
          {achadas.slice(0, tudo).map((c) => { const i = d.campanhas.indexOf(c), abre = aberta === i, m = [...c.l].sort((a, b) => b[1] - a[1]); return (
            <li key={i} data-aberta={abre || undefined}>
              <button type="button" aria-expanded={abre} onClick={() => setAberta(abre ? null : i)}><span><b>{c.n}</b><small>{d.entidades[c.e].nome}, {mesCurto(c.m)}</small></span><strong>{curto(c.t)}</strong></button>
              {abre && <div className="pub-plano"><p>{c.r !== null && c.t > 0 && <>Órgãos regionais e locais: <b>{pct((c.r / c.t) * 100, 1)}</b> do valor. </>}{m.length ? `${num(m.length)} ${m.length === 1 ? "meio" : "meios"}.` : "O relatório não tem o plano de meios desta campanha."}</p><ul>{m.map(([k, v]) => <li key={k} data-t={tipo(k)}><i />{d.orgaos[k].nome} <b>{num(v, 2)}&nbsp;€</b></li>)}</ul></div>}
            </li>); })}
        </ul>
        {achadas.length > tudo && <button type="button" className="pub-mais" data-sem-imagem="" onClick={() => setTudo(tudo + 40)}>Mostrar mais campanhas</button>}
      </section>
    </>
  );
}
export { VAZIA };
export type { Campanha };
