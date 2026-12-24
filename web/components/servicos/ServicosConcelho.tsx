/**
 * Na página de cada concelho: as Lojas do Cidadão e os Espaços Cidadão abertos no concelho (ARTE).
 */
import { emLugar } from "@/lib/lugares";
import Link from "@/components/Ligacao";
import { servicosDoConcelho } from "@/lib/servicosPublicos";
import { Recolher } from "@/components/Recolher";
import { TituloSeccao } from "@/components/TituloSeccao";

export function ServicosConcelho({ codigo, nome }: { codigo: string; nome: string }) {
  const lista = servicosDoConcelho(codigo);
  // A lista da ARTE não é a rede toda (não tem, por exemplo, as redes dos Açores e da Madeira):
  // sem balcões na lista, a secção não aparece, para não dizer que o concelho não tem nenhum.
  if (!lista.length) return null;
  return (
    <section className="ct-camara svc" aria-labelledby="svc-titulo">
      <TituloSeccao base="" id="svc-titulo">Atendimento ao público</TituloSeccao>
      <p className="svc-resumo">
        {lista.filter((p) => p.t === "loja").length > 0 && <>{lista.filter((p) => p.t === "loja").length === 1 ? "1 Loja do Cidadão" : `${lista.filter((p) => p.t === "loja").length} Lojas do Cidadão`}{lista.some((p) => p.t === "espaco") ? " e " : ""}</>}
        {lista.some((p) => p.t === "espaco") && <>{lista.filter((p) => p.t === "espaco").length === 1 ? "1 Espaço Cidadão" : `${lista.filter((p) => p.t === "espaco").length} Espaços Cidadão`}</>}
        {" "}{emLugar(nome)}, na lista da Agência para a Reforma Tecnológica do Estado.
      </p>
      <Recolher quantos={lista.length} nome={nome} texto={`Ver os ${lista.length} balcões`}>
      <ul className="svc-lista">
        {lista.map((p) => (
          <li key={p.n} data-tipo={p.t}>
            <span className="svc-tipo">{p.t === "loja" ? "Loja do Cidadão" : "Espaço Cidadão"}</span>
            <span className="svc-nome">{p.n}</span>
            <span className="svc-detalhe">{p.m}</span>
            <span className="svc-detalhe">{p.h}{p.s ? " (abre ao sábado)" : ""}</span>
          </li>
        ))}
      </ul>
      </Recolher>
      <p className="svc-mais"><Link href="/servicos-publicos">Todos os balcões no mapa e os mais perto de si</Link></p>
    </section>
  );
}
