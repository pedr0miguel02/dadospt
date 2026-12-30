"""As greves nos transportes públicos, lidas dos avisos oficiais, para o mapa «Em movimento» e para o mapa dos transportes.

Os metros e os comboios que circulam pelo horário apareceriam no mapa num dia de greve como se nada fosse. De onde vêm os avisos:

- Metro de Lisboa: as notícias da empresa (metrolisboa.pt, API pública do WordPress). O título traz o dia e se a greve é parcial ou de 24 horas.
- Metro do Porto: as notícias da empresa (metrodoporto.pt), numeradas; leem-se as mais recentes.
- CP, Carris, STCP, Transtejo Soflusa, Fertagus e Metro de Lisboa: as decisões do Tribunal Arbitral sobre os serviços mínimos, que o Conselho Económico
  e Social publica antes de cada greve nas empresas do Estado (ces.pt, API pública do WordPress).

O que se faz com cada uma: aparece sempre um aviso com a ligação à fonte. As viagens só saem do mapa quando a própria empresa diz que o serviço
para (`fora`). Nas outras, o texto diz que o horário não conta com a greve. O que está escrito à mão em data/transportes/greves.json vale mais do
que o que aqui se lê. Se uma fonte não responder, ficam os avisos que dela já se conheciam.
"""

from __future__ import annotations

import datetime as dt
import html
import json
import re
import sys
import urllib.request
from urllib.parse import urlparse
from zoneinfo import ZoneInfo

AGENTE = {"User-Agent": "LusometroBot/1.0 (+https://www.lusometro.pt; dados abertos)"}
METRO_LISBOA = "https://www.metrolisboa.pt/wp-json/wp/v2/posts?search=greve&per_page=20&_fields=date,link,title,content"
CES = "https://ces.pt/wp-json/wp/v2/posts?search=greve&per_page=40&_fields=date,link,title,content"
METRO_PORTO = "https://www.metrodoporto.pt/"
NOTICIA_PORTO = "https://www.metrodoporto.pt/pages/863?news_id={n}"
LISBOA = ZoneInfo("Europe/Lisbon")
MESES = {m: i for i, m in enumerate("janeiro fevereiro março abril maio junho julho agosto setembro outubro novembro dezembro".split(), 1)}
MES = "(" + "|".join(MESES) + ")"
#: Como se diz o nome de cada empresa num título: «Greve no Metro de Lisboa»
EM = {"ML": "no Metro de Lisboa", "MP": "no Metro do Porto", "CP": "na CP", "CA": "na Carris", "ST": "na STCP", "TT": "na Transtejo Soflusa", "FT": "na Fertagus"}
#: Que empresa é, pelo título da decisão. As que o mapa não tem (Metro Mondego, Metro Transportes do Sul, hospitais) ficam de fora
NO_CES = (("ML", r"METROPOLITANOS? DE LISBOA"), ("CP", r"\bCP\b"), ("CA", r"\bCARRIS\b"), ("ST", r"\bSTCP\b"), ("TT", r"TTSL|SOFLUSA"), ("FT", r"FERTAGUS"))
DIAS_ANTES = 2
SITES = ("metrolisboa.pt", "metrodoporto.pt", "ces.pt")
#: Uma notícia mais antiga do que isto já não anuncia nada
RECENTE = dt.timedelta(days=120)


def ler(url: str) -> str:
    with urllib.request.urlopen(urllib.request.Request(url, headers=AGENTE), timeout=60) as r:
        return r.read(6_000_000).decode("utf-8-sig", "replace")


def limpo(s: str) -> str:
    s = re.sub(r"(?s)<(script|style)\b.*?</\1>", " ", s)
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>|\[/?et_pb[^\]]*\]", " ", s))).strip()


