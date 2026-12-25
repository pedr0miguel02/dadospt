/**
 * Pictogramas para os infográficos e para as contas por sexo: mulher, homem, criança, estudante,
 * nota e moeda. Desenhos simples, de uma só cor (currentColor), para repetir em filas. Um pictograma
 * parcial (por exemplo 0,3 de uma criança) desenha-se com <Parcial>: o desenho inteiro em tom claro e,
 * por cima, a parte cheia recortada à largura certa.
 */

type Props = { className?: string };

/** O corpo da mulher (braços e saia), sem a cabeça: serve à mulher e à estudante. */
export const CORPO_MULHER = "M8.6 12.4h6.8c1.4 0 2.6.9 3 2.2l3.3 11.1a1.5 1.5 0 0 1-2.9.9l-2.7-8.4 3.7 14.3h-4.1v12.2a1.8 1.8 0 0 1-3.6 0V32.5h-.2v12.2a1.8 1.8 0 0 1-3.6 0V32.5H4.2l3.7-14.3-2.7 8.4a1.5 1.5 0 0 1-2.9-.9l3.3-11.1c.4-1.3 1.6-2.2 3-2.2z";

/** O corpo do homem, sem a cabeça (que é igual nos dois: um círculo em 12, 5,6 com raio 4,9). */
export const CORPO_HOMEM = "M7.9 12.4h8.2a3.6 3.6 0 0 1 3.6 3.6v11.2a1.5 1.5 0 0 1-3 0V17.6h-.4v27.1a1.9 1.9 0 0 1-3.8 0V30.6h-1v14.1a1.9 1.9 0 0 1-3.8 0V17.6h-.4v9.6a1.5 1.5 0 0 1-3 0V16a3.6 3.6 0 0 1 3.6-3.6z";

export function Mulher({ className }: Props) {
  return (
    <svg className={className} viewBox="0 0 24 48" aria-hidden="true" focusable="false">
      <circle cx="12" cy="5.6" r="4.9" />
      <path d={CORPO_MULHER} />
    </svg>
  );
}

export function Homem({ className }: Props) {
  return (
    <svg className={className} viewBox="0 0 24 48" aria-hidden="true" focusable="false">
      <circle cx="12" cy="5.6" r="4.9" />
      <path d={CORPO_HOMEM} />
    </svg>
  );
}

/** Uma criança: mais pequena, alinhada pelo chão com os adultos (mesma caixa 24 × 48). */
export function Crianca({ className }: Props) {
  return (
    <svg className={className} viewBox="0 0 24 48" aria-hidden="true" focusable="false">
      <circle cx="12" cy="21" r="4.2" />
      <path d="M8.8 27h6.4a3 3 0 0 1 3 3v7.4a1.3 1.3 0 0 1-2.6 0v-6.1h-.3v14.2a1.6 1.6 0 0 1-3.2 0v-7.8h-.2v7.8a1.6 1.6 0 0 1-3.2 0V31.3h-.3v6.1a1.3 1.3 0 0 1-2.6 0V30a3 3 0 0 1 3-3z" />
    </svg>
  );
}

/** Uma pessoa com capelo: um estudante. */
export function Estudante({ className }: Props) {
  return (
    <svg className={className} viewBox="0 0 24 48" aria-hidden="true" focusable="false">
      <path d="M12 0.8 23 5.2 12 9.6 1 5.2z" />
      <path d="M19.6 6.6v5.6" stroke="currentColor" strokeWidth="1.2" fill="none" strokeLinecap="round" />
      <path d="M6.6 7.4h10.8v1.4a5.4 5.4 0 0 1-10.8 0z" />
      <path d="M7.9 15.6h8.2a3.6 3.6 0 0 1 3.6 3.6v9.4a1.5 1.5 0 0 1-3 0v-7.8h-.4v23.9a1.9 1.9 0 0 1-3.8 0V32h-1v12.7a1.9 1.9 0 0 1-3.8 0V20.8h-.4v7.8a1.5 1.5 0 0 1-3 0v-9.4a3.6 3.6 0 0 1 3.6-3.6z" />
    </svg>
  );
}

/** Uma mulher com capelo: uma estudante (com a saia, como a mulher, para se distinguir do estudante). */
export function EstudanteMulher({ className }: Props) {
  return (
    <svg className={className} viewBox="0 0 24 48" aria-hidden="true" focusable="false">
      <path d="M12 0.8 23 5.2 12 9.6 1 5.2z" />
      <path d="M19.6 6.6v5.6" stroke="currentColor" strokeWidth="1.2" fill="none" strokeLinecap="round" />
      <path d="M6.6 7.4h10.8v1.4a5.4 5.4 0 0 1-10.8 0z" />
      <path transform="translate(0 3.4) scale(1 0.92)" d={CORPO_MULHER} />
    </svg>
  );
}

/** Uma nota de banco (sem valor escrito: o valor vai na legenda). */
export function Nota({ className }: Props) {
  return (
    <svg className={className} viewBox="0 0 48 26" aria-hidden="true" focusable="false">
      <path fillRule="evenodd" d="M3 1h42a2 2 0 0 1 2 2v20a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V3a2 2 0 0 1 2-2zm21 5.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM5 5v3.2A3.2 3.2 0 0 0 8.2 5zm38 0h-3.2A3.2 3.2 0 0 0 43 8.2zM5 21v-3.2A3.2 3.2 0 0 1 8.2 21zm38 0h-3.2a3.2 3.2 0 0 1 3.2-3.2z" />
    </svg>
  );
}

/** Uma moeda. */
export function Moeda({ className }: Props) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path fillRule="evenodd" d="M12 1a11 11 0 1 1 0 22 11 11 0 0 1 0-22zm0 3.2a7.8 7.8 0 1 0 0 15.6 7.8 7.8 0 0 0 0-15.6z" />
      <path d="M13.9 8.6a3.6 3.6 0 0 0-5 1.9h3.6v1.2H8.7v.6h3.8v1.2H8.9a3.6 3.6 0 0 0 5 1.9l.5 1.1a4.8 4.8 0 0 1-6.8-3H6.6v-1.2h.9v-.6h-.9v-1.2h1a4.8 4.8 0 0 1 6.8-3z" />
    </svg>
  );
}

/**
 * Um pictograma cheio só em parte (0 a 1, da esquerda para a direita): por baixo, o desenho inteiro
 * em tom claro; por cima, o mesmo desenho recortado à largura da parte.
 */
export function Parcial({ parte, children, className = "" }: { parte: number; children: React.ReactNode; className?: string }) {
  const p = Math.max(0, Math.min(1, parte));
  return (
    <span className={`pic ${className}`} data-parte={p >= 1 ? "cheio" : p <= 0 ? "vazio" : "parte"} style={{ "--parte": p } as React.CSSProperties}>
      <span className="pic-fundo">{children}</span>
      {p > 0 && <span className="pic-cheio">{children}</span>}
    </span>
  );
}

/** Uma pessoa, sem sexo (para contas de "em cada 100 pessoas"). */
export function Pessoa({ className }: Props) {
  return (
    <svg className={className} viewBox="0 0 20 32" aria-hidden="true" focusable="false">
      <circle cx="10" cy="6" r="5" />
      <path d="M2 30v-9.5a8 8 0 0 1 16 0V30z" />
    </svg>
  );
}
