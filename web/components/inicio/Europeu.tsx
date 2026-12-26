/** O Parlamento Europeu na página inicial: a sala com os lugares portugueses destacados e quantos tem cada partido. */
import Link from "@/components/Ligacao";
import { SimboloGrupo } from "@/components/parlamento/SimboloGrupo";
import { TituloSeccao } from "@/components/TituloSeccao";
import { par, partidoPE, PARTIDOS_PE, pct } from "@/lib/europeu";
import { dadosEuropeu } from "@/lib/europeuDados";
import { salaDeHoje } from "@/lib/salaEuropeia";

export function EuropeuInicio() {
  const d = dadosEuropeu(); if (!d) return null;
  const sala = salaDeHoje(d.resumo.lugares, d.meps), meus = d.meps.filter((m) => !m.ate), r = sala[0].r, x = par(d.resumo, "PS", "PSD");
  // Os lugares apagados são pontos de um só traço, para a página não levar setecentos elementos
  const apagados = sala.filter((s) => s.m === undefined).map((s) => `M${Math.round(s.x)} ${Math.round(s.y)}h0`).join("");
  return (
    <section className="prt-europeu" aria-labelledby="prt-europeu">
      <TituloSeccao id="prt-europeu" base="prt-titulo" fonte="Parlamento Europeu" ler={<>Cada ponto é um lugar no Parlamento Europeu. Os destacados são os dos eurodeputados portugueses, com a cor do partido, na secção do respetivo grupo político.</>}>{meus.length} portugueses entre {d.resumo.total} eurodeputados</TituloSeccao>
      <p>Os eurodeputados organizam‑se por grupo político e não por país. PS e PSD votam da mesma forma em {Math.round(pct(x[0], x[1]))}&nbsp;% das votações em que os partidos portugueses se dividem.</p>
      <svg viewBox="0 0 1000 520" role="img" aria-label={`A sala do Parlamento Europeu, com os ${meus.length} lugares portugueses destacados`}>
        <path d={apagados} style={{ strokeWidth: r * 1.7 }} />
        {sala.map((s, i) => { const m = s.m === undefined ? null : d.meps[s.m]; return m && <circle key={i} cx={s.x.toFixed(1)} cy={s.y.toFixed(1)} r={(r * 1.5).toFixed(1)} style={{ fill: partidoPE(m.partido).escuro, "--i": s.m } as React.CSSProperties} data-dica={`${m.nome}, ${partidoPE(m.partido).nome}`} />; })}
      </svg>
      <ul data-inteiro="">{PARTIDOS_PE.map((p) => ({ p, n: meus.filter((m) => m.partido === p.sigla).length })).filter((y) => y.n).map(({ p, n }) => <li key={p.sigla} aria-label={`${p.nome}: ${n}`}><i><SimboloGrupo sigla={p.gp} altura={26} /></i><b>{n}</b></li>)}</ul>
      <Link href="/parlamento-europeu" className="prt-mais" data-sem-imagem="">Ver as votações</Link>
    </section>
  );
}
