"use client";

/**
 * Todos os contratos de uma câmara municipal, na página do concelho: pesquisa, filtros e ordem. A página traz os primeiros; os outros
 * pedem-se quando alguém os procura: primeiro os três últimos anos e, só se for preciso, os anteriores.
 */
import { useEffect, useMemo, useState } from "react";

import { CampoEscolha, CampoProcura, PainelFiltros, type Escolhido } from "@/components/filtros/Filtros";
import { euros } from "@/lib/euros";
import { DIVISOES, GRUPOS } from "@/lib/lupaTipos";
import { pedirJson } from "@/lib/pedirJson";
import { filtrarContratos, type PacoteContratos } from "@/lib/recentesTipos";

import { Linhas } from "./recentes/Linhas";

const n = (x: number) => x.toLocaleString("pt-PT", { useGrouping: "always" });
const MINIMOS: [string, string][] = [["20", "20 mil € ou mais"], ["75", "75 mil € ou mais"], ["250", "250 mil € ou mais"], ["1000", "1 M€ ou mais"], ["5000", "5 M€ ou mais"]];
const NADA = { texto: "", ano: "", tipo: "", area: "", minimo: "", ordem: "data" as "data" | "valor" };
const INICIO = 8, PASSO = 25;
const ler = (f: string): Promise<PacoteContratos> => pedirJson(`/dados/contratos/${f}.json`);

