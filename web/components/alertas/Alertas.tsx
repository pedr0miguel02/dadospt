"use client";

/**
 * Os alertas alimentares que envolvem Portugal, numa prateleira de supermercado: um grupo de produtos por lugar, com a etiqueta do número de
 * notificações. Escolher um produto, um motivo ou um país filtra a página toda e a lista.
 */
import { useDeferredValue, useEffect, useMemo, useState } from "react";

import { BandeiraPais, temBandeira } from "@/components/BandeiraPais";
import { Info, Ler } from "@/components/Info";
import { Seletor } from "@/components/Seletor";
import { TituloSeccao } from "@/components/TituloSeccao";
import { juntar, motivosDe } from "@/lib/alertasMotivos";
import { CLASSES_ALERTA, contar, enderecoAlerta, type Grupo, GRUPOS_ALERTA, grupoDe, type Notificacao, num, PAPEIS_ALERTA, type Perigo, PERIGOS, perigosDe, RISCOS_ALERTA } from "@/lib/alertasTipos";
import { MESES, porExtenso } from "@/lib/obitosTipos";
import { useLargura } from "@/lib/useLargura";
import { useVisto } from "@/lib/useVisto";

import { Produto } from "./Produto";

const FONTE = "Comissão Europeia, RASFF Window", sem = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase(), PASSO = 12;
interface Filtro { g: Grupo | null; p: Perigo | null; o: string | null }

