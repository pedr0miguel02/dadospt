"""Quem chefiou o Governo desde a revolução de 1820: a lista «Chefes do Governo desde 1821», do Portal do Governo.

A página escreve cada chefe numa linha, com o cargo e as datas de cada governo; os reinados, as regências e os regimes vêm em linhas à parte.
Guarda-se até 25 de abril de 1974: daí em diante, os governos já estão em web/lib/democracia.ts, com os partidos. A mesma pessoa aparece com
nomes diferentes («Pedro de Souza Holstein», «Duque de Palmela»): `PESSOAS` junta-os e dá o nome por que é conhecida.

Entre 1828 e 1834 houve dois governos ao mesmo tempo, o absolutista e o liberal; `lado` diz qual («a» ou «l»). Até 1826, algumas datas só têm o
mês: vale o dia 1, com `mes`.

Saída: data/temas/chefes-governo.json.
"""

from __future__ import annotations

import html
import json
import re
from datetime import date, datetime, timezone
from pathlib import Path

from .rede import Cliente

SAIDA = Path(__file__).resolve().parents[2] / "data" / "temas" / "chefes-governo.json"
PAGINA = "https://portugal.gov.pt/pt/gc25/governo/governos-anteriores/chefes-do-governo-desde-1821"
MESES = {m: i + 1 for i, m in enumerate("janeiro fevereiro março abril maio junho julho agosto setembro outubro novembro dezembro".split())}
REGIMES = [("Antes da Monarquia Constitucional", "antes"), ("Monarquia Constitucional", "monarquia"), ("Primeira República", "republica"), ("Ditadura Militar e Estado Novo", "ditadura"), ("Democracia", "democracia")]
# Como começa o nome na página → (nome, nome curto). Só os que mudam de nome na lista ou que não se conhecem pelo último apelido
PESSOAS = [
    (r"António da Silveira Pinto", "António da Silveira Pinto da Fonseca", "Silveira"),
    (r"Freire de Andrade", "Freire de Andrade", "Freire de Andrade"),
    (r"Manuel Maria Baltasar", "Conde de Sampaio", "Sampaio"),
    (r"Inácio da Costa Quintela", "Inácio da Costa Quintela", "Quintela"),
    (r"Filipe Ferreira de Araújo", "Filipe Ferreira de Araújo e Castro", "Araújo e Castro"),
    (r"Manuel Inácio Martins Pamplona", "Conde de Subserra", "Subserra"),
    (r"José Joaquim de Almeida e Araújo", "José Joaquim de Almeida e Araújo Correia de Lacerda", "Lacerda"),
    (r"Francisco Manuel Trigoso", "Francisco Manuel Trigoso", "Trigoso"),
    (r"Luís de Moura Cabral", "Luís de Moura Cabral", "Moura Cabral"),
    (r"Francisco Alexandre Lobo", "Francisco Alexandre Lobo, Bispo de Viseu", "Bispo de Viseu"),
    (r"Manuel Francisco Mesquita", "Visconde de Santarém", "Santarém"),
    (r"Carlos Honório", "Carlos Honório de Gouveia Durão", "Gouveia Durão"),
    (r"Nuno Caetano", "Duque do Cadaval", "Cadaval"),
    (r"José António de Oliveira Leite", "Conde de Basto", "Conde de Basto"),
    (r"Luís da Silva Mouzinho", "Luís da Silva Mouzinho de Albuquerque", "Mouzinho"),
    (r"José António Ferreira Braklamy", "José António Ferreira Braklamy", "Braklamy"),
    (r"José Dionísio da Serra", "José Dionísio da Serra", "Serra"),
    (r"Pedro de Souza Holstein|Duque de Palmela", "Duque de Palmela", "Palmela"),
    (r"Cândido José Xavier", "Cândido José Xavier", "Xavier"),
    (r"Joaquim António de Aguiar", "Joaquim António de Aguiar", "Aguiar"),
    (r"Bento Pereira do Carmo", "Bento Pereira do Carmo", "Carmo"),
    (r"Vitorio Maria", "Conde de Linhares", "Linhares"),
    (r"João Carlos Gregório|(?:Marquês \(depois Duque\)|Duque) de Saldanha", "Duque de Saldanha", "Saldanha"),
    (r"António José de Sousa Manoel|Duque da Terceira", "Duque da Terceira", "Terceira"),
    (r"José Manuel da Cunha", "Conde de Lumiares", "Lumiares"),
    (r"José Bernardino de Portugal", "Marquês de Valença", "Valença"),
    (r"Bernardo de Sá Nogueira|(?:Visconde|Marquês|Marquês \(ex-Visconde\)) de Sá da Bandeira", "Marquês de Sá da Bandeira", "Sá da Bandeira"),
    (r"António Dias de Oliveira", "António Dias de Oliveira", "Dias de Oliveira"),
    (r"Rodrigo Pinto Pizarro", "Barão da Ribeira de Sabrosa", "Sabrosa"),
    (r"José Lúcio Travassos", "Conde do Bonfim", "Bonfim"),
    (r"Francisco Tavares de Almeida", "Francisco Tavares de Almeida Proença", "Proença"),
    (r"António de Azevedo Melo", "António de Azevedo Melo e Carvalho", "Melo e Carvalho"),
    (r"António Bernardo da Costa Cabral", "António Bernardo da Costa Cabral", "Costa Cabral"),
    (r"Nuno José Severo|(?:Marquês \(depois Duque\)|Duque) de Loulé", "Duque de Loulé", "Loulé"),
    (r"António José de Ávila|Marquês \((?:ex-Conde|depois Duque)\) de Ávila", "Duque de Ávila e Bolama", "Ávila"),
    (r"António Maria de Fontes", "António Maria de Fontes Pereira de Melo", "Fontes Pereira de Melo"),
    (r"José Luciano", "José Luciano de Castro", "José Luciano de Castro"),
    (r"António de Serpa", "António de Serpa Pimentel", "Serpa Pimentel"),
    (r"João Crisóstomo", "João Crisóstomo de Abreu e Sousa", "João Crisóstomo"),
    (r"José Dias Ferreira", "José Dias Ferreira", "Dias Ferreira"),
    (r"Ernesto Rodolfo", "Ernesto Hintze Ribeiro", "Hintze Ribeiro"),
    (r"João Ferreira Franco", "João Franco", "João Franco"),
    (r"Francisco Joaquim Ferreira do Amaral", "Francisco Joaquim Ferreira do Amaral", "Ferreira do Amaral"),
    (r"Artur Alberto de Campos", "Artur Alberto de Campos Henriques", "Campos Henriques"),
    (r"Sebastião Custódio", "Sebastião Custódio de Sousa Teles", "Sousa Teles"),
    (r"Venceslau", "Venceslau de Sousa Pereira de Lima", "Venceslau de Lima"),
    (r"Francisco António da Veiga", "Francisco António da Veiga Beirão", "Veiga Beirão"),
    (r"António Teixeira de Sousa", "António Teixeira de Sousa", "Teixeira de Sousa"),
    (r"Joaquim Teófilo", "Teófilo Braga", "Teófilo Braga"),
    (r"João Pinheiro Chagas", "João Pinheiro Chagas", "João Chagas"),
    (r"Augusto César de Almeida", "Augusto de Vasconcelos", "Vasconcelos"),
    (r"Duarte Leite", "Duarte Leite", "Duarte Leite"),
    (r"Afonso Augusto da Costa", "Afonso Costa", "Afonso Costa"),
    (r"Bernardino Luís Machado", "Bernardino Machado", "Bernardino Machado"),
    (r"Vítor Hugo Azevedo", "Vítor Hugo de Azevedo Coutinho", "Azevedo Coutinho"),
    (r"Joaquim Pereira Pimenta", "Joaquim Pimenta de Castro", "Pimenta de Castro"),
    (r"José Augusto Soares", "José de Castro", "José de Castro"),
    (r"António José de Almeida", "António José de Almeida", "António José de Almeida"),
    (r"Sidónio", "Sidónio Pais", "Sidónio Pais"),
    (r"João do Canto", "João do Canto e Castro", "Canto e Castro"),
    (r"João Tamagnini", "João Tamagnini Barbosa", "Tamagnini Barbosa"),
    (r"José Mascarenhas Relvas", "José Relvas", "José Relvas"),
    (r"Domingos Leite Pereira", "Domingos Leite Pereira", "Domingos Pereira"),
    (r"Alfredo Ernesto de Sá", "Alfredo de Sá Cardoso", "Sá Cardoso"),
    (r"Francisco José Fernandes", "Francisco José Fernandes Costa", "Fernandes Costa"),
    (r"António Maria Batista", "António Maria Batista", "António Maria Batista"),
    (r"José Ramos Preto", "José Ramos Preto", "Ramos Preto"),
    (r"António Maria da Silva", "António Maria da Silva", "António Maria da Silva"),
    (r"António Joaquim Granjo", "António Granjo", "António Granjo"),
    (r"Álvaro Xavier de Castro", "Álvaro de Castro", "Álvaro de Castro"),
    (r"Liberato", "Liberato Pinto", "Liberato Pinto"),
    (r"Tomé José", "Tomé de Barros Queirós", "Barros Queirós"),
    (r"Manuel Maria Coelho", "Manuel Maria Coelho", "Maria Coelho"),
    (r"Carlos Henrique", "Carlos Maia Pinto", "Maia Pinto"),
    (r"Francisco Pinto da Cunha", "Francisco Cunha Leal", "Cunha Leal"),
    (r"António Ginestal", "António Ginestal Machado", "Ginestal Machado"),
    (r"Alfredo Rodrigues Gaspar", "Alfredo Rodrigues Gaspar", "Rodrigues Gaspar"),
    (r"José Domingos dos Santos", "José Domingues dos Santos", "Domingues dos Santos"),
    (r"Vitorino", "Vitorino Guimarães", "Vitorino Guimarães"),
    (r"José Mendes Cabeçadas", "José Mendes Cabeçadas", "Mendes Cabeçadas"),
    (r"Manuel de Oliveira Gomes", "Manuel Gomes da Costa", "Gomes da Costa"),
    (r"António Óscar", "Óscar Carmona", "Carmona"),
    (r"José Vicente de Freitas", "José Vicente de Freitas", "Vicente de Freitas"),
    (r"Artur Ivens", "Artur Ivens Ferraz", "Ivens Ferraz"),
    (r"Domingos Augusto Alves", "Domingos Oliveira", "Domingos Oliveira"),
    (r"António de Oliveira Salazar", "António de Oliveira Salazar", "Salazar"),
    (r"Marcelo José", "Marcelo Caetano", "Marcelo Caetano"),
    (r"Anselmo", "Anselmo José Braamcamp", "Braamcamp"),
    (r"António Rodrigues Sampaio", "António Rodrigues Sampaio", "Rodrigues Sampaio"),
    (r"José Jorge Loureiro", "José Jorge Loureiro", "Loureiro"),
    (r"António José Guião", "António José Guião", "Guião"),
    (r"Junta Revolucionária", "Junta Revolucionária", "Junta"),
]
_M = "(" + "|".join(MESES) + ")"


