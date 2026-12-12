/**
 * Logótipo do X, para a ligação à conta do Lusómetro. O desenho é o do pacote Simple Icons
 * (simple-icons 16.38.1, licença CC0 1.0); a marca é da X Corp., usada aqui só para indicar
 * a conta, como as regras de marca do X permitem.
 */
export function IconeX({ tamanho = 16 }: { tamanho?: number }) {
  return (
    <svg width={tamanho} height={tamanho} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false">
      <path d="M14.234 10.162 22.977 0h-2.072l-7.591 8.824L7.251 0H.258l9.168 13.343L.258 24H2.33l8.016-9.318L16.749 24h6.993zm-2.837 3.299-.929-1.329L3.076 1.56h3.182l5.965 8.532.929 1.329 7.754 11.09h-3.182z" />
    </svg>
  );
}
