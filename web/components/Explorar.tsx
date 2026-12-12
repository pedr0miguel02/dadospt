"use client";

/**
 * Lista de todos os indicadores, com procura, filtros (tema, evolução,
 * comparação europeia) e ordenação. Os cartões vêm já desenhados
 * do servidor; aqui só se escolhe quais mostrar e por que ordem. Os filtros
 * ficam no endereço (?tema=saude&q=...), para se poder partilhar a vista.
 */
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

import { agruparCatalogo, anoDoCodigo, carregarCatalogo, paginaDoGrupo, rotuloCodigoPeriodo, temaSiteDe, type CatalogoINE } from "@/lib/ine";
import { compararNomes } from "@/lib/ordem";
import { TEMAS } from "@/lib/temas";

import { CartaoEurostat } from "./baseDados/ResumosEurostat";
import { CartaoINE } from "./baseDados/ResumosINE";
import { IconeTema } from "./IconeTema";
import { ListaPendente } from "./ListaPendente";

export interface ItemExplorar {
  slug: string;
  nome: string;
  tema: string;
  estado: "melhorou" | "piorou" | "estavel" | "neutro";
  europa: boolean;
  termos: string;
  publicado: string;
}

type Ordem = "tema" | "nome" | "recente";

const ESTADOS: { id: ItemExplorar["estado"]; rotulo: string }[] = [
  { id: "melhorou", rotulo: "Melhorou" },
  { id: "piorou", rotulo: "Piorou" },
  { id: "estavel", rotulo: "Estável" },
  { id: "neutro", rotulo: "Neutro" },
];

