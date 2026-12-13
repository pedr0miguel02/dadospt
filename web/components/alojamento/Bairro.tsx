/**
 * Que tipo de casa: um pequeno bairro, uma casa por cada mil estabelecimentos, com o desenho e a cor
 * da modalidade (apartamento, moradia, hospedagem, quartos, hostel).
 */
import { numero } from "@/lib/formato";

const DESENHOS: Record<string, React.ReactNode> = {
  Apartamento: <path d="M5 21V4.5h14V21M8.5 8h2M13.5 8h2M8.5 11.5h2M13.5 11.5h2M8.5 15h2M13.5 15h2M10.5 21v-3h3v3" />,
  Moradia: <path d="M3.5 11 12 4l8.5 7M6 9.5V21h12V9.5M10 21v-5h4v5" />,
  "Estabelecimento de hospedagem": <path d="M4 21V7l8-3.5L20 7v14M8 10h2M14 10h2M8 14h2M14 14h2M10.5 21v-3.5h3V21" />,
  Quartos: <path d="M3.5 18v-7h17v7M3.5 15.5h17M6.5 11V8.5h4.5V11M3.5 18v2M20.5 18v2" />,
  Hostel: <path d="M5 21V5h14v16M5 12.5h14M8 8.5h3M8 16h3M14 8.5h2M14 16h2" />,
};

const PLURAL: Record<string, string> = {
  Apartamento: "apartamentos", Moradia: "moradias", "Estabelecimento de hospedagem": "estabelecimentos de hospedagem",
  Quartos: "em quartos (na casa do dono)", Hostel: "hostels",
};

export function Bairro({ modalidades }: { modalidades: { nome: string; n: number }[] }) {
  return (
    <div className="al-bairro">
      <ol className="al-casas" aria-hidden="true">
        {modalidades.flatMap((m, k) =>
          Array.from({ length: Math.max(1, Math.round(m.n / 1000)) }, (_, i) => (
            <li key={`${m.nome}-${i}`} data-m={k} style={{ "--i": i } as React.CSSProperties}>
              <svg viewBox="0 0 24 24">{DESENHOS[m.nome] ?? DESENHOS.Moradia}</svg>
            </li>
          )),
        )}
      </ol>
      <ul className="al-bairro-legenda">
        {modalidades.map((m, k) => (
          <li key={m.nome} data-m={k}>
            <svg viewBox="0 0 24 24" aria-hidden="true">{DESENHOS[m.nome] ?? DESENHOS.Moradia}</svg>
            <span><b>{numero(m.n, 0)}</b> {PLURAL[m.nome] ?? m.nome.toLowerCase()}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
