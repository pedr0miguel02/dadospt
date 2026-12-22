/**
 * Pictogramas dos temas, desenhados para este site (traço de 1,6 px numa grelha
 * de 24). Servem para reconhecer o tema de relance; o nome vai sempre ao lado.
 */
const ESTRELAS = Array.from({ length: 12 }, (_, k) => {
  const a = (k * Math.PI) / 6;
  return [12 + 7.5 * Math.sin(a), 12 - 7.5 * Math.cos(a)].map((v) => Math.round(v * 100) / 100);
});

// Lugares do hemiciclo: filas de 5, 7 e 9 lugares em meio círculo
const HEMICICLO: number[][] = [[4.2, 5], [6.6, 7], [9, 9]].flatMap(([r, n]) =>
  Array.from({ length: n }, (_, k) => {
    const a = Math.PI - (Math.PI * k) / (n - 1);
    return [12 + r * Math.cos(a), 17 - r * Math.sin(a)].map((v) => Math.round(v * 100) / 100);
  }),
);

/** Uma estrela de cinco pontas centrada em (x, y). */
function estrela(x: number, y: number, r: number): string {
  const pts = Array.from({ length: 10 }, (_, k) => {
    const a = -Math.PI / 2 + (k * Math.PI) / 5;
    const rr = k % 2 ? r * 0.45 : r;
    return `${(x + rr * Math.cos(a)).toFixed(2)},${(y + rr * Math.sin(a)).toFixed(2)}`;
  });
  return `M${pts.join("L")}Z`;
}

// As ilhas do símbolo do site (components/Marca.tsx), aumentadas para a grelha de 24
const ILHAS_ICONE: number[][] = [
  [4.6, 19.8, 0.95], [8.9, 21.5, 1.5], [13.3, 23.1, 1.2], [12.4, 31.8, 1.4], [14.7, 30.7, 0.75],
].map(([x, y, r]) => [3.2 + (x - 3.65) * 1.32, 2.4 + (y - 18.85) * 1.32, r * 1.45].map((v) => Math.round(v * 100) / 100));

