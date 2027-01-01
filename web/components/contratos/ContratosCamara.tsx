/**
 * Página de cada concelho: os contratos públicos da câmara municipal (Portal BASE), com o total de cada ano e a lista de todos, um a um.
 */
import { BarrasPeriodos } from "@/components/GraficosPeriodo";
import { Ambito } from "@/components/contratos/Nivel";
import { Info, Ler } from "@/components/Info";
import Link from "@/components/Ligacao";
import { TituloSeccao } from "@/components/TituloSeccao";
import { ANCORA_CAMARA, contratosAntigosDaCamara, contratosDaCamara, primeiroRecente } from "@/lib/camaras";
import { contratosDoConcelho } from "@/lib/contratos";
import { deLugar } from "@/lib/lugares";
import { dataLonga } from "@/lib/periodos";
import { anoDoContrato } from "@/lib/recentesTipos";

import "@/components/graficos/graficos.css";
import "@/app/contratos/recentes/recentes.css";
import { ListaDaCamara } from "./ListaDaCamara";

const eur = (v: number) => (v >= 999_950 ? `${(v / 1e6).toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: 1 })}\u00a0M€` : `${Math.round(v / 1e3).toLocaleString("pt-PT", { useGrouping: "always" }).replace(/\s/g, "\u00a0")}\u00a0mil\u00a0€`);
const n = (x: number) => x.toLocaleString("pt-PT", { useGrouping: "always" }).replace(/\s/g, "\u00a0");
/** Quantos contratos vêm já na página. */
const PRIMEIROS = 8;

export async function ContratosCamara({ concelho, ficha }: { concelho: { codigo: string; nome: string; distrito: string }; ficha: string | null }) {
  const anos = contratosDoConcelho(concelho);
  if (anos.length < 2) return null;
  const ultimo = anos[anos.length - 1], d = await contratosDaCamara(concelho.codigo);
  const todos = d ? [...d.pacote.contratos, ...(d.ano !== null ? (await contratosAntigosDaCamara(concelho.codigo)).contratos : [])] : [];
  const porAno = new Map<number, number>();
  if (d?.ano) for (const c of todos) porAno.set(Number(anoDoContrato(c)), (porAno.get(Number(anoDoContrato(c))) ?? 0) + 1);
  const primeiros = d?.pacote.contratos.slice(0, PRIMEIROS) ?? [], usados = [...new Set([0, ...primeiros.map((c) => c[4]).filter((i) => i >= 0)])];
  const inicial = { nomes: usados.map((i) => d!.pacote.nomes[i]), contratos: primeiros.map((c) => Object.assign([...c], { 4: c[4] >= 0 ? usados.indexOf(c[4]) : c[4] }) as typeof c) };
  return (
    <section className="ct-camara" aria-labelledby={ANCORA_CAMARA}>
      <TituloSeccao base="" id={ANCORA_CAMARA}>
        Contratos públicos da Câmara Municipal
        <Info sobre="os contratos da câmara"><Ler>Cada coluna é um ano e a altura é o valor dos contratos. A parte mais escura é a dos ajustes diretos, em que a câmara escolhe a empresa sem concurso público.</Ler>Os contratos em que a entidade que contrata é o município. Não incluem as empresas municipais, os serviços municipalizados e as freguesias, que registam os contratos em nome próprio. Quando o contrato é com uma pessoa singular, o nome não aparece.</Info>
      </TituloSeccao>
      <Ambito nivel="camaras">Só a Câmara Municipal {deLugar(concelho.nome)}</Ambito>
      <p className="ele-nota">
        Assinados em {ultimo.ano}{ultimo.ate && <> e publicados até {dataLonga(ultimo.ate)}</>}: {n(ultimo.n)} {ultimo.n === 1 ? "contrato" : "contratos"}, {eur(ultimo.valor)} sem IVA, {Math.round((ultimo.ajuste_valor / Math.max(ultimo.valor, 1)) * 100)}&nbsp;% do valor em ajuste direto.
        A parte de baixo de cada barra é o ajuste direto.
      </p>
      <BarrasPeriodos
        classe="ldc-anos"
        periodos={anos.map((a) => ({
          curto: String(a.ano).slice(2),
          longo: String(a.ano),
          partes: [a.ajuste_valor, Math.max(a.valor - a.ajuste_valor, 0)],
          linhas: [
            { nome: "Valor", valor: eur(a.valor) },
            { nome: "Contratos", valor: n(a.n) },
            { nome: "Ajuste direto", valor: `${eur(a.ajuste_valor)}, ${Math.round((a.ajuste_valor / Math.max(a.valor, 1)) * 100)}\u00a0%`, cor: "gp-cor-azul" },
          ],
        }))}
        classes={["gp-azul", "gp-azul-claro"]}
        rotulo="Contratos públicos da câmara em cada ano, com o ajuste direto"
        altura={150}
      />
      {d && (
        <div className="ldc-bloco">
          <h3>{d.ano !== null ? `Todos os contratos desde ${d.ano}` : `Contratos publicados desde ${dataLonga(d.dia!)}`}</h3>
          {d.ano === null && (
            <p className="ldc-aviso">
              Os contratos anteriores, desde 2012, ainda não estão nesta lista: vêm dos ficheiros do IMPIC no dados.gov.pt, que não está a responder, e serão acrescentados assim que for possível. Até lá, pode consultá-los no{" "}
              <a href="https://www.base.gov.pt/Base4/pt/pesquisa/?type=contratos" rel="noopener">Portal BASE</a>, com o NIF {d.nif}.
            </p>
          )}
          {todos.length > 0
            ? <ListaDaCamara codigo={concelho.codigo} inicial={inicial} total={todos.length} valor={todos.reduce((t, c) => t + c[5], 0)} anos={[...porAno].sort((a, b) => b[0] - a[0])} corte={primeiroRecente()} anoAtual={d.ate.slice(0, 4)} />
            : <p className="crc-vazio">A Câmara Municipal {deLugar(concelho.nome)} não publicou contratos neste período.</p>}
        </div>
      )}
      <p className="ranking-nota">
        Fonte: IMPIC, Portal BASE. {d && <>Contratos publicados até {dataLonga(d.ate)}. </>}Valores sem IVA, tal como a câmara os registou.
      </p>
      <p className="ele-mais ldc-mais" data-sem-imagem="">
        {ficha && <><Link href={`/contratos/entidades?nif=${ficha}`}>Ficha e sinais de alerta desta câmara</Link> </>}<Link href="/contratos/camaras">Comparar com as outras câmaras</Link> <Link href="/contratos">Contratos de todo o país</Link>
      </p>
    </section>
  );
}
