"""Os títulos das votações da ONU, em português curto.

A ONU publica‑os em inglês (e nas outras línguas oficiais, onde o português não está). Aqui dá‑se a cada votação
um título curto em português; o título oficial fica sempre guardado ao lado e é o que faz fé.

As traduções feitas à mão estão em data/organizacoes/titulos-onu.json. O que se repete e muda pouco (o
prolongamento de uma missão, a entrada de um país, o orçamento de um ano) faz‑se com as regras deste ficheiro, e por
isso as votações novas também ficam, quase todas, em português. Quando nenhuma regra serve, fica só o inglês.
"""

from __future__ import annotations

import json
import re
from functools import lru_cache
from pathlib import Path

FICHEIRO = Path(__file__).resolve().parents[2] / "data" / "organizacoes" / "titulos-onu.json"


@lru_cache(maxsize=1)
def guardados() -> dict[str, dict[str, str]]:
    return json.loads(FICHEIRO.read_text(encoding="utf-8"))


# ---------- Assembleia Geral ----------

def limpar(titulo: str) -> str:
    """O título oficial sem a cauda «: resolution / adopted by the General Assembly»."""
    t = re.sub(r"\s*:?\s*(resolution|decision|resolutions)s?\s*(\([^)]*\))?\s*/\s*(adopted|by).*$", "", titulo, flags=re.I)
    t = re.sub(r"\s*/\s*adopted by the General Assembly.*$", "", t)
    return re.sub(r"\s+", " ", t).strip(" .:")


def chave(titulo: str) -> str:
    return re.sub(r"[^a-z0-9]+", " ", limpar(titulo).lower()).strip()


def _anos(t: str) -> str | None:
    m = re.search(r"(\d{4})-(\d{4})", t)
    if m:
        return f"{m[1]}‑{m[2]}"
    m = re.search(r"\b(19|20)\d\d\b", t)
    return m[0] if m else None


REGRAS_AG = [
    (r"^Situation of human rights in (?!the (temporarily )?occupied)(.+)$", lambda m: (p := pais(m[2])) and f"Direitos humanos: {p}"),
    (r"^Admission of (.+?) to membership", lambda m: (p := pais(m[1])) and f"Novo membro da ONU: {p}"),
    (r"^Working Capital Fund", lambda m: f"Fundo de maneio da ONU para {_anos(m.string)}"),
    (r"^(Programme budget|Budget appropriations|Proposed programme budget|Questions relating to the (proposed )?programme budget)", lambda m: f"Orçamento da ONU para {_anos(m.string)}"),
    (r"^Revised estimates", lambda m: f"Orçamento da ONU revisto para {_anos(m.string)}"),
    (r"^International Day (of|for|against) ", lambda m: "Novo dia internacional"),
    (r"^Scope, modalities, format and organization", lambda m: "Organização de uma reunião de alto nível"),
    (r"^Status of internally displaced persons and refugees from Abkhazia", lambda m: "Deslocados e refugiados da Abcásia e da Ossétia do Sul, na Geórgia"),
    (r"^Global health and foreign policy", lambda m: "Saúde mundial e política externa"),
]


def da_assembleia(titulo: str, ordem: str = "") -> str | None:
    g = guardados()["assembleia"]
    if (t := g.get(chave(titulo))):
        return t
    limpo = limpar(titulo)
    for padrao, faz in REGRAS_AG:
        m = re.search(padrao, limpo, re.I)
        if m and (t := faz(m)) and "None" not in t:
            return t
    # À falta de melhor, o ponto da ordem de trabalhos, ou o começo do título, se já tiverem tradução
    return g.get(chave(ordem)) or g.get(chave(limpo.split(" : ")[0]))


# ---------- Conselho de Segurança ----------

def pais(ingles: str) -> str | None:
    return guardados()["paises"].get(re.sub(r"^[Tt]he ", "", ingles.strip()))


