import { FOTOS, creditoFoto, iniciais } from "@/lib/fotos";
import { IconeTema } from "@/components/IconeTema";

/**
 * O rosto de um Presidente da República ou de um primeiro-ministro, num círculo: a fotografia (com o crédito
 * no título, que o toque também mostra) ou, sem fotografia de licença clara, as iniciais. A Junta de Salvação
 * Nacional aparece com um cravo.
 */
export function Rosto({ nome, tamanho = 40, classe = "" }: { nome: string; tamanho?: number; classe?: string }) {
  const f = FOTOS[nome];
  const junta = nome.startsWith("Junta");
  return (
    <span className={`rosto${classe ? ` ${classe}` : ""}`} data-sem-foto={f ? undefined : ""}
      style={{ "--tam": `${tamanho}px` } as React.CSSProperties} title={f ? `${nome}. ${creditoFoto(f)}` : undefined}>
      {f ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={`/fotos/pessoas/${f.ficheiro}.webp`} alt="" width={tamanho} height={tamanho} loading="lazy" decoding="async" />
      ) : junta ? (
        <IconeTema tema="cravo" tamanho={Math.round(tamanho * 0.6)} />
      ) : (
        <span aria-hidden="true">{iniciais(nome)}</span>
      )}
    </span>
  );
}
