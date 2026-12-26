"use client";

/**
 * A próxima mudança da hora, com a contagem decrescente, a hora certa agora no continente, na
 * Madeira e nos Açores, a que horas mudam os relógios em cada um e as mudanças dos anos seguintes.
 */
import { dataAbrev, dataExtenso, hojeLisboa, instanteDaMudanca, mudancasDaHora, proximasMudancas, type MudancaHora as M } from "@/lib/calendario";

import { Contagem, horaNoFuso, Relogio, useAgora } from "./Tempo";
import { Info } from "../Info";
import { TituloSeccao } from "@/components/TituloSeccao";

const ZONAS = [
  { nome: "Continente", zona: "Europe/Lisbon", chave: "continente" as const },
  { nome: "Madeira", zona: "Atlantic/Madeira", chave: "madeira" as const },
  { nome: "Açores", zona: "Atlantic/Azores", chave: "acores" as const },
];

export function IconeEstacao({ verao }: { verao: boolean }) {
  return verao ? (
    <svg className="cal-estacao" width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
      <circle cx="9" cy="9" r="3.4" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <path d="M9 1.5v2M9 14.5v2M1.5 9h2M14.5 9h2M3.7 3.7l1.4 1.4M12.9 12.9l1.4 1.4M3.7 14.3l1.4-1.4M12.9 5.1l1.4-1.4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  ) : (
    <svg className="cal-estacao" width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
      <path d="M14.8 11.2A6.2 6.2 0 0 1 6.8 3.2a6.2 6.2 0 1 0 8 8Z" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
    </svg>
  );
}

function Seta() {
  return (
    <svg className="cal-seta" width="22" height="12" viewBox="0 0 22 12" aria-hidden="true">
      <path d="M1 6h19M15 1.5 20 6l-5 4.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function MudancaHora({ anos }: { anos: number[] }) {
  const agora = useAgora(1000);
  const proxima: M | null = agora ? proximasMudancas(agora, 1)[0] : null;
  const hoje = agora ? hojeLisboa(agora) : null;
  const porAno = anos.map((a) => ({ ano: a, m: mudancasDaHora(a) }));

  return (
    <div className="cal">
      <section className="cal-heroi cal-heroi-hora" aria-labelledby="cal-hora">
        <div className="cal-heroi-texto">
          <p className="cal-heroi-rotulo" id="cal-hora">Próxima mudança da hora</p>
          <p className="cal-heroi-valor">{proxima ? dataExtenso(proxima.data, true) : " "}</p>
          <p className="cal-heroi-data">
            {proxima ? <>Os relógios {proxima.verao ? "adiantam" : "atrasam"} uma hora: {proxima.verao ? "começa a hora de verão" : "começa a hora de inverno"}.</> : " "}
          </p>
        </div>
        <Contagem alvo={proxima ? instanteDaMudanca(proxima) : 0} agora={proxima ? agora : null} classe="cal-contagem-heroi" />
      </section>

      <ul className="cal-zonas" aria-label="Hora certa e mudança em cada região">
        {ZONAS.map((z) => {
          const h = agora ? horaNoFuso(z.zona, agora) : null;
          return (
            <li key={z.chave} className="cal-zona">
              <div className="cal-zona-relogio">
                {h ? <Relogio {...h} /> : <span className="cal-relogio cal-relogio-vazio" />}
              </div>
              <div className="cal-zona-texto">
                <p className="cal-zona-nome">{z.nome}</p>
                <p className="cal-zona-agora">Agora: <strong>{h ? h.texto : "--:--"}</strong></p>
                {proxima && (
                  <p className="cal-zona-mudanca">
                    <span className="sr-only">Na próxima mudança, quando forem {proxima[z.chave].de}, passam a ser {proxima[z.chave].para}.</span>
                    <span aria-hidden="true" className="cal-hora-de">{proxima[z.chave].de}</span>
                    <Seta />
                    <span aria-hidden="true" className="cal-hora-para">{proxima[z.chave].para}</span>
                  </p>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      <section aria-labelledby="cal-hora-lista" className="cal-seccao">
        <TituloSeccao base="" id="cal-hora-lista">
          Mudanças da hora de {anos[0]} a {anos[anos.length - 1]}
          <Info sobre="a hora da mudança">Sempre num domingo, à 01:00 no continente e na Madeira para começar a hora de verão (às 02:00 para acabar) e uma hora antes nos Açores.</Info>
        </TituloSeccao>
        <ol className="cal-anos">
          {porAno.map(({ ano, m }) => (
            <li key={ano} className={`cal-ano${hoje && m.every((x) => x.data < hoje) ? " cal-passado" : ""}`}>
              <span className="cal-ano-num">{ano}</span>
              {m.map((x) => {
                const passou = hoje !== null && x.data < hoje;
                const proximaEsta = proxima?.data === x.data;
                return (
                  <span key={x.data} className={`cal-ano-mudanca${passou ? " cal-passado" : ""}${proximaEsta ? " cal-ano-proxima" : ""}`}>
                    <IconeEstacao verao={x.verao} />
                    <span className="cal-ano-data">{dataAbrev(x.data)}</span>
                    <span className="cal-ano-sentido">{x.verao ? "adiantam 1 hora" : "atrasam 1 hora"}</span>
                    {proximaEsta && <span className="cal-selo">a próxima</span>}
                  </span>
                );
              })}
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
