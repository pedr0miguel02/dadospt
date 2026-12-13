"use client";

/**
 * A bandeira de um país (código ISO de duas letras do Banco Mundial), das imagens em public/bandeiras
 * (convertidas do pacote flag-icons, licença MIT). O mundo ("1W") tem um pequeno globo. A bandeira é
 * decorativa: o nome do país está sempre ao lado.
 */
export function Bandeira({ pais, largura = 20, redonda = false, classe = "" }: { pais: string; largura?: number; redonda?: boolean; classe?: string }) {
  const altura = redonda ? largura : Math.round(largura * 0.75);
  if (pais === "1W") {
    return (
      <svg className={`bandeira bandeira-mundo ${classe}`} width={largura} height={altura} viewBox="0 0 24 18" aria-hidden="true">
        <rect width="24" height="18" rx="2" className="bandeira-mundo-fundo" />
        <g fill="none" stroke="currentColor" strokeWidth="1.2">
          <circle cx="12" cy="9" r="6.2" />
          <path d="M12 2.8c-1.9 1.7-2.8 3.7-2.8 6.2s.9 4.5 2.8 6.2M12 2.8c1.9 1.7 2.8 3.7 2.8 6.2s-.9 4.5-2.8 6.2M5.9 9h12.2" />
        </g>
      </svg>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      className={`bandeira${redonda ? " bandeira-redonda" : ""} ${classe}`}
      src={`/bandeiras/mundo/${pais.toLowerCase()}.webp`}
      alt=""
      width={largura}
      height={altura}
      loading="lazy"
      decoding="async"
      onError={(e) => { e.currentTarget.style.visibility = "hidden"; }}
    />
  );
}
