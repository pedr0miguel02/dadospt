"use client";

/** O registo de todas as áreas: procura, tipo, região e ordem, com a silhueta de cada uma. */
import { useMemo, useState } from "react";

import { Info } from "@/components/Info";
import { ListaPendente } from "@/components/ListaPendente";
import { TituloSeccao } from "@/components/TituloSeccao";
import type { Lugares } from "@/components/areasProtegidas/Explorar";
import { type Area, areaTexto, type DadosAreas, type Grupo, GRUPOS, grupoDe, nomeInteiro } from "@/lib/areasProtegidasTipos";

const simples = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const REGIAO = { continente: "Continente", madeira: "Madeira", acores: "Açores" };
type Ordem = "area" | "nome" | "antigas" | "novas" | "perto";

export function Registo({ d, id, onEscolher, lugares }: { d: DadosAreas; id: string; onEscolher: (id: string) => void; lugares: Lugares }) {
  const [q, setQ] = useState(""), [g, setG] = useState<"" | Grupo>(""), [r, setR] = useState<"" | Area["regiao"]>(""), [ordem, setOrdem] = useState<Ordem>("area"), [todas, setTodas] = useState(false), [eu, setEu] = useState<[number, number] | null>(null), [aviso, setAviso] = useState("");
  const longe = (a: Area) => (eu && a.regiao === "continente" ? Math.max(0, Math.hypot((a.caixa[0] + a.caixa[2]) / 2 - eu[0], (a.caixa[1] + a.caixa[3]) / 2 - eu[1])) : Infinity);
  const l = useMemo(() => {
    const p = simples(q.trim()), x = d.areas.filter((a) => (!g || grupoDe(a.tipo) === g) && (!r || a.regiao === r) && (!p || simples(`${nomeInteiro(a)} ${a.tipo} ${a.concelhos.map((c) => lugares[c]?.nome ?? "").join(" ")}`).includes(p)));
    return x.sort((a, b) => (ordem === "nome" ? a.nome.localeCompare(b.nome, "pt") : ordem === "antigas" ? a.ano - b.ano || (b.ha ?? 0) - (a.ha ?? 0) : ordem === "novas" ? b.ano - a.ano || (b.ha ?? 0) - (a.ha ?? 0) : ordem === "perto" ? longe(a) - longe(b) : (b.ha ?? -1) - (a.ha ?? -1)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [d, q, g, r, ordem, eu, lugares]);
  const perto = () => {
    if (!navigator.geolocation) { setAviso("Este navegador não permite obter a localização."); return; }
    // Para o mapa do continente (PT-TM06), em quilómetros: basta a esfera, o erro é de poucas centenas de metros
    navigator.geolocation.getCurrentPosition((p) => { const { latitude: la, longitude: lo } = p.coords; setEu([(lo + 8.133108) * Math.cos((la * Math.PI) / 180) * 111.32, -(la - 39.668258) * 111.03]); setOrdem("perto"); setR("continente"); setAviso(""); }, () => setAviso("Não foi possível obter a localização."));
  };
  const mostra = todas || q || g ? l : l.slice(0, 12);
  return (
    <section className="ap-registo" aria-labelledby="ap-registo">
      <TituloSeccao id="ap-registo">Lista de áreas protegidas<Info sobre="o registo">No continente, as áreas da Rede Nacional de Áreas Protegidas, tal como estão no serviço do Instituto da Conservação da Natureza e das Florestas. Na Madeira, as áreas protegidas e os monumentos naturais do registo da região; o ano é o do diploma que o registo indica, e algumas já tinham proteção anterior. Nos Açores, os nove Parques Naturais de Ilha, que juntam {d.acores.areas} áreas e {d.acores.ha.toLocaleString("pt-PT", { useGrouping: "always" })} hectares em terra ({d.acores.diploma}).</Info></TituloSeccao>
      <div className="ap-filtros">
        <label className="ap-procura"><span className="sr-only">Procurar pelo nome ou pelo concelho</span><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nome ou concelho" /></label>
        <ListaPendente rotulo="Tipo" mostrarRotulo={false} valor={g} onMudar={(v) => setG(v as "" | Grupo)} opcoes={[{ valor: "", rotulo: "Todos os tipos" }, ...GRUPOS.map((x) => ({ valor: x.id, rotulo: x.plural }))]} />
        <ListaPendente rotulo="Região" mostrarRotulo={false} valor={r} onMudar={(v) => setR(v as "" | Area["regiao"])} opcoes={[{ valor: "", rotulo: "Todo o país" }, ...Object.entries(REGIAO).map(([valor, rotulo]) => ({ valor, rotulo }))]} />
        <ListaPendente rotulo="Ordem" mostrarRotulo={false} valor={ordem} onMudar={(v) => (v === "perto" && !eu ? perto() : setOrdem(v as Ordem))} opcoes={[{ valor: "area", rotulo: "Maiores primeiro" }, { valor: "nome", rotulo: "Por nome" }, { valor: "antigas", rotulo: "Mais antigas primeiro" }, { valor: "novas", rotulo: "Mais recentes primeiro" }, { valor: "perto", rotulo: "Mais perto de mim" }]} />
      </div>
      <p className="ap-registo-conta" aria-live="polite">{aviso || (l.length === d.areas.length ? `${l.length} registos` : `${l.length} ${l.length === 1 ? "registo" : "registos"} de ${d.areas.length}`)}</p>
      <ul className="ap-lista">
        {mostra.map((a) => {
          const [x0, y0, x1, y1] = a.caixa, m = Math.max(x1 - x0, y1 - y0) * 1.06, cs = a.concelhos.map((c) => lugares[c]?.nome ?? c);
          return (
            <li key={a.id}><button type="button" aria-pressed={a.id === id} onClick={() => onEscolher(a.id)}>
              <svg viewBox={`${(x0 + x1) / 2 - m / 2} ${(y0 + y1) / 2 - m / 2} ${m} ${m}`} data-grupo={grupoDe(a.tipo)} aria-hidden="true"><use href={a.regiao === "acores" ? `#ap-ilha-${a.id.slice(7)}` : `#ap-${a.id}`} /></svg>
              <span className="ap-lista-nome"><b>{a.regiao === "acores" ? nomeInteiro(a) : a.nome}</b><small>{a.tipo}{a.regiao !== "continente" ? `, ${REGIAO[a.regiao]}` : cs.length ? `, ${cs.slice(0, 2).join(" e ")}${cs.length > 2 ? ` e mais ${cs.length - 2}` : ""}` : ""}</small></span>
              <span className="ap-lista-ano">{a.ano}</span><span className="ap-lista-ha">{a.ha !== null ? areaTexto(a.ha) : ""}{ordem === "perto" && Number.isFinite(longe(a)) && <small>a {Math.round(longe(a))} km</small>}</span>
            </button></li>
          );
        })}
      </ul>
      {l.length === 0 && <p className="ap-registo-vazio">Nenhuma área com esse nome. Experimente o nome do concelho.</p>}
      {!todas && !q && !g && l.length > 12 && <button type="button" className="ap-mais" onClick={() => setTodas(true)}>Mostrar as {l.length}</button>}
    </section>
  );
}
