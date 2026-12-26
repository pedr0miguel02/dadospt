"use client";

/**
 * Uma rubrica das contas em todas as câmaras: escolhe-se pela procura, pelos exemplos ou descendo a classificação
 * (capítulo, grupo, artigo…), e vê-se a soma das câmaras em cada ano, o mapa e a lista por ordem, em euros ou em
 * peso na receita (na despesa, no ativo) de cada câmara. A escolha fica no endereço, para se poder partilhar.
 */
import { useEffect, useMemo, useState } from "react";

import Link from "@/components/Ligacao";
import { AreasEmpilhadas } from "@/components/graficos/AreasEmpilhadas";
import { NuvemCamaras } from "@/components/graficos/NuvemCamaras";
import { ListaPendente } from "@/components/ListaPendente";
import { Seletor } from "@/components/Seletor";
import { TituloSeccao } from "@/components/TituloSeccao";
import { guardarEndereco } from "@/lib/endereco";
import type { IndiceRubricas, RubricaIndice, RubricaTodas } from "@/lib/contasLongasTipos";
import { euros, percentagem } from "@/lib/euros";

import { MapaSerieConcelhos } from "./MapaSerieConcelhos";

type Lado = "r" | "d" | "b";
interface Escolha { lado: Lado; codigo: string }

const LADOS: { valor: Lado; rotulo: string }[] = [{ valor: "d", rotulo: "Despesa" }, { valor: "r", rotulo: "Receita" }, { valor: "b", rotulo: "Balanço e resultados" }];
const NOME_LADO: Record<Lado, string> = { r: "Receita cobrada", d: "Despesa paga", b: "Balanço e resultados" };
const PESO: Record<Lado, string> = { r: "da receita", d: "da despesa", b: "do ativo" };
const NIVEIS = ["Capítulo", "Grupo", "Artigo", "Subartigo", "Alínea"];
export const RUBRICA_INICIAL: Escolha = { lado: "d", codigo: "0701020000" };
const EXEMPLOS: [string, Escolha][] = [
  ["Habitação", RUBRICA_INICIAL],
  ["Refeições confecionadas", { lado: "d", codigo: "0201050000" }],
  ["Horas extraordinárias", { lado: "d", codigo: "0102020000" }],
  ["Vigilância e segurança", { lado: "d", codigo: "0202180000" }],
  ["Estudos e consultadoria", { lado: "d", codigo: "0202140000" }],
  ["Publicidade", { lado: "d", codigo: "0202170000" }],
  ["Taxa turística", { lado: "r", codigo: "0401239904" }],
  ["Transferência de competências", { lado: "r", codigo: "0603010600" }],
  ["IMT", { lado: "r", codigo: "0102040000" }],
  ["Caixa e depósitos", { lado: "b", codigo: "B23" }],
];

const semAcentos = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const maiuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const nivel = (c: string) => { let n = 5; while (n > 1 && c.slice(2 * (n - 1), 2 * n) === "00") n--; return n; };
const paiDe = (c: string) => (nivel(c) > 1 ? c.slice(0, 2 * (nivel(c) - 1)).padEnd(10, "0") : null);
const grupoBalanco = (c: string) => {
  if (c.startsWith("DR")) return "Resultados";
  if (c.startsWith("AT") || (/^B(0\d|1\d|2[0-3]|54|56)$/.test(c))) return "Ativo";
  return "Património líquido e passivo";
};
/** No balanço, a mesma linha existe no não corrente e no corrente. */
const NAO_CORRENTE = new Set(["B04", "B06", "B07", "B08", "B09", "B54", "B56", "B37", "B38", "B55", "B40", "B42"]);
const CORRENTE = new Set(["B12", "B14", "B15", "B17", "B18", "B19", "B21", "B44", "B47", "B48", "B49", "B50", "B51"]);
const nomeRubrica = (lado: Lado, r: RubricaIndice) => (lado === "b" && (NAO_CORRENTE.has(r[0]) || CORRENTE.has(r[0])) ? `${r[1]} (${NAO_CORRENTE.has(r[0]) ? "não corrente" : "corrente"})` : maiuscula(r[1]));

const pedidos = new Map<string, Promise<unknown>>();
function pedir<T>(nome: string): Promise<T> {
  if (!pedidos.has(nome)) {
    pedidos.set(nome, fetch(`/dados/rubricas/${nome}.json`).then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status))))));
    pedidos.get(nome)!.catch(() => pedidos.delete(nome));
  }
  return pedidos.get(nome) as Promise<T>;
}