# O lugar ou o assunto, pela primeira destas palavras que aparecer no título ou na ordem de trabalhos
LUGARES = [(re.compile(a), b) for a, b in [
    (r"International Court of Justice|vacanc(y|ies) in the Int", "Tribunal Internacional de Justiça"),
    (r"[Aa]dmission of|applications? for membership|recommending .* membership", "Novos membros da ONU"),
    (r"Residual Mechanism", "Mecanismo dos tribunais penais"),
    (r"Tribunal for Rwanda|Criminal Tribunal.*Rwand", "Tribunal Penal para o Ruanda"),
    (r"Tribunal for the (F|f)ormer Yugoslavia|Tribunal.*Former Yugoslavia|\bICTY\b", "Tribunal Penal para a antiga Jugoslávia"),
    (r"Special Court for Sierra Leone", "Serra Leoa"),
    (r"Secretary-General.*(appoint|elect|term)|appointment of .*Secretary-General|tribute to .*Secretary", "Secretário‑geral da ONU"),
    (r"Southern Rhodesia|Rhodesia", "Rodésia"),
    (r"Namibia|South West Africa", "Namíbia"),
    (r"South Africa.*(Angola)|Angola", "Angola"),
    (r"Portug|territories under Portuguese", "Territórios sob administração portuguesa"),
    (r"Guinea-Bissau", "Guiné‑Bissau"),
    (r"Equatorial Guinea", "Guiné Equatorial"),
    (r"Mozambique", "Moçambique"),
    (r"East Timor|Timor", "Timor‑Leste"),
    (r"Cape Verde", "Cabo Verde"),
    (r"Cyprus|UNFICYP", "Chipre"),
    (r"Lebanon|UNIFIL|Lebanese|Hariri", "Líbano"),
    (r"Disengagement Observer|UNDOF|Golan", "Montes Golã"),
    (r"Western Sahara|MINURSO", "Sara Ocidental"),
    (r"Iraq and Kuwait|Kuwait", "Iraque e Kuwait"),
    (r"Iran and Iraq|Iraq and (the Islamic Republic of )?Iran|between Iran", "Guerra entre o Irão e o Iraque"),
    (r"UNSCOM|Iraq", "Iraque"),
    (r"hostages|Iran", "Irão"),
    (r"South Sudan|Abyei|UNISFA|UNMISS", "Sudão do Sul"),
    (r"Darfur|UNAMID|Sudan", "Sudão"),
    (r"Somalia|AMISOM|ATMIS|UNSOM|AUSSOM|Al-Shabaab", "Somália"),
    (r"Eritrea|Ethiopia", "Eritreia e Etiópia"),
    (r"Djibouti", "Jibuti"),
    (r"Democratic Republic of the Congo|MONUC|MONUSCO|Zaire|Congo", "Congo"),
    (r"Central African Republic|MINUSCA|MINURCA|BINUCA", "República Centro‑Africana"),
    (r"Chad", "Chade"),
    (r"Mali\b|MINUSMA", "Mali"),
    (r"Rwanda|UNAMIR", "Ruanda"),
    (r"Burundi", "Burundi"),
    (r"Liberia|UNMIL|UNOMIL", "Libéria"),
    (r"Sierra Leone|UNAMSIL|UNOMSIL", "Serra Leoa"),
    (r"C[oô]te d'Ivoire|Ivory Coast|UNOCI", "Costa do Marfim"),
    (r"Liby", "Líbia"),
    (r"Gambia", "Gâmbia"),
    (r"Burkina", "Burquina Fasso"),
    (r"Great Lakes", "Região dos Grandes Lagos"),
    (r"Gulf of Guinea|piracy", "Pirataria"),
    (r"Sahel|G5", "Sahel"),
    (r"Lesotho", "Lesoto"),
    (r"Botswana", "Botsuana"),
    (r"Zambia", "Zâmbia"),
    (r"Seychelles", "Seicheles"),
    (r"Benin", "Benim"),
    (r"Senegal", "Senegal"),
    (r"Guinea\b", "Guiné"),
    (r"Tunisia", "Tunísia"),
    (r"Morocco", "Marrocos"),
    (r"Egypt.*(Israel|armistice|Suez|Sinai)|Suez|UN Emergency Force|Sinai", "Egito e Israel"),
    (r"Haiti|MINUSTAH|MINUJUSTH|BINUH", "Haiti"),
    (r"Dominican Republic", "República Dominicana"),
    (r"Guatemala", "Guatemala"),
    (r"El Salvador|ONUSAL", "El Salvador"),
    (r"Central America|ONUCA|Nicaragua", "América Central"),
    (r"Colombia", "Colômbia"),
    (r"Cuba", "Cuba"),
    (r"Falkland|Malvinas", "Ilhas Falkland (Malvinas)"),
    (r"Panama", "Panamá"),
    (r"Latin America", "América Latina"),
    (r"Grenada", "Granada"),
    (r"Guyana", "Guiana"),
    (r"Kosovo", "Kosovo"),
    (r"Bosnia|Bihac|Srebrenica|Sarajevo|EUFOR|SFOR|UNMIBH|Mostar", "Bósnia e Herzegovina"),
    (r"Croatia|Slavonia|UNTAES|Prevlaka|UNMOP|UNCRO", "Croácia"),
    (r"Macedonia|UNPREDEP", "Macedónia do Norte"),
    (r"Albania", "Albânia"),
    (r"Yugoslav|UNPROFOR|UN Protection Force|Serbia|Danube", "Antiga Jugoslávia"),
    (r"Georgia|Abkhazia|UNOMIG", "Geórgia"),
    (r"Nagorny|Azerbaijan|Armenia", "Alto Carabaque"),
    (r"Tajik|UNMOT", "Tajiquistão"),
    (r"Ukraine|MH17", "Ucrânia"),
    (r"Afghan|UNAMA|Taliban", "Afeganistão"),
    (r"Cambodia|UNTAC|Kampuchea", "Camboja"),
    (r"Thailand", "Tailândia"),
    (r"Malaysia", "Malásia"),
    (r"Comoros|Mayotte", "Comores"),
    (r"South East Asia", "Sudeste Asiático"),
    (r"bombing of China", "China"),
    (r"Nepal", "Nepal"),
    (r"Democratic People's Republic of Korea|DPRK|North Korea", "Coreia do Norte"),
    (r"Korea", "Coreia"),
    (r"Indonesia|Netherlands", "Indonésia"),
    (r"Myanmar", "Mianmar"),
    (r"Kashmir|India|Pakistan", "Índia e Paquistão"),
    (r"Viet", "Vietname"),
    (r"Formosa|Taiwan", "Taiwan"),
    (r"Laos", "Laos"),
    (r"Bangladesh", "Bangladeche"),
    (r"Trust(eeship)? Agreement|Trusteeship|Pacific Islands|Palau", "Territórios sob tutela"),
    (r"Yemen|Houthi|Red Sea|Hodei", "Iémen"),
    (r"Syria.*Israel|Israel.*Syria", "Síria e Israel"),
    (r"Syria", "Síria"),
    (r"Jordan.*Israel|Israel.*Jordan", "Jordânia e Israel"),
    (r"Jordan\b", "Jordânia"),
    (r"Palestin|Gaza|Israel|Jerusalem|[Oo]ccupied (Arab )?territor|Arab territories|Hebron|West Bank|Middle East|cease-fire|truce|Mediator|armistice", "Israel e Palestina"),
    (r"Oman", "Omã"),
    (r"Hyderabad", "Haiderabade"),
    (r"apartheid|South Africa", "África do Sul"),
    (r"Lockerbie|Pan Am", "Líbia"),
    (r"Greek|Greece|Balkan", "Grécia"),
    (r"Corfu", "Canal de Corfu"),
    (r"Spain|Spanish", "Espanha"),
    (r"Trieste", "Trieste"),
    (r"Berlin|Germany", "Alemanha"),
    (r"Hungar", "Hungria"),
    (r"Czechoslovak", "Checoslováquia"),
    (r"San Marino", "São Marinho"),
    (r"Liechtenstein", "Listenstaine"),
    (r"Switzerland", "Suíça"),
    (r"chemical weapon", "Armas químicas"),
    (r"nuclear|[Nn]on-prolif|atomic|weapons of mass|1540", "Armas nucleares e de destruição maciça"),
    (r"terroris|ISIL|Al-Qaida|foreign fighters", "Terrorismo"),
    (r"women|Women", "Mulheres, paz e segurança"),
    (r"children|Children", "Crianças e conflitos armados"),
    (r"civilians", "Proteção de civis"),
    (r"journalists", "Proteção dos jornalistas"),
    (r"HIV|Ebola|COVID|health", "Saúde e segurança"),
    (r"youth", "Jovens, paz e segurança"),
    (r"small arms|light weapons|explosives|armament|landmine|mine action", "Armas"),
    (r"peacekeep|peace-keep|troop-contrib|Blue Helmet", "Missões de paz"),
    (r"peacebuilding|sustaining peace", "Consolidação da paz"),
    (r"cyber|artificial", "Tecnologia e segurança"),
    (r"sanctions", "Sanções"),
    (r"crimin|trafficking|organized crime", "Crime organizado"),
    (r"climate|water", "Clima e segurança"),
    (r"Africa", "África"),
    (r"rules of procedure|languages|agenda|Committee of Experts|working", "Funcionamento do Conselho"),
    (r"Charter|regional organi", "Carta da ONU"),
    (r"Venezuela", "Venezuela"),
    (r"Threats to international peace", "Ameaças à paz e à segurança"),
    (r"Maintenance of international peace|responsibility of the Security Council", "Manutenção da paz e da segurança"),
    (r"maritime|ships?|vessel", "Segurança marítima"),
    (r"Secretary-General", "Secretário‑geral da ONU"),
]]
TEMAS = {"América Latina", "Armas", "Armas nucleares e de destruição maciça", "Carta da ONU", "Clima e segurança", "Consolidação da paz", "Crianças e conflitos armados", "Crime organizado", "Funcionamento do Conselho", "Jovens, paz e segurança", "Missões de paz", "Mulheres, paz e segurança", "Pirataria", "Proteção de civis", "Proteção dos jornalistas", "Sanções", "Saúde e segurança", "Segurança marítima", "Tecnologia e segurança", "Terrorismo", "África"}

