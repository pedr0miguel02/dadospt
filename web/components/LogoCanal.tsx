/**
 * O logótipo de um canal de televisão, em PNG com fundo transparente e sem caixa. Os ficheiros são os que cada canal
 * ou grupo publica no seu sítio (docs/historico.md) e servem só para identificar o canal. Há duas versões: a de fundo
 * claro e a de fundo escuro ou de cor («-escuro»). Quando o canal só publica uma, a outra leva uma sombra ou uma luz
 * à volta das letras. Um canal sem ficheiro fica com o nome escrito.
 */
import TAMANHOS from "@/lib/logotiposCanais.json";

const T = TAMANHOS as unknown as Record<string, [number, number]>;
const FICHEIRO: Record<string, string> = { RTP1: "rtp1", "RTP 1": "rtp1", RTP2: "rtp2", "RTP 2": "rtp2", RTP3: "rtp3", "RTP 3": "rtp3", "RTP Notícias": "rtp-noticias", SIC: "sic", "SIC Notícias": "sic-noticias", TVI: "tvi", "CNN Portugal": "cnn-portugal", CMTV: "cmtv", "News Now": "now", "Porto Canal": "porto-canal",
  "RTP Açores": "rtp-acores", "RTP África": "rtp-africa", "RTP Madeira": "rtp-madeira", "RTP Memória": "rtp-memoria", "RTP Mundo": "rtp-mundo", "RTP Antena 1": "rtp-antena-1", "RTP Antena 2": "rtp-antena-2", "RTP Antena 3": "rtp-antena-3",
  "SIC Caras": "siccaras", "SIC Internacional": "sicint", "SIC K": "sick", "SIC Mulher": "sicmulher", "SIC Novelas": "sicnovelas", "SIC Radical": "sicradical", "TVI Internacional": "tviinternacional", "TVI Reality": "tvireality", "V+TVI": "vmais", "CMTV Internacional": "cmtv" };
/** A sombra ocupa parte do ficheiro: estes levam um pouco mais de superfície para as letras ficarem do tamanho das outras. */
const COM_MARGEM = ["tvi", "now", "rtp-mundo", "tviinternacional", "tvireality", "vmais"], SEM_MARGEM = ["rtp1", "rtp2", "rtp3", "rtp-noticias", "rtp-memoria", "rtp-mundo", "tvi", "now", "tviinternacional", "tvireality", "vmais"];

export const temLogo = (canal: string) => FICHEIRO[canal] !== undefined;

/**
 * `area` é a superfície do logótipo em píxeis quadrados: assim um nome comprido e um símbolo quadrado pesam o mesmo.
 * `fundo`: o do tema (muda com o modo escuro), sempre claro, ou de cor.
 */
export function LogoCanal({ canal, area = 1500, largura = 92, altura = 27, alt, fundo = "tema" }: { canal: string; area?: number; largura?: number; altura?: number; alt?: string; fundo?: "tema" | "claro" | "cor" }) {
  const f = FICHEIRO[canal]; if (!f) return <>{canal}</>;
  const nome = alt ?? canal;
  const imagem = (n: string, escuro: boolean) => {
    const m = escuro ? !SEM_MARGEM.includes(f) : COM_MARGEM.includes(f), r = T[n][0] / T[n][1], h = Math.min(Math.sqrt((area * (m ? 1.3 : 1)) / r), altura * (m ? 1.12 : 1), largura / r);
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={`/canais/${n}.png`} alt="" width={Math.round(h * r)} height={Math.round(h)} decoding="async" data-escuro={escuro && fundo === "tema" ? "" : undefined} loading={escuro && fundo === "tema" ? "lazy" : undefined} />;
  };
  return <span className="logo-canal" data-tema={fundo === "tema" ? "" : undefined} role={nome ? "img" : undefined} aria-label={nome || undefined}>{fundo !== "cor" && imagem(f, false)}{fundo !== "claro" && imagem(`${f}-escuro`, true)}</span>;
}
