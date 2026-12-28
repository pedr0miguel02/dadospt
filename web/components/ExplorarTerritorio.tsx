"use client";

/**
 * Páginas Concelhos, Distritos e Regiões: os indicadores com valores por território, por tema, e o
 * mapa do indicador escolhido (como na página Europa). Os valores de cada indicador só se carregam
 * quando se escolhe (/dados/mapa/<id> ou /dados/distrito/<id>).
 */
import Link from "@/components/Ligacao";
import { useEffect, useState } from "react";

import { guardarEndereco } from "@/lib/endereco";
import type { MapaDados, PorDistritoDados } from "@/lib/dados";
import type { IndicadorTerritorio, TipoTerritorio } from "@/lib/territorio";
import { TEMAS } from "@/lib/temas";

import { IconeTema } from "./IconeTema";
import { ListaPendente } from "./ListaPendente";
import { PorDistrito } from "./PorDistrito";
import { MapaFiltros } from "./porDentro/MapaFiltros";
import { TituloSeccao } from "@/components/TituloSeccao";

type Carregado = { tipo: "mapa"; d: MapaDados } | { tipo: "distrito"; d: PorDistritoDados } | "erro";

export function ExplorarTerritorio({ tipo, indicadores }: { tipo: TipoTerritorio; indicadores: IndicadorTerritorio[] }) {
  const [i, setI] = useState(0);
  const [dados, setDados] = useState<Record<string, Carregado>>({});

  // O indicador escolhido fica no endereço (#slug), para se poder partilhar.
  useEffect(() => {
    const k = indicadores.findIndex((x) => `#${x.slug}` === window.location.hash);
    if (k >= 0) setI(k);
  }, [indicadores]);
  const mudar = (k: number) => {
    setI(k);
    guardarEndereco(`#${indicadores[k].slug}`);
  };

  const ind = indicadores[i];
  useEffect(() => {
    if (!ind || dados[ind.id]) return;
    const distrito = tipo === "distritos";
    fetch(`/dados/${distrito ? "distrito" : "mapa"}/${ind.id}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d) => setDados((x) => ({ ...x, [ind.id]: distrito ? { tipo: "distrito", d } : { tipo: "mapa", d } })))
      .catch(() => setDados((x) => ({ ...x, [ind.id]: "erro" })));
  }, [ind, dados, tipo]);

  if (!ind) return null;
  const atual = dados[ind.id];

  return (
    <div className="europa-grelha territorio-grelha">
      <ListaPendente
        classe="europa-select"
        rotulo="Indicador"
        mostrarRotulo={false}
        valor={String(i)}
        onMudar={(v) => mudar(Number(v))}
        opcoes={indicadores.map((x, k) => ({ valor: String(k), rotulo: x.nome, grupo: x.temaNome, iconeGrupo: x.tema }))}
      />
      <nav className="europa-lista" aria-label="Escolher o indicador">
        {TEMAS.map((t) => {
          const doTema = indicadores.map((x, k) => [x, k] as const).filter(([x]) => x.tema === t.id);
          if (!doTema.length) return null;
          return (
            <div key={t.id} className="europa-lista-tema">
              <p className="europa-lista-nome"><IconeTema tema={t.id} tamanho={16} />{t.nome}</p>
              <ul>
                {doTema.map(([x, k]) => (
                  <li key={x.id}>
                    <button type="button" aria-pressed={k === i} onClick={() => mudar(k)}>{x.nome}</button>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </nav>
      <div className="europa-resultado">
        <div className="territorio-cabeca">
          <TituloSeccao base="" ler={<>Quanto mais escuro no mapa, maior o valor. No gráfico ao lado, cada ponto é um território, do valor mais baixo, à esquerda, ao mais alto, à direita. Escolha outro indicador na lista.</>}>{ind.nome}</TituloSeccao>
          <Link href={ind.href}>Página do indicador</Link>
        </div>
        {!atual ? (
          <div className="territorio-a-carregar" aria-busy="true">A carregar o mapa…</div>
        ) : atual === "erro" ? (
          <p className="comparador-aviso">Não foi possível carregar este indicador.</p>
        ) : atual.tipo === "distrito" ? (
          <PorDistrito key={ind.id} dados={atual.d} nome={ind.nome} />
        ) : (
          <MapaFiltros key={ind.id} dados={atual.d} nome={ind.nome} />
        )}
      </div>
    </div>
  );
}