def datas(texto: str, publicado: dt.date) -> list[tuple[dt.date, dt.date]]:
    """Os dias de que um aviso fala, como períodos [primeiro, último]. Sem o ano escrito, é o dia mais próximo a seguir à publicação."""
    t = re.sub(r"\((?:segunda|terça|quarta|quinta|sexta|sábado|domingo|\d\.?ª)[^)]{0,8}\)", " ", texto.lower())
    t = re.sub(r"\d{1,2}\s?(?:horas\b|[h:])\s?\d{0,2}(?=\D|$)|\b(?:do|doa|o|no|ao) dia\b", " ", t)
    t = re.sub(r"\b(\d{1,2})/(\d{1,2})/(20\d\d)\b", lambda m: f"{m[1]} de {list(MESES)[int(m[2]) - 1]} de {m[3]}" if 1 <= int(m[2]) <= 12 else m[0], t)
    t = re.sub(r"\s+", " ", t)

    def dia(d: str, mes: str, ano: str | None) -> dt.date | None:
        try:
            if ano:
                return dt.date(int(ano), MESES[mes], int(d))
            x = dt.date(publicado.year, MESES[mes], int(d))
            return x if x >= publicado - dt.timedelta(days=20) else x.replace(year=x.year + 1)
        except ValueError:
            return None

    saida, gasto = [], []

    def junta(m: re.Match, ini: dt.date | None, fim: dt.date | None) -> None:
        if ini and fim and ini <= fim and not any(m.start() < b and m.end() > a for a, b in gasto):
            gasto.append(m.span())
            saida.append((ini, fim))

    D, A = r"(\d{1,2})(?:\.?º)?", r"(?: de (20\d\d)|,? (20\d\d))?"
    LIGA = r"(?: as| os)?(?: dias?)? "
    # «entre 17 de dezembro de 2026 e 1 de janeiro de 2027», «das 24 de outubro às 3 de novembro»
    for m in re.finditer(rf"(?:\b(entre)\b{LIGA})?\b{D} de {MES}{A} (e|a|às|até)(?: as| às| ao?)?(?: dias?)? {D} de {MES}{A}", t):
        if m[6] == "e" and not m[1]:
            continue
        fim = dia(m[7], m[8], m[9] or m[10])
        junta(m, dia(m[2], m[3], m[4] or m[5] or (str(fim.year - (MESES[m[3]] > fim.month)) if fim else None)), fim)
    # «entre os dias 2 e 6 de junho de 2025», «de 7 a 14 de maio», «das 12 às 13 de agosto»
    for m in re.finditer(rf"(?:\b(entre)\b{LIGA})?\b{D} (e|a|às|até)(?: as| às| ao?)?(?: dias?)? {D} de {MES}{A}", t):
        if m[3] != "e" or m[1]:
            junta(m, *(dia(x, m[5], m[6] or m[7]) for x in (m[2], m[4])))
    # «até à próxima sexta-feira, 4 de dezembro»: já começou
    for m in re.finditer(rf"\baté (?:à |ao )?(?:próxim[ao] )?(?:[a-zç]+(?:-feira)?, )?{D} de {MES}{A}", t):
        junta(m, publicado, dia(m[1], m[2], m[3] or m[4]))
    # «3 de junho», «9 e 14 de abril», «dias 2, 5 e 9 de maio de 2026»
    for m in re.finditer(rf"\b((?:\d{{1,2}}(?:, | e ))*\d{{1,2}}) (?:de )?{MES}{A}", t):
        if not any(m.start() < b and m.end() > a for a, b in gasto):
            saida += [(d, d) for x in re.findall(r"\d{1,2}", m[1]) if (d := dia(x, m[2], m[3] or m[4]))]
    return unir(saida)


def unir(ps: list[tuple[dt.date, dt.date]]) -> list[tuple[dt.date, dt.date]]:
    """Os períodos por ordem, sem os que já estão dentro de outro."""
    saida: list[tuple[dt.date, dt.date]] = []
    for a, b in sorted(set(ps)):
        if saida and saida[-1][0] != saida[-1][1] and a <= saida[-1][1]:
            saida[-1] = (saida[-1][0], max(b, saida[-1][1]))
        elif saida and a == saida[-1][0]:
            saida[-1] = (a, max(b, saida[-1][1]))
        else:
            saida.append((a, b))
    return saida


