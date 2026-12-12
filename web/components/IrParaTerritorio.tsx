"use client";

/** Procura de um concelho ou distrito: ao escolher, abre a página com todos os seus valores. */
import { useRouter } from "next/navigation";

import { EscolherPais, type OpcaoPais } from "./EscolherPais";

const TEXTOS = {
  concelho: {
    placeholder: "Escreva ou escolha um concelho",
    abrir: "Abrir a lista de concelhos",
    fechar: "Fechar a lista de concelhos",
    vazio: "Nenhum concelho com esse nome.",
  },
  distrito: {
    placeholder: "Escreva ou escolha um distrito",
    abrir: "Abrir a lista de distritos",
    fechar: "Fechar a lista de distritos",
    vazio: "Nenhum distrito com esse nome.",
  },
};

export function IrParaTerritorio({ opcoes, rotulo, tipo, valor = "" }: {
  opcoes: OpcaoPais[];
  rotulo: string;
  tipo: "concelho" | "distrito";
  valor?: string;
}) {
  const router = useRouter();
  const base = tipo === "concelho" ? "/concelhos" : "/distritos";
  const textos = TEXTOS[tipo];
  return (
    <div className="territorio-procura">
      <EscolherPais opcoes={opcoes} valor={valor} rotulo={rotulo} textos={textos} onEscolher={(v) => { if (v !== valor) router.push(`${base}/${v}`); }} />
    </div>
  );
}
