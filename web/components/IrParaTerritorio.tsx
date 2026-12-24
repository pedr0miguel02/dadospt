"use client";

/** Procura de um concelho ou distrito: ao escolher, abre a página com todos os seus valores. */
import { useState } from "react";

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
  regiao: {
    placeholder: "Escreva ou escolha uma região",
    abrir: "Abrir a lista de regiões",
    fechar: "Fechar a lista de regiões",
    vazio: "Nenhuma região com esse nome.",
  },
};

export function IrParaTerritorio({ opcoes: dadas, lista, atual, rotulo, tipo, valor = "", pasta }: {
  /** As opções, quando são poucas (os distritos). */
  opcoes?: OpcaoPais[];
  /** Em vez das opções: o ficheiro com a lista, pedido só quando se usa a caixa (os 308 concelhos). */
  lista?: string;
  /** Com `lista`: a opção da página, para o campo mostrar o nome antes de a lista chegar. */
  atual?: OpcaoPais;
  rotulo: string;
  tipo: "concelho" | "distrito" | "regiao";
  valor?: string;
  /** A pasta das páginas, quando não é a do próprio território (ex.: "/financas-das-camaras"). */
  pasta?: string;
}) {
  const base = pasta ?? { concelho: "/concelhos", distrito: "/distritos", regiao: "/regioes" }[tipo];
  const textos = TEXTOS[tipo];
  const [pedidas, setPedidas] = useState<OpcaoPais[] | null>(null);
  const [aPedir, setAPedir] = useState(false);
  const pedir = () => {
    if (!lista || pedidas || aPedir) return;
    setAPedir(true);
    fetch(lista)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((xs: OpcaoPais[]) => setPedidas(xs))
      .catch(() => setAPedir(false));
  };
  const opcoes = dadas ?? pedidas ?? (atual ? [atual] : []);
  // Estas páginas abrem-se por inteiro (não têm ficheiro de navegação, para a publicação ocupar menos espaço).
  const ir = (v: string) => {
    if (v === valor) return;
    window.location.assign(`${base}/${v}`);
  };
  return (
    <div className="territorio-procura" onFocusCapture={pedir} onPointerDownCapture={pedir}>
      <EscolherPais opcoes={opcoes} valor={valor} rotulo={rotulo} textos={textos} onEscolher={ir} />
    </div>
  );
}
