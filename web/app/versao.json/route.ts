/**
 * A versão publicada do site (o commit que a Vercel compilou). As páginas abertas há algum tempo
 * comparam-na com a sua quando voltam a ficar à vista e recarregam se o site mudou entretanto
 * (components/AtualizarVersao.tsx): os valores, as imagens de partilha e o resto ficam sempre atuais.
 */
export const dynamic = "force-static";

export function GET() {
  return Response.json({ versao: process.env.NEXT_PUBLIC_VERSAO ?? "local" });
}
