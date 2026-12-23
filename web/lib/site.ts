/**
 * Endereço público do site, usado no sitemap, no robots.txt e nas metainformações.
 *
 * Por ordem: NEXT_PUBLIC_URL_SITE (se for definido um domínio próprio); o endereço de
 * produção que a Vercel indica em cada compilação (www.lusometro.pt, sem nada a configurar); e, em desenvolvimento, o servidor local.
 */
const daVercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
// O endereço antigo (….vercel.app) só reencaminha para o domínio: nunca é o endereço oficial das páginas
const producaoVercel = daVercel?.endsWith(".vercel.app") ? "www.lusometro.pt" : daVercel;

export const URL_SITE = (
  process.env.NEXT_PUBLIC_URL_SITE ||
  (producaoVercel ? `https://${producaoVercel}` : "http://localhost:3000")
).replace(/\/+$/, "");

/**
 * Endereço de contacto público, usado na política de privacidade, nos termos de utilização
 * e no rodapé. O site é mantido a título pessoal e não indica o nome do autor.
 */
export const CONTACTO = "lusometropt@outlook.pt";

/** Conta do Lusómetro no X (rodapé, metainformações e dados estruturados). */
export const X_URL = "https://x.com/lusometropt";
export const X_CONTA = "@lusometropt";

/** Página do Buy Me a Coffee do Lusómetro (cabeçalho e rodapé). */
export const CAFE_URL = "https://buymeacoffee.com/lusometropt";
