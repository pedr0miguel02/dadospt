import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { IconeTema } from "@/components/IconeTema";
import { Info, Ler } from "@/components/Info";
import { Lua } from "@/components/meteorologia/Lua";
import { TituloSeccao } from "@/components/TituloSeccao";
import { dadosLua } from "@/lib/meteorologia";
import { Pagina } from "@/components/Pagina";

export const metadata: Metadata = {
  title: "Fases da Lua, hora a que nasce e se põe",
  description: "A fase da Lua de cada dia, a parte iluminada e as horas a que nasce e se põe, nos próximos 30 dias, com a imagem da Lua.",
  alternates: { canonical: "/meteorologia/lua" },
};

export default async function LuaPagina() {
  const lua = dadosLua();
  const hoje = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Lisbon", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  if (!lua) notFound();
  return (
    <Pagina>
      <div className="pagina-parlamento pagina-meteorologia">
        <header className="ceu-titulo">
          <h1>Lua</h1>
          <p>A fase de cada dia, a parte iluminada e as horas a que a Lua nasce e se põe.</p>
        </header>

        {lua && lua.dias.some((x) => x.data === hoje) && (
          <section className="parlamento-seccao parlamento-primeira" aria-labelledby="mt-lua">
            <TituloSeccao id="mt-lua">
              <IconeTema tema="lua" tamanho={28} classe="titulo-icone" />
              Dia a dia
              <Info sobre="a Lua"><Ler>A parte clara é a que se vê do nosso país nessa noite. Arraste a régua dos dias, ou carregue em tocar, para ver a Lua crescer e minguar.</Ler>As fases e a parte do disco iluminada em cada dia são do Observatório Naval dos Estados Unidos (USNO), que publica estes
                dados para uso livre. As horas a que a Lua nasce e se põe são as de {lua.local}, na hora legal de Portugal continental;
                noutros pontos do país diferem alguns minutos. Arraste a régua para ver os próximos 30 dias. A imagem da Lua é feita a
                partir do mapa de cor da sonda Lunar Reconnaissance Orbiter, da NASA, e a parte escura de cada dia é desenhada no site.
              </Info>
            </TituloSeccao>
            <Lua dados={lua} hojeConstrucao={hoje} />
          </section>
        )}

        <p className="parlamento-fonte">
          <IconeTema tema="fontes" tamanho={18} />
          <span>
            Fonte: <a href={lua.url} rel="noopener">U.S. Naval Observatory</a> (Observatório Naval dos Estados Unidos); imagem
            da <a href="https://svs.gsfc.nasa.gov/4720" rel="noopener">NASA, Scientific Visualization Studio</a> (dados da câmara LROC,
            NASA/GSFC/Arizona State University).
          </span>
        </p>
      </div>
    </Pagina>
  );
}