def por_extenso(ps: list[tuple[dt.date, dt.date]]) -> str:
    """«a 9 e 14 de abril», «de 17 de dezembro a 1 de janeiro», «a 3 de maio e de 7 a 9 de maio»."""
    mes = list(MESES)

    def enumera(L: list[str]) -> str:
        return L[0] if len(L) == 1 else f"{', '.join(L[:-1])} e {L[-1]}"

    soltos = [d for a, b in ps for d in ((a,) if a == b else (a, b)) if b - a <= dt.timedelta(days=1)]
    soltos = sorted(set(soltos))
    partes = []
    if soltos:
        partes.append("a " + enumera([str(d.day) if i + 1 < len(soltos) and soltos[i + 1].month == d.month else f"{d.day} de {mes[d.month - 1]}" for i, d in enumerate(soltos)]))
    for a, b in ps:
        if b - a > dt.timedelta(days=1):
            partes.append(f"de {a.day}{'' if a.month == b.month else f' de {mes[a.month - 1]}'} a {b.day} de {mes[b.month - 1]}")
    return enumera(partes)


def seg(d: dt.date, h: int = 0) -> int:
    return int(dt.datetime(d.year, d.month, d.day, h, tzinfo=LISBOA).timestamp())


def ordinal(t: float) -> int:
    return dt.datetime.fromtimestamp(t, LISBOA).toordinal()


def aviso(emp: str, ps: list[tuple[dt.date, dt.date]], url: str, *, para: bool = False, vespera: bool = False, parcial: bool = False, ces: bool = False) -> dict:
    """Um aviso no formato do índice dos horários (pipeline/viagens.py, ler_greves). `ini` é o primeiro dia da greve."""
    um = dt.timedelta(days=1)
    nome, coisa = EM[emp], {"ML": "metros", "MP": "metros", "CP": "comboios", "FT": "comboios", "TT": "barcos"}.get(emp, "autocarros")
    # Uma paragem com mais de quatro dias seguidos não é habitual: antes de tirar viagens de tantos dias, alguém tem de ler o aviso
    para = para and all(b - a < 4 * um for a, b in ps)
    if para:
        d = "A empresa anunciou o encerramento de todo o serviço ou de grande parte dele, e o horário normal não se aplica. " + (
            "O serviço termina mais cedo, às 23h, no dia anterior ao da greve. " if vespera else ""
        ) + ("O mapa mostra só os metros cuja posição for publicada em direto, e os itinerários não usam o metro." if emp == "ML" else "O mapa não mostra os metros e os itinerários não os usam.") + " As horas e as estações com serviço, se houver, estão no aviso da empresa."
        i = f"Greve {nome}: estes itinerários não usam o metro."
    else:
        d = (
            "O Tribunal Arbitral decidiu os serviços mínimos para esta greve. A greve pode ter sido suspensa depois da decisão: confirme no site da empresa. " if ces
            else f"A empresa anunciou uma greve {'parcial' if parcial else 'que pode alterar o serviço'}. As horas afetadas estão no aviso. "
        ) + (
            f"O mapa mostra os {coisa} pelo horário normal, e alguns podem não circular." if emp in ("MP", "CP")
            else f"O mapa mostra os {coisa} que estão a circular. Os itinerários usam o horário normal, e algumas viagens podem não se realizar."
        )
        i = f"Greve {'parcial ' if parcial else ''}{nome}: algumas viagens podem não se realizar."
    return {
        "e": emp, "a": seg(ps[0][0] - DIAS_ANTES * um), "b": seg(max(p[1] for p in ps) + um, 4), "ini": seg(ps[0][0]),
        "t": f"Greve {'parcial ' if parcial else ''}{nome} {por_extenso(ps)}", "d": d, "i": i, "u": url, "dias": [[seg(x), seg(y)] for x, y in ps],
        "fora": [[seg(x - um, 23) if vespera else seg(x, 4), seg(y + um, 4)] for x, y in ps] if para else [],
    }


ANULADA = r"(?:suspens|desconvoca|cancelad|desmarcad|levantad)"


def anuladas(titulo: str, texto: str, quando: dt.date, ps: list) -> list[tuple[dt.date, dt.date]]:
    """Os dias que a notícia diz terem ficado sem greve: «Suspensão da greve de dia 18 de maio», «Greve de 14 de abril desconvocada»."""
    saida, corpo = [], f"{titulo}. {texto}"
    # «um entendimento que permita a suspensão das greves» é uma intenção, não uma suspensão
    corpo = re.sub(r"\b(?:permit\w+|possibilit\w+|com vista a|tendo em vista|caso|se)\b[^.]{0,90}?\bsuspens\w+[^.]{0,60}", " ", corpo, flags=re.I)
    for m in re.finditer(rf"\bgreves?\b[^.]{{0,90}}?\b{ANULADA}\w*|\b(?:suspensão|desconvocação|cancelamento) das? greves?\b[^.]{{0,60}}", corpo, re.I):
        saida += datas(m[0], quando) or (ps if len(ps) == 1 and ps[0][0] == ps[0][1] else [])
    return saida


