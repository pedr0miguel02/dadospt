"use client";

/**
 * As votações em plenário da legislatura, das mais recentes para as mais antigas. Cada uma com o
 * resultado, um hemiciclo pequeno com o sentido de voto de cada grupo e os grupos ao lado dos
 * ícones (visto, cruz, traço); ao abrir, o hemiciclo inteiro, deputado a deputado. A página traz
 * as primeiras; a lista completa (/dados/parlamento/votacoes.json) só se pede quando o leitor
 * filtra, procura ou quer ver mais.
 */
import { useEffect, useMemo, useState } from "react";

import { CampoCaixa, CampoData, CampoEscolha, CampoProcura, PainelFiltros, type Escolhido } from "@/components/filtros/Filtros";
import { limparTexto, procurador, useFiltros } from "@/components/filtros/useFiltros";
import { dataCurta } from "@/lib/periodos";
import { semJuntor, semQuebraNoHifen } from "@/lib/texto";

import { ChipGrupo, fatias, Resultado, sentidoDoGrupo, SENTIDOS, VotoIcone, type Deputado, type Grupo, type Votacao } from "./comum";
import { Hemiciclo } from "./Hemiciclo";

export type { Votacao };

const POR_PAGINA = 20;
const FASES: Record<string, string> = {
  generalidade: "Na generalidade",
  "final global": "Votação final global",
  "deliberação": "Votação da resolução",
  final: "Votação final",
  global: "Votação global",
  "novo decreto": "Novo decreto",
  "confirmação do decreto": "Confirmação do decreto",
};
const AUTORES_EXTENSO: Record<string, string> = { PAR: "Presidente da Assembleia" };

const url = (id: string) => `https://www.parlamento.pt/ActividadeParlamentar/Paginas/DetalheIniciativa.aspx?BID=${encodeURIComponent(id)}`;
const INICIO = { q: "", resultado: "", autor: "", tipo: "", fase: "", grupo: "", voto: "favor", desde: "", ate: "", divididas: "" };
const VOTOS: Record<string, string> = { favor: "a favor", contra: "contra", abstencao: "abstenção" };

/** O hemiciclo pequeno: uma fatia por grupo, com a cor do sentido de voto do grupo. */
function MiniHemiciclo({ v, grupos }: { v: Votacao; grupos: Grupo[] }) {
  const fs = useMemo(() => fatias(grupos, 46, 22, 50, 50), [grupos]);
  return (
    <svg className="mini-hemiciclo" viewBox="0 0 100 54" aria-hidden="true" focusable="false">
      {fs.map((f) => <path key={f.sigla} d={f.d} data-sentido={sentidoDoGrupo(v, f.sigla) ?? "nenhum"} />)}
    </svg>
  );
}

function autoria(v: Votacao, nomes: Record<string, string>) {
  return v.autores.map((a) => (a in nomes ? <ChipGrupo key={a} g={a} nomes={nomes} /> : <span key={a} className="votacao-autor">{semQuebraNoHifen(AUTORES_EXTENSO[a] ?? a)}</span>));
}

function Cartao({ v, grupos, deputados, nomes }: { v: Votacao; grupos: Grupo[]; deputados: Deputado[]; nomes: Record<string, string> }) {
  const [aberto, setAberto] = useState(false);
  return (
    <li className="votacao" data-aberto={aberto ? "" : undefined}>
      <button type="button" className="votacao-mini" onClick={() => setAberto((a) => !a)} aria-expanded={aberto} title="Ver o voto de cada deputado">
        <MiniHemiciclo v={v} grupos={grupos} />
        <span className="votacao-mini-texto">{aberto ? "Fechar" : "Deputados"}</span>
      </button>
      <div className="votacao-texto">
        <div className="votacao-cabeca">
          <Resultado resultado={v.resultado} unanime={v.unanime} />
          <time dateTime={v.data}>{dataCurta(v.data)}</time>
          <span>{FASES[v.fase] ?? v.fase}</span>
        </div>
        <a className="votacao-titulo" href={url(v.id)} rel="noopener">{v.titulo}</a>
        <p className="votacao-meta">
          <span>{v.tipo} n.º {v.nr}</span>
          <span className="votacao-autores">{autoria(v, nomes)}</span>
        </p>
      </div>
      <ul className="votacao-posicoes">
        {v.unanime ? (
          <li>
            <VotoIcone sentido="favor" tamanho={20} />
            <span className="votacao-grupos votacao-todos">Todos os grupos{v.ausentes?.length ? `, exceto ${v.ausentes.join(", ")} (ausente${v.ausentes.length > 1 ? "s" : ""})` : ""}</span>
          </li>
        ) : (
          SENTIDOS.filter((s) => v[s.chave]?.length).map((s) => (
            <li key={s.chave}>
              <VotoIcone sentido={s.chave} tamanho={20} />
              <span className="votacao-grupos">{v[s.chave]!.map((g) => <ChipGrupo key={g} g={g} nomes={nomes} />)}</span>
            </li>
          ))
        )}
      </ul>
      {aberto && (
        <div className="votacao-hemiciclo">
          <Hemiciclo grupos={grupos} deputados={deputados} voto={v} compacto />
        </div>
      )}
    </li>
  );
}

