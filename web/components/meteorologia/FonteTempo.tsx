/** A origem dos dados da área de meteorologia, no fim de cada página. */
import { IconeTema } from "@/components/IconeTema";
import Link from "@/components/Ligacao";

export function FonteTempo({ children }: { children?: React.ReactNode }) {
  return (
    <p className="parlamento-fonte">
      <IconeTema tema="fontes" tamanho={18} />
      <span>
        Fonte: <a href="https://api.ipma.pt/" rel="noopener">IPMA, dados abertos</a>, de uso livre sem fins lucrativos com indicação da
        fonte. Mais informação na <a href="https://www.ipma.pt/" rel="noopener">página do IPMA</a>. Cada concelho tem a previsão, a temperatura,
        a chuva e os avisos na sua página, em <Link href="/concelhos">Concelhos</Link>.{children}
      </span>
    </p>
  );
}