const DESENHOS: Record<string, React.ReactNode> = {
  economia: (
    <>
      <path d="M3.5 20h17" />
      <path d="M6 20v-5M10.5 20v-8M15 20v-6M19.5 20V6" />
      <path d="M5 11.5 10 7l4 3 5.5-5.5" />
    </>
  ),
  "emprego-e-rendimentos": (
    <>
      <rect x="3" y="7.5" width="18" height="12.5" rx="2" />
      <path d="M9 7.5V5.5a1.5 1.5 0 0 1 1.5-1.5h3A1.5 1.5 0 0 1 15 5.5v2" />
      <path d="M3 13h18M11 13v2h2v-2" />
    </>
  ),
  // Contentor com as setas de saída e de entrada
  // Navio de carga com contentores
  "comercio-externo": (
    <>
      <path d="M2.5 14.5h19l-2.3 4.2a1.5 1.5 0 0 1-1.3.8H6.1a1.5 1.5 0 0 1-1.3-.8z" />
      <rect x="5.5" y="10" width="5.5" height="4.5" rx=".5" />
      <rect x="11" y="10" width="5.5" height="4.5" rx=".5" />
      <rect x="8.25" y="5.5" width="5.5" height="4.5" rx=".5" />
      <path d="M18.5 14.5V8.5" />
    </>
  ),
  // Mala de viagem
  turismo: (
    <>
      <rect x="4.5" y="7.5" width="15" height="12" rx="2" />
      <path d="M9.5 7.5V5.5a1.5 1.5 0 0 1 1.5-1.5h2a1.5 1.5 0 0 1 1.5 1.5v2" />
      <path d="M8.5 7.5v12M15.5 7.5v12" />
      <path d="M7 21.5h1.5M15.5 21.5H17" />
    </>
  ),
  // Mão aberta por baixo de uma pessoa
  "protecao-social": (
    <>
      <circle cx="12" cy="6.5" r="2.5" />
      <path d="M8.5 14c0-2 1.6-3.5 3.5-3.5s3.5 1.5 3.5 3.5" />
      <path d="M3.5 15.5 7 17.5c1 .6 2 .9 3.2.9h6.3c.9 0 1.5-.6 1.5-1.4s-.6-1.4-1.5-1.4H12" />
      <path d="M18 17l2.5-1.5" />
    </>
  ),
  "financas-publicas": (
    <>
      <path d="M3 9.5 12 4l9 5.5z" />
      <path d="M5.5 10v8M10 10v8M14 10v8M18.5 10v8" />
      <path d="M3 20.5h18" />
    </>
  ),
  habitacao: (
    <>
      <path d="M4 10.5 12 4l8 6.5V20H4z" />
      <path d="M10 20v-5.5h4V20" />
    </>
  ),
  populacao: (
    <>
      <circle cx="9" cy="8" r="3" />
      <path d="M3.5 20a5.5 5.5 0 0 1 11 0" />
      <circle cx="16.5" cy="9" r="2.4" />
      <path d="M15.5 14.4A4.6 4.6 0 0 1 20.8 19" />
    </>
  ),
  /* Uma mulher (vestido) e um homem, em traço */
  sexos: (
    <>
      <circle cx="7" cy="5" r="2" />
      <path d="M5.6 9h2.8l2 6.5H3.6zM6 15.5V20M8 15.5V20" />
      <circle cx="17" cy="5" r="2" />
      <path d="M14.8 9.2h4.4v5.8M14.8 9.2V15M16.2 12v8M17.8 12v8" />
    </>
  ),
  saude: (
    <>
      <path d="M12 20s-7.5-4.6-7.5-10.2A4.2 4.2 0 0 1 12 7.2a4.2 4.2 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20z" />
      <path d="M7 12h2.5l1.2-2 2 4 1.3-2H17" />
    </>
  ),
  educacao: (
    <>
      <path d="M2.5 9 12 4.5 21.5 9 12 13.5z" />
      <path d="M6.5 11v4.6c0 1.6 2.5 3 5.5 3s5.5-1.4 5.5-3V11" />
      <path d="M21.5 9v5" />
    </>
  ),
  empresas: (
    <>
      <path d="M3 20.5V11l5 3v-3l5 3v-3l5 3V4.5h3v16z" />
      <path d="M7 17.5h2M12 17.5h2" />
    </>
  ),
  "banca-e-credito": (
    <>
      <rect x="2.5" y="5.5" width="19" height="13" rx="2" />
      <path d="M2.5 10h19M6.5 14.5h4" />
    </>
  ),
  "mercados-financeiros": (
    <>
      <path d="M6 3.5v3M6 15.5v4M12 6v2.5M12 17.5v2.5M18 2.5v2M18 12.5v3" />
      <rect x="4" y="6.5" width="4" height="9" rx="1" />
      <rect x="10" y="8.5" width="4" height="9" rx="1" />
      <rect x="16" y="4.5" width="4" height="8" rx="1" />
    </>
  ),
  "energia-e-ambiente": (
    <>
      <path d="M5 19.5C5 11 10.5 5 20 4.5c-.4 9.4-6.4 15-15 15z" />
      <path d="M5 19.5 13.5 11" />
    </>
  ),
  transportes: (
    <>
      <rect x="5" y="6.5" width="14" height="11.5" rx="2.2" />
      <path d="M5 11.5h14M9.5 6.5V11.5M14.5 6.5V11.5" />
      <path d="M12 6.5V3.5M8.5 3.5h7" />
      <circle cx="8.5" cy="20" r="1" />
      <circle cx="15.5" cy="20" r="1" />
    </>
  ),
  "ciencia-e-digital": (
    <>
      <rect x="7" y="7" width="10" height="10" rx="1.6" />
      <path d="M10 3.5V7M14 3.5V7M10 17v3.5M14 17v3.5M3.5 10H7M3.5 14H7M17 10h3.5M17 14h3.5" />
      <circle cx="12" cy="12" r="1.6" />
    </>
  ),
  "cultura-e-desporto": (
    <>
      <path d="M4 6.5h16v3.2a2.3 2.3 0 0 0 0 4.6v3.2H4v-3.2a2.3 2.3 0 0 0 0-4.6z" />
      <path d="M14.5 6.5v2M14.5 11v2M14.5 15.5v2" />
      <path d="M9.2 9.6l.8 1.7 1.8.2-1.3 1.3.3 1.8-1.6-.9-1.6.9.3-1.8-1.3-1.3 1.8-.2z" />
    </>
  ),
  "agricultura-e-pescas": (
    <>
      <path d="M6 20.5V6.5M6 10 3.6 8M6 10l2.4-2M6 14 3.6 12M6 14l2.4-2M6 6.5 4.6 4M6 6.5 7.4 4" />
      <path d="M12 15c2.6-3.4 7-3.4 9.5 0-2.5 3.4-6.9 3.4-9.5 0z" />
      <path d="M12 15l-2-2.2v4.4z" />
      <path d="M18.8 14.2h.01" />
    </>
  ),
  "justica-e-seguranca": (
    <>
      <path d="M12 4v16M8 20.5h8M5 7h14" />
      <path d="M5 7 2.5 13a2.6 2.6 0 0 0 5 0z" />
      <path d="M19 7l-2.5 6a2.6 2.6 0 0 0 5 0z" />
    </>
  ),
  fontes: (
    <>
      <path d="M7 3.5h7l4 4V20a.5.5 0 0 1-.5.5h-11A.5.5 0 0 1 6 20V4a.5.5 0 0 1 .5-.5z" />
      <path d="M14 3.5v4h4" />
      <path d="M9 13.8l2.2 2.2 4.3-4.6" />
    </>
  ),
  comparar: (
    <>
      <path d="M3.5 4v16.5H21" />
      <path d="M6.5 10.5l3.5-3 3 2 5.5-4.5" />
      <path d="M6.5 17.5l3.5-2 3 1.5 5.5-3.5" />
    </>
  ),
  calendario: (
    <>
      <rect x="3.5" y="5" width="17" height="15.5" rx="1.5" />
      <path d="M3.5 9.5h17M8 3v4M16 3v4" />
      <path d="M7.5 13.5h2M11 13.5h2M14.5 13.5h2M7.5 17h2M11 17h2" />
    </>
  ),
  europa: (
    <>
      {ESTRELAS.map(([x, y], k) => (
        <circle key={k} cx={x} cy={y} r="1.15" className="icone-ponto" />
      ))}
    </>
  ),
  // Portugal no mundo: o globo com a marca de Portugal (sem estrelas, que são da União Europeia)
  mundo: (
    <>
      <circle cx="13.5" cy="14.5" r="6.8" />
      <path d="M13.5 7.7c-1.8 1.8-2.7 4.1-2.7 6.8s.9 5 2.7 6.8M13.5 7.7c1.8 1.8 2.7 4.1 2.7 6.8s-.9 5-2.7 6.8M6.7 14.5h13.6" />
      <path d="M7 11.2c-2.3-2.4-3.4-4.2-3.4-5.6a3.4 3.4 0 0 1 6.8 0c0 1.4-1.1 3.2-3.4 5.6z" />
      <circle cx="7" cy="5.6" r="1.15" className="icone-ponto" />
    </>
  ),
  // Eleições: a urna; e um desenho para cada tipo de eleição
  eleicoes: (
    <>
      <path d="M4 11.5h16v8a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z" />
      <path d="M8.5 15h7" />
      <path d="M8 11.5V5.5l5-2 3 7.5" />
    </>
  ),
  // Os lugares de um parlamento em meio círculo (três filas)
  legislativas: (
    <>
      {HEMICICLO.map(([x, y], k) => (
        <circle key={k} cx={x} cy={y} r="1.2" className="icone-ponto" />
      ))}
    </>
  ),
  // Infográficos: um quarto de círculo e três barras
  infograficos: (
    <>
      <path d="M10.5 3.5a7 7 0 1 0 7 7h-7z" />
      <path d="M13.5 3.6a7 7 0 0 1 3.9 3.9h-3.9z" />
      <path d="M14.5 20.5v-4M18 20.5v-7M21 20.5v-5" />
    </>
  ),
  // Parlamento: a fachada de São Bento (o frontão e as colunas)
  parlamento: (
    <>
      <path d="M3.5 9 12 4.5 20.5 9z" />
      <path d="M6 11.5v6M10 11.5v6M14 11.5v6M18 11.5v6" />
      <path d="M3.5 20h17M4.5 9.2v1.5h15V9.2" />
    </>
  ),
  // Uma pessoa à mesa
  presidenciais: (
    <>
      <circle cx="12" cy="6.3" r="2.9" />
      <path d="M8.3 14.2v-1.7a2.3 2.3 0 0 1 2.3-2.3h2.8a2.3 2.3 0 0 1 2.3 2.3v1.7" />
      <path d="M3.5 14.2h17" />
      <path d="M5 14.2v4.8a1.6 1.6 0 0 0 1.6 1.6h10.8a1.6 1.6 0 0 0 1.6-1.6v-4.8" />
    </>
  ),
  // As doze estrelas da bandeira europeia
  europeias: (
    <>
      {ESTRELAS.map(([x, y], k) => (
        <path key={k} d={estrela(x, y, 1.45)} className="icone-ponto" />
      ))}
    </>
  ),
  // Os Açores e a Madeira, como no símbolo do Lusómetro
  regionais: (
    <>
      {ILHAS_ICONE.map(([x, y, r], k) => (
        <circle key={k} cx={x} cy={y} r={r} className="icone-ponto" />
      ))}
    </>
  ),
  autarquicas: (
    <>
      <path d="M3 20.5h18" />
      <path d="M5 20.5v-8.5h14v8.5" />
      <path d="M4 12h16L12 7z" />
      <path d="M12 7V3.5h3.2l-.9 1 .9 1H12" />
      <path d="M8.5 15v5.5M12 15v5.5M15.5 15v5.5" />
    </>
  ),
  // Simuladores: os cursores de um painel de controlo
  simuladores: (
    <>
      <path d="M4 7h9.5M18.5 7H20M4 17h3.5M12.5 17H20" />
      <circle cx="16" cy="7" r="2.3" />
      <circle cx="10" cy="17" r="2.3" />
      <path d="M4 12h5M13.5 12H20" />
      <circle cx="11.2" cy="12" r="0.4" />
    </>
  ),
  // Onde fico eu: as barras do rendimento, a subir, com o marcador por cima de uma delas
  decis: (
    <>
      <path d="M4 20v-2.5M8 20v-4.5M12 20v-6.5M16 20v-8.5M20 20v-11" />
      <path d="M12 10.2s-2.7-2.6-2.7-4.4a2.7 2.7 0 0 1 5.4 0c0 1.8-2.7 4.4-2.7 4.4z" />
    </>
  ),
  // Poder de compra: a etiqueta do preço, com a seta que sobe
  inflacao: (
    <>
      <path d="M3.5 11.6V4.9c0-.8.6-1.4 1.4-1.4h6.7l8.6 8.6c.5.5.5 1.4 0 2l-6.8 6.8c-.5.5-1.4.5-2 0z" />
      <circle cx="7.8" cy="7.8" r="1.3" />
      <path d="M10.6 15.4 15 11M11.9 11H15v3.1" />
    </>
  ),
  // IMI: a casa e a percentagem
  imi: (
    <>
      <path d="M4 10.5 12 4l8 6.5V20H4z" />
      <circle cx="9.6" cy="12.6" r="1.15" />
      <circle cx="14.4" cy="17" r="1.15" />
      <path d="M14.6 12.2 9.4 17.4" />
    </>
  ),
  // Crédito à habitação: a casa e a chave
  credito: (
    <>
      <path d="M3.5 11 11 4.5l7.5 6.5" />
      <path d="M5.5 9.5V19h6" />
      <circle cx="16.5" cy="15.5" r="2.6" />
      <path d="M18.4 17.4 21 20M19.6 18.6l1.1-1.1" />
    </>
  ),
  // Salário líquido: o recibo, com a linha do total
  salario: (
    <>
      <path d="M6 3.5h12v17l-2-1.4-2 1.4-2-1.4-2 1.4-2-1.4-2 1.4z" />
      <path d="M9 8h6M9 11.5h6M9 15.5h3.5" />
      <path d="M14.5 15.5H15" />
    </>
  ),
  // IUC: o carro visto de lado
  irs: (
    <>
      <path d="M6.5 3.5h8l3.5 3.5v13.5h-11.5z" />
      <path d="M14.5 3.5v3.5h3.5" />
      <path d="M9 11h6M9 14h6M9 17h3.5" />
    </>
  ),
  // Investimento: a curva dos juros compostos a subir sobre colunas
  investimento: (
    <>
      <path d="M3.5 20.5h17" />
      <path d="M6 20.5v-3.5M10 20.5v-5M14 20.5v-7.5M18 20.5v-11" />
      <path d="M4 13c4.5-.6 9.5-3.4 14.5-9" />
      <path d="M14.8 4h3.8v3.8" />
    </>
  ),
  // Recibos verdes: o recibo com o picotado em baixo
  "recibos-verdes": (
    <>
      <path d="M5.5 3.5h13v17l-2.2-1.6-2.1 1.6-2.2-1.6-2.2 1.6-2.1-1.6-2.2 1.6z" />
      <path d="M8.5 7.5h7M8.5 10.7h4" />
      <path d="M8.6 14.4l1.8 1.7 4.6-4.4" />
    </>
  ),
  // Subsídio de desemprego: a pasta e a boia
  "sim-desemprego": (
    <>
      <rect x="3.5" y="7.5" width="13" height="10" rx="1.6" />
      <path d="M7.4 7.5V5.6c0-.6.5-1.1 1.1-1.1h3c.6 0 1.1.5 1.1 1.1v1.9M3.5 11.6h8.4" />
      <circle cx="17" cy="16.4" r="4.1" /><circle cx="17" cy="16.4" r="1.5" />
    </>
  ),
  // Fim do contrato: o contrato assinado e a porta de saída
  "fim-do-contrato": (
    <>
      <path d="M12.5 20.5H5.6c-.6 0-1.1-.5-1.1-1.1V4.6c0-.6.5-1.1 1.1-1.1h6.6l4.3 4.3v3.4" />
      <path d="M12 3.6v4.3h4.4M7.5 11.5h5M7.5 14.6h3.6" />
      <path d="M13.8 17.4h6.7M18 14.8l2.6 2.6L18 20" />
    </>
  ),
  // Reforma: o sol a pôr-se e a cadeira de praia dos anos
  "sim-reforma": (
    <>
      <circle cx="12" cy="12" r="8.5" /><path d="M12 7v5.2l3.4 2" />
      <path d="M19.6 4.4l1.2-1.2M4.4 4.4L3.2 3.2" />
      <path d="M6.6 19.2l-1.2 1.6M17.4 19.2l1.2 1.6" />
    </>
  ),
  // Certificados de Aforro: o certificado com o selo
  "sim-compra-renda": (
    <>
      <path d="M3.5 11.2 9 6.4l5.5 4.8M5 10v7.5h8V10M8 17.5v-4h2v4" />
      <circle cx="18.2" cy="8" r="2.4" /><path d="M18.2 10.4v7.1M18.2 14.2h2M18.2 16.6h1.5" />
    </>
  ),
  "sim-aforro": (
    <>
      <rect x="3.5" y="4.5" width="17" height="11.5" rx="1.4" />
      <path d="M6.8 8.2h6M6.8 11.2h3.6" />
      <circle cx="16" cy="12.4" r="2.6" /><path d="M14.6 14.7v5.6l1.5-1.1 1.5 1.1v-5.6" />
    </>
  ),
  // Dias para o Estado: o calendário com parte dos dias riscados e uma moeda
  "dia-fiscal": (
    <>
      <rect x="3.5" y="5" width="13.5" height="13" rx="1.5" />
      <path d="M3.5 9h13.5M7.2 3v3.5M13.3 3v3.5" />
      <path d="M6.5 12l2 2M9.5 12l2 2M6.5 15l2 2" />
      <circle cx="17.5" cy="17" r="3.5" />
      <path d="M17.5 15.4v3.2" />
    </>
  ),
  iuc: (
    <>
      <path d="M3.5 15.5v-2.6c0-.7.4-1.3 1-1.6l2.3-1.1 2.2-3c.4-.5 1-.8 1.6-.8h3.9c.6 0 1.2.3 1.6.8l2.4 3 1.9.6c.8.3 1.3 1 1.3 1.8v2.9" />
      <path d="M3.5 15.5h1.6M9.2 15.5h5.6M18.9 15.5h1.6" />
      <circle cx="7.2" cy="15.8" r="2" />
      <circle cx="16.8" cy="15.8" r="2" />
      <path d="M8.2 10.2h7.6" />
    </>
  ),
  // Crédito automóvel: o carro e a moeda do euro
  "credito-auto": (
    <>
      <path d="M2.5 16v-2.4c0-.6.4-1.2.9-1.4l2-1 1.9-2.6c.4-.5.9-.7 1.4-.7h3.4c.5 0 1 .2 1.4.7l1.2 1.5" />
      <path d="M2.5 16h1.2M8.2 16h3.3" />
      <circle cx="6" cy="16.3" r="1.8" />
      <circle cx="17.5" cy="15" r="4" />
      <path d="M19.1 13.4a2.2 2.2 0 1 0 0 3.2M14.9 14.4h3M14.9 15.7h3" />
    </>
  ),
  // Quanto custa ter carro: o mostrador do combustível
  "custo-carro": (
    <>
      <path d="M4.2 17.5a8.5 8.5 0 1 1 15.6 0" />
      <path d="M12 15.5 16.2 9.6" />
      <circle cx="12" cy="15.5" r="1.3" />
      <path d="M6.2 13.6l1.2.5M8 9.4l.9.9M12 7.6v1.3M17.8 13.6l-1.2.5" />
      <path d="M5.5 20.5h13" />
    </>
  ),
  // IMT: a casa com o selo do imposto
  imt: (
    <>
      <path d="M3.5 11 11 4.5l7.5 6.5" />
      <path d="M5.5 9.5V19h7" />
      <circle cx="17" cy="16" r="3.6" />
      <path d="M15.6 16h2.8M17 14.6v2.8" />
    </>
  ),
  // Escudos e euros: o cifrão e o símbolo do euro
  escudos: (
    <>
      <path d="M9.4 8.6c-.5-.8-1.4-1.2-2.5-1.2-1.4 0-2.5.8-2.5 2s1 1.7 2.5 2.1 2.7.9 2.7 2.2-1.1 2.1-2.7 2.1c-1.1 0-2.1-.5-2.7-1.3" />
      <path d="M6.2 5.4v13.2M7.8 5.4v13.2" />
      <path d="M20.2 8.4a4.6 4.6 0 1 0 0 7.2" />
      <path d="M12.6 10.9h5.2M12.6 13.1h5.2" />
    </>
  ),
  // Meteorologia: o sol atrás de uma nuvem
  meteorologia: (
    <>
      <path d="M9.5 6.2V4.4M5.2 8l-1.3-1.3M13.8 8l1.3-1.3M4 12.2H2.4" />
      <path d="M6.1 13.4a3.6 3.6 0 0 1 6.6-3.2" />
      <path d="M8.2 19.6h9.6a3.4 3.4 0 0 0 .4-6.8 4.6 4.6 0 0 0-8.7-.8 3.8 3.8 0 0 0-1.3 7.6z" />
    </>
  ),
  // Qualidade do ar: o vento, com partículas no ar
  ar: (
    <>
      <path d="M3.4 9.4h9.8a2.7 2.7 0 1 0-2.6-3.4" />
      <path d="M3.4 13.2h14.6a2.8 2.8 0 1 1-2.7 3.6" />
      <path d="M3.4 17h6.4" />
      <circle cx="18.7" cy="7.4" r="1" className="icone-ponto" />
      <circle cx="16.4" cy="9.8" r="0.75" className="icone-ponto" />
      <circle cx="12.6" cy="19.6" r="0.85" className="icone-ponto" />
    </>
  ),
  // Alojamento local: uma casa com uma chave
  alojamento: (
    <>
      <path d="M3.5 11.4 12 4.6l8.5 6.8" />
      <path d="M5.8 9.8V20h12.4V9.8" />
      <circle cx="10.4" cy="14.6" r="1.9" />
      <path d="M12.3 14.6h3.6M14.6 14.6v1.8" />
    </>
  ),
  // Desde o 25 de Abril: um cravo
  cravo: (
    <>
      <path d="M12 12.2c-1.6 0-3.2-.9-3.9-2.4-.5-1.1-.3-2.2.3-3 .3.9 1 1.5 1.7 1.7-.1-1.3.4-2.7 1.9-3.7.1 1.3.6 2.3 1.4 2.9.4-.9 1.2-1.5 2.1-1.7-.2 1.1.1 2.1.6 2.8.4-.3.9-.5 1.4-.5-.2 1.9-1.6 3.9-5.5 3.9z" />
      <path d="M12 12.2v8.4" />
      <path d="M12 16.4c1.2-1.5 2.7-2 4.2-1.8-.6 1.4-2.2 2.2-4.2 1.8zM12 18.2c-1-1.2-2.4-1.6-3.7-1.3.6 1.2 2 1.8 3.7 1.3z" />
    </>
  ),
  // Máquina do tempo: uma ampulheta
  maquina: (
    <>
      <path d="M7 3.6h10M7 20.4h10" />
      <path d="M8.2 3.6c0 4 3.8 5.2 3.8 8.4S8.2 16.4 8.2 20.4M15.8 3.6c0 4-3.8 5.2-3.8 8.4s3.8 4.4 3.8 8.4" />
      <path d="M10 17.6c.9-.9 1.5-1.3 2-1.3s1.1.4 2 1.3" />
    </>
  ),
  // Histórias com dados: um livro aberto com uma linha de gráfico
  historias: (
    <>
      <path d="M12 6.4c-2-1.5-4.9-2-8.4-1.8v13.2c3.5-.2 6.4.3 8.4 1.8 2-1.5 4.9-2 8.4-1.8V4.6c-3.5-.2-6.4.3-8.4 1.8z" />
      <path d="M12 6.4v13.2" />
      <path d="M5.6 14.6l1.9-2.4 1.6 1.2 1.4-2.6" />
      <path d="M14 15.2l1.6-1.4 1.5.8 1.5-3.4" />
    </>
  ),
  // Acha que sabe?: um balão de pensamento com um ponto de interrogação
  acha: (
    <>
      <path d="M12 3.6c4.6 0 8.2 3 8.2 6.8s-3.6 6.8-8.2 6.8c-.9 0-1.8-.1-2.6-.3L5 19.6l1.2-4C4.7 14.4 3.8 12.5 3.8 10.4 3.8 6.6 7.4 3.6 12 3.6z" />
      <path d="M10.2 8.6a1.9 1.9 0 1 1 2.6 1.8c-.5.2-.8.6-.8 1.1v.6" />
      <circle cx="12" cy="13.9" r="0.9" className="icone-ponto" />
    </>
  ),
  // Quanto sobe a minha renda: uma casa com uma seta a subir
  renda: (
    <>
      <path d="M3.5 11.2 12 4.4l8.5 6.8" />
      <path d="M5.8 9.6v10h12.4v-10" />
      <path d="M9.4 16.6l2.6-2.8 2.6 2.8M12 13.8v5.8" />
    </>
  ),
  // A minha inflação: um cesto de compras com uma seta a subir
  cabaz: (
    <>
      <path d="M3.4 10.4h17.2l-1.8 9a1.6 1.6 0 0 1-1.6 1.3H6.8a1.6 1.6 0 0 1-1.6-1.3z" />
      <path d="M7.6 10.4 10 5.6M16.4 10.4 14 5.6" />
      <path d="M9 17.2l2.4-2.4 1.8 1.6 2.6-2.8M14.2 13.6h1.6v1.6" />
    </>
  ),
  // Albufeiras: a barragem em corte, com a água a montante
  albufeira: (
    <>
      <path d="M2.8 20.2h18.4" />
      <path d="M14.2 4.6h2.6l3.4 15.6h-6z" />
      <path d="M3 9.6c1.2 0 1.6-.8 2.7-.8s1.6.8 2.7.8 1.6-.8 2.7-.8 1.6.8 2.7.8" />
      <path d="M3 13.4c1.2 0 1.6-.8 2.7-.8s1.6.8 2.7.8 1.6-.8 2.7-.8 1.6.8 2.7.8" />
      <path d="M3 17.1c1.2 0 1.6-.8 2.7-.8s1.6.8 2.7.8 1.6-.8 2.7-.8 1.6.8 2.7.8" />
    </>
  ),
  // Chuva: nuvem com gotas
  chuva: (
    <>
      <path d="M7 14.6h10.3a3.6 3.6 0 0 0 .4-7.2 5 5 0 0 0-9.4-.9A4.1 4.1 0 0 0 7 14.6z" />
      <path d="M8.5 17.5l-1 2.5M12.5 17.5l-1 2.5M16.5 17.5l-1 2.5" />
    </>
  ),
  // Perigo de incêndio: uma chama
  incendio: (
    <>
      <path d="M12 21c-3.6 0-6-2.4-6-5.6 0-3.4 2.6-5 3.4-8.4 1.9 1.2 2.6 3 2.6 4.6.9-.6 1.6-1.7 1.8-3 2 1.6 4.2 3.9 4.2 6.8 0 3.2-2.4 5.6-6 5.6z" />
      <path d="M12 21c-1.4 0-2.4-1-2.4-2.3 0-1.4 1.2-2.2 2.4-3.6 1.2 1.4 2.4 2.2 2.4 3.6 0 1.3-1 2.3-2.4 2.3z" />
    </>
  ),
  // Avisos: o triângulo de aviso
  aviso: (
    <>
      <path d="M10.6 4.3a1.6 1.6 0 0 1 2.8 0l7.6 13.6a1.6 1.6 0 0 1-1.4 2.4H4.4A1.6 1.6 0 0 1 3 17.9z" />
      <path d="M12 9.5v4.4" />
      <circle cx="12" cy="17" r="0.9" className="icone-ponto" />
    </>
  ),
  // Hoje: o Sol a nascer sobre o horizonte
  hoje: (
    <>
      <path d="M3 17.5h18M7 21h10" />
      <path d="M7.5 17.5a4.5 4.5 0 0 1 9 0" />
      <path d="M12 6.5v3M5.4 10l1.9 1.5M18.6 10l-1.9 1.5M3.5 14.5h1.6M18.9 14.5h1.6" />
    </>
  ),
  // O ano em números: a folha do calendário com barras
  ano: (
    <>
      <rect x="3.5" y="5" width="17" height="15.5" rx="1.5" />
      <path d="M3.5 9.5h17M8 3v4M16 3v4" />
      <path d="M8 17.5v-3M12 17.5v-5M16 17.5v-2" />
    </>
  ),
  // Encontrar concelhos: o funil dos filtros
  encontrar: (
    <>
      <path d="M4 5h16l-6.2 7.6v5.6L10.2 20v-7.4z" />
    </>
  ),
  // Previsão: o sol
  sol: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4" />
    </>
  ),
  // Mar: duas ondas
  mar: (
    <>
      <path d="M2.5 10c1.6 0 1.6-1.6 3.2-1.6S7.3 10 8.9 10s1.6-1.6 3.1-1.6 1.6 1.6 3.2 1.6 1.6-1.6 3.2-1.6 1.6 1.6 3.1 1.6" />
      <path d="M2.5 15.5c1.6 0 1.6-1.6 3.2-1.6s1.6 1.6 3.2 1.6 1.6-1.6 3.1-1.6 1.6 1.6 3.2 1.6 1.6-1.6 3.2-1.6 1.6 1.6 3.1 1.6" />
    </>
  ),
  // Sismos: o traço de um sismógrafo
  sismo: (
    <>
      <path d="M2.5 12h4l1.6-4.5 2.4 9.5 2.6-13 2.3 11 1.6-3h4.5" />
    </>
  ),
  // Lua: um quarto crescente
  lua: (
    <>
      <path d="M15.5 3.8a8.5 8.5 0 1 0 4.7 12.4A7 7 0 0 1 15.5 3.8z" />
    </>
  ),
  // Câmara municipal: o edifício dos paços do concelho, com a bandeira
  camara: (
    <>
      <path d="M3.5 20.5h17M5 20.5v-8.5M19 20.5v-8.5M9 20.5v-4.5h6v4.5" />
      <path d="M4 12h16L12 7.5z" />
      <path d="M12 7.5V3.2l3 1-3 1" />
      <path d="M7.5 14.5v1.5M16.5 14.5v1.5" />
    </>
  ),
  // Ficha de cada país europeu
  capital: (
    <>
      <circle cx="12" cy="10" r="6.5" />
      <circle cx="12" cy="10" r="2.2" fill="currentColor" />
      <path d="M12 16.5v4M8.5 20.5h7" />
    </>
  ),
  lingua: (
    <>
      <path d="M3.5 5.5h10a1.5 1.5 0 0 1 1.5 1.5v5a1.5 1.5 0 0 1-1.5 1.5H8l-3 2.5V13.5H3.5A1.5 1.5 0 0 1 2 12V7a1.5 1.5 0 0 1 1.5-1.5z" />
      <path d="M17.5 9h1.8a1.7 1.7 0 0 1 1.7 1.7v4.6a1.7 1.7 0 0 1-1.7 1.7H19v2.5L16 17h-4a1.7 1.7 0 0 1-1.7-1.7v-.3" />
    </>
  ),
  moeda: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M15.2 8.6a4.3 4.3 0 1 0 0 6.8M7.2 11h6M7.2 13.2h6" />
    </>
  ),
  "zona-euro": (
    <>
      {ESTRELAS.map(([x, y], k) => <circle key={k} cx={x} cy={y} r="0.85" fill="currentColor" stroke="none" />)}
      <path d="M14.3 9.6a3.1 3.1 0 1 0 0 4.8M8.6 11.3h4.2M8.6 12.9h4.2" strokeWidth="1.4" />
    </>
  ),
  schengen: (
    <>
      <path d="M3.5 20.5V9M3.5 9h17" />
      <path d="M3.5 9 20 4.5" strokeDasharray="2 2.2" />
      <path d="M2 20.5h4M14 20.5h7" />
      <path d="m15 14.5 2.5 2.5 2.5-2.5M17.5 11v6" />
    </>
  ),
  sistema: (
    <>
      <path d="M3.5 20.5h17M5 18h14" />
      <path d="M6.5 18v-7M10.2 18v-7M13.8 18v-7M17.5 18v-7" />
      <path d="M4 9.5h16L12 4.5z" />
    </>
  ),
  superficie: (
    <>
      <path d="M6 6h12v12H6z" />
      <path d="M3 9V3h6M21 15v6h-6" />
    </>
  ),
};

export function IconeTema({ tema, tamanho = 24, classe = "" }: { tema: string; tamanho?: number; classe?: string }) {
  const desenho = DESENHOS[tema];
  if (!desenho) return null;
  return (
    <svg
      className={`icone ${classe}`}
      width={tamanho}
      height={tamanho}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {desenho}
    </svg>
  );
}
