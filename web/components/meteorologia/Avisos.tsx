"use client";

/**
 * Avisos meteorológicos do IPMA num mapa dos distritos e regiões autónomas: os que estão em vigor
 * agora, ou os de hoje, amanhã e depois de amanhã. A hora de referência é a do navegador (antes de
 * a página abrir, a da última leitura dos dados).
 */
import { useEffect, useState } from "react";

import { NIVEIS_AVISO, type Aviso } from "@/lib/meteoClasses";

import { MapaCategorias } from "./MapaCategorias";

const DIA = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Lisbon" });
const HORA = new Intl.DateTimeFormat("pt-PT", { timeZone: "Europe/Lisbon", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const DIA_LONGO = new Intl.DateTimeFormat("pt-PT", { timeZone: "Europe/Lisbon", weekday: "long", day: "numeric", month: "long" });
const ORDEM = new Map(NIVEIS_AVISO.map((n) => [n.id, n.ordem]));

/** O dia em Lisboa (AAAA-MM-DD) de um instante. */
const diaDe = (t: number) => DIA.format(new Date(t));
const quando = (iso: string) => HORA.format(new Date(iso)).replace(/\./g, "");

function nivelMaximo(avisos: Aviso[]): Aviso["nivel"] | undefined {
  return [...avisos].sort((a, b) => (ORDEM.get(b.nivel) ?? 0) - (ORDEM.get(a.nivel) ?? 0))[0]?.nivel;
}

export function ListaAvisos({ avisos }: { avisos: Aviso[] }) {
  const porArea = new Map<string, Aviso[]>();
  for (const a of [...avisos].sort((x, y) => (ORDEM.get(y.nivel) ?? 0) - (ORDEM.get(x.nivel) ?? 0) || x.nome.localeCompare(y.nome, "pt") || x.inicio.localeCompare(y.inicio))) {
    porArea.set(a.nome, [...(porArea.get(a.nome) ?? []), a]);
  }
  return (
    <ul className="mt-avisos">
      {[...porArea.entries()].map(([nome, xs]) => (
        <li key={nome}>
          <span className="mt-avisos-area">{nome}</span>
          <ul>
            {xs.map((a) => {
              const n = NIVEIS_AVISO.find((x) => x.id === a.nivel)!;
              return (
                <li key={`${a.area}-${a.tipo}-${a.inicio}`}>
                  <span className="mt-aviso-nivel" data-nivel={a.nivel} style={{ background: n.cor }}>{a.nivel}</span>
                  <span className="mt-aviso-texto">
                    <span><b>{a.tipo}</b>, de {quando(a.inicio)} a {quando(a.fim)}</span>
                    {a.texto && <small>{a.texto}</small>}
                  </span>
                </li>
              );
            })}
          </ul>
        </li>
      ))}
    </ul>
  );
}

export function Avisos({ avisos, lido }: { avisos: Aviso[]; lido: string }) {
  const [agora, setAgora] = useState(() => new Date(lido).getTime());
  useEffect(() => { setAgora(Date.now()); }, []);
  const hoje = diaDe(agora);
  const dias = [0, 1, 2].map((k) => diaDe(agora + k * 86400000));
  const [janela, setJanela] = useState("agora");
  const naJanela = avisos.filter((a) => {
    const i = new Date(a.inicio).getTime();
    const f = new Date(a.fim).getTime();
    if (f <= agora) return false;
    if (janela === "agora") return i <= agora;
    return diaDe(i) <= janela && diaDe(f - 1000) >= janela;
  });
  const porRegiao = new Map<string, Aviso[]>();
  for (const a of naJanela) porRegiao.set(a.regiao, [...(porRegiao.get(a.regiao) ?? []), a]);
  const valores = Object.fromEntries([...porRegiao.entries()].map(([r, xs]) => [r, nivelMaximo(xs)!]));
  const opcoes = [
    { id: "agora", rotulo: "Agora" },
    ...dias.map((d, k) => ({ id: d, rotulo: k === 0 ? "Hoje" : k === 1 ? "Amanhã" : DIA_LONGO.format(new Date(`${d}T12:00:00Z`)).split(",")[0].replace(/^./, (l) => l.toUpperCase()) })),
  ];
  const nomeJanela = janela === "agora" ? "em vigor agora" : janela === hoje ? "para hoje" : `para ${DIA_LONGO.format(new Date(`${janela}T12:00:00Z`))}`;
  return (
    <>
      <div className="mt-janelas" role="group" aria-label="Período dos avisos">
        {opcoes.map((o) => (
          <button key={o.id} type="button" aria-pressed={janela === o.id} onClick={() => setJanela(o.id)}>{o.rotulo}</button>
        ))}
      </div>
      <MapaCategorias
        nivel="distrito"
        continente={false}
        categorias={NIVEIS_AVISO.map((n) => ({ id: n.id, rotulo: n.rotulo, cor: n.cor }))}
        valores={valores}
        titulo={`Avisos meteorológicos ${nomeJanela}`}
        vazio="Sem avisos"
        rotuloLegenda="Aviso mais alto"
        detalhe={(c) => {
          const xs = porRegiao.get(c);
          return xs ? <ListaAvisos avisos={xs} /> : null;
        }}
      />
      {naJanela.length > 0 ? (
        <>
          <h3 className="fu-sub">Todos os avisos {nomeJanela}</h3>
          <ListaAvisos avisos={naJanela} />
        </>
      ) : (
        <p className="mt-sem">Não há avisos meteorológicos {nomeJanela}.</p>
      )}
    </>
  );
}