export function ListaDaCamara({ codigo, inicial, total, valor, anos, corte, anoAtual }: {
  codigo: string;
  /** Os primeiros contratos, que vêm na página. */
  inicial: PacoteContratos;
  /** Quantos são ao todo e quanto somam. */
  total: number; valor: number;
  /** Os anos da lista completa, do mais recente para o mais antigo, com o número de contratos. Vazio quando a lista só tem os últimos dias. */
  anos: [number, number][];
  /** Os contratos anteriores a este ano vêm num segundo ficheiro. */
  corte: number;
  anoAtual: string;
}) {
  const [f, setF] = useState(NADA);
  const [quantos, setQuantos] = useState(INICIO);
  const [partes, setPartes] = useState<(PacoteContratos | null)[]>([null, null]);
  const [pedidas, setPedidas] = useState([false, false]);
  const [erro, setErro] = useState(false);
  const temAntes = anos.some(([a]) => a < corte);
  const filtrado = !!(f.texto || f.tipo || f.area || f.minimo || f.ano);
  const mexido = filtrado || f.ordem !== "data" || quantos > inicial.contratos.length;
  const falta1 = mexido && total > inicial.contratos.length;
  const falta2 = mexido && temAntes && (f.ano ? Number(f.ano) < corte : filtrado || f.ordem !== "data" || (!!partes[0] && quantos > partes[0].contratos.length));
  const pedir = useMemo(() => [falta1, falta2], [falta1, falta2]);
  useEffect(() => {
    pedir.forEach((sim, i) => {
      if (!sim || pedidas[i]) return;
      setPedidas((p) => p.map((x, k) => x || k === i));
      ler(i ? `camara-${codigo}-antes` : `camara-${codigo}`).then((d) => setPartes((p) => p.map((x, k) => (k === i ? d : x)))).catch(() => { setErro(true); setPedidas((p) => p.map((x, k) => x && k !== i)); });
    });
  }, [pedir, pedidas, codigo]);
  // As duas partes numa só lista, com os nomes da segunda a seguir aos da primeira (a câmara é o primeiro nome de ambas)
  const base = useMemo<PacoteContratos>(() => {
    const [a, b] = partes, um = a ?? inicial;
    if (!b) return um;
    const salto = um.nomes.length - 1;
    return { nomes: [...um.nomes, ...b.nomes.slice(1)], contratos: [...um.contratos, ...b.contratos.map((c) => (c[4] > 0 ? (Object.assign([...c], { 4: c[4] + salto }) as typeof c) : c))].sort((x, y) => y[1].localeCompare(x[1])) };
  }, [partes, inicial]);
  const { lista, contas, areas } = useMemo(() => filtrarContratos(base, f), [base, f]);
  const aCarregar = (falta1 && !partes[0]) || (falta2 && !partes[1]);
  const mudar = (x: Partial<typeof NADA>) => { setErro(false); setF({ ...f, ...x }); setQuantos(INICIO); };
  const escolhidos: Escolhido[] = [
    ...(f.texto ? [{ chave: "texto", texto: `«${f.texto}»`, tirar: () => mudar({ texto: "" }) }] : []),
    ...(f.ano ? [{ chave: "ano", texto: `Assinados em ${f.ano}`, tirar: () => mudar({ ano: "" }) }] : []),
    ...(f.tipo ? [{ chave: "tipo", texto: GRUPOS.find((g) => g.chave === f.tipo)!.nome, tirar: () => mudar({ tipo: "" }) }] : []),
    ...(f.area ? [{ chave: "area", texto: DIVISOES[f.area] ?? f.area, tirar: () => mudar({ area: "" }) }] : []),
    ...(f.minimo ? [{ chave: "minimo", texto: MINIMOS.find((m) => m[0] === f.minimo)![1], tirar: () => mudar({ minimo: "" }) }] : []),
  ];
  const quantosHa = filtrado ? lista.length : total, soma = filtrado ? lista.reduce((t, c) => t + c[5], 0) : valor;
  const comContas = !aCarregar && (!temAntes || !!partes[1] || (!!f.ano && Number(f.ano) >= corte));
  const visiveis = lista.slice(0, quantos);
  return (
    <div className="ldc">
      <PainelFiltros
        rotulo="Filtros dos contratos da câmara" escolhidos={escolhidos} aoLimpar={() => mudar(NADA)}
        procura={<CampoProcura rotulo="Procurar" valor={f.texto} exemplo="Empresa, NIF ou o que foi comprado" aoMudar={(texto) => mudar({ texto })} />}
        conta={aCarregar ? "A carregar os contratos…" : erro ? "Não foi possível carregar os contratos." : <><b>{n(quantosHa)} {quantosHa === 1 ? "contrato" : "contratos"}</b>, {euros(soma)}</>}
      >
        <CampoEscolha rotulo="Ordenar por" valor={f.ordem} opcoes={[{ valor: "data", rotulo: "Mais recentes" }, { valor: "valor", rotulo: "Maior valor" }]} aoMudar={(v) => mudar({ ordem: v as "data" | "valor" })} />
        {anos.length > 1 && <CampoEscolha rotulo="Ano da assinatura" valor={f.ano} opcoes={[{ valor: "", rotulo: "Todos os anos" }, ...anos.map(([a, q]) => ({ valor: String(a), rotulo: String(a), quantos: q }))]} aoMudar={(ano) => mudar({ ano })} />}
        <CampoEscolha rotulo="Procedimento" valor={f.tipo} opcoes={[{ valor: "", rotulo: "Todos" }, ...GRUPOS.map((g) => ({ valor: g.chave, rotulo: g.nome, quantos: comContas ? contas[g.chave] ?? 0 : undefined }))]} aoMudar={(tipo) => mudar({ tipo })} />
        <CampoEscolha rotulo="O que se comprou" valor={f.area} opcoes={[{ valor: "", rotulo: "Tudo" }, ...Object.entries(DIVISOES).filter(([k]) => !comContas || areas.get(k) || f.area === k).sort((x, y) => x[1].localeCompare(y[1], "pt")).map(([k, v]) => ({ valor: k, rotulo: v, quantos: comContas ? areas.get(k) ?? 0 : undefined }))]} aoMudar={(area) => mudar({ area })} />
        <CampoEscolha rotulo="Valor" valor={f.minimo} opcoes={[{ valor: "", rotulo: "Qualquer" }, ...MINIMOS.map(([v, rotulo]) => ({ valor: v, rotulo }))]} aoMudar={(minimo) => mudar({ minimo })} />
      </PainelFiltros>
      {visiveis.length > 0 ? <Linhas contratos={visiveis} nomes={base.nomes} concelhos={{}} semEntidade anoAtual={anoAtual} /> : !aCarregar && !erro && <p className="crc-vazio">Nenhum contrato com estes filtros.</p>}
      {!aCarregar && quantosHa > quantos && <button type="button" className="crc-mais" onClick={() => setQuantos(quantos + PASSO)} data-sem-imagem="">Ver mais {n(Math.min(PASSO, quantosHa - quantos))}</button>}
    </div>
  );
}