# O que se decidiu, pela primeira destas expressões que aparecer no título
ACOES = [(re.compile(a, re.I), b) for a, b in [
    (r"recommending.*admission|application.*membership|admission of new", "candidaturas à entrada na ONU"),
    (r"(date|dates) of (an )?election", "data da eleição de juízes"),
    (r"election of (members|a member|judges)", "eleição de juízes"),
    (r"International Court of Justice.*(vacanc)|vacanc.*International Court", "vaga de juiz"),
    (r"appointment of the Prosecutor|appoint.*Prosecutor", "nomeação do procurador"),
    (r"(list of candidates|nominat|candidates).*(judges)|judges.*(candidates|nominat)", "candidatos a juízes"),
    (r"judge", "mandatos dos juízes"),
    (r"(appointment|recommendation|recommending).*(Secretary-General)|Secretary-General.*(term|appoint)", "nomeação do secretário‑geral"),
    (r"(Panel of Experts|Group of Experts|Monitoring Group|Monitoring Team|Panel).*(until|extension|renewal|mandate|term)|(extension|renewal|renewing|extending).*(Panel of Experts|Group of Experts|Monitoring Group|Panel|Monitoring Mechanism)", "prolongamento das sanções e do painel de peritos"),
    (r"(extension|renewal|extending|renewing|prolong|continu)\w*.*(sanction|embargo|measures|arms|travel ban|assets)", "prolongamento das sanções"),
    (r"(terminat|lifting|lift|suspension|easing|ending|removal|adjust)\w*.*(sanction|embargo|prohibition|measures|assets)", "levantamento ou alívio de sanções"),
    (r"(establish|imposition|imposing|impos)\w*.*(sanction|embargo|ban on|arms)|arms embargo", "sanções e embargo de armas"),
    (r"sanctions|embargo|assets|petroleum|oil-for-food|Oil-for-Food", "sanções"),
    (r"Gang Suppression Force|Multinational Security Support", "autorização a uma força internacional"),
    (r"(authoriz|extension|extending|renewal)\w*.*(multinational|African Union|ISAF|International Security Assistance|EUFOR|SFOR|stabilization force|KFOR|Member States|regional organizations|AMISOM|ATMIS|European Union|French forces)", "autorização a uma força internacional"),
    (r"(increase|enlarge|expan|reinforc|strengthen|increasing|authorized strength|additional)\w*.*(mandate|force|troop|strength|personnel|mission|UN\w+)", "reforço da missão da ONU"),
    (r"(extension|renewal|extending|renewing|extends|renews|prolong|continuation|continuing)\w*.*(mandate|station|deploy|Mission|Force|Office|Operation|UN\w+|Group|authoriz|presence|period)|mandate.*until", "prolongamento da missão da ONU"),
    (r"(terminat|withdraw|drawdown|closure|liquidat|reduction|conclusion|reconfigur|ending|dissol)\w*.*(mission|mandate|force|UN\w+|office|presence|component|personnel|troop)", "retirada ou redução da missão da ONU"),
    (r"(establish|creation|creating|deploy|dispatch|sending|setting up|organization of)\w*.*(mission|force|office|UN\w+|observer|operation|commission|committee|group|tribunal|mechanism|team|sub-committee|subcommittee)", "criação de uma missão ou comissão"),
    (r"settlements? polic|Israeli settlement|settlement(s)? in the .*(Arab|occupied)", "colonatos israelitas"),
    (r"massacre|air raid|\braids?\b|assassinat|\bkilling|bombing|invasion", "ataques e violência"),
    (r"cease-?fire|cessation of hostilit|cessation of all|truce|armistice|cessation", "cessar‑fogo"),
    (r"withdraw(al|ing)? of", "retirada de forças"),
    (r"(peace|political) (agreement|settlement|process|plan|accord)|agreement|accord|settlement|negotiat|good offices|reconciliation", "acordo e negociações de paz"),
    (r"humanitarian|refugee|relief|displaced|civilian", "ajuda humanitária e proteção de civis"),
    (r"election|referendum|constitution|self-determination|independence|transition", "eleições e transição política"),
    (r"human rights|genocide|massacre|crimes|violence|killing|assassinat|attack|aggression|invasion|raids?|armed|military|incursion|bomb|shelling|violation|hostage|terror", "ataques e violência"),
    (r"report|investigat|inquiry|observer|mission", "relatórios e investigação"),
]]


