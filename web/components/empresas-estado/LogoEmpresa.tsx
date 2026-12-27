/**
 * O logótipo de uma empresa do Estado, em PNG com fundo transparente e sem caixa. Os ficheiros são os que cada empresa publica
 * (catalogo/logotipos-empresas.json) e servem só para a identificar. Há uma versão para fundo claro e outra para fundo escuro.
 */
import MEDIDAS from "@/lib/logotiposEmpresas.json";

const M = MEDIDAS as unknown as Record<string, [number, number]>;
export const temLogotipo = (id: string) => M[id] !== undefined;

/** `area` é a superfície do logótipo em píxeis quadrados: assim um nome comprido e um símbolo quadrado pesam o mesmo. O nome da empresa está sempre escrito ao lado, por isso a imagem é decorativa. */
export function LogoEmpresa({ id, largura = 92, altura = 40, area = 1900, classe = "" }: { id: string; largura?: number; altura?: number; area?: number; classe?: string }) {
  if (!M[id]) return null;
  const imagem = (n: string, escuro: boolean) => {
    const r = M[n][0] / M[n][1], h = Math.min(Math.sqrt(area / r), altura, largura / r);
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={`/empresas-estado/${n}.png`} alt="" width={Math.round(h * r)} height={Math.round(h)} decoding="async" loading="lazy" data-escuro={escuro ? "" : undefined} />;
  };
  return <span className={`logo-canal ${classe}`.trim()} data-tema="" aria-hidden="true">{imagem(id, false)}{imagem(`${id}-escuro`, true)}</span>;
}
