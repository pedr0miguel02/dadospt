/**
 * Quem são os deputados em funções, em totais do registo biográfico da AR: mulheres e homens em cada
 * grupo (um pictograma por deputado), idades, habilitações, profissões declaradas e legislaturas.
 */
import { Homem, Mulher } from "@/components/Pictogramas";
import type { PerfilDeputados } from "@/lib/parlamento";
import { GrupoChip } from "@/components/parlamento/SimboloGrupo";

const n = (x: number) => x.toLocaleString("pt-PT").replace(/\s/g, "\u202f");
const pct = (a: number, b: number) => `${Math.round((a / Math.max(b, 1)) * 100)}\u00a0%`;

function Pessoas({ F, M }: { F: number; M: number }) {
  return (
    <span className="perfil-pessoas" aria-hidden="true">
      {Array.from({ length: F }, (_, i) => <Mulher key={`f${i}`} className="picto-mulher" />)}
      {Array.from({ length: M }, (_, i) => <Homem key={`m${i}`} className="picto-homem" />)}
    </span>
  );
}

/** Barras para os dois lados: mulheres à esquerda, homens à direita. */
function Piramide({ linhas, rotulo, cabeca = "Grupo" }: { linhas: { r: string; F: number; M: number }[]; rotulo: string; cabeca?: string }) {
  const max = Math.max(...linhas.flatMap((l) => [l.F, l.M]), 1);
  return (
    <div className="perfil-piramide" role="table" aria-label={rotulo}>
      <div className="perfil-pir-topo" role="row">
        <span role="columnheader" className="cor-mulheres">Mulheres</span>
        <span role="columnheader"><span className="sr-only">{cabeca}</span></span>
        <span role="columnheader" className="cor-homens">Homens</span>
      </div>
      {linhas.map((l) => (
        <div key={l.r} className="perfil-pir-linha" role="row">
          <span role="cell" className="perfil-pir-f">
            <span className="perfil-pir-n">{n(l.F)}</span>
            <span className="perfil-pir-barra" style={{ width: `${(l.F / max) * 82}%` }} />
          </span>
          <span role="rowheader" className="perfil-pir-rotulo">{l.r}</span>
          <span role="cell" className="perfil-pir-m">
            <span className="perfil-pir-barra" style={{ width: `${(l.M / max) * 82}%` }} />
            <span className="perfil-pir-n">{n(l.M)}</span>
          </span>
        </div>
      ))}
    </div>
  );
}

export function PerfilDosDeputados({ p, grupos }: { p: PerfilDeputados; grupos: { sigla: string; nome: string }[] }) {
  const totalF = Object.values(p.grupos).reduce((s, g) => s + g.F, 0);
  const total = Object.values(p.grupos).reduce((s, g) => s + g.F + g.M, 0);
  const estreantes = p.legislaturas.find((l) => l.n === 1)?.deputados ?? 0;
  const maxLeg = Math.max(...p.legislaturas.map((l) => l.deputados), 1);
  const idades = p.idades.filter((i) => i.F || i.M).map((i) => ({ r: i.de === 70 ? "70 ou mais" : `${i.de} a ${i.de + 9}`, F: i.F, M: i.M }));
  const linhas = grupos.filter((g) => p.grupos[g.sigla]);
  return (
    <div className="perfil perfil-deputados">
      <div className="perfil-sexos">
        <p className="perfil-total">
          <b className="cor-mulheres">{n(totalF)}</b> mulheres e <b className="cor-homens">{n(total - totalF)}</b> homens: as mulheres são {pct(totalF, total)} dos deputados.
        </p>
        <ul className="perfil-grupos">
          {linhas.map((g) => {
            const c = p.grupos[g.sigla];
            return (
              <li key={g.sigla} data-gp={g.sigla}>
                <GrupoChip sigla={g.sigla} nome={g.nome} />
                <Pessoas F={c.F} M={c.M} />
                <span className="perfil-grupo-texto">
                  <b className="cor-mulheres">{n(c.F)}</b> {c.F === 1 ? "mulher" : "mulheres"}, <b className="cor-homens">{n(c.M)}</b> {c.M === 1 ? "homem" : "homens"}
                </span>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="perfil-paineis">
        <section className="perfil-painel" aria-labelledby="perfil-idades">
          <h3 id="perfil-idades">Idades</h3>
          <Piramide linhas={idades} rotulo="Deputados por idade, mulheres e homens" cabeca="Idade" />
        </section>
        <section className="perfil-painel" aria-labelledby="perfil-habilitacoes">
          <h3 id="perfil-habilitacoes">Habilitação mais alta</h3>
          <Piramide linhas={p.habilitacoes.map((h) => ({ r: h.nivel, F: h.F, M: h.M }))} rotulo="Deputados pela habilitação mais alta concluída, mulheres e homens" cabeca="Habilitação" />
        </section>
        <section className="perfil-painel" aria-labelledby="perfil-profissoes">
          <h3 id="perfil-profissoes">As profissões mais declaradas</h3>
          <ul className="perfil-profissoes">
            {p.profissoes.map((x) => (
              <li key={x.nome}>
                <span className="perfil-prof-nome">{x.nome}</span>
                <Pessoas F={x.F} M={x.M} />
                <span className="perfil-prof-n">{n(x.F + x.M)}</span>
              </li>
            ))}
          </ul>
        </section>
        <section className="perfil-painel" aria-labelledby="perfil-legislaturas">
          <h3 id="perfil-legislaturas">Em quantas legislaturas já foram deputados</h3>
          <p className="perfil-destaque"><b>{n(estreantes)}</b> estreiam-se nesta legislatura.</p>
          <ul className="perfil-legislaturas">
            {p.legislaturas.map((l) => (
              <li key={l.n}>
                <span>{l.n === 6 ? "6 ou mais" : l.n}</span>
                <span className="perfil-leg-barra" aria-hidden="true"><span style={{ width: `${(l.deputados / maxLeg) * 100}%` }} /></span>
                <span className="perfil-leg-n">{n(l.deputados)}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
