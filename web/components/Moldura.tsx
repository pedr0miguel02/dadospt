import Link from "@/components/Ligacao";
import { GrupoRodape } from "@/components/GrupoRodape";

import { dataCurta } from "@/lib/periodos";
import { CONTACTO, X_URL } from "@/lib/site";

import { AlturaCabecalho } from "./AlturaCabecalho";
import { BotaoCafe } from "./BotaoCafe";
import { IconeX } from "./IconeX";
import { Marca } from "./Marca";
import { MarcaViva } from "./MarcaViva";
import { areas } from "@/lib/areas";

import { BarraArea, MenuAreas, MenuMovel } from "./navegacao/Menu";
import { Procurar } from "./Procurar";
import { TrocaTema } from "./TrocaTema";
import { FONTES_DOS_INDICADORES, FONTES_OFICIAIS } from "@/lib/fontesOficiais";

/** Época do Natal, em Lisboa: de 1 de dezembro ao Dia de Reis (6 de janeiro). Conta a data da compilação,
 *  que corre todos os dias com a recolha dos dados. */
function epocaNatal(): boolean {
  const [mes, dia] = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Lisbon", month: "2-digit", day: "2-digit" })
    .format(new Date()).split("-").map(Number);
  return mes === 12 || (mes === 1 && dia <= 6);
}

/** Gorro de Pai Natal no último «O» do nome, só na barra de cima e só na época do Natal. */
function GorroNatal() {
  return (
    <svg className="gorro-natal" viewBox="0 0 36 30" aria-hidden="true" focusable="false">
      <path className="gorro-pano" d="M5.5 21.5C6.5 12.5 11.5 4.5 19.5 3.6C25 3 29.5 6.5 32 12.6L28.6 14C27.6 11.6 26.2 10.6 24.8 11C26.8 14.5 28 18 28.6 21.5Z" />
      <path className="gorro-dobra" d="M20.5 6.2C23.5 6.6 26 9.4 27 12.4" />
      <circle className="gorro-pompom" cx="31.2" cy="13.6" r="3.4" />
      <rect className="gorro-pelo" x="4" y="19" width="26" height="6.5" rx="3.25" />
    </svg>
  );
}

export function Logotipo({ classe = "", anima = false, natal = false }: { classe?: string; anima?: boolean; natal?: boolean }) {
  return (
    <span className={`logo ${classe}`}>
      {anima ? <MarcaViva className="logo-sinal-viva" classe="logo-sinal" /> : <Marca classe="logo-sinal" />}
      <span className="logo-texto">
        <span className="logo-nome">
          {natal ? <>Lusómetr<span className="logo-o-natal">o<GorroNatal /></span></> : "Lusómetro"}
        </span>
        <span className="logo-sub">Um país em dados</span>
      </span>
    </span>
  );
}

export function Cabecalho() {
  const mapa = areas();
  return (
    <>
      <header className="cabecalho">
        <AlturaCabecalho />
        <div className="cabecalho-linha">
          <Link href="/" className="logo-ligacao">
            <Logotipo anima natal={epocaNatal()} />
            <span className="sr-only"> (página inicial)</span>
          </Link>
          <MenuAreas areas={mapa} />
          <div className="cabecalho-acoes">
            <BotaoCafe />
            <Procurar />
            <TrocaTema />
            <MenuMovel areas={mapa} />
          </div>
        </div>
      </header>
      <BarraArea areas={mapa} />
    </>
  );
}

/** No rodapé, as fontes dos indicadores; as outras estão na página Fontes e metodologia. */
const FONTES = FONTES_DOS_INDICADORES.map((f) => ({ nome: f.nome.replace(/ \((INE|IEFP)\)$/, ""), url: f.url ?? "" }));

export function Rodape({ atualizado, total }: { atualizado: string | null; total: number }) {
  return (
    <footer className="rodape">
      <div className="rodape-grelha">
        <div className="rodape-sobre">
          <Logotipo classe="logo-rodape" />
          <p>
            {total.toLocaleString("pt-PT").replace(/\s/g, "\u202f")} indicadores sobre a economia, as finanças públicas e a sociedade portuguesa, recolhidos e validados
            automaticamente a partir das fontes oficiais. Sem estimativas próprias.
          </p>
          {atualizado && <p className="rodape-data">Última verificação das fontes: {dataCurta(atualizado)}.</p>}
          <div className="rodape-sociais">
            <a className="rodape-social" href={X_URL} rel="noopener me">
              <IconeX tamanho={15} />
              <span>Siga o Lusómetro no X</span>
            </a>
            <BotaoCafe classe="rodape-social" />
          </div>
        </div>
        <div className="rodape-mapa">
          {areas().map((a) => (
            <GrupoRodape key={a.id} nome={a.nome} titulo={a.href ? <Link href={a.href}>{a.nome}</Link> : a.nome}>
              {a.grupos.flatMap((g) => g.itens).map((i) => <li key={i.href}><Link href={i.href}>{i.nome}</Link></li>)}
            </GrupoRodape>
          ))}
          <GrupoRodape nome="Fontes oficiais" titulo="Fontes oficiais">
            {FONTES.map((f) => <li key={f.url}><a href={f.url} rel="noopener">{f.nome}</a></li>)}
            <li><Link href="/fontes#fontes">Todas as {FONTES_OFICIAIS.length} fontes</Link></li>
          </GrupoRodape>
        </div>
      </div>
      <div className="rodape-base">
        <p>Sem cookies, sem publicidade e sem registo de utilizadores.</p>
        <p className="rodape-ligacoes">
          <Link href="/privacidade">Política de privacidade</Link>
          <Link href="/termos">Termos de utilização</Link>
          <Link href="/acessibilidade">Acessibilidade</Link>
          <Link href="/fontes#licencas">Licenças e reutilização</Link>
          <a href={`mailto:${CONTACTO}`}>Contacto</a>
        </p>
      </div>
    </footer>
  );
}
