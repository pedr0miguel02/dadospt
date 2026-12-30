"""Cada gráfico do site diz como se lê, no «i» ao lado do título (components/Info.tsx).

A explicação vai em `<TituloSeccao ler=…>` ou, se já há notas sobre os dados, num `<Ler>` no começo do `<Info>`. As secções sem gráfico (frases, listas,
fichas) estão em SEM_GRAFICO: junte lá o id da secção nova só se ela não tiver mesmo nenhum desenho para ler (ou o ficheiro, se o id não for fixo).
"""
import re
from pathlib import Path

WEB = Path(__file__).resolve().parents[2] / "web"
SEM_GRAFICO = set("""
ab-atencao ag-agenda al-freguesias al-procurar ap-registo apo-procura app/historias/[slug]/page app/infograficos/page cal-ano cal-hora-lista
co-abertos ea-duas components/calendario/Publicacoes components/combustiveis/Combustiveis components/diario/DiarioRepublica components/organizacoes/Casa
crc-concelho outros-dados ct-maiores compras doa-lista edf-sete ele-freg em-portugal eur-autores eur-contra eur-onde eur-pergunta eur-seus eur-trabalho
europa-paises-titulo fontes-redes hcd-titulo he-titulo hg-titulo hinos hj-ar-t hj-calendario hj-lua-t hj-neste-dia hj-parlamento hj-publicacoes-t hj-sismos lu-pais
meus meus-concelhos mt-mais nom-nao oe-aprovadas outras-formas p-agenda p-deputados p-governo p-mesa p-numeros p-votacoes pp-ficha-titulo
pp-outros-titulo pr-governo pr-ultimas pr-vetos prt-explorar pt-deputados pt-recentes recentes relacionados rg-notas semana-recordes semana-seguinte
semana-todos sem-metro svc-titulo t-contas t-ficha t-ine-tema t-revisoes t-valores tct-lista temas tr-compridas-t tr-mais-paragens-t tr-paragens-t uni
""".split())


def titulos(texto: str):
    for m in re.finditer(r"<TituloSeccao\b", texto):
        fim = texto.find("</TituloSeccao>", m.start())
        yield texto[m.start():fim if fim > 0 else None]


def test_cada_seccao_com_grafico_diz_como_se_le():
    faltam = []
    for f in [*WEB.glob("components/**/*.tsx"), *WEB.glob("app/**/*.tsx")]:
        if f.name == "TituloSeccao.tsx":
            continue
        for t in titulos(f.read_text(encoding="utf-8")):
            if re.search(r"\bler=|<Ler>", t):
                continue
            m = re.search(r'\bid="([^"]+)"', t)
            nome = m.group(1) if m else f.relative_to(WEB).with_suffix("").as_posix()  # sem id fixo: conta o ficheiro
            if not nome.endswith(("-frases", "-analise", "analise")) and nome not in SEM_GRAFICO:
                faltam.append(f"{f.relative_to(WEB)}: {nome}")
    assert not faltam, "Secções sem «Como se lê» (ver o começo deste ficheiro):\n" + "\n".join(sorted(faltam))


def test_cada_infografico_diz_como_se_le():
    ler = set(re.findall(r'^  "(i-[^"]+)":', (WEB / "components/infograficos/ler.ts").read_text(encoding="utf-8"), re.M))
    usados = set()
    for f in [WEB / "app/infograficos/page.tsx", *WEB.glob("components/infograficos/*.tsx")]:
        t = f.read_text(encoding="utf-8")
        usados |= set(re.findall(r'<Cabeca\b[^>]*?\bid="(i-[^"]+)"', t)) | {f"i-{x}" for x in re.findall(r'<Painel\b[^>]*?\bid="([^"]+)"', t)}
    assert len(usados) >= 30 and usados <= ler, f"Infográficos sem explicação: {sorted(usados - ler)}"


def test_um_so_icone_de_informacao_por_titulo():
    """Dois «i» seguidos não dizem qual abrir: com notas, a explicação vai num <Ler> dentro do mesmo <Info>."""
    dois = []
    for f in [*WEB.glob("components/**/*.tsx"), *WEB.glob("app/**/*.tsx")]:
        if f.name == "TituloSeccao.tsx":
            continue
        for t in titulos(f.read_text(encoding="utf-8")):
            if len(re.findall(r"<(?:Info|ComoLer)\b|\bler=", t)) > 1:
                m = re.search(r'\bid="([^"]+)"', t)
                dois.append(f"{f.relative_to(WEB)}: {m.group(1) if m else '?'}")
    assert not dois, "Títulos com dois «i»:\n" + "\n".join(sorted(dois))
