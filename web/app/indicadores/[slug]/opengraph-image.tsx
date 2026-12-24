import { modeloPagina, paginas } from "@/lib/dados";
import { partesDoValor } from "@/lib/formato";
import { cartao, TAMANHO } from "@/lib/og/cartao";
import { periodoLongo } from "@/lib/periodos";
import { NOME_TEMA } from "@/lib/temas";

export const size = TAMANHO;
export const contentType = "image/png";
export const dynamic = "force-static";
export const alt = "O valor mais recente do indicador e a sua evolução";

export function generateStaticParams() {
  return paginas().map((p) => ({ slug: p.slug }));
}

export default async function Imagem({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const m = modeloPagina(slug);
  if (!m) return cartao({ rotulo: "Lusómetro", titulo: "Indicadores", subtitulo: "Os números de Portugal, com dados oficiais." });
  const pontos = m.principal.pontos.filter((p) => p[1] !== null);
  const ult = pontos[pontos.length - 1];
  // O número grande leva só a unidade curta (%, €, ‰); o resto da unidade vai para o lado, com o período
  const u = m.principal.unidade.startsWith("índice") || m.principal.unidade.startsWith("pontos (") ? { numero: partesDoValor(ult[1] as number, "", m.principal.casas).numero, sufixo: "" } : partesDoValor(ult[1] as number, m.principal.unidade, m.principal.casas);
  const curto = u.sufixo.startsWith("%") ? "%" : u.sufixo.length <= 2 ? u.sufixo : "";
  const resto = u.sufixo.startsWith("%") ? u.sufixo.slice(1).trim() : curto ? "" : u.sufixo;
  return cartao({
    rotulo: NOME_TEMA[m.ficheiro.tema] ?? "Indicador",
    titulo: m.ficheiro.nome,
    valor: curto ? `${u.numero}\u00a0${curto}` : u.numero,
    quando: [resto, periodoLongo(ult[0], m.principal.freq)].filter(Boolean).join(", "),
    fonte: m.ficheiro.fonte.entidade,
    pontos: pontos.map((p) => p[1] as number),
  });
}