function normalizar(s: string) {
  return s.replaceAll("\u2060", "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

/** Indicadores sem página própria (lista em /dados/catalogo.json), com o tema do site. */
interface Extra {
  /** Do Eurostat (com comparação europeia); senão, do INE. */
  eu?: boolean;
  /** Do Banco de Portugal ("bportugal") ou de outras fontes ("fontes"). */
  bp?: "bportugal" | "fontes";
  codigo: string;
  titulo: string;
  tema: string;
  texto: string;
  ano: number;
  atualizado: string;
  ultimo: string;
}

/** Cartões mostrados de cada vez (a lista completa tem mais de 5 000 indicadores). */
const POR_VEZ = 120;

export function Explorar({ itens, cartoes, totalInicial }: {
  itens: ItemExplorar[];
  cartoes: Record<string, React.ReactNode>;
  /** Total de indicadores, mostrado enquanto a lista dos que não têm página própria não chega. */
  totalInicial: number;
}) {
  const router = useRouter();
  const [catalogo, setCatalogo] = useState<CatalogoINE | null>(null);
  useEffect(() => { carregarCatalogo().then(setCatalogo, () => {}); }, []);
  const extras = useMemo<Extra[]>(() => {
    if (!catalogo) return [];
    // Um cartão por nome (as versões com o mesmo nome ficam juntas, em "Ver por", na página do
    // indicador); os que pertencem a uma página do site já estão na lista com essa página.
    const r: Extra[] = [];
    for (const g of agruparCatalogo(catalogo).lista) {
      if (paginaDoGrupo(catalogo, g)) continue;
      const comTema = g.versoes.find((v) => temaSiteDe(catalogo, v));
      if (!comTema) continue;
      const i = g.versoes[0];
      const subs = [...new Set(g.versoes.map((v) => catalogo.subtemas[v[2]]?.[1] ?? ""))].join(" ");
      const dims = [...new Set(g.versoes.map((v) => v[8]))].join(" ");
      r.push({
        codigo: i[0], titulo: g.nome, tema: temaSiteDe(catalogo, comTema)!,
        texto: normalizar(`${g.nome} ${subs} ${dims} ${g.versoes.map((v) => v[0]).join(" ")}`),
        ano: anoDoCodigo(i[5]), atualizado: i[6], ultimo: rotuloCodigoPeriodo(i[5]),
      });
    }
    for (const e of catalogo.eurostat ?? []) {
      r.push({ eu: true, codigo: e.c, titulo: e.t, tema: e.tema, texto: normalizar(`${e.t} ${e.s} ${e.p} ${e.c} eurostat europa`), ano: 0, atualizado: "", ultimo: "" });
    }
    for (const e of catalogo.bportugal ?? []) {
      r.push({ bp: "bportugal", codigo: e.c, titulo: e.t, tema: e.tema, texto: normalizar(`${e.t} ${e.s} ${e.p} banco de portugal`), ano: 0, atualizado: "", ultimo: "" });
    }
    for (const e of catalogo.outras ?? []) {
      r.push({ bp: "fontes", codigo: e.c, titulo: e.t, tema: e.tema, texto: normalizar(`${e.t} ${e.s} ${e.p}`), ano: 0, atualizado: "", ultimo: "" });
    }
    return r;
  }, [catalogo]);
  const [limite, setLimite] = useState(POR_VEZ);
  const [abertos, setAbertos] = useState<Set<string>>(new Set());
  const [q, setQ] = useState("");
  const [tema, setTema] = useState<string | null>(null);
  const [estado, setEstado] = useState<string | null>(null);
  const [soEuropa, setSoEuropa] = useState(false);
  const [ordem, setOrdem] = useState<Ordem>("nome");

  // Estado inicial a partir do endereço
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    setQ(p.get("q") ?? "");
    setTema(p.get("tema"));
    setEstado(p.get("evolucao"));
    setSoEuropa(p.has("europa"));
    const o = p.get("ordem");
    if (o === "tema" || o === "recente") setOrdem(o);
  }, []);
  // ... e de volta para o endereço, sem novo registo no histórico
  useEffect(() => {
    const p = new URLSearchParams();
    if (q) p.set("q", q);
    if (tema) p.set("tema", tema);
    if (estado) p.set("evolucao", estado);
    if (soEuropa) p.set("europa", "");
    if (ordem !== "nome") p.set("ordem", ordem);
    const s = p.toString().replace(/=(&|$)/g, "$1");
    history.replaceState(null, "", s ? `?${s}` : window.location.pathname);
  }, [q, tema, estado, soEuropa, ordem]);

  const preparados = useMemo(() => itens.map((i) => ({ i, texto: normalizar(`${i.nome} ${i.termos}`) })), [itens]);
  const visiveis = useMemo(() => {
    const termos = normalizar(q).split(/\s+/).filter(Boolean);
    const l = preparados
      .filter(({ i, texto }) =>
        (!tema || i.tema === tema) && (!estado || i.estado === estado) && (!soEuropa || i.europa) &&
        termos.every((t) => texto.includes(t)))
      .map((x) => x.i);
    if (ordem === "nome") return [...l].sort((a, b) => compararNomes(a.nome, b.nome));
    if (ordem === "recente") return [...l].sort((a, b) => (a.publicado < b.publicado ? 1 : a.publicado > b.publicado ? -1 : 0));
    return l;
  }, [preparados, q, tema, estado, soEuropa, ordem]);

  // Os indicadores sem página própria entram na mesma lista, exceto com o filtro que só os outros
  // têm (evolução na última publicação); com o da comparação europeia, só os do Eurostat.
  const extrasVisiveis = useMemo(() => {
    if (estado) return [];
    const termos = normalizar(q).split(/\s+/).filter(Boolean);
    return extras.filter((x) => (!soEuropa || x.eu) && (!tema || x.tema === tema) && termos.every((t) => x.texto.includes(t)));
  }, [extras, q, tema, estado, soEuropa]);
  type Entrada = { tipo: "pagina"; i: ItemExplorar; nome: string; tema: string; data: string } | { tipo: "extra"; x: Extra; nome: string; tema: string; data: string };
  const todasVisiveis = useMemo<Entrada[]>(() => {
    const a: Entrada[] = visiveis.map((i) => ({ tipo: "pagina", i, nome: i.nome, tema: i.tema, data: i.publicado }));
    const b: Entrada[] = extrasVisiveis.map((x) => ({ tipo: "extra", x, nome: x.titulo, tema: x.tema, data: x.atualizado }));
    // Com uma procura, os indicadores com página própria primeiro; sem procura, todos pela ordem escolhida.
    if (q.trim() && ordem !== "recente") return [...a, ...b.sort((m, n) => compararNomes(m.nome, n.nome))];
    const l = [...a, ...b];
    if (ordem === "recente") return l.sort((m, n) => (m.data < n.data ? 1 : m.data > n.data ? -1 : 0));
    return l.sort((m, n) => compararNomes(m.nome, n.nome));
  }, [visiveis, extrasVisiveis, ordem, q]);
  useEffect(() => setLimite(POR_VEZ), [q, tema, estado, soEuropa, ordem]);

  const limpar = () => { setQ(""); setTema(null); setEstado(null); setSoEuropa(false); };
  const filtrado = q || tema || estado || soEuropa;
  const grupos = ordem === "tema"
    ? TEMAS.map((t) => ({ t, l: todasVisiveis.filter((e) => e.tema === t.id) })).filter((g) => g.l.length)
    : [{ t: null, l: todasVisiveis }];
  const total = catalogo ? itens.length + extras.length : totalInicial;
  const numeroPT = (n: number) => n.toLocaleString("pt-PT").replace(/\s/g, "\u202f");

  return (
    <div className="explorar" data-ordem={ordem}>
      <div className="explorar-controlos">
        <div className="explorar-linha">
          <label className="explorar-procura">
            <span className="sr-only">Procurar nos indicadores</span>
            <svg width="18" height="18" viewBox="0 0 16 16" aria-hidden="true"><circle cx="7" cy="7" r="5" fill="none" stroke="currentColor" strokeWidth="1.5" /><path d="M11 11l3.5 3.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Procurar por nome" autoComplete="off" />
          </label>
          <ListaPendente
            classe="explorar-ordem"
            rotulo="Ordenar"
            valor={ordem}
            onMudar={(v) => setOrdem(v as Ordem)}
            opcoes={[
              { valor: "nome", rotulo: "Por nome" },
              { valor: "tema", rotulo: "Por tema" },
              { valor: "recente", rotulo: "Atualização mais recente" },
            ]}
          />
        </div>
        <div className="explorar-temas" role="group" aria-label="Tema">
          <button type="button" className="chip" aria-pressed={tema === null} onClick={() => setTema(null)}>Todos os temas</button>
          {TEMAS.map((t) => (
            <button key={t.id} type="button" className="chip chip-icone" aria-pressed={tema === t.id} onClick={() => setTema(tema === t.id ? null : t.id)}>
              <IconeTema tema={t.id} tamanho={16} />{t.nome}
            </button>
          ))}
        </div>
        <div className="explorar-linha explorar-filtros">
          <div role="group" aria-label="Evolução na última publicação" className="explorar-grupo">
            {ESTADOS.map((e) => (
              <button key={e.id} type="button" className="chip" data-estado={e.id} aria-pressed={estado === e.id} onClick={() => setEstado(estado === e.id ? null : e.id)}>
                <span className="chip-ponto" aria-hidden="true" />{e.rotulo}
              </button>
            ))}
          </div>
          <div role="group" aria-label="Outras dimensões" className="explorar-grupo">
            <button type="button" className="chip" aria-pressed={soEuropa} onClick={() => setSoEuropa((v) => !v)}>Com comparação europeia</button>
          </div>
        </div>
        <p className="explorar-contagem" aria-live="polite">
          {!catalogo && !filtrado ? `${numeroPT(total)} indicadores` : todasVisiveis.length === total ? `${numeroPT(total)} indicadores` : `${numeroPT(todasVisiveis.length)} de ${numeroPT(total)} indicadores`}
          {filtrado && <> <button type="button" className="ligacao-botao" onClick={limpar}>Limpar filtros</button></>}
          <button
            type="button"
            className="ligacao-botao explorar-acaso"
            onClick={() => router.push(`/indicadores/${itens[Math.floor(Math.random() * itens.length)].slug}`)}
          >
            Abrir um indicador ao acaso
          </button>
        </p>
      </div>

      {todasVisiveis.length === 0 && <p className="explorar-vazio">Nenhum indicador corresponde aos filtros escolhidos.</p>}
      {grupos.map(({ t, l }) => {
        // Por tema, cada grupo mostra os primeiros e um botão para os outros; nas outras ordens, uma só lista.
        const n = t ? (abertos.has(t.id) ? l.length : Math.min(l.length, 24)) : Math.min(l.length, limite);
        return (
          <section key={t?.id ?? "todos"} className="explorar-grupo-tema" aria-label={t?.nome ?? "Resultados"}>
            {t && <h2 className="explorar-tema-nome"><IconeTema tema={t.id} tamanho={22} />{t.nome}<span>{numeroPT(l.length)}</span></h2>}
            <ul className="cartoes">
              {l.slice(0, n).map((e) => (e.tipo === "pagina"
                ? <li key={e.i.slug}>{cartoes[e.i.slug]}</li>
                : e.x.eu || e.x.bp
                  ? <li key={`${e.x.bp ?? "eu"}-${e.x.codigo}`}><CartaoEurostat i={{ c: e.x.codigo, t: e.x.titulo }} tema={e.x.tema} fonte={e.x.bp ?? "eurostat"} /></li>
                  : <li key={e.x.codigo}><CartaoINE i={{ c: e.x.codigo, t: e.x.titulo, u: e.x.ultimo }} tema={e.x.tema} /></li>))}
            </ul>
            {l.length > n && (
              <div className="explorar-mais">
                <button
                  type="button"
                  className="botao-secundario"
                  onClick={() => (t ? setAbertos((a) => new Set(a).add(t.id)) : setLimite((x) => x + POR_VEZ))}
                >
                  {t ? `Mostrar os ${numeroPT(l.length)} de ${t.nome.toLowerCase()}` : `Mostrar mais ${numeroPT(Math.min(POR_VEZ, l.length - n))}`}
                </button>
                <span>{numeroPT(n)} de {numeroPT(l.length)}</span>
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
