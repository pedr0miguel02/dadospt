/** As entradas do site: um ícone a cores por área (os mesmos do menu e das páginas) e a ligação para cada uma. */
import { IconeTema } from "@/components/IconeTema";
import Link from "@/components/Ligacao";

const ENTRADAS: [string, string, string][] = [
  ["economia", "Economia", "/temas/economia"], ["habitacao", "Habitação", "/temas/habitacao"], ["emprego-e-rendimentos", "Emprego e rendimentos", "/temas/emprego-e-rendimentos"], ["saude", "Saúde", "/temas/saude"],
  ["educacao", "Educação", "/temas/educacao"], ["financas-publicas", "Finanças públicas", "/temas/financas-publicas"], ["meteorologia", "Tempo", "/meteorologia"], ["energia-e-ambiente", "Energia e ambiente", "/temas/energia-e-ambiente"],
  ["concelhos", "Concelhos", "/concelhos"], ["parlamento", "Eleições e Parlamento", "/eleicoes"], ["europa", "Europa", "/europa"], ["simuladores", "Simuladores", "/simuladores"],
];

export function Temas() {
  return (
    <ul className="tms">
      {ENTRADAS.map(([id, nome, href]) => (
        <li key={id}><Link href={href}><IconeTema tema={id} tamanho={76} /><span>{nome}</span></Link></li>
      ))}
    </ul>
  );
}
