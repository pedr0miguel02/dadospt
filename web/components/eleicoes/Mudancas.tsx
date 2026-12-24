/**
 * As câmaras que mudaram de força política entre duas eleições autárquicas: para cada concelho, a
 * lista mais votada (o partido que a encabeça) na eleição anterior e na mais recente.
 */
import Link from "@/components/Ligacao";

import { Simbolos } from "@/components/eleicoes/Pecas";
import { vencedor } from "@/lib/eleicoesCalc";
import type { EleicaoAutarquica } from "@/lib/eleicoes";
import { corVar, ordemEspetro, partido } from "@/lib/partidos";
import type { Concelho } from "@/lib/territorio";

const nomeId = (id: string) => (id === "gce" ? "Grupo de cidadãos" : partido(id).sigla);

export function MudancasCamaras({ antes, agora, concelhos }: { antes: EleicaoAutarquica; agora: EleicaoAutarquica; concelhos: Concelho[] }) {
  const slug = new Map(concelhos.map((c) => [c.codigo, c]));
  const trocas = new Map<string, { de: string; para: string; lista: Concelho[] }>();
  let iguais = 0;
  for (const [codigo, r] of Object.entries(agora.orgaos.CM.concelhos)) {
    const ra = antes.orgaos.CM.concelhos[codigo];
    const v = vencedor(r);
    const va = ra ? vencedor(ra) : undefined;
    const c = slug.get(codigo);
    if (!v || !va || !c) continue;
    // Dois grupos de cidadãos diferentes também contam como mudança
    const mesmo = v.id === va.id && (v.id !== "gce" || v.sigla === va.sigla);
    if (mesmo) {
      iguais += 1;
      continue;
    }
    const k = `${va.id}>${v.id}`;
    const t = trocas.get(k) ?? { de: va.id, para: v.id, lista: [] };
    t.lista.push(c);
    trocas.set(k, t);
  }
  const lista = [...trocas.values()].sort((a, b) => b.lista.length - a.lista.length || ordemEspetro(a.para) - ordemEspetro(b.para));
  const mudaram = lista.reduce((s, t) => s + t.lista.length, 0);
  const anoA = antes.id.slice(0, 4), anoB = agora.id.slice(0, 4);
  // Saldo por partido: câmaras ganhas a outros menos câmaras perdidas
  const saldo = new Map<string, number>();
  for (const t of lista) {
    saldo.set(t.para, (saldo.get(t.para) ?? 0) + t.lista.length);
    saldo.set(t.de, (saldo.get(t.de) ?? 0) - t.lista.length);
  }
  const saldos = [...saldo.entries()].filter(([, s]) => s !== 0).sort((a, b) => b[1] - a[1]);
  return (
    <div className="mud">
      <p className="mud-resumo">
        Em <b>{mudaram}</b> dos {mudaram + iguais} concelhos, a câmara mudou de força política entre {anoA} e {anoB}; nos outros {iguais}, a
        lista mais votada foi da mesma.
      </p>
      <ul className="mud-saldos" aria-label={`Câmaras ganhas menos câmaras perdidas entre ${anoA} e ${anoB}`}>
        {saldos.map(([id, s]) => (
          <li key={id}>
            <Simbolos ids={[id]} cores={[corVar(id)]} />
            <span>{nomeId(id)}</span>
            <b data-sinal={s > 0 ? "mais" : "menos"}>{s > 0 ? `+${s}` : `−${-s}`}</b>
          </li>
        ))}
      </ul>
      <ul className="mud-lista">
        {lista.map((t) => (
          <li key={`${t.de}>${t.para}`}>
            <span className="mud-par">
              <span className="mud-de"><Simbolos ids={[t.de]} cores={[corVar(t.de)]} /> {nomeId(t.de)}</span>
              <span aria-hidden="true" className="mud-seta">→</span>
              <span className="sr-only">para</span>
              <span className="mud-para"><Simbolos ids={[t.para]} cores={[corVar(t.para)]} /> {nomeId(t.para)}</span>
              <b className="mud-n">{t.lista.length}</b>
            </span>
            <span className="mud-concelhos">
              {t.lista.sort((a, b) => a.nome.localeCompare(b.nome, "pt")).map((c, i) => (
                <span key={c.codigo}>{i > 0 && ", "}<Link href={`/concelhos/${c.slug}`}>{c.nome}</Link></span>
              ))}
            </span>
          </li>
        ))}
      </ul>
      <p className="ele-nota">A força política é o partido que encabeça a lista mais votada para a câmara, sozinho ou em coligação.</p>
    </div>
  );
}
