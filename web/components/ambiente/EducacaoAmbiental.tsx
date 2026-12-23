"use client";

/**
 * Onde a natureza se aprende: os equipamentos de educação ambiental como as células de um tronco cortado (cada anel é um período, tanto mais
 * largo quantos mais abriram), num mapa e numa lista que se filtra e se ordena pela distância. A localização só se usa no navegador.
 */
import { useMemo, useState } from "react";

import { PontosMapa } from "@/components/geologia/PontosMapa";
import { Info } from "@/components/Info";
import { TituloSeccao } from "@/components/TituloSeccao";
import { AMBITOS_ASSOCIACAO, TIPOS_EQUIPAMENTO, type AssociacaoAmbiente, type Equipamento, type TipoEquipamento } from "@/lib/educacaoAmbientalTipos";
import { useLargura } from "@/lib/useLargura";

import "@/components/graficos/graficos.css";

const n0 = (v: number) => v.toLocaleString("pt-PT"), COR = Object.fromEntries(TIPOS_EQUIPAMENTO.map((t) => [t.id, t.cor])) as Record<TipoEquipamento, string>, UM = Object.fromEntries(TIPOS_EQUIPAMENTO.map((t) => [t.id, t.um])) as Record<TipoEquipamento, string>;
const que = (e: Equipamento) => (e.tipo === "outro" ? e.outro ?? UM.outro : UM[e.tipo]);
function km(a: [number, number], b: [number, number]) { const r = Math.PI / 180, h = Math.sin(((b[0] - a[0]) * r) / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(((b[1] - a[1]) * r) / 2) ** 2; return 12742 * Math.asin(Math.sqrt(h)); }
const limpar = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

export function EducacaoAmbiental({ equipamentos, nomes, ano }: { equipamentos: Equipamento[]; nomes: [string, string][]; ano: number }) {
  const [tipo, setTipo] = useState<TipoEquipamento | null>(null), [anel, setAnel] = useState<number | null>(null), [con, setCon] = useState(""), [acessivel, setAcessivel] = useState(false), [onde, setOnde] = useState<[number, number] | null>(null), [aviso, setAviso] = useState(""), [eleito, setEleito] = useState<string | null>(null), [quantos, setQuantos] = useState(10);
  const nome = useMemo(() => new Map(nomes), [nomes]), aneis = useMemo(() => periodos(ano), [ano]), doAnel = (e: Equipamento) => aneis.findIndex((a) => e.ano !== null && e.ano <= a.ate);
  const passa = (e: Equipamento, semTipo = false, semAnel = false) => (semTipo || !tipo || e.tipo === tipo) && (semAnel || anel === null || doAnel(e) === anel) && (!con || e.concelho === con) && (!acessivel || e.acesso === 2);
  const vistos = equipamentos.map((e, i) => (passa(e) ? i : -1)).filter((i) => i >= 0), pontos = useMemo(() => equipamentos.map((e) => [e.lon, e.lat] as [number, number]), [equipamentos]);
  const lista = vistos.map((i) => ({ e: equipamentos[i], d: onde ? km(onde, [equipamentos[i].lat, equipamentos[i].lon]) : null })).sort((a, b) => (a.e.id === eleito ? -1 : b.e.id === eleito ? 1 : 0) || (a.d !== null && b.d !== null ? a.d - b.d : a.e.nome.localeCompare(b.e.nome, "pt")));
  const camadas = TIPOS_EQUIPAMENTO.map((t) => ({ id: t.id, cor: t.cor, r: 8, ix: vistos.filter((i) => equipamentos[i].tipo === t.id) })), dica = (e: Equipamento) => `${e.nome}\n${que(e)}${e.ano ? `, ${e.ano}` : ""}\n${nome.get(e.concelho ?? "") ?? ""}${e.horario ? `\n${e.horario.length > 70 ? `${e.horario.slice(0, 69)}…` : e.horario}` : ""}`;
  const localizar = () => {
    if (onde) { setOnde(null); return; }
    if (!navigator.geolocation) { setAviso("Este navegador não dá a localização."); return; }
    navigator.geolocation.getCurrentPosition((p) => { setOnde([p.coords.latitude, p.coords.longitude]); setCon(""); setAviso(""); setQuantos(10); }, () => setAviso("Não foi possível saber a localização. Escolha um concelho."), { timeout: 10000, maximumAge: 300000 });
  };
  const muda = (f: () => void) => { f(); setEleito(null); setQuantos(10); }, filtros = [tipo && UM[tipo], anel !== null && aneis[anel].nome, con && nome.get(con), acessivel && "com acesso"].filter(Boolean).length;
  return (
    <>
      <section className="parlamento-seccao" aria-labelledby="eam-tronco">
        <TituloSeccao id="eam-tronco">
          Um tronco com {n0(equipamentos.length)} lugares
          <Info sobre="o tronco e o mapa">Como nas árvores, cada anel é um período, do mais antigo, no centro, ao mais recente, junto à casca, e é tanto mais largo quantos mais lugares abriram. Cada ponto é um equipamento, com a cor do tipo que a entidade registou. O registo é o da Agência Portuguesa do Ambiente e só tem quem lá se inscreveu: não estão todos. O concelho é o do ponto no mapa, pela Carta Administrativa Oficial de Portugal.</Info>
        </TituloSeccao>
        <ul className="eam-tipos">{TIPOS_EQUIPAMENTO.map((t) => { const q = equipamentos.filter((e) => e.tipo === t.id && passa(e, true)).length; return <li key={t.id}><button type="button" aria-pressed={tipo === t.id} className={tipo && tipo !== t.id ? "fora" : undefined} onClick={() => muda(() => setTipo(tipo === t.id ? null : t.id))}><i style={{ background: t.cor }} />{t.nome}<b>{n0(q)}</b></button></li>; })}</ul>
        <div className="eam-duas">
          <Tronco equipamentos={equipamentos} aneis={aneis} doAnel={doAnel} anel={anel} setAnel={(a) => muda(() => setAnel(a))} passa={(e) => passa(e, false, true)} dica={dica} eleito={eleito} escolher={(id) => { setEleito(id); setQuantos(10); }} />
          <div className="eam-mapa"><PontosMapa ilhas pontos={pontos} camadas={camadas} dica={(i) => dica(equipamentos[i])} rotulo="Mapa dos equipamentos de educação ambiental" escolhido={eleito ? equipamentos.findIndex((e) => e.id === eleito) : null} aoEscolher={(i) => { setEleito(equipamentos[i].id); setQuantos(10); }} /></div>
        </div>
      </section>
      <section className="parlamento-seccao" aria-labelledby="eam-lista">
        <TituloSeccao id="eam-lista">{vistos.length === 1 ? "Um lugar para visitar" : `${n0(vistos.length)} lugares para visitar`}<Info sobre="a lista">O nome abre a página que a entidade registou, quando ela ainda existe. O horário é o do registo: antes de ir, confirme-o. A sua localização só se usa neste navegador, para ordenar a lista, e não sai daqui.</Info></TituloSeccao>
        <div className="eam-comandos" data-sem-imagem>
          <label><span>Concelho</span><select value={con} onChange={(x) => muda(() => { setCon(x.target.value); setOnde(null); })}><option value="">Todos</option>{nomes.map(([c, n]) => <option key={c} value={c}>{n}</option>)}</select></label>
          <button type="button" aria-pressed={!!onde} onClick={localizar}>Os mais perto de mim</button>
          <button type="button" aria-pressed={acessivel} onClick={() => muda(() => setAcessivel(!acessivel))}>Com acesso para mobilidade reduzida</button>
          {filtros > 0 && <button type="button" className="eam-limpar" onClick={() => muda(() => { setTipo(null); setAnel(null); setCon(""); setAcessivel(false); })}>Limpar filtros</button>}
        </div>
        {aviso && <p className="parlamento-nota" role="status">{aviso}</p>}
        <ol className="eam-lista">{lista.slice(0, quantos).map(({ e, d }) => (
          <li key={e.id} className={e.id === eleito ? "eleito" : undefined} style={{ "--cor": COR[e.tipo] } as React.CSSProperties}>
            <h3>{e.sitio ? <a href={e.sitio} rel="noopener nofollow">{e.nome}</a> : e.nome}</h3>
            <p>{que(e)}{e.concelho && <>, {nome.get(e.concelho)}</>}{e.ano && <>, desde {e.ano}</>}</p>
            {e.horario && <p className="eam-horas">{e.horario}</p>}
            {(d !== null || !!e.acesso) && <p className="eam-notas">{d !== null && <b>{d < 10 ? d.toLocaleString("pt-PT", { maximumFractionDigits: 1 }) : n0(Math.round(d))} km</b>}{e.acesso ? <span>{e.acesso === 2 ? "Acesso para mobilidade reduzida" : "Acesso parcial para mobilidade reduzida"}</span> : null}</p>}
          </li>
        ))}</ol>
        {!vistos.length && <p className="parlamento-nota">Nenhum lugar do registo com estes filtros.</p>}
        {lista.length > quantos && <button type="button" className="eam-mais" data-sem-imagem onClick={() => setQuantos(quantos + 20)}>Mostrar mais {n0(Math.min(20, lista.length - quantos))}</button>}
        <p className="parlamento-nota">Fonte: Agência Portuguesa do Ambiente, SNIAmb.</p>
      </section>
    </>
  );
}

interface Anel { nome: string; ate: number }
const periodos = (ano: number): Anel[] => { const l: Anel[] = [{ nome: "Até 1979", ate: 1979 }]; for (let a = 1980; a <= ano; a += 5) l.push({ nome: a + 4 >= ano ? `Desde ${a}` : `De ${a} a ${a + 4}`, ate: a + 4 >= ano ? ano : a + 4 }); return l; };

function Tronco({ equipamentos, aneis, doAnel, anel, setAnel, passa, dica, eleito, escolher }: { equipamentos: Equipamento[]; aneis: Anel[]; doAnel: (e: Equipamento) => number; anel: number | null; setAnel: (a: number | null) => void; passa: (e: Equipamento) => boolean; dica: (e: Equipamento) => string; eleito: string | null; escolher: (id: string) => void }) {
  const [caixa, W] = useLargura<HTMLDivElement>(520), T = Math.min(W, 560), R = T / 2 - 9, g = T < 420 ? 4.4 : 5.6;
  const { raios, postos } = useMemo(() => {
    const por = aneis.map((_, a) => equipamentos.map((e, i) => (doAnel(e) === a ? i : -1)).filter((i) => i >= 0).sort((p, q) => equipamentos[q].lat - equipamentos[p].lat)), miolo = R * 0.13, total = por.reduce((s, l) => s + l.length, 0), larg = por.map((l) => 5 + (l.length / total) * (R - miolo - 5 * por.length)), rs: number[] = [];
    larg.reduce((s, w) => { rs.push(s + w); return s + w; }, miolo);
    const ps: { i: number; x: number; y: number }[] = [];
    por.forEach((l, a) => {
      const r0 = a ? rs[a - 1] : 0, r1 = rs[a], meio = (r0 + r1) / 2, filas = Math.max(1, Math.min(Math.floor((r1 - r0) / (g * 2.15)), Math.ceil((l.length * g * 2.7) / (2 * Math.PI * meio))));
      l.forEach((i, k) => { const f = k % filas, r = filas === 1 ? meio : r0 + ((f + 0.5) / filas) * (r1 - r0), t = -Math.PI / 2 + ((k + 0.5) / l.length) * 2 * Math.PI + a * 0.7; ps.push({ i, x: Math.round(Math.cos(t) * r * 10) / 10, y: Math.round(Math.sin(t) * r * 10) / 10 }); });
    });
    return { raios: rs.map((r) => Math.round(r * 10) / 10), postos: ps };
  }, [equipamentos, aneis, R, g]); // eslint-disable-line react-hooks/exhaustive-deps
  // O contorno de um anel não é um círculo perfeito
  const volta = (r: number, a: number) => { const p = Array.from({ length: 120 }, (_, k) => { const t = (k / 120) * 2 * Math.PI, z = r * (1 + 0.012 * Math.sin(3 * t + a) + 0.008 * Math.sin(5 * t - a * 1.7)); return `${(Math.cos(t) * z).toFixed(1)} ${(Math.sin(t) * z).toFixed(1)}`; }); return `M${p.join("L")}Z`; };
  return (
    <div ref={caixa} className="eam-tronco">
      <svg data-denso width={T} height={T} viewBox={`${-T / 2} ${-T / 2} ${T} ${T}`} role="group" aria-label="Equipamentos de educação ambiental pelo ano em que abriram, como os anéis de uma árvore">
        <path className="eam-casca" d={volta(R + 5, 4)} />
        {aneis.map((_, k) => aneis.length - 1 - k).map((a) => { const q = equipamentos.filter((e) => doAnel(e) === a).length; return <path key={a} className={`eam-anel eam-anel-${a % 2}${anel === a ? " eleito" : anel !== null ? " fora" : ""}`} d={volta(raios[a], a)} onClick={() => setAnel(anel === a ? null : a)} data-dica={`${aneis[a].nome}\n${n0(q)} ${q === 1 ? "lugar" : "lugares"}\nCarregue para ver só estes`} style={{ animationDelay: `${a * 60}ms` }} />; })}
        {postos.map(({ i, x, y }, k) => { const e = equipamentos[i], fora = !passa(e) || (anel !== null && doAnel(e) !== anel); return <circle key={e.id} className={`eam-ponto${fora ? " fora" : ""}${e.id === eleito ? " eleito" : ""}`} cx={x} cy={y} r={g} style={{ fill: COR[e.tipo], animationDelay: `${200 + k * 3}ms` }} onClick={() => escolher(e.id)} data-dica={dica(e)} />; })}
      </svg>
      <ol className="eam-aneis" data-sem-imagem>{aneis.map((a, k) => <li key={a.nome}><button type="button" aria-pressed={anel === k} onClick={() => setAnel(anel === k ? null : k)}>{a.nome.replace(/^De (\d+) a (\d+)$/, "$1–$2")}</button></li>)}</ol>
    </div>
  );
}

export function Associacoes({ associacoes, nomes }: { associacoes: AssociacaoAmbiente[]; nomes: Record<string, string> }) {
  const [amb, setAmb] = useState<string | null>(null), [t, setT] = useState(""), q = limpar(t.trim()), l = associacoes.filter((a) => (!amb || a.ambito === amb) && (!q || limpar(`${a.nome} ${a.sigla} ${nomes[a.concelho ?? ""] ?? ""}`).includes(q))), [todas, setTodas] = useState(false), vistas = todas || q || amb ? l : l.slice(0, 24);
  return (
    <section className="parlamento-seccao" aria-labelledby="eam-assoc">
      <TituloSeccao id="eam-assoc">{n0(associacoes.length)} associações de ambiente<Info sobre="as associações">Organizações não governamentais de ambiente e equiparadas que o registo da APA dá como ativas. O âmbito é o do registo; as equiparadas têm outros fins principais, mas trabalham também no ambiente. O concelho é o da sede. Só há ligação quando o endereço do registo ainda é o da associação.</Info></TituloSeccao>
      <div className="eam-comandos" data-sem-imagem>
        <label className="eam-procura"><span>Procurar</span><input type="search" value={t} onChange={(e) => setT(e.target.value)} placeholder="Nome, sigla ou concelho" /></label>
        {AMBITOS_ASSOCIACAO.map(([id, n]) => <button key={id} type="button" aria-pressed={amb === id} onClick={() => setAmb(amb === id ? null : id)}>{n} <b>{n0(associacoes.filter((a) => a.ambito === id).length)}</b></button>)}
      </div>
      <ul className="eam-assoc">{vistas.map((a) => <li key={a.id}>{a.sitio ? <a href={a.sitio} rel="noopener nofollow">{a.nome}</a> : <span>{a.nome}</span>}<small>{[a.sigla && limpar(a.sigla) !== limpar(a.nome) && a.sigla, nomes[a.concelho ?? ""]].filter(Boolean).join(", ")}</small></li>)}</ul>
      {!l.length && <p className="parlamento-nota">Nenhuma associação com esse nome.</p>}
      {vistas.length < l.length && <button type="button" className="eam-mais" data-sem-imagem onClick={() => setTodas(true)}>Ver as {n0(l.length)}</button>}
      <p className="parlamento-nota">Fonte: Agência Portuguesa do Ambiente, SNIAmb.</p>
    </section>
  );
}