def _wordpress(url: str) -> list[tuple[dt.date, str, str, str]]:
    return [(dt.date.fromisoformat(p["date"][:10]), limpo(p["title"]["rendered"]), limpo(p["content"]["rendered"]), p["link"]) for p in json.loads(ler(url))]


#: A empresa diz que o serviço para, ou que quase todas as linhas fecham
PARA_ML = re.compile(r"(?:paralisação|interrupção) do (?:seu )?serviço|encerramento d(?:as|e todas as) estações", re.I)
PARA_MP = re.compile(r"restantes linhas[^.]{0,30}encerrad|viagens apenas pel|linhas [^.]{0,120}sem serviço|apenas haverá operação|não haverá serviço nas linhas", re.I)
VESPERA_MP = re.compile(r"(?:últimas partidas|serviço a terminar|encerramento da operação)[^.]{0,140}\b23\s?h", re.I)


def metro_lisboa(hoje: dt.date, noticias: list | None = None) -> list[dict]:
    saida, vistos = [], []
    # Da mais recente para a mais antiga: a última notícia sobre um dia é a que vale
    for quando, titulo, texto, url in sorted(noticias if noticias is not None else _wordpress(METRO_LISBOA), reverse=True):
        if not hoje - RECENTE <= quando <= hoje or not re.search(r"\bgreve", titulo, re.I):
            continue
        ps = datas(titulo, quando) or datas(texto[:400], quando)
        sem = anuladas(titulo, texto, quando, ps)
        novos = [p for p in ps if p not in vistos and p not in sem]
        vistos += [*ps, *sem]
        if novos:
            parcial = bool(re.search(r"\bgreves? parcia", f"{titulo} {texto[:700]}", re.I))
            para = not parcial and bool(PARA_ML.search(texto) or re.search(r"24 ?h", titulo))
            saida.append(aviso("ML", novos, url, para=para, vespera=bool(re.search(r"\b23\s?[h:]", texto)), parcial=parcial))
    return saida


def _noticias_do_porto() -> list[tuple[dt.date, str, str, str]]:
    ultimo = max(map(int, re.findall(r"news_id=(\d+)", ler(METRO_PORTO))), default=0)
    if not ultimo:
        raise ValueError("a página inicial do Metro do Porto não tem notícias")
    saida = []
    for n in range(ultimo, ultimo - 12, -1):
        s = ler(NOTICIA_PORTO.format(n=n))
        q, t = re.search(r'name="content_date" content="(\d{4}-\d{2}-\d{2})', s), re.search(r'property="og:title" content="([^"]*)"', s)
        if q and t:
            corpo, titulo = limpo(s), limpo(t[1])
            i = corpo.rfind(titulo)
            if i >= 0:
                saida.append((dt.date.fromisoformat(q[1]), titulo, corpo[i + len(titulo):].split("Início Viajar Conhecer")[0][:4000], NOTICIA_PORTO.format(n=n)))
    if not saida:
        raise ValueError("as notícias do Metro do Porto mudaram de formato")
    return saida


def metro_porto(hoje: dt.date, noticias: list | None = None) -> list[dict]:
    saida, vistos = [], []
    for quando, titulo, texto, url in sorted(noticias if noticias is not None else _noticias_do_porto(), reverse=True):
        # Uma greve na CP também mexe com o metro, mas não é do metro nem tem dias marcados
        if not hoje - RECENTE <= quando <= hoje or not re.search(r"\bgreve", f"{titulo} {texto[:900]}", re.I) or re.search(r"\bgreve (?:na|da|nos serviços de manutenção da) CP\b", f"{titulo} {texto[:400]}"):
            continue
        # A primeira frase com dias diz quando é a greve; as seguintes falam da véspera e do regresso à normalidade
        frases = [f for f in re.split(r"(?<=[.!?]) (?=[A-ZÀ-Ý])", f"{titulo}. {texto}") if re.search(r"\bgreve", f, re.I)]
        ps = next((p for f in frases if (p := datas(f, quando))), [])
        sem = anuladas(titulo, texto, quando, ps)
        novos = [p for p in ps if p not in vistos and p not in sem]
        vistos += [*ps, *sem]
        if novos:
            saida.append(aviso("MP", novos, url, para=bool(PARA_MP.search(texto)), vespera=bool(VESPERA_MP.search(texto))))
    return saida


