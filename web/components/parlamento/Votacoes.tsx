"use client";

/**
 * As votações em plenário da legislatura, das mais recentes para as mais antigas. Cada uma com o
 * resultado, um hemiciclo pequeno com o sentido de voto de cada grupo e os grupos ao lado dos
 * ícones (visto, cruz, traço); ao abrir, o hemiciclo inteiro, deputado a deputado. A página traz
 * as primeiras; a lista completa (/dados/parlamento/votacoes.json) só se pede quando o leitor
 * filtra, procura ou quer ver mais.
 */
import { useEffect, useMemo, useState } from "react";

import { ListaPendente } from "@/components/ListaPendente";
import { Seletor } from "@/components/Seletor";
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
const semAcentos = (t: string) => semJuntor(t).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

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
      <button type="button" className="votacao-mini" onClick={() => setAberto((a) => !a)} aria-expanded={aberto} title="Ver deputado a deputado">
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
  const [resultado, setResultado] = useState("todas");
  const [autor, setAutor] = useState("");
  const [tipo, setTipo] = useState("");
  const [grupo, setGrupo] = useState("");
  const [posicao, setPosicao] = useState("favor");
  const [procura, setProcura] = useState("");
  const [mostrar, setMostrar] = useState(POR_PAGINA);

  const filtrado = resultado !== "todas" || autor || tipo || grupo || procura.trim() !== "";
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
    const q = semAcentos(procura.trim());
    return base.filter((v) => {
      if (resultado === "aprovadas" && v.resultado !== "Aprovado") return false;
      if (resultado === "rejeitadas" && v.resultado !== "Rejeitado") return false;
      if (autor && !(autor === "outros" ? v.autores.every((a) => !(a in nomes) && a !== "Governo" && a !== "PAR") : v.autores.includes(autor))) return false;
      if (tipo && semJuntor(v.tipo) !== tipo) return false;
      if (grupo && sentidoDoGrupo(v, grupo) !== posicao) return false;
      if (q && !semAcentos(`${v.titulo} ${v.tipo} ${v.nr}`).includes(q)) return false;
      return true;
    });
  }, [base, resultado, autor, tipo, grupo, posicao, procura, nomes]);

  useEffect(() => setMostrar(POR_PAGINA), [resultado, autor, tipo, grupo, posicao, procura]);

  const tipos = useMemo(() => [...new Set(base.map((v) => semJuntor(v.tipo)))].sort((a, b) => a.localeCompare(b, "pt")), [base]);
  const opcoesAutor = [
    { valor: "", rotulo: "Todos os autores" },
    ...grupos.map((g) => ({ valor: g.sigla, rotulo: g.sigla === g.nome ? g.sigla : `${semJuntor(g.nome)} (${g.sigla})`, grupo: "Grupos parlamentares" })),
    { valor: "Governo", rotulo: "Governo", grupo: "Outros" },
    { valor: "PAR", rotulo: "Presidente da Assembleia", grupo: "Outros" },
    { valor: "outros", rotulo: "Outros autores", grupo: "Outros" },
  ];
  const opcoesGrupo = [{ valor: "", rotulo: "Qualquer grupo" }, ...grupos.map((g) => ({ valor: g.sigla, rotulo: g.sigla }))];
  const carregando = precisa && !todas && !erro;
  const vistas = lista.slice(0, mostrar);

  return (
    <div className="votacoes">
      <div className="votacoes-filtros" role="group" aria-label="Filtrar as votações">
        <Seletor
          legenda="Resultado"
          opcoes={[{ valor: "todas", rotulo: "Todas" }, { valor: "aprovadas", rotulo: "Aprovadas" }, { valor: "rejeitadas", rotulo: "Rejeitadas" }]}
          valor={resultado}
          onMudar={setResultado}
        />
        <div className="votacoes-filtro">
          <span className="votacoes-rotulo">Autor</span>
          <ListaPendente rotulo="Autor" mostrarRotulo={false} opcoes={opcoesAutor} valor={autor} onMudar={setAutor} />
        </div>
        <div className="votacoes-filtro">
          <span className="votacoes-rotulo">Tipo</span>
          <ListaPendente rotulo="Tipo de iniciativa" mostrarRotulo={false} opcoes={[{ valor: "", rotulo: "Todos os tipos" }, ...tipos.map((t) => ({ valor: t, rotulo: t }))]} valor={tipo} onMudar={setTipo} />
        </div>
        <div className="votacoes-filtro">
          <span className="votacoes-rotulo">Como votou</span>
          <div className="votacoes-par">
            <ListaPendente rotulo="Grupo parlamentar" mostrarRotulo={false} opcoes={opcoesGrupo} valor={grupo} onMudar={setGrupo} />
            <div className="votacoes-sentidos" role="radiogroup" aria-label="Sentido do voto" data-desativado={!grupo ? "" : undefined}>
              {SENTIDOS.map((s) => (
                <button
                  key={s.chave}
                  type="button"
                  role="radio"
                  aria-checked={posicao === s.chave}
                  disabled={!grupo}
                  onClick={() => setPosicao(s.chave)}
                  title={s.rotulo}
                >
                  <VotoIcone sentido={s.chave} tamanho={22} />
                </button>
              ))}
            </div>
          </div>
        </div>
        <label className="votacoes-filtro votacoes-procura">
          <span className="votacoes-rotulo">Procurar</span>
          <input type="search" value={procura} onChange={(e) => setProcura(e.target.value)} placeholder="Habitação, IRS, salário mínimo…" />
        </label>
      </div>

      <div className="votacoes-conta" aria-live="polite">
        <span>
          {erro ? "Não foi possível carregar a lista completa. Tente outra vez daqui a pouco."
            : carregando ? "A carregar as votações…"
              : filtrado ? `${lista.length.toLocaleString("pt-PT")} de ${total.toLocaleString("pt-PT")} votações`
                : `${total.toLocaleString("pt-PT")} votações, das mais recentes para as mais antigas`}
        </span>
        <span className="votacoes-legenda" aria-hidden="true">
          {SENTIDOS.map((s) => <VotoIcone key={s.chave} sentido={s.chave} tamanho={15} comTexto />)}
        </span>
      </div>

      <ol className="votacoes-lista">
        {vistas.map((v) => <Cartao key={v.k} v={v} grupos={grupos} deputados={deputados} nomes={nomes} />)}
      </ol>
      {!carregando && lista.length === 0 && <p className="votacoes-vazio">Nenhuma votação com estas escolhas.</p>}
      {(mostrar < lista.length || (!todas && !erro && mostrar >= iniciais.length && total > iniciais.length && !filtrado)) && (
        <button type="button" className="botao-secundario votacoes-mais" onClick={() => setMostrar((m) => m + POR_PAGINA * 2)}>
          Mostrar mais votações
        </button>
      )}
    </div>
  );
}
