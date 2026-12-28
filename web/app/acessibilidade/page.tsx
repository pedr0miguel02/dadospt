import type { Metadata } from "next";
import Link from "@/components/Ligacao";

import { Pagina } from "@/components/Pagina";
import { CONTACTO } from "@/lib/site";

import { cartaoIndice } from "@/lib/cartoes/explorar";
import { PartilharPagina } from "@/components/PartilharPagina";
export const metadata: Metadata = {
  title: "Declaração de acessibilidade",
  description: "O que o Lusómetro faz para que o site possa ser usado por todas as pessoas, as limitações conhecidas e como assinalar um problema.",
  alternates: { canonical: "/acessibilidade" },
};

/*
 * Rever esta página quando mudar a forma de verificar o site (ver docs/historico.md, verificações com axe-core) ou quando
 * uma das limitações do ponto 4 for resolvida.
 */
export default function Acessibilidade() {
  const cartao = cartaoIndice("A acessibilidade do Lusómetro", "O que o site faz para poder ser usado por todas as pessoas e as limitações conhecidas.", ["1. Compromisso", "2. Estado de conformidade", "3. Medidas adotadas", "4. Limitações conhecidas", "5. Como foi feita esta declaração", "6. Contacto"], "acessibilidade");
  return (
    <Pagina>
      <div className="pagina-texto">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho">
            <Link href="/">Portugal</Link>
          </nav>
          {cartao && <PartilharPagina cartao={cartao} />}
        </div>
        <header className="tema-cabeca">
          <h1>Declaração de acessibilidade</h1>
          <p className="tema-resumo">Última atualização: 28 de dezembro de 2026.</p>
        </header>

        <section>
          <h2>1. Compromisso</h2>
          <p>
            O Lusómetro quer que os números oficiais sobre Portugal possam ser consultados por todas as pessoas, incluindo quem
            usa leitores de ecrã, navega só com o teclado, aumenta o tamanho do texto ou prefere menos movimento no ecrã. A
            referência seguida são as Diretrizes de Acessibilidade para o Conteúdo da Web (WCAG) 2.1, nível AA, as mesmas que
            o Decreto-Lei n.º 83/2018 exige aos sites públicos. O Lusómetro é um projeto pessoal e não está abrangido por esse
            decreto-lei nem pelo Decreto-Lei n.º 82/2022, que transpõe o Ato Europeu da Acessibilidade e se aplica a certos
            produtos e serviços, como o comércio eletrónico e os serviços bancários: segue estas regras por opção.
          </p>
        </section>

        <section>
          <h2>2. Estado de conformidade</h2>
          <p>
            O site está <strong>parcialmente conforme</strong> com as WCAG 2.1, nível AA: a maior parte do conteúdo cumpre as
            diretrizes, com as exceções descritas no ponto 4.
          </p>
        </section>

        <section>
          <h2>3. Medidas adotadas</h2>
          <ul>
            <li>Todas as páginas podem ser percorridas com o teclado, com o foco sempre visível, e têm uma ligação para saltar diretamente para o conteúdo.</li>
            <li>Os gráficos dos indicadores têm uma descrição do que mostram e a tabela com os valores; os mapas têm, em regra, a mesma informação em listas ao lado ou por baixo.</li>
            <li>As cores de texto e de fundo foram escolhidas com contraste suficiente, em modo claro e em modo escuro; nos indicadores, as subidas e as descidas não dependem só da cor: também têm setas e sinais.</li>
            <li>O texto acompanha o zoom do navegador e as páginas adaptam-{"⁠"}se a ecrãs pequenos.</li>
            <li>Os mapas que se aproximam e se arrastam têm botões para aproximar, afastar e ver o mapa todo: o gesto com dois dedos e o arrastar nunca são a única forma. Com o foco nesses botões, as teclas +, − e 0 e as setas também aproximam, afastam, repõem e deslocam o mapa.</li>
            <li>As animações são reduzidas ao mínimo quando o sistema está configurado para reduzir o movimento.</li>
            <li>Os números usam o formato português (vírgula decimal e espaço fino entre milhares) e as datas são escritas por extenso.</li>
            <li>As páginas novas e as que mudam são verificadas com a ferramenta automática axe-core, em computador e em telemóvel, antes de serem publicadas.</li>
          </ul>
        </section>

        <section>
          <h2>4. Limitações conhecidas</h2>
          <ul>
            <li>
              <strong>Mapas de pontos e mapas que se arrastam e aproximam</strong> (por exemplo, os dos combustíveis, dos
              hospitais, das Lojas do Cidadão, das praias e dos transportes, e o globo de Portugal no mundo): um leitor de
              ecrã não lê cada ponto. A informação principal está repetida em listas ou em pesquisas na mesma página; o mapa dos transportes também se move com as setas do teclado, e
              cada estrada, linha, estação e aeroporto escolhe-se escrevendo o nome na pesquisa, com o resultado em texto.
            </li>
            <li>
              <strong>Barras, pontos e quadrados pequenos</strong> em alguns gráficos e mapas: quando há muitos valores lado a lado,
              cada um tem menos de 24 píxeis e pode ser difícil de tocar num telemóvel. Aproximar a página ajuda, e os valores
              estão também na tabela, na lista ou no texto da mesma secção.
            </li>
            <li>
              <strong>Gráficos muito longos</strong>, com milhares de valores diários: a tabela por baixo mostra os valores, mas
              percorrê-{"⁠"}la com um leitor de ecrã pode ser demorado.
            </li>
            <li>
              <strong>Imagens para partilhar</strong>: as imagens criadas pelos botões &ldquo;Partilhar&rdquo; seguem sem texto
              alternativo, porque as aplicações de destino não o recebem. O título e a ligação para a página seguem com a
              imagem quando a aplicação o permite, e a mesma informação está, em texto, na página do site.
            </li>
            <li>
              <strong>Documentos de outras entidades</strong> (PDF e páginas das fontes oficiais), para os quais o site tem ligações: a sua
              acessibilidade depende de quem os publica.
            </li>
          </ul>
        </section>

        <section>
          <h2>5. Como foi feita esta declaração</h2>
          <p>
            Por avaliação do próprio site, em dezembro de 2026, com a ferramenta automática axe-core (regras das WCAG 2.1, nível
            AA) em mais de duzentas páginas, em computador e em telemóvel, em modo claro e em modo escuro, e com a verificação de
            que nenhuma página fica mais larga do que o ecrã num telemóvel. As ferramentas automáticas não detetam todos os
            problemas: se encontrar algum, escreva para o endereço do ponto 6.
          </p>
        </section>

        <section>
          <h2>6. Contacto</h2>
          <p>
            Para assinalar uma barreira de acessibilidade ou pedir a informação de uma página noutro formato, escreva para{" "}
            <a href={`mailto:${CONTACTO}`}>{CONTACTO}</a>, indicando a página e o que não foi possível fazer. Veja também a{" "}
            <Link href="/privacidade">política de privacidade</Link> e os <Link href="/termos">termos de utilização</Link>.
          </p>
        </section>
      </div>
    </Pagina>
  );
}