def tribunal_arbitral(hoje: dt.date, decisoes: list | None = None) -> list[dict]:
    saida, vistos = [], set()
    for quando, titulo, texto, url in sorted(decisoes if decisoes is not None else _wordpress(CES), reverse=True):
        emp = next((e for e, padrao in NO_CES if re.search(padrao, titulo)), None)
        if not emp or not hoje - RECENTE <= quando <= hoje or not re.search(r"serviços mínimos .*\bgreve", titulo, re.I):
            continue
        # O dia vem no título ou no texto do aviso prévio, entre aspas; se não, no princípio da decisão. A data da própria decisão é anterior à publicação
        decisao = texto[max(0, texto.find("DECISÃO")):]
        citado = [x for x in re.findall(r"[“\"«”]([^“”\"»″]{4,300})[”\"»“″]", decisao[:1500]) if re.search(r"\d", x)]
        ps: list = []
        for x in (titulo, *citado, re.sub(r"acórdão[^,;]{0,80}", " ", decisao[:900], flags=re.I)):
            ps = ps or [p for p in datas(x, quando) if p[1] >= quando]
        ps = [p for p in ps if (emp, p) not in vistos]
        vistos |= {(emp, p) for p in ps}
        if ps:
            saida.append(aviso(emp, ps, url, parcial="greve parcial" in decisao[:1500].lower(), ces=True))
        else:
            print(f"Greves: sem dias na decisão {url}", file=sys.stderr)
    return saida


FONTES = {"metro-lisboa": metro_lisboa, "metro-porto": metro_porto, "tribunal-arbitral": tribunal_arbitral}


def juntar(manuais: list[dict], lidos: list[dict]) -> list[dict]:
    """O que está escrito à mão substitui o que se lê sobre a mesma greve, e o aviso da empresa substitui a decisão do Tribunal Arbitral."""

    def dias(g: dict) -> set[tuple[str, int]]:
        # Um aviso acaba às 4h do dia seguinte ao último dia de greve
        return {(g["e"], d) for a, b in g.get("dias") or [[g["ini"], g["b"] - 5 * 3600]] for d in range(ordinal(a), ordinal(b) + 1)}

    a_mao, da_empresa = ({d for g in L for d in dias(g)} for L in (manuais, [g for g in lidos if g["o"] != "tribunal-arbitral"]))
    saida = [*manuais, *(g for g in lidos if not dias(g) & a_mao and (g["o"] != "tribunal-arbitral" or not dias(g) <= da_empresa))]
    return sorted(({k: v for k, v in g.items() if k != "dias"} for g in saida), key=lambda g: (g["ini"], g["e"]))


def recolher(hoje: dt.date, anteriores: list[dict] | None = None) -> list[dict]:
    """Os avisos de todas as fontes que ainda não acabaram. Se uma falhar, ficam os que dela já estavam publicados."""
    saida, agora = [], seg(hoje)
    for nome, funcao in FONTES.items():
        try:
            novos = [g | {"o": nome} for g in funcao(hoje)]
        except Exception as erro:  # um aviso por ler nunca pode parar os horários
            print(f"::warning::Greves, {nome}: {erro}", file=sys.stderr)
            novos = [g for g in anteriores or [] if g.get("o") == nome]
        saida += [g for g in novos if g["b"] > agora and g["u"].startswith("https://") and (urlparse(g["u"]).hostname or "").removeprefix("www.") in SITES]
    return saida


if __name__ == "__main__":
    for g in recolher(dt.datetime.now(LISBOA).date()):
        print(g["o"], g["t"], "| sem horário" if g["fora"] else "|", g["u"])