def linhas(pagina: str) -> list[str]:
    t = re.sub(r"<(script|style)[\s\S]*?</\1>", "", pagina)
    t = re.sub(r"<(/?(?:p|h\d|li|div|br)\b[^>]*)>", "\n", t)
    return [x for x in (re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", "", y))).strip() for y in t.split("\n")) if x]


def periodo(t: str) -> tuple[str, str, bool]:
    """«de 14 a 23 de dezembro de 1918», «de julho de 1821 a novembro de 1821», «em 15 de janeiro de 1920» → início, fim, só o mês."""
    t = t.strip().rstrip(".").lower()
    if m := re.fullmatch(rf"em (\d+) de {_M} de (\d{{4}})", t):
        d = date(int(m[3]), MESES[m[2]], int(m[1])).isoformat()
        return d, d, False
    if m := re.fullmatch(rf"em (\d+) e (\d+) de {_M} de (\d{{4}})", t):
        return date(int(m[4]), MESES[m[3]], int(m[1])).isoformat(), date(int(m[4]), MESES[m[3]], int(m[2])).isoformat(), False
    m = re.fullmatch(rf"de (?:(\d+))?(?:(?: ?de)? ?{_M})?(?: de (\d{{4}}))? a (?:(\d+) (?:de )?)?{_M} de (\d{{4}})", t)
    if not m or not (m[1] or m[2]):
        raise ValueError(f"período: «{t}»")
    af, mf = int(m[6]), MESES[m[5]]
    ai, mi = int(m[3] or af), MESES[m[2]] if m[2] else mf
    return date(ai, mi, int(m[1] or 1)).isoformat(), date(af, mf, int(m[4] or 1)).isoformat(), not (m[1] and m[4])


def ler(pagina: str) -> list[dict]:
    fora: list[dict] = []
    regime = lado = None
    for x in linhas(pagina):
        if r := next((r for t, r in REGIMES if x == t), None):
            regime, lado = r, None
        elif "corrente absolutista" in x:
            lado = "a"
        elif "corrente liberal" in x:
            lado = "l"
        if regime is None or regime == "democracia":
            continue
        i = re.search(r",? (?:de|em) (?:\d{1,2} (?:de|a|e|%s) |(?:%s) de )" % ("|".join(MESES), "|".join(MESES)), x, re.I)
        p = next((p for p in PESSOAS if re.match(p[0], x)), None)
        if not i or not p:
            if i and "," in x[: i.start()] and not re.match(r"Rein|Reg", x):
                raise ValueError(f"chefe do Governo sem nome conhecido: «{x[:90]}»")
            continue
        cargo = x[: i.start()].split(",")[-1].strip() if "," in x[: i.start()] else ""
        for g in x[i.start():].lstrip(", ").split(";"):
            ini, fim, mes = periodo(g)
            fora.append({"pessoa": p[1], "curto": p[2], "cargo": cargo[:1].upper() + cargo[1:], "regime": regime, "inicio": ini, "fim": fim, **({"lado": lado} if lado else {}), **({"mes": True} if mes else {})})
    return fora


def conferir(g: list[dict]) -> None:
    if len(g) < 120 or g[0]["inicio"] != "1820-08-24" or g[-1]["fim"] != "1974-04-25":
        raise ValueError(f"chefes do Governo: {len(g)}, de {g[0]['inicio']} a {g[-1]['fim']}")
    for a in g:
        if a["fim"] < a["inicio"]:
            raise ValueError(f"datas trocadas: {a}")


def recolher(forcar: bool = False) -> bool:
    antes = json.loads(SAIDA.read_text(encoding="utf-8")) if SAIDA.exists() else {}
    agora = datetime.now(timezone.utc)
    if not forcar and antes.get("atualizado") and (agora - datetime.fromisoformat(antes["atualizado"].replace("Z", "+00:00"))).days < 30:
        print("Chefes do Governo: lidos há menos de um mês.")
        return False
    g = ler(Cliente(tempo_limite=60).obter(PAGINA).texto)
    conferir(g)
    SAIDA.write_text(json.dumps({"fonte": "Portal do Governo", "url": PAGINA, "atualizado": agora.strftime("%Y-%m-%dT%H:%M:%SZ"), "governos": g}, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"Chefes do Governo: {len(g)} governos, {len({x['pessoa'] for x in g})} pessoas.")
    return antes.get("governos") != g