export function ComparadorRubricas({ camaras, url }: { camaras: { codigo: string; nome: string; slug: string }[]; url: string }) {
  const [indice, setIndice] = useState<IndiceRubricas | null>(null);
  const [escolha, setEscolha] = useState<Escolha>(RUBRICA_INICIAL);
  const [comPeso, setPeso] = useState(false);
  // As linhas dos resultados não são parte do ativo: ficam só em euros
  const temPeso = !escolha.codigo.startsWith("DR");
  const peso = comPeso && temPeso;
  const [dados, setDados] = useState<{ de: string; d: RubricaTodas; t: RubricaTodas } | null>(null);
  const [erro, setErro] = useState(false);
  const [ano, setAno] = useState<string | null>(null);
  const [procura, setProcura] = useState("");
  const [aberto, setAberto] = useState(false);
  const id = `${escolha.lado}${escolha.codigo}`;

  // O índice e a rubrica do endereço (?rubrica=d0202180000&medida=peso)
  useEffect(() => {
    pedir<IndiceRubricas>("indice").then((i) => {
      setIndice(i);
      const p = new URLSearchParams(window.location.search);
      const r = p.get("rubrica") ?? "";
      const lado = r[0] as Lado;
      if (i[lado]?.some(([c]) => c === r.slice(1))) setEscolha({ lado, codigo: r.slice(1) });
      if (p.get("medida") === "peso") setPeso(true);
    }).catch(() => setErro(true));
  }, []);

  useEffect(() => {
    let vivo = true;
    setErro(false);
    Promise.all([pedir<RubricaTodas>(id), pedir<RubricaTodas>(`total-${escolha.lado}`)])
      .then(([d, t]) => { if (vivo) { setDados({ de: id, d, t }); setAno((a) => (a && d.anos.includes(a) ? a : d.anos[d.anos.length - 1])); } })
      .catch(() => { if (vivo) setErro(true); });
    return () => { vivo = false; };
  }, [id, escolha.lado]);

  const escolher = (e: Escolha, emPeso = comPeso) => {
    setEscolha(e);
    setProcura("");
    setAberto(false);
    const inicial = e.lado === RUBRICA_INICIAL.lado && e.codigo === RUBRICA_INICIAL.codigo;
    const p = new URLSearchParams();
    if (!inicial) p.set("rubrica", `${e.lado}${e.codigo}`);
    if (emPeso) p.set("medida", "peso");
    guardarEndereco(`${window.location.pathname}${p.size ? `?${p}` : ""}${window.location.hash}`);
  };
  const mudarPeso = (v: boolean) => { setPeso(v); escolher(escolha, v); };

  const lista = indice?.[escolha.lado] ?? [];
  const porCodigo = useMemo(() => new Map(lista.map((r) => [r[0], r])), [lista]);
  const r = porCodigo.get(escolha.codigo);
  const nome = r ? nomeRubrica(escolha.lado, r) : "Habitações";
  // O caminho da rubrica na classificação: capítulo, grupo, artigo…
  const caminho: string[] = [];
  if (escolha.lado !== "b") for (let c: string | null = escolha.codigo; c; c = paiDe(c)) caminho.unshift(c);
  const filhos = (p: string | null) => lista.filter(([c]) => paiDe(c) === p);
  const listas = escolha.lado === "b" ? [] : [null, ...caminho].map((p, i) => ({ nivel: i, itens: filhos(p), valor: caminho[i] ?? "" })).filter((l) => l.itens.length);

  const sugestoes = useMemo(() => {
    const q = semAcentos(procura.trim());
    if (!indice || q.length < 2) return [];
    const palavras = q.split(/\s+/);
    return (["d", "r", "b"] as Lado[]).flatMap((lado) => {
      const m = new Map(indice[lado].map((x) => [x[0], x]));
      return indice[lado].filter((x) => { const t = semAcentos(nomeRubrica(lado, x)); return palavras.every((w) => t.includes(w)); })
        .map((x) => {
          const cima: string[] = [];
          if (lado !== "b") for (let c = paiDe(x[0]); c; c = paiDe(c)) { const y = m.get(c); if (y) cima.unshift(maiuscula(y[1])); }
          else cima.push(grupoBalanco(x[0]));
          return { lado, codigo: x[0], nome: nomeRubrica(lado, x), onde: [NOME_LADO[lado], ...cima].filter((t, i, a) => a.indexOf(t) === i).join(" › "), peso: (semAcentos(x[1]).startsWith(q) ? 0 : 1) + nivel(x[0].padEnd(10, "0")) / 10 };
        });
    }).sort((a, b) => a.peso - b.peso).slice(0, 12);
  }, [indice, procura]);

  const pronto = dados?.de === id ? dados : null;
  const { valores, soma, quantas } = useMemo(() => {
    const vals: Record<string, Record<string, number>> = {};
    const total: number[] = [];
    const n: number[] = [];
    if (!pronto) return { valores: vals, soma: total, quantas: n };
    const { d, t } = pronto;
    d.anos.forEach((a, i) => {
      const k = t.anos.indexOf(a);
      const doAno: Record<string, number> = {};
      let s = 0;
      let q = 0;
      for (const [c, vs] of Object.entries(d.v)) {
        const v = vs[i];
        if (v === null || v === undefined) continue;
        s += v; q++;
        const tt = t.v[c]?.[k];
        if (!peso) doAno[c] = v;
        else if (tt) doAno[c] = (v / tt) * 100;
      }
      vals[a] = doAno; total.push(s); n.push(q);
    });
    return { valores: vals, soma: total, quantas: n };
  }, [pronto, peso]);

  const anos = pronto?.d.anos ?? [];
  const k = Math.max(0, ano ? anos.indexOf(ano) : anos.length - 1);
  const totalNacional = (i: number) => {
    const j = pronto?.t.anos.indexOf(anos[i]) ?? -1;
    return pronto ? Object.values(pronto.t.v).reduce((t, vs) => t + (vs[j] ?? 0), 0) : 0;
  };
  const slug = useMemo(() => new Map(camaras.map((c) => [c.codigo, c])), [camaras]);
  const comNegativos = soma.some((v) => v < 0);
  // As câmaras com valor no ano, por ordem
  const ordem = Object.entries(valores[anos[k]] ?? {}).filter(([c]) => slug.has(c)).sort((a, b) => b[1] - a[1]);
  const posicao = new Map(ordem.map(([c], i) => [c, i + 1]));

  return (
    <div className="cr">
      <div className="cr-escolha">
        <label className="ct-procura cr-procura">
          <span className="sr-only">Procurar uma rubrica</span>
          <input
            type="search"
            role="combobox"
            aria-expanded={aberto && sugestoes.length > 0}
            aria-controls="cr-sugestoes"
            aria-autocomplete="list"
            placeholder="Procurar: iluminação, seguros, taxa turística…"
            value={procura}
            onChange={(e) => { setProcura(e.target.value); setAberto(true); }}
            onKeyDown={(e) => { if (e.key === "Enter" && sugestoes[0]) { e.preventDefault(); escolher(sugestoes[0]); } if (e.key === "Escape") setAberto(false); }}
          />
        </label>
        {aberto && procura.trim().length > 1 && (
          <ul id="cr-sugestoes" className="cr-sugestoes" role="listbox" aria-label="Rubricas encontradas">
            {sugestoes.length === 0 && <li className="cr-vazio" role="option" aria-selected={false}>Nenhuma rubrica com «{procura.trim()}».</li>}
            {sugestoes.map((s) => (
              <li key={`${s.lado}${s.codigo}`} role="option" aria-selected={s.lado === escolha.lado && s.codigo === escolha.codigo}>
                <button type="button" onClick={() => escolher(s)}><b>{s.nome}</b><small>{s.onde}</small></button>
              </li>
            ))}
          </ul>
        )}
        <ul className="cr-exemplos" aria-label="Exemplos">
          {EXEMPLOS.map(([rotulo, e]) => (
            <li key={rotulo}>
              <button type="button" aria-pressed={e.lado === escolha.lado && e.codigo === escolha.codigo} onClick={() => escolher(e)}>{rotulo}</button>
            </li>
          ))}
        </ul>
        <div className="arv-controlos">
          <Seletor
            legenda="Contas"
            valor={escolha.lado}
            opcoes={LADOS}
            onMudar={(v) => { const l = v as Lado; if (l !== escolha.lado) escolher({ lado: l, codigo: l === "b" ? "AT1" : "0100000000" }); }}
          />
        </div>
        {indice && (
          <div className="cr-listas">
            {listas.map((l) => (
              <ListaPendente
                key={`${l.nivel}-${l.itens[0][0]}`}
                rotulo={NIVEIS[l.nivel]}
                valor={l.valor}
                vazio="Todos"
                procurar={l.itens.length > 12}
                opcoes={[
                  ...(l.nivel > 0 && l.valor ? [{ valor: "", rotulo: "Todos" }] : []),
                  ...[...l.itens].map((x) => ({ valor: x[0], rotulo: nomeRubrica(escolha.lado, x) })).sort((a, b) => a.rotulo.localeCompare(b.rotulo, "pt")),
                ]}
                onMudar={(c) => escolher({ lado: escolha.lado, codigo: c || caminho[l.nivel - 1] })}
              />
            ))}
            {escolha.lado === "b" && (
              <ListaPendente
                rotulo="Linha"
                valor={escolha.codigo}
                procurar
                opcoes={["Ativo", "Património líquido e passivo", "Resultados"].flatMap((g) => lista.filter(([c]) => grupoBalanco(c) === g).map((x) => ({ valor: x[0], rotulo: nomeRubrica("b", x), grupo: g })))}
                onMudar={(c) => escolher({ lado: "b", codigo: c })}
              />
            )}
          </div>
        )}
      </div>

      <section className="parlamento-seccao cr-resultado" aria-labelledby="cr-titulo">
        <TituloSeccao id="cr-titulo" ler={<>O gráfico de cima mostra o total gasto ou recebido por todas as câmaras nesta rubrica em cada ano. No mapa, quanto mais escuro o concelho, maior o valor. No gráfico ao lado, cada ponto é um concelho, do valor mais baixo ao mais alto.</>}>{nome}</TituloSeccao>
        {erro ? <p className="arv-espera">Não foi possível carregar esta rubrica.</p> : !pronto ? <p className="arv-espera">A carregar a rubrica…</p> : (
          <>
            <div className={`hc-foco ${escolha.lado === "r" ? "hc-r" : escolha.lado === "d" ? "hc-d" : "hc-i"} cr-foco`}>
              <div className="hc-foco-texto">
                <p className="arv-foco-caminho">{[NOME_LADO[escolha.lado], ...(escolha.lado === "b" ? [grupoBalanco(escolha.codigo)] : caminho.slice(0, -1).map((c) => maiuscula(porCodigo.get(c)?.[1] ?? c)))].join(" › ")}</p>
                <p className="cr-soma" aria-live="polite"><b>{euros(soma[k])}</b> em {anos[k]}</p>
                <p className="arv-foco-valor">
                  Soma de {quantas[k]} {quantas[k] === 1 ? "câmara" : "câmaras"}
                  {escolha.codigo !== "AT1" && totalNacional(k) > 0 && soma[k] > 0 && escolha.lado !== "b" && <>, {percentagem((soma[k] / totalNacional(k)) * 100)} {PESO[escolha.lado]} de todas</>}
                </p>
              </div>
              {!comNegativos && (
                <AreasEmpilhadas
                  key={id}
                  anos={anos}
                  camadas={[{ chave: id, nome, cor: escolha.lado === "r" ? 1 : escolha.lado === "d" ? 3 : 2, valores: soma }]}
                  atual={k}
                  aoMudar={(i) => setAno(anos[i])}
                  escolhida={null}
                  aoEscolher={() => {}}
                  formatar={euros}
                  rotulo={`${nome}: soma das câmaras em cada ano`}
                  altura={190}
                />
              )}
            </div>
            {temPeso && <div className="arv-controlos cr-medida">
              <Seletor legenda="Ver" valor={peso ? "p" : "e"} opcoes={[{ valor: "e", rotulo: "Em euros" }, { valor: "p", rotulo: `Em % ${PESO[escolha.lado]}` }]} onMudar={(v) => mudarPeso(v === "p")} />
            </div>}
            {/* O mapa e a lista */}
            <MapaSerieConcelhos
              key={`${id}-${peso}`}
              nome={peso ? `${nome}: peso ${PESO[escolha.lado].replace(/^d/, "n")} das câmaras municipais` : `${nome}: ${escolha.lado === "r" ? "receita" : escolha.lado === "d" ? "despesa" : "valor"} das câmaras municipais`}
              periodos={anos}
              frequencia="anual"
              valores={valores}
              unidade={peso ? "%" : "euros"}
              casas={peso ? 2 : 0}
              escala="quintis"
              fonte="DGAL"
              url={url}
              periodo={anos[k]}
              onPeriodo={setAno}
              descricao={`${quantas[k]} câmaras com valor nesta rubrica em ${anos[k]}. ${peso ? `Percentagem ${PESO[escolha.lado]} de cada câmara.` : `${NOME_LADO[escolha.lado]}, em euros.`}`}
              semValor="Sem valor nesta rubrica"
              quadroExtra={(c) => (slug.get(c) ? <p className="cr-abrir">{posicao.has(c) && <span>{posicao.get(c)}.º valor mais alto de {posicao.size}</span>}<Link href={`/financas-das-camaras/${slug.get(c)!.slug}`}>Ver as contas desta câmara</Link></p> : null)}
            />
            {ordem.length > 5 && (
              <div className="cr-ordem">
                <h3>Posição de cada câmara, em {anos[k]}</h3>
                <NuvemCamaras
                  pontos={ordem.map(([c, v]) => ({ codigo: c, nome: slug.get(c)!.nome, valor: v, href: `/financas-das-camaras/${slug.get(c)!.slug}` }))}
                  formatar={peso ? percentagem : euros}
                  log={!peso && ordem.every(([, v]) => v > 0)}
                  rotulo={`${nome}, em ${anos[k]}`}
                />
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