export function Alertas({ recentes, nomes, meses }: { recentes: Notificacao[]; nomes: Record<string, string>; /** Notificações de cada mês desde 2020, por papel de Portugal, e o total da rede. */ meses: { m: string[]; pt: Record<number, number[]>; ue: number[] } }) {
  const [papel, setPapel] = useState(1), [per, setPer] = useState("12"), [f, setF] = useState<Filtro>({ g: null, p: null, o: null }), [tudo, setTudo] = useState<Notificacao[] | null>(null), [texto, setTexto] = useState(""), [quantas, setQuantas] = useState(PASSO), [ref, visto] = useVisto<HTMLDivElement>(0.12), busca = useDeferredValue(sem(texto.trim()));
  useEffect(() => { if (per !== "12" && !tudo) fetch("/dados/alertas-alimentares.json").then((r) => (r.ok ? r.json() : Promise.reject())).then(setTudo).catch(() => setPer("12")); }, [per, tudo]);
  const base = useMemo(() => (per === "12" ? recentes : tudo ?? recentes).filter((n) => n.pt & papel), [per, tudo, recentes, papel]);
  const passa = (n: Notificacao, menos?: keyof Filtro) => (menos === "g" || !f.g || grupoDe(n) === f.g) && (menos === "p" || !f.p || perigosDe(n).includes(f.p)) && (menos === "o" || !f.o || n.de.includes(f.o));
  const grupos = new Map(contar(base.filter((n) => passa(n, "g")), (n) => [grupoDe(n)])), perigos = contar(base.filter((n) => passa(n, "p")), perigosDe).sort((a, b) => +(a[0] === "nenhum") - +(b[0] === "nenhum")), paises = contar(base.filter((n) => passa(n, "o")), (n) => n.de), lista = base.filter((n) => passa(n) && (!busca || sem(`${n.s} ${motivosDe(n.s).join(" ")} ${n.ref} ${GRUPOS_ALERTA[grupoDe(n)].nome} ${perigosDe(n).map((p) => PERIGOS[p].nome).join(" ")} ${n.de.map((c) => nomes[c]).join(" ")}`).includes(busca)));
  // A ordem dos produtos na prateleira é sempre a mesma no período e papel escolhidos: só mudam as quantidades
  const ordem = useMemo(() => { const c = new Map(contar(base, (n) => [grupoDe(n)])); return (Object.keys(GRUPOS_ALERTA) as Grupo[]).filter((g) => c.get(g)).sort((a, b) => (a === "outros" ? 1 : b === "outros" ? -1 : c.get(b)! - c.get(a)!)); }, [base]);
  const max = Math.max(1, ...grupos.values()), mp = Math.max(1, ...perigos.map((x) => x[1])), mo = Math.max(1, ...paises.map((x) => x[1])), ha = f.g || f.p || f.o, mudar = (x: Partial<Filtro>) => { setF({ ...f, ...x }); setQuantas(PASSO); };
  const periodo = per === "12" ? `nos últimos 12 meses` : "desde 2020", frasePapel = papel === 1 ? "de produtos distribuídos em Portugal" : papel === 2 ? "de produtos com origem em Portugal" : "comunicadas por Portugal", aLer = per !== "12" && !tudo;
  return (
    <>
      <section className="ral-seccao" aria-labelledby="ral-prateleira">
        <TituloSeccao id="ral-prateleira" fonte={FONTE}>
          Notificações por tipo de produto
          <Info sobre="estas notificações"><Ler>Cada lugar da prateleira é um grupo de produtos. A etiqueta mostra o número de notificações no período escolhido, e quanto mais produtos estão na prateleira, maior é esse número. Toque num produto para ver só as notificações desse grupo.</Ler>O RASFF é a rede de alerta rápido da União Europeia para alimentos, alimentos para animais e materiais em contacto com alimentos. Quando um país encontra um risco, comunica‑o aos restantes. Uma notificação não significa que o produto ainda esteja à venda: as autoridades de cada país decidem a retirada. Uma notificação pode envolver vários países e ser atualizada mais tarde.</Info>
        </TituloSeccao>
        <div className="ral-escolhas"><Seletor legenda="Produtos" valor={String(papel)} onMudar={(v) => { setPapel(+v); setF({ g: null, p: null, o: null }); setQuantas(PASSO); }} opcoes={PAPEIS_ALERTA.map((p) => ({ valor: String(p.v), rotulo: p.nome, curto: p.curto }))} /><Seletor legenda="Período" valor={per} onMudar={(v) => { setPer(v); setQuantas(PASSO); }} opcoes={[{ valor: "12", rotulo: "Últimos 12 meses" }, { valor: "t", rotulo: "Desde 2020" }]} /></div>
        <p className="ral-frase" aria-live="polite">{aLer ? "A carregar todas as notificações…" : <><b>{num(base.filter((n) => passa(n)).length)} {base.filter((n) => passa(n)).length === 1 ? "notificação" : "notificações"}</b> {frasePapel}, {periodo}{ha ? ", com os filtros escolhidos" : ""}.</>}</p>
        <div className="ral-prateleiras" ref={ref} data-visto={visto ? "" : undefined}>
          {ordem.map((g, i) => { const n = grupos.get(g) ?? 0, copias = n ? Math.max(1, Math.ceil((n / max) * 5)) : 0; return (
            <button key={g} type="button" className="ral-lugar" aria-pressed={f.g === g} data-vazio={!n || undefined} onClick={() => mudar({ g: f.g === g ? null : g })} style={{ "--i": i } as React.CSSProperties}>
              <span className="ral-produtos" data-n={copias}>{Array.from({ length: Math.max(1, copias) }, (_, k) => <i key={k} style={{ "--k": k } as React.CSSProperties}><Produto g={g} /></i>)}</span>
              <span className="ral-etiqueta"><b>{num(n)}</b><span>{GRUPOS_ALERTA[g].nome}</span></span>
            </button>); })}
        </div>
      </section>
      <div className="ral-dois">
        <section aria-labelledby="ral-motivos">
          <TituloSeccao id="ral-motivos" fonte={FONTE}>
            Motivos das notificações
            <Info sobre="estes motivos"><Ler>Cada barra é um motivo. O comprimento e o número mostram quantas notificações o têm. Uma notificação pode ter mais do que um motivo. Toque numa barra para filtrar a página.</Ler>As categorias são as da Comissão Europeia, agrupadas e traduzidas. «Não classificado» reúne as notificações a que a fonte não atribuiu uma categoria: o motivo consta da descrição original, na lista abaixo.</Info>
          </TituloSeccao>
          <ul className="ral-barras">{perigos.filter(([p], i) => i < 11 || p === "nenhum").map(([p, n]) => <li key={p}><button type="button" aria-pressed={f.p === p} onClick={() => mudar({ p: f.p === p ? null : p })} style={{ "--w": n / mp } as React.CSSProperties}><span>{PERIGOS[p].nome}</span><b>{num(n)}</b><small>{PERIGOS[p].oque}</small><i /></button></li>)}</ul>
        </section>
        <section aria-labelledby="ral-origem">
          <TituloSeccao id="ral-origem" fonte={FONTE}>
            País de origem dos produtos
            <Info sobre="os países de origem"><Ler>Cada linha é um país de origem, com o número de notificações. Toque num país para filtrar a página.</Ler>Um produto pode ter mais do que uma origem, por exemplo quando junta ingredientes de vários países. Os países com mais comércio com Portugal têm naturalmente mais notificações: este número não mede a segurança dos alimentos de cada país.</Info>
          </TituloSeccao>
          <ul className="ral-paises">{paises.slice(0, 20).map(([c, n]) => <li key={c}><button type="button" aria-pressed={f.o === c} onClick={() => mudar({ o: f.o === c ? null : c })} style={{ "--w": n / mo } as React.CSSProperties}><em>{temBandeira(c) && c !== "UO" ? <BandeiraPais pais={c} largura={26} /> : "?"}</em><span>{nomes[c] ?? c}</span><i /><b>{num(n)}</b></button></li>)}</ul>
        </section>
      </div>
      <Meses meses={meses} papel={papel} frase={frasePapel} />
      <section className="ral-seccao" aria-labelledby="ral-lista">
        <TituloSeccao id="ral-lista" fonte={FONTE}>
          Lista de notificações
          <Info sobre="esta lista"><Ler>Cada entrada é uma notificação, da mais recente para a mais antiga. O título, em português, indica o motivo e o grupo de produtos. Por baixo está a descrição original da fonte, quase sempre em inglês.</Ler>{Object.values(CLASSES_ALERTA).map((c) => `${c.nome}: ${c.oque}`).join(" ")}</Info>
        </TituloSeccao>
        <div className="ral-procura" data-sem-imagem>
          <input type="search" value={texto} onChange={(e) => { setTexto(e.target.value); setQuantas(PASSO); }} placeholder="Procurar por produto, motivo ou país" aria-label="Procurar nas notificações" />
          {f.g && <button type="button" onClick={() => mudar({ g: null })}>{GRUPOS_ALERTA[f.g].nome}<span aria-hidden="true">×</span></button>}{f.p && <button type="button" onClick={() => mudar({ p: null })}>{PERIGOS[f.p].nome}<span aria-hidden="true">×</span></button>}{f.o && <button type="button" onClick={() => mudar({ o: null })}>{nomes[f.o]}<span aria-hidden="true">×</span></button>}
        </div>
        <ol className="ral-lista">{lista.slice(0, quantas).map((n) => { const p = perigosDe(n), g = grupoDe(n), m = motivosDe(n.s), motivo = m.length ? juntar(m) : p[0] === "nenhum" || p[0] === "outro" ? "" : juntar(p.map((x) => PERIGOS[x].nome)); return (
          <li key={n.id} data-cl={n.cl}>
            <span className="ral-mini"><Produto g={g} /></span>
            <div><h3>{motivo ? `${motivo}: ${GRUPOS_ALERTA[g].nome.toLowerCase()}` : GRUPOS_ALERTA[g].nome}</h3><p lang="en">{n.s}</p>
              <p className="ral-dados"><span className="ral-classe">{CLASSES_ALERTA[n.cl]?.nome ?? "Outra"}{RISCOS_ALERTA[n.r] && `, ${RISCOS_ALERTA[n.r]}`}</span><span>Origem: {n.de.map((c) => (c === "UO" ? "desconhecida" : nomes[c])).join(", ") || "não indicada"}</span><span>Comunicada por: {nomes[n.por] ?? n.por}</span></p></div>
            <div className="ral-quando"><time dateTime={n.d}>{porExtenso(n.d)}</time><a href={enderecoAlerta(n.id)} target="_blank" rel="noreferrer">{n.ref}</a></div>
          </li>); })}</ol>
        {!lista.length && <p className="ral-frase">Nenhuma notificação com estes filtros.</p>}
        {lista.length > quantas && <button type="button" className="ral-mais" data-sem-imagem onClick={() => setQuantas(quantas + 24)}>Mostrar mais notificações ({num(lista.length - quantas)})</button>}
      </section>
    </>
  );
}

