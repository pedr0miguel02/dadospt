/** Um bebé a gatinhar, visto de lado e com a cara virada para nós. As partes que mexem têm classe própria (nomes.css). */
export function Bebe({ classe = "" }: { classe?: string }) {
  const pele = "#ffd2ae", sombra = "#f4b98d", escuro = "#0b2257";
  return (
    <svg className={`nom-bebe ${classe}`} viewBox="0 0 200 150" aria-hidden="true">
      {/* do lado de lá */}
      <g className="nom-perna" data-la><path d="M58 92c-4 18-6 28-20 34" fill="none" stroke={sombra} strokeWidth="21" strokeLinecap="round" /><ellipse cx="29" cy="131" rx="13" ry="8.5" fill={sombra} /></g>
      <g className="nom-braco" data-la><path d="M112 88c3 16 4 28 2 40" fill="none" stroke={sombra} strokeWidth="17" strokeLinecap="round" /><ellipse cx="117" cy="133" rx="11.5" ry="7.5" fill={sombra} /></g>
      {/* o corpo */}
      <path d="M36 82c0-25 20-37 44-35 24 1 44 9 50 26 5 16-8 31-30 32-24 2-64 7-64-23z" fill={pele} />
      <path d="M31 84c-1-25 15-39 36-39 6 13 8 38 2 61-20 5-37-1-38-22z" fill="#fff" />
      <path d="M67 45c6 13 8 38 2 61" fill="none" stroke="#bcd3fb" strokeWidth="4" strokeLinecap="round" />
      <circle cx="60" cy="62" r="5" fill="#ffc72e" />
      <g className="nom-perna"><path d="M56 94c-1 16 0 24-10 32" fill="none" stroke={pele} strokeWidth="23" strokeLinecap="round" /><ellipse cx="38" cy="132" rx="15" ry="9.5" fill={pele} /></g>
      <g className="nom-braco"><path d="M118 90c5 14 9 26 8 38" fill="none" stroke={pele} strokeWidth="18" strokeLinecap="round" /><ellipse cx="130" cy="133" rx="13" ry="8.5" fill={pele} /></g>
      {/* a cabeça */}
      <g className="nom-cabeca">
        <circle cx="104" cy="54" r="10" fill={sombra} /><circle cx="184" cy="54" r="9" fill={sombra} />
        <circle cx="144" cy="50" r="41" fill={pele} />
        <path d="M139 11c-3-10 7-15 12-8 4 6-3 11-7 7" fill="none" stroke="#8a4b20" strokeWidth="5" strokeLinecap="round" />
        <g className="nom-olhos" fill={escuro}><ellipse cx="130" cy="50" rx="4.6" ry="6" /><ellipse cx="161" cy="50" rx="4.6" ry="6" /></g>
        <circle cx="131.6" cy="47.6" r="1.7" fill="#fff" /><circle cx="162.6" cy="47.6" r="1.7" fill="#fff" />
        <circle cx="119" cy="63" r="7.5" fill="#ff9d80" opacity="0.7" /><circle cx="172" cy="63" r="7.5" fill="#ff9d80" opacity="0.7" />
        <path d="M135 65c5 11 17 11 22 0z" fill="#c43f22" stroke="#c43f22" strokeWidth="2.6" strokeLinejoin="round" /><path d="M142.5 65.5h7v4h-7z" fill="#fff" />
      </g>
    </svg>
  );
}