def descricao(texto: str) -> str:
    """O que a ONU escreve entre parênteses retos a seguir ao número da resolução."""
    m = re.search(r"\[(.*)\]\s*$", texto or "")
    return (m[1] if m else re.sub(r"^Security Council resolution \d+ ?\(\d+\)\s*", "", texto or "")).strip()


def do_projeto(codigo: str, assunto: str, ordem: str = "") -> str | None:
    """Um projeto que não passou: a ONU só dá o assunto, em duas ou três palavras."""
    return guardados()["projetos"].get(codigo) or lugar(assunto, ordem)


def lugar(titulo: str, ordem: str = "") -> str | None:
    return next((nome for t in (titulo or "", ordem or "") for padrao, nome in LUGARES if padrao.search(t)), None)


def do_conselho(titulo: str, ordem: str = "") -> str | None:
    t = titulo or ""
    if (feito := guardados()["conselho"].get(t)):
        return feito
    if (m := re.search(r"^on (?:the )?admission of (.+?) to membership", t, re.I)):
        return f"Novo membro da ONU: {p}" if (p := pais(m[1])) else "Novos membros da ONU"
    onde = lugar(t, ordem)
    if onde is None:
        return None
    if re.match(r"on the situation (in|between)", t):
        return f"{onde}: a situação"
    if onde == "Secretário‑geral da ONU":
        return "Nomeação do secretário‑geral da ONU" if re.search("appoint|recommend|term", t, re.I) else onde
    acao = next((nome for padrao, nome in ACOES if padrao.search(t)), None)
    if onde in TEMAS or acao is None:
        return onde
    if onde.startswith("Tribunal Penal") and "missão" in acao:
        acao = "mandato e organização"
    sigla = re.search(r"\(([A-Z][A-Za-z/]{3,9})\)", t)
    return f"{onde}: {acao}{f' ({sigla[1]})' if sigla and acao.endswith('missão da ONU') else ''}"
