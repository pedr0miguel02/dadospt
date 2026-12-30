import type { Metadata } from "next";

import "./defesa.css";

import { Cena } from "@/components/defesa/Cena";
import { Destacadas } from "@/components/defesa/Destacadas";
import { Frota } from "@/components/defesa/Frota";
import { Horas } from "@/components/defesa/Horas";
import { Militares } from "@/components/defesa/Militares";
import { Compras, Programacao } from "@/components/defesa/Programacao";
import { Armas, Declarado, Trocas } from "@/components/defesa/Trocas";
import Link from "@/components/Ligacao";
import { Pagina } from "@/components/Pagina";
import { PartilharPagina } from "@/components/PartilharPagina";
import { cartaoDefesa } from "@/lib/cartoes/mundo";
import { mapaDefesa, VISTA_DEFESA } from "@/lib/defesaMapa";
import { dadosNato } from "@/lib/natoDados";

export const metadata: Metadata = {
  title: "Defesa",
  description: "As Forças Armadas portuguesas: militares de cada ramo, aeronaves, navios, viaturas e armas, horas de voo, forças no estrangeiro, investimento em armamento até 2034 e material que entrou e saiu do país.",
  alternates: { canonical: "/defesa" },
};

export default function PaginaDefesa() {
  const d = dadosNato(), milhares = d.militares.PT as number[], mapa = mapaDefesa();
  return (
    <Pagina>
      <div className="pagina-defesa">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho"><Link href="/">Portugal</Link><span aria-hidden="true">/</span><Link href="/temas/justica-e-seguranca">Justiça e segurança</Link></nav>
          <PartilharPagina cartao={cartaoDefesa()} />
        </div>
        <Cena><h1>Defesa</h1><p>Os militares, as aeronaves, os navios e as armas de Portugal, segundo os três ramos das Forças Armadas, a NATO e as Nações Unidas.</p></Cena>
        <Frota />
        <Militares anos={d.anos} milhares={milhares} estimados={d.estimados} edicao={d.edicao} />
        <Destacadas {...mapa} vista={VISTA_DEFESA} />
        <Horas />
        <Armas />
        <Programacao />
        <Compras />
        <Trocas />
        <Declarado />
      </div>
    </Pagina>
  );
}