export function Votacoes({ iniciais, total, grupos, deputados }: { iniciais: Votacao[]; total: number; grupos: Grupo[]; deputados: Deputado[] }) {
  const nomes = useMemo(() => Object.fromEntries(grupos.map((g) => [g.sigla, g.nome])), [grupos]);
  const [todas, setTodas] = useState<Votacao[] | null>(null);
  const [erro, setErro] = useState(false);
  const { f, mudar, limpar, ativos } = useFiltros(INICIO);
  const [mostrar, setMostrar] = useState(POR_PAGINA);

  const filtrado = ativos.some((k) => k !== "voto");
  const precisa = filtrado || mostrar > iniciais.length;
  useEffect(() => {
    if (!precisa || todas || erro) return;
    let vivo = true;
    fetch("/dados/parlamento/votacoes.json")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((x: Votacao[]) => { if (vivo) setTodas(x); })
      .catch(() => { if (vivo) setErro(true); });
    return () => { vivo = false; };
  }, [precisa, todas, erro]);

  const base = todas ?? iniciais;
  const lista = useMemo(() => {
    const acha = procurador(semJuntor(f.q));
    return base.filter((v) => {
      if (f.resultado && v.resultado !== f.resultado) return false;
      if (f.autor && !(f.autor === "outros" ? v.autores.every((a) => !(a in nomes) && a !== "Governo" && a !== "PAR") : v.autores.includes(f.autor))) return false;
      if (f.tipo && semJuntor(v.tipo) !== f.tipo) return false;
      if (f.fase && v.fase !== f.fase) return false;
      if (f.grupo && sentidoDoGrupo(v, f.grupo) !== f.voto) return false;
      if ((f.desde && v.data.slice(0, 10) < f.desde) || (f.ate && v.data.slice(0, 10) > f.ate)) return false;
      if (f.divididas && v.unanime) return false;
      return !f.q || acha(limparTexto(semJuntor(`${v.titulo} ${v.tipo} ${v.nr}`)));
    });
  }, [base, f, nomes]);

  useEffect(() => setMostrar(POR_PAGINA), [f]);

  const tipos = useMemo(() => [...new Set(base.map((v) => semJuntor(v.tipo)))].sort((a, b) => a.localeCompare(b, "pt")), [base]);
  const opcoesAutor = [
    { valor: "", rotulo: "Todos os autores" },
    ...grupos.map((g) => ({ valor: g.sigla, rotulo: g.sigla === g.nome ? g.sigla : `${semJuntor(g.nome)} (${g.sigla})`, grupo: "Grupos parlamentares" })),
    { valor: "Governo", rotulo: "Governo", grupo: "Outros" },
    { valor: "PAR", rotulo: "Presidente da Assembleia", grupo: "Outros" },
    { valor: "outros", rotulo: "Outros autores", grupo: "Outros" },
  ];
  const fases = useMemo(() => [...new Set(base.map((v) => v.fase))].filter(Boolean).sort((a, b) => (FASES[a] ?? a).localeCompare(FASES[b] ?? b, "pt")), [base]);
  const nomesF: Partial<Record<keyof typeof INICIO, string>> = {
    q: `«${f.q}»`, resultado: f.resultado, autor: opcoesAutor.find((o) => o.valor === f.autor)?.rotulo, tipo: f.tipo, fase: FASES[f.fase] ?? f.fase, grupo: `${f.grupo} ${VOTOS[f.voto]}`,
    desde: f.desde && `Desde ${dataCurta(f.desde)}`, ate: f.ate && `Até ${dataCurta(f.ate)}`, divididas: "Só votações sem unanimidade",
  };
  const escolhidos: Escolhido[] = ativos.filter((k) => k !== "voto" && nomesF[k]).map((k) => ({ chave: k, texto: nomesF[k]!, tirar: () => mudar({ [k]: "" }) }));
  const carregando = precisa && !todas && !erro;
  const vistas = lista.slice(0, mostrar);

  return (
    <div className="votacoes">
      <PainelFiltros
        rotulo="Filtrar as votações" escolhidos={escolhidos} aoLimpar={limpar}
        procura={<CampoProcura rotulo="Procurar" valor={f.q} exemplo="Habitação, IRS, salário mínimo…" aoMudar={(q) => mudar({ q })} />}
      >
        <CampoEscolha rotulo="Resultado" valor={f.resultado} opcoes={[{ valor: "", rotulo: "Todos" }, { valor: "Aprovado", rotulo: "Aprovadas" }, { valor: "Rejeitado", rotulo: "Rejeitadas" }]} aoMudar={(resultado) => mudar({ resultado })} />
        <CampoEscolha rotulo="Autor" valor={f.autor} opcoes={opcoesAutor} aoMudar={(autor) => mudar({ autor })} />
        <CampoEscolha rotulo="Tipo de iniciativa" valor={f.tipo} opcoes={[{ valor: "", rotulo: "Todos" }, ...tipos.map((t) => ({ valor: t, rotulo: t }))]} aoMudar={(tipo) => mudar({ tipo })} />
        <CampoEscolha rotulo="Fase" valor={f.fase} opcoes={[{ valor: "", rotulo: "Todas" }, ...fases.map((t) => ({ valor: t, rotulo: FASES[t] ?? t }))]} aoMudar={(fase) => mudar({ fase })} />
        <CampoEscolha rotulo="Sentido de voto" valor={f.grupo} opcoes={[{ valor: "", rotulo: "Qualquer partido" }, ...grupos.map((g) => ({ valor: g.sigla, rotulo: g.sigla }))]} aoMudar={(grupo) => mudar({ grupo })} />
        {f.grupo && <CampoEscolha rotulo={`Voto: ${f.grupo}`} valor={f.voto} opcoes={SENTIDOS.map((s) => ({ valor: s.chave, rotulo: s.rotulo }))} aoMudar={(voto) => mudar({ voto })} />}
        <CampoData rotulo="Votadas desde" valor={f.desde} max={f.ate || undefined} aoMudar={(desde) => mudar({ desde })} />
        <CampoData rotulo="Até" valor={f.ate} min={f.desde || undefined} aoMudar={(ate) => mudar({ ate })} />
        <CampoCaixa rotulo="Só votações sem unanimidade" valor={!!f.divididas} aoMudar={(v) => mudar({ divididas: v ? "1" : "" })} ajuda="Sem as aprovadas ou rejeitadas por unanimidade" />
      </PainelFiltros>

      <div className="votacoes-conta" aria-live="polite">
        <span>
          {erro ? "Não foi possível carregar a lista completa. Tente novamente dentro de alguns minutos."
            : carregando ? "A carregar as votações…"
              : filtrado ? `${lista.length.toLocaleString("pt-PT", { useGrouping: "always" })} de ${total.toLocaleString("pt-PT", { useGrouping: "always" })} votações`
                : `${total.toLocaleString("pt-PT", { useGrouping: "always" })} votações, das mais recentes para as mais antigas`}
        </span>
        <span className="votacoes-legenda" aria-hidden="true">
          {SENTIDOS.map((s) => <VotoIcone key={s.chave} sentido={s.chave} tamanho={15} comTexto />)}
        </span>
      </div>

      <ol className="votacoes-lista">
        {vistas.map((v) => <Cartao key={v.k} v={v} grupos={grupos} deputados={deputados} nomes={nomes} />)}
      </ol>
      {!carregando && lista.length === 0 && <p className="votacoes-vazio">Nenhuma votação com estes filtros.</p>}
      {(mostrar < lista.length || (!todas && !erro && mostrar >= iniciais.length && total > iniciais.length && !filtrado)) && (
        <button type="button" className="botao-secundario votacoes-mais" onClick={() => setMostrar((m) => m + POR_PAGINA * 2)}>
          Mostrar mais votações
        </button>
      )}
    </div>
  );
}