/** As notificações de cada mês desde 2020, uma coluna por mês. */
function Meses({ meses, papel, frase }: { meses: { m: string[]; pt: Record<number, number[]>; ue: number[] }; papel: number; frase: string }) {
  const v = meses.pt[papel], u = v.length - 1, [k, setK] = useState(u), [caixa, L] = useLargura<HTMLDivElement>(1160), [ref, visto] = useVisto<HTMLDivElement>(0.25), A = L < 560 ? 200 : 230, w = L / v.length, topo = Math.max(...v) * 1.08, y = (x: number) => (x / topo) * (A - 34), xr = Math.max(14, Math.min(L - 14, (k + 0.5) * w)), alto = Math.max(...v.filter((_, i) => Math.abs((i + 0.5) * w - xr) < 15 + w / 2)), nome = (m: string) => `${MESES[+m.slice(5) - 1]} de ${m.slice(0, 4)}`;
  const mover = (e: React.PointerEvent) => { const b = e.currentTarget.getBoundingClientRect(); setK(Math.max(0, Math.min(u, Math.floor(((e.clientX - b.left) / b.width) * v.length)))); };
  return (
    <section className="ral-seccao" aria-labelledby="ral-meses">
      <TituloSeccao id="ral-meses" fonte={FONTE}>
        Notificações em cada mês, desde 2020
        <Info sobre="estas colunas"><Ler>Cada coluna é um mês e a altura é o número de notificações {frase}. Toque numa coluna para ver o valor e o total da rede europeia no mesmo mês.</Ler>O último mês ainda não está completo. Uma notificação conta no mês em que foi validada pela Comissão Europeia.</Info>
      </TituloSeccao>
      <p className="ral-frase" aria-live="polite">{nome(meses.m[k]).replace(/^./, (c) => c.toUpperCase())}: <b>{num(v[k])} {v[k] === 1 ? "notificação" : "notificações"}</b> {frase}, em {num(meses.ue[k])} de toda a rede.</p>
      <div ref={ref}><div ref={caixa}><svg viewBox={`0 0 ${L} ${A}`} width={L} height={A} className="ral-meses" data-visto={visto ? "" : undefined} role="img" aria-label={`Notificações ${frase} em cada mês`} onPointerDown={mover} onPointerMove={(e) => { if (e.pointerType === "mouse" || e.buttons) mover(e); }}>
        {v.map((x, i) => <g key={i} data-sel={i === k || undefined}>{meses.m[i].endsWith("-01") && <><line x1={i * w} x2={i * w} y1={6} y2={A} /><text x={i * w + 5} y={A - 5}>{meses.m[i].slice(0, 4)}</text></>}<rect x={i * w + w * 0.11} width={w * 0.78} y={A - 24 - y(x)} height={y(x)} rx={Math.min(4, w / 4)} style={{ "--i": i } as React.CSSProperties} /></g>)}
        <text x={xr} y={A - 32 - y(alto)} textAnchor="middle" className="n">{num(v[k])}</text>
      </svg></div></div>
    </section>
  );
}
