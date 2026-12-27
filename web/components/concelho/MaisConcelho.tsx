/** Página de cada concelho: creches e lares, e um valor de cada um dos outros temas com dados do concelho. */
import { Cem } from "@/components/creches/Cem";
import { IconeTema } from "@/components/IconeTema";
import { Info } from "@/components/Info";
import Link from "@/components/Ligacao";
import { TituloSeccao } from "@/components/TituloSeccao";
import { deLugar } from "@/lib/lugares";
import { type Cartao, crechesDoConcelho } from "@/lib/maisConcelho";

import "@/app/creches-e-lares/creches.css";
import "./mais.css";

export function CrechesConcelho({ codigo, nome }: { codigo: string; nome: string }) {
  const d = crechesDoConcelho(codigo);
  if (!d) return null;
  return (
    <section className="ct-camara mco-creches" aria-labelledby="creches-concelho">
      <TituloSeccao base="" id="creches-concelho" fonte="Carta Social" ler={<>São os lugares existentes no concelho a 31 de dezembro de {d.ano}, comparados com o número de residentes da idade a que se destinam. Cada figura é uma em cada cem dessas pessoas. As mochilas e as poltronas a cores são os lugares ocupados, os cabides e as poltronas vazias são os lugares livres e as figuras apagadas são as pessoas para quem não há lugar. A fonte só cobre o continente.</>}>Creches e lares em {d.ano}</TituloSeccao>
      <div className="cre-duas"><Cem nivel="h3" tipo="creche" lugar={`no concelho ${deLugar(nome)}`} linha={d.creche} ano={d.ano} /><Cem nivel="h3" tipo="lar" lugar={`no concelho ${deLugar(nome)}`} linha={d.lar} ano={d.ano} /></div>
      <p className="ranking-nota">Fonte: <a href="https://www.cartasocial.pt/dashboard">Carta Social</a>, do Ministério do Trabalho, Solidariedade e Segurança Social. Todos os concelhos em <Link href="/creches-e-lares">Creches e lares</Link>.</p>
    </section>
  );
}

export function OutrosDados({ cartoes }: { cartoes: Cartao[] }) {
  if (!cartoes.length) return null;
  return (
    <section className="ct-camara mco-outros" aria-labelledby="outros-dados">
      <TituloSeccao base="" id="outros-dados" fonte={[...new Set(cartoes.map((c) => c.fonte))].join(", ")}>
        Outros dados do concelho
        <Info sobre="estes dados">Um valor de cada tema do site com dados deste concelho. O nome do tema abre a página completa. Quando a fonte não tem dados do concelho, o tema não aparece.</Info>
      </TituloSeccao>
      <ul className="mco-cartoes">{cartoes.map((c) => <li key={c.tema}><IconeTema tema={c.tema} tamanho={34} /><h3><Link href={c.href}>{c.nome}</Link></h3><p className="mco-valor"><b>{c.valor}</b> {c.unidade}</p><p>{c.texto}</p></li>)}</ul>
      <p className="ranking-nota">{new Set(cartoes.map((c) => c.fonte)).size > 1 ? "Fontes" : "Fonte"}: {[...new Set(cartoes.map((c) => c.fonte))].join(", ")}.</p>
    </section>
  );
}
