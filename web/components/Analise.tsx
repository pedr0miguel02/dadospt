/** Frases escritas por regras a partir dos dados: um número ou uma palavra em grande e a frase ao lado. */
import "@/app/analise.css";

import { porExtenso } from "@/lib/euros";

import { Rolo } from "./Rolo";

export interface Achado { destaque: string; texto: string }

const negrito = (t: string) => porExtenso(t).replace(/(\d) (%|°C|€|mm|µg|hm³|mil|milhões)/g, "$1\u00a0$2").replace(/(CDS)-(?=PP)|(Ergue)-(?=te)/g, "$1$2\u2011").split("**").map((p, i) => (i % 2 ? <strong key={i}>{p}</strong> : p));

export function Analise({ itens }: { itens: Achado[] }) {
  return <ul className="an">{itens.map((a) => <li key={a.texto} data-palavra={a.destaque.length > 9 || undefined}><b>{/\d/.test(a.destaque) && a.destaque.length <= 8 ? <Rolo texto={a.destaque} sempre /> : a.destaque}</b><p>{negrito(a.texto)}</p></li>)}</ul>;
}
