"""Os filtros de cada indicador do Eurostat com página própria: sexo, idade, escolaridade, setor… tal como a tabela de origem os tem.

O catálogo (catalogo/series.yaml) guarda uma combinação de cada tabela: quase sempre o total. Aqui pergunta-se à tabela que outras
categorias têm valores para Portugal e grava-se a lista, em português e com o último valor de cada uma, em data/filtros/eurostat.json. A página do indicador
mostra esses filtros e lê as séries no próprio Eurostat (web/components/filtros/EvolucaoFiltros.tsx).

Só entram categorias com nome em português neste ficheiro: as que faltarem ficam de fora e são escritas no relatório.
"""

from __future__ import annotations

import json
import re
from pathlib import Path

import yaml

from .rede import Cliente

RAIZ = Path(__file__).resolve().parents[2]
CATALOGO = RAIZ / "catalogo" / "series.yaml"
SAIDA = RAIZ / "data" / "filtros" / "eurostat.json"
CATALOGO_BASE = RAIZ / "catalogo" / "eurostat-indicadores.json"
SAIDA_BASE = RAIZ / "data" / "filtros" / "eurostat-base.json"
URL = "https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/"

# Dimensões que dividem o mesmo indicador (as outras, como na_item ou unit, dizem o que ele é e ficam como estão)
NOMES_DIM = {
    "sex": "Sexo", "age": "Idade", "isced11": "Escolaridade", "wstatus": "Situação no trabalho", "rskpovth": "Rendimento", "hhcomp": "Agregado familiar",
    "quant_inc": "Escalão de rendimento", "citizen": "Nacionalidade", "c_birth": "País de nascimento", "nace_r2": "Atividade económica",
    "nace_r2_1": "Atividade económica", "sizeclas": "Dimensão da empresa", "size_emp": "Dimensão da empresa", "isco08": "Profissão", "ind_type": "Grupo",
    "cofog99": "Função", "coicop18": "Bens e serviços", "partner": "País parceiro", "tenure": "Regime de ocupação", "icd10": "Causa de morte",
    "reason": "Motivo", "levels": "Estado de saúde", "siec": "Fonte de energia", "nrg_cons": "Escalão de consumo", "iccs": "Tipo de crime",
    "terrtypo": "Tipo de território", "hhtyp": "Agregado familiar", "iscedf13": "Área de estudo", "nabs07": "Objetivo", "mot_nrg": "Combustível",
    "vehicle": "Tipo de veículo", "worktime": "Tempo de trabalho", "purchase": "Tipo de casa", "duration": "Tempo desde o curso", "frequenc": "Frequência",
    "tax": "Impostos", "prof_pos": "Função", "tra_mode": "Meio de transporte", "tra_infr": "Tipo de via", "hlth_hle": "A partir de que idade",
    "hlthcare": "Tipo de cuidados", "icha11_hf": "Quem paga", "mortalit": "Tipo", "applicant": "Tipo de pedido",
    "wst_oper": "Destino", "sectperf": "Quem investiga", "coop_ptn": "Contagem", "sector2": "Quem recebe a garantia", "lcstruct": "Componente do custo",
    "n_tracks": "Número de vias", "aquaenv": "Tipo de água", "facility": "Tipo de cama", "sitc06": "Tipo de produto", "sector": "Quem gasta e recebe", "na_item": "Tipo de imposto",
}

SEXO = {"T": "Total", "M": "Homens", "F": "Mulheres"}
SITUACAO = {"EMP": "Empregados", "SAL": "Trabalhadores por conta de outrem", "NSAL": "Empregados, exceto por conta de outrem", "SELF": "Trabalhadores por conta própria",
            "SELF_S": "Por conta própria, com empregados", "SELF_NS": "Por conta própria, sem empregados", "CFAM": "Trabalhadores familiares", "POP": "População",
            "NEMP": "Sem emprego", "UNE": "Desempregados", "RET": "Reformados", "INAC_OTH": "Outros inativos", "INAC": "Inativos",
            "WANT": "Gostariam de trabalhar", "NWANT": "Não querem trabalhar", "PRACT": "Em exercício", "PACT": "Profissionalmente ativos", "LIC": "Com licença para exercer"}
ESCOLARIDADE = {"TOTAL": "Todos os níveis", "ED0-2": "Até ao 3.º ciclo", "ED3_4": "Secundário", "ED5-8": "Ensino superior", "ED3-8": "Secundário ou superior",
                "ED34_44": "Secundário científico-humanístico", "ED35_45": "Secundário profissional", "ED02": "Pré-escolar", "ED1": "1.º e 2.º ciclos",
                "ED1_2": "Ensino básico", "ED2": "3.º ciclo", "ED3": "Secundário", "ED5": "Curso técnico superior profissional", "ED6": "Licenciatura",
                "ED7": "Mestrado", "ED8": "Doutoramento", "ED6-8": "Licenciatura, mestrado ou doutoramento", "ED0": "Creche e pré-escolar",
                "ED1-3": "Básico e secundário", "ED35": "Secundário profissional", "ED34": "Secundário científico-humanístico"}
POBREZA = {"TOTAL": "Total", "A_60": "Acima do limiar de pobreza", "B_60": "Abaixo do limiar de pobreza"}
LIMIARES = {"B_40": "Limiar de 40 % da mediana", "B_50": "Limiar de 50 % da mediana", "B_60": "Limiar de 60 % da mediana", "B_70": "Limiar de 70 % da mediana"}
AGREGADO = {"TOTAL": "Todos os agregados", "M1": "Homem sozinho", "F1": "Mulher sozinha", "A1": "Pessoa sozinha", "A1_LT65": "Pessoa sozinha com menos de 65 anos",
            "A1_GE65": "Pessoa sozinha com 65 ou mais anos", "A1_DCH": "Um adulto com crianças", "A2": "Dois adultos", "A2_2LT65": "Dois adultos com menos de 65 anos",
            "A2_GE1_GE65": "Dois adultos, um com 65 ou mais anos", "A2_DCH1": "Dois adultos com uma criança", "A2_DCH2": "Dois adultos com duas crianças",
            "A2_DCH_GE3": "Dois adultos com três ou mais crianças", "A_GE3": "Três ou mais adultos", "A_GE3_DCH": "Três ou mais adultos com crianças",
            "DCH": "Agregados com crianças", "NDCH": "Agregados sem crianças", "A2_DCH": "Dois adultos com crianças", "ALL_NDCH": "Agregados sem crianças",
            "ALL_DCH": "Agregados com crianças", "HH_DEG1": "Em cidades", "HH_DEG2": "Em vilas e subúrbios", "HH_DEG3": "Em zonas rurais"}
ATIVIDADE = {
    "TOTAL": "Todas as atividades", "A": "Agricultura, silvicultura e pesca", "B-E": "Indústria e energia", "B": "Indústrias extrativas", "C": "Indústria transformadora",
    "D": "Eletricidade e gás", "E": "Água, saneamento e resíduos", "F": "Construção", "G-I": "Comércio, transportes, alojamento e restauração",
    "G": "Comércio e reparação de veículos", "H": "Transportes e armazenagem", "I": "Alojamento e restauração", "J": "Informação e comunicação",
    "K": "Finanças e seguros", "L": "Imobiliário", "M_N": "Atividades profissionais e administrativas", "M": "Atividades profissionais e técnicas",
    "N": "Atividades administrativas e de apoio", "O-Q": "Administração pública, educação e saúde", "O": "Administração pública e defesa", "P": "Educação",
    "Q": "Saúde e apoio social", "R-U": "Artes, lazer e outros serviços", "R": "Artes, espetáculos e lazer", "S": "Outros serviços",
    "B-S_X_O": "Indústria, construção e serviços", "B-S_X_O_S94": "Indústria, construção e serviços", "B-N": "Economia empresarial", "G-N": "Serviços às empresas", "P-S": "Educação, saúde, artes e outros serviços",
    "B-F": "Indústria e construção", "MIG_ING": "Bens intermédios", "MIG_NRG": "Energia", "MIG_CAG": "Bens de investimento", "MIG_COG": "Bens de consumo",
    "MIG_DCOG": "Bens de consumo duradouros", "MIG_NDCOG": "Bens de consumo não duradouros", "B-E36": "Indústria e energia",
}
ATIVIDADE_21 = {"A-T": "Todas as atividades", "B-T": "Indústria, construção e serviços", "B-O": "Economia empresarial", "B-F": "Indústria e construção", "B-E": "Indústria e energia",
                "C": "Indústria transformadora", "F": "Construção", "G": "Comércio", "H": "Transportes e armazenagem", "I": "Alojamento e restauração",
                "J": "Edição, audiovisual e conteúdos", "K": "Telecomunicações e informática", "L": "Finanças e seguros", "N": "Atividades profissionais e técnicas",
                "O": "Atividades administrativas e de apoio", "P": "Administração pública e defesa", "Q": "Educação", "R": "Saúde e apoio social",
                "S": "Artes, desporto e lazer", "T": "Outros serviços"}
PROFISSAO = {"TOTAL": "Todas as profissões", "OC1": "Dirigentes e gestores", "OC2": "Especialistas", "OC3": "Técnicos de nível intermédio", "OC4": "Pessoal administrativo",
             "OC5": "Serviços pessoais, segurança e vendas", "OC6": "Agricultores e pescadores qualificados", "OC7": "Operários e artífices",
             "OC8": "Operadores de máquinas", "OC9": "Trabalhadores não qualificados", "OC0": "Forças armadas",
             "OC2612A": "Juízes", "OC5412": "Polícias", "PRISA": "Pessoal das prisões", "PRISJ": "Pessoal dos centros educativos de jovens"}
FUNCAO = {
    "GF01": "Serviços gerais das administrações públicas", "GF0107": "Juros da dívida pública", "GF02": "Defesa", "GF03": "Segurança e ordem pública",
    "GF0301": "Polícia", "GF0302": "Bombeiros e proteção civil", "GF0303": "Tribunais", "GF0304": "Prisões", "GF04": "Assuntos económicos", "GF0402": "Agricultura e pescas",
    "GF0403": "Combustíveis e energia", "GF0405": "Transportes", "GF05": "Proteção do ambiente", "GF0501": "Gestão de resíduos", "GF0502": "Águas residuais",
    "GF0504": "Biodiversidade e paisagem", "GF06": "Habitação e serviços coletivos", "GF0601": "Habitação", "GF0602": "Desenvolvimento urbano", "GF0603": "Abastecimento de água",
    "GF0604": "Iluminação pública", "GF07": "Saúde", "GF0701": "Medicamentos e equipamento médico", "GF0702": "Consultas e tratamentos sem internamento",
    "GF0703": "Hospitais", "GF0704": "Saúde pública", "GF08": "Desporto, cultura e religião", "GF0801": "Desporto e lazer", "GF0802": "Cultura",
    "GF0803": "Rádio, televisão e edição", "GF09": "Educação", "GF0901": "Pré-escolar e 1.º ciclo", "GF0902": "2.º e 3.º ciclos e secundário",
    "GF0904": "Ensino superior", "GF10": "Proteção social", "GF1001": "Doença e invalidez", "GF1002": "Velhice", "GF1003": "Sobrevivência",
    "GF1004": "Família e crianças", "GF1005": "Desemprego", "GF1006": "Apoio à habitação", "GF1007": "Exclusão social"}
PRECOS = {
    "TOTAL": "Todos os bens e serviços", "CP01": "Alimentação e bebidas não alcoólicas", "CP011": "Alimentação", "CP012": "Bebidas não alcoólicas",
    "CP02": "Bebidas alcoólicas e tabaco", "CP021": "Bebidas alcoólicas", "CP023": "Tabaco", "CP03": "Vestuário e calçado", "CP031": "Vestuário", "CP032": "Calçado",
    "CP04": "Habitação, água, eletricidade e gás", "CP041": "Rendas das casas", "CP043": "Reparação e manutenção da casa", "CP044": "Água e serviços da habitação",
    "CP045": "Eletricidade, gás e outros combustíveis", "CP05": "Equipamento e manutenção da casa", "CP051": "Mobiliário", "CP052": "Têxteis para a casa",
    "CP053": "Eletrodomésticos", "CP054": "Louças e utensílios", "CP055": "Ferramentas para a casa e o jardim", "CP056": "Limpeza e manutenção corrente", "CP06": "Saúde",
    "CP061": "Medicamentos e produtos de saúde", "CP062": "Consultas e tratamentos", "CP063": "Internamento", "CP07": "Transportes", "CP071": "Compra de veículos",
    "CP072": "Combustíveis, peças e reparações", "CP073": "Transportes de passageiros", "CP08": "Informação e comunicação", "CP081": "Equipamento de informação e comunicação",
    "CP083": "Serviços de informação e comunicação", "CP09": "Lazer, desporto e cultura", "CP093": "Jardinagem e animais de estimação", "CP094": "Serviços de lazer",
    "CP096": "Serviços culturais", "CP097": "Jornais, livros e papelaria", "CP098": "Férias organizadas", "CP10": "Educação", "CP101": "Creche, pré-escolar e 1.º ciclo",
    "CP102": "Ensino secundário", "CP104": "Ensino superior", "CP11": "Restaurantes e alojamento", "CP111": "Restaurantes e cafés", "CP112": "Alojamento",
    "CP12": "Seguros e serviços financeiros", "CP121": "Seguros", "CP122": "Serviços financeiros", "CP13": "Cuidados pessoais e outros", "CP131": "Cuidados pessoais",
    "GD": "Bens", "SERV": "Serviços", "NRG": "Energia", "FOOD": "Alimentação, bebidas alcoólicas e tabaco", "FOOD_NP": "Alimentos não transformados",
    "FOOD_P": "Alimentos transformados, álcool e tabaco", "IGD_NNRG": "Bens industriais sem energia", "TOT_X_NRG_FOOD": "Sem energia, alimentação, álcool e tabaco",
    "TOT_X_NRG": "Sem energia", "AP": "Preços administrados", "SERV_HOUS": "Serviços da habitação", "SERV_TRA": "Serviços de transporte",
    "SERV_COM": "Serviços de comunicações", "SERV_REC": "Serviços de lazer e cuidados pessoais"}
CAUSAS = {
    "TOTAL": "Todas as causas", "A-R_V-Y": "Todas as causas", "A_B": "Doenças infecciosas e parasitárias", "A15-A19_B90": "Tuberculose", "B15-B19_B942": "Hepatite viral", "B20-B24": "VIH/sida",
    "C": "Cancro", "C00-C14": "Cancro da boca e da faringe", "C15": "Cancro do esófago", "C16": "Cancro do estômago", "C18-C21": "Cancro do cólon e do reto",
    "C22": "Cancro do fígado", "C25": "Cancro do pâncreas", "C32": "Cancro da laringe", "C33_C34": "Cancro do pulmão", "C43": "Melanoma", "C50": "Cancro da mama",
    "C53": "Cancro do colo do útero", "C54_C55": "Cancro do corpo do útero", "C56": "Cancro do ovário", "C61": "Cancro da próstata", "C64": "Cancro do rim",
    "C67": "Cancro da bexiga", "C70-C72": "Cancro do cérebro", "C73": "Cancro da tiroide", "C81-C86": "Linfomas", "C91-C95": "Leucemia", "E": "Doenças endócrinas, nutricionais e metabólicas",
    "E10-E14": "Diabetes", "F": "Perturbações mentais e do comportamento", "F01_F03": "Demência", "F10": "Perturbações ligadas ao álcool", "TOXICO": "Toxicodependência",
    "G_H": "Doenças do sistema nervoso", "G20": "Doença de Parkinson", "G30": "Doença de Alzheimer", "I": "Doenças do aparelho circulatório",
    "I20-I25": "Doença isquémica do coração", "I21_I22": "Enfarte agudo do miocárdio", "I30-I51": "Outras doenças do coração", "I60-I69": "Doenças cerebrovasculares (AVC)",
    "J": "Doenças do aparelho respiratório", "J09-J11": "Gripe", "J12-J18": "Pneumonia", "J40-J47": "Doenças respiratórias crónicas", "J45_J46": "Asma",
    "K": "Doenças do aparelho digestivo", "K25-K28": "Úlcera", "K70_K73_K74": "Doença crónica do fígado", "L": "Doenças da pele", "M": "Doenças dos ossos e dos músculos",
    "N": "Doenças do aparelho geniturinário", "N00-N29": "Doenças do rim", "O": "Gravidez, parto e puerpério", "P": "Afeções do período perinatal", "Q": "Malformações congénitas",
    "R95": "Morte súbita do lactente", "U071": "COVID-19", "U_COV19": "COVID-19", "V01-Y89": "Causas externas", "ACC": "Acidentes", "V_Y85": "Acidentes de transporte", "V": "Acidentes de transporte",
    "W00-W19": "Quedas", "W65-W74": "Afogamento", "X40-X49": "Intoxicação acidental", "X85-Y09_Y871": "Agressões", "X60-X84_Y870": "Suicídio",
    "A00-A09": "Infeções intestinais", "SEPSIS": "Sépsis", "I10-I13_I15": "Doenças hipertensivas", "I71": "Aneurisma da aorta",
    "J40-J44": "Doença pulmonar obstrutiva crónica", "N17-N19": "Insuficiência renal", "K35-K38": "Doenças do apêndice", "B50-B54": "Malária", "A39": "Infeção meningocócica"}
GRUPOS = {
    "IND_TOTAL": ("Todas as pessoas", ""),
    "M_Y16_74": ("Homens", "Sexo"), "F_Y16_74": ("Mulheres", "Sexo"),
    "Y16_24": ("Dos 16 aos 24 anos", "Idade"), "Y25_34": ("Dos 25 aos 34 anos", "Idade"), "Y35_44": ("Dos 35 aos 44 anos", "Idade"), "Y45_54": ("Dos 45 aos 54 anos", "Idade"),
    "Y55_64": ("Dos 55 aos 64 anos", "Idade"), "Y65_74": ("Dos 65 aos 74 anos", "Idade"),
    "I0_2": ("Até ao 3.º ciclo", "Escolaridade"), "I3_4": ("Secundário", "Escolaridade"), "I5_8": ("Ensino superior", "Escolaridade"),
    "SAL_SELF_FAM": ("Empregados", "Situação"), "UNE": ("Desempregados", "Situação"), "STUD": ("Estudantes", "Situação"), "RETIR_OTHER": ("Reformados e inativos", "Situação"),
    "CC_NAT": ("Com nacionalidade portuguesa", "Nacionalidade"), "CC_FOR": ("Estrangeiros", "Nacionalidade"),
    "IND_DEG1": ("Em cidades", "Onde vivem"), "IND_DEG2": ("Em vilas e subúrbios", "Onde vivem"), "IND_DEG3": ("Em zonas rurais", "Onde vivem"),
    "IND_DCH": ("Com crianças em casa", "Agregado"), "IND_NO_DCH": ("Sem crianças em casa", "Agregado"),
}
ENERGIA = {"TOTAL": "Total", "C0000X0350-0370": "Carvão", "C0000": "Carvão", "G3000": "Gás natural", "O4000XBIO": "Petróleo e derivados", "RA000": "Renováveis", "RA100": "Hídrica", "RA200": "Geotérmica",
           "RA300": "Eólica", "RA310": "Eólica em terra", "RA320": "Eólica no mar", "RA400": "Solar", "RA410": "Solar térmica", "RA420": "Solar fotovoltaica", "N900H": "Nuclear", "N9000": "Nuclear e outros",
           "E7000": "Eletricidade", "H8000": "Calor", "BIOE": "Bioenergia", "CF": "Combustíveis", "CF_R": "Biomassa, biogás e outros renováveis", "CF_NR_OTH": "Outros combustíveis não renováveis",
           "FE": "Combustíveis fósseis", "O4100_TOT": "Petróleo bruto", "O4652XR5210B": "Gasolina", "O4671XR5220B": "Gasóleo", "O4630": "GPL", "O4661XR5230B": "Combustível de aviação", "O4680": "Fuelóleo",
           "R5110-5150_W6000RI": "Lenha e outra biomassa sólida", "RA600": "Calor ambiente (bombas de calor)", "R5300": "Biogás", "W6100_6220": "Resíduos não renováveis", "G3200": "Gás natural liquefeito", "HYD": "Hidrogénio"}
OUTRAS: dict[str, dict[str, str]] = {
    "sector": {"S13": "Todas as administrações públicas", "S13_S212": "Todas as administrações públicas e a UE", "S1311": "Administração central", "S1313": "Administração regional e local", "S1314": "Segurança Social"},
    "sex": SEXO, "wstatus": SITUACAO, "isced11": ESCOLARIDADE, "hhcomp": AGREGADO, "hhtyp": AGREGADO, "nace_r2": ATIVIDADE, "nace_r2_1": ATIVIDADE_21, "isco08": PROFISSAO,
    "cofog99": FUNCAO, "coicop18": PRECOS, "icd10": CAUSAS, "siec": ENERGIA,
    "quant_inc": {"TOTAL": "Todos os escalões", "QU1": "20 % com menos rendimento", "QU2": "2.º quinto", "QU3": "3.º quinto", "QU4": "4.º quinto", "QU5": "20 % com mais rendimento"},
    "c_birth": {"TOTAL": "Total", "NAT": "Nascidos em Portugal", "FOR": "Nascidos no estrangeiro", "EU27_2020_FOR": "Nascidos noutro país da UE", "NEU27_2020_FOR": "Nascidos fora da UE"},
    "sizeclas": {"TOTAL": "Todas as empresas", "0": "Sem empregados", "1-4": "De 1 a 4 empregados", "5-9": "De 5 a 9 empregados", "GE10": "10 ou mais empregados"},
    "size_emp": {"TOTAL": "Todas as empresas", "0-9": "Menos de 10 pessoas", "0_1": "Até 1 pessoa", "2-9": "De 2 a 9 pessoas", "10-19": "De 10 a 19 pessoas", "20-49": "De 20 a 49 pessoas",
                 "10-49": "De 10 a 49 pessoas", "50-249": "De 50 a 249 pessoas", "GE250": "250 ou mais pessoas", "GE10": "10 ou mais pessoas"},
    "tenure": {"TOTAL": "Todos", "OWN": "Casa própria", "OWN_L": "Casa própria com empréstimo", "OWN_NL": "Casa própria sem empréstimo", "RENT": "Casa arrendada",
               "RENT_MKT": "Renda a preço de mercado", "RENT_FR": "Renda reduzida ou casa cedida"},
    "reason": {"TXP_TFAR_WLIST": "Preço, distância ou lista de espera", "TXP": "Demasiado caro", "TFAR": "Demasiado longe", "WLIST": "Lista de espera", "NTIME": "Falta de tempo",
               "FEAR_DR_HSP": "Medo de médicos ou tratamentos", "HOPE": "Esperar para ver se passava", "GDOC_UNK": "Não conhecer um bom médico", "OTH": "Outro motivo"},
    "levels": {"VG_G": "Boa ou muito boa", "VGOOD": "Muito boa", "GOOD": "Boa", "FAIR": "Razoável", "BAD": "Má", "VBAD": "Muito má", "B_VB": "Má ou muito má"},
    "nrg_cons": {"TOT_KWH": "Todos os escalões", "KWH_LT1000": "Menos de 1000 kWh por ano", "KWH1000-2499": "De 1000 a 2499 kWh por ano", "KWH2500-4999": "De 2500 a 4999 kWh por ano",
                 "KWH5000-14999": "De 5000 a 14 999 kWh por ano", "KWH_GE15000": "15 000 kWh por ano ou mais", "GJ_LT20": "Menos de 20 GJ por ano", "GJ20-199": "De 20 a 199 GJ por ano",
                 "GJ_GE200": "200 GJ por ano ou mais"},
    "iccs": {"ICCS0101": "Homicídio voluntário", "ICCS020111": "Ofensa à integridade física grave", "ICCS020221": "Rapto e sequestro", "ICCS0301": "Violência sexual", "ICCS03011": "Violação",
             "ICCS03012": "Agressão sexual", "ICCS0302": "Exploração sexual", "ICCS0401": "Roubo", "ICCS0501": "Furto com intrusão", "ICCS05012": "Furto em residências", "ICCS0502": "Furto",
             "ICCS05021": "Furto de veículos", "ICCS0601": "Crimes ligados à droga", "ICCS0701": "Burla", "ICCS0703": "Corrupção", "ICCS07041": "Branqueamento de capitais",
             "ICCS0903": "Crimes informáticos", "ICCS09051": "Associação criminosa", "ICCS1001": "Crimes contra o ambiente"},
    "terrtypo": {"TOTAL": "Todo o país", "DEG3": "Zonas rurais"},
    "nabs07": {"TOTAL": "Todos os objetivos", "NABS01": "Exploração da Terra", "NABS02": "Ambiente", "NABS03": "Exploração do espaço", "NABS04": "Transportes e comunicações", "NABS05": "Energia",
               "NABS06": "Produção industrial e tecnologia", "NABS07": "Saúde", "NABS08": "Agricultura", "NABS09": "Educação", "NABS10": "Cultura, lazer e comunicação social",
               "NABS11": "Sistemas políticos e sociais", "NABS12": "Investigação nas universidades", "NABS13": "Investigação geral, fora das universidades", "NABS14": "Defesa"},
    "mot_nrg": {"TOTAL": "Todos", "ELC": "Elétricos", "PET": "Gasolina", "PET_X_HYB": "Gasolina, sem híbridos", "ELC_PET_HYB": "Híbridos a gasolina", "ELC_PET_PI": "Híbridos plug-in a gasolina",
                "DIE": "Gasóleo", "DIE_X_HYB": "Gasóleo, sem híbridos", "ELC_DIE_HYB": "Híbridos a gasóleo", "ELC_DIE_PI": "Híbridos plug-in a gasóleo", "GAS": "Gás natural", "LPG": "GPL",
                "HYD_FCELL": "Hidrogénio", "ALT": "Energias alternativas"},
    "vehicle": {"CAR": "Automóveis de passageiros", "VG_LE3P5": "Comerciais ligeiros", "LOR_GT3P5": "Camiões", "TRC": "Tratores rodoviários", "BUS_MCO_TRO": "Autocarros"},
    "worktime": {"TOTAL": "Total", "PT": "Tempo parcial", "FT": "Tempo completo"},
    "purchase": {"TOTAL": "Todas as casas", "DW_NEW": "Casas novas", "DW_EXST": "Casas existentes"},
    "duration": {"TOTAL": "Todos", "Y1-3": "De 1 a 3 anos", "Y_LE3": "Até 3 anos", "Y_GT3": "Mais de 3 anos", "Y_LE5": "Até 5 anos", "Y_GT5": "Mais de 5 anos"},
    "frequenc": {"USU": "Habitualmente", "SMT": "Às vezes", "NVR": "Nunca", "DAY": "Todos os dias", "WEEK": "Todas as semanas", "MTH": "Todos os meses", "LT1M": "Menos de uma vez por mês",
                 "NM12": "Não nos últimos 12 meses", "NVR_NM12": "Nunca, ou não nos últimos 12 meses"},
    "tax": {"I_TAX": "Com todas as taxas e impostos", "X_VAT": "Sem IVA", "X_TAX": "Sem taxas nem impostos", "ENV": "Todos os impostos ambientais", "NRG": "Sobre a energia", "TRA": "Sobre os transportes",
            "POL_RES": "Sobre a poluição e os recursos"},
    "prof_pos": {"TOTAL": "Todo o pessoal", "RSE": "Investigadores"},
    "tra_mode": {"RAIL": "Comboio", "ROAD": "Estrada", "RAIL_IWW_AVD": "Comboio e vias navegáveis"},
    "tra_infr": {"TOTAL": "Total", "RL_ELC": "Linhas eletrificadas", "RL_NELC": "Linhas por eletrificar", "MWAY": "Autoestradas", "RD_EUR": "Estradas europeias"},
    "hlth_hle": {"HLY_Y0": "Vida saudável à nascença", "HLY_Y50": "Vida saudável aos 50 anos", "HLY_Y65": "Vida saudável aos 65 anos", "LE_Y0": "Esperança de vida à nascença",
                 "LE_Y50": "Esperança de vida aos 50 anos", "LE_Y65": "Esperança de vida aos 65 anos"},
    "hlthcare": {"TOTAL": "Total", "SOM": "Cuidados gerais", "PSY": "Psiquiatria"},
    "facility": {"HBEDT": "Todas as camas", "HBEDT_CUR": "Cuidados agudos", "HBEDT_REH": "Reabilitação", "HBEDT_OTH": "Outras camas"},
    "icha11_hf": {"TOT_HF": "Todos", "HF1": "Estado e seguros obrigatórios", "HF11": "Estado", "HF12_13": "Subsistemas e seguros obrigatórios", "HF2": "Seguros voluntários e outros",
                  "HF21": "Seguros de saúde voluntários", "HF22": "Instituições sem fins lucrativos", "HF23": "Empresas", "HF3": "Famílias, do próprio bolso"},
    "mortalit": {"TOTAL": "Total", "PRVT": "Mortes que a prevenção evitaria", "TRT": "Mortes que o tratamento evitaria"},
    "applicant": {"TOTAL": "Todos os pedidos", "FRST": "Primeiro pedido", "SSEQ": "Pedido repetido"},
    "wst_oper": {"GEN": "Produzidos", "TRT": "Tratados", "DSP_L_OTH": "Aterro", "RCV_E": "Incineração com produção de energia", "DSP_I": "Incineração sem produção de energia",
                 "RCY": "Reciclagem e compostagem", "RCY_M": "Reciclagem", "RCY_C_D": "Compostagem", "PRP_REU": "Preparação para reutilização"},
    "sectperf": {"TOTAL": "Todos os setores", "BES": "Empresas", "GOV": "Estado", "HES": "Ensino superior", "PNP": "Instituições sem fins lucrativos"},
    "coop_ptn": {"APPL": "Pelo requerente", "INVT": "Pelo inventor"},
    "sector2": {"S1_S2": "Todos", "S11": "Empresas não financeiras", "S12": "Empresas financeiras", "S14_S15": "Famílias", "S2": "Resto do mundo"},
    "lcstruct": {"D1_D4_MD5": "Custo total", "D11": "Salários", "D12_D4_MD5": "Contribuições e outros custos"},
    "n_tracks": {"TOTAL": "Total", "1": "Via única", "GE2": "Via dupla ou mais"},
    "aquaenv": {"CST_EXC": "Praias de mar", "INL_EXC": "Rios, lagos e albufeiras"},
    "sitc06": {"TOTAL": "Todos os bens", "SITC0_1": "Alimentação, bebidas e tabaco", "SITC2_4": "Matérias-primas", "SITC3": "Energia", "SITC5": "Produtos químicos", "SITC6_8": "Outros produtos industriais",
               "SITC7": "Máquinas e veículos"},
    "iscedf13": {"TOTAL": "Todas as áreas", "F00": "Programas gerais", "F01": "Educação", "F02": "Artes e humanidades", "F03": "Ciências sociais, jornalismo e informação", "F04": "Gestão, economia e direito",
                 "F05": "Ciências naturais e matemática", "F06": "Tecnologias de informação", "F07": "Engenharia, indústria e construção", "F08": "Agricultura e veterinária", "F09": "Saúde e proteção social",
                 "F10": "Serviços"},
}
# Só na receita fiscal (gov_10a_taxag): os tipos de imposto
TIPOS_IMPOSTO = {
    "D2_D5_D91_D61_M_D995": "Todos os impostos e contribuições", "D2": "Impostos indiretos", "D211": "IVA", "D214A": "Impostos especiais de consumo", "D214B": "Imposto do selo",
    "D214C": "Impostos sobre transações (IMT)", "D214D": "Imposto sobre veículos (ISV)", "D214G": "Impostos sobre seguros", "D29A": "Impostos sobre imóveis (IMI)", "D5": "Impostos diretos",
    "D51A": "Imposto sobre o rendimento das pessoas (IRS)", "D51B": "Imposto sobre os lucros das empresas (IRC)", "D61": "Contribuições sociais",
    "D611": "Contribuições das entidades patronais", "D613": "Contribuições das famílias", "D91": "Impostos de capital"}
# Países e grupos de países (os nomes dos países vêm de web/lib/paisesMundo.ts, pelo código)
AGREGADOS_PAIS = {"TOTAL": "Total", "WORLD": "Mundo", "WRL_REST": "Resto do mundo", "EU27_2020": "União Europeia", "EXT_EU27_2020": "Fora da União Europeia", "FOR": "Estrangeiros", "NAT": "Portugueses",
                  "NEU27_2020_FOR": "De fora da União Europeia", "EU27_2020_FOR": "De outros países da União Europeia", "EXT_EU27_2020_FOR": "De fora da União Europeia", "STLS": "Apátridas", "FOR_STLS": "Todos os estrangeiros"}
MAX_CATEGORIAS = 60


def nome_idade(cod: str) -> str | None:
    if cod == "TOTAL":
        return "Todas as idades"
    if m := re.fullmatch(r"Y_?LT(\d+)", cod):
        return "Menos de 1 ano" if m[1] == "1" else f"Menos de {m[1]} anos"
    if m := re.fullmatch(r"Y_GE(\d+)", cod):
        return f"{m[1]} ou mais anos"
    if m := re.fullmatch(r"Y(\d+)-(\d+)", cod):
        return f"Dos {m[1]} aos {m[2]} anos"
    if m := re.fullmatch(r"Y(\d+)", cod):
        return "1 ano" if m[1] == "1" else f"{m[1]} anos"
    return None


# Os indicadores sem página própria (catalogo/eurostat-indicadores.json) vêm de tabelas resumidas do Eurostat, quase todas só com o
# total. Aqui diz-se a base de dados completa de onde sai cada uma e a combinação que dá o mesmo valor; antes de se gravar, confirma-se
# que os valores de Portugal são iguais nas duas em todos os anos (iguais_a_pagina).
_NET = {"unit": "PC_IND", "ind_type": "IND_TOTAL"}
BASES: dict[str, tuple[str, dict[str, str]]] = {
    "tin00093": ("isoc_ci_ifp_iu", {"indic_is": "I_IUX", **_NET}),
    "tin00094": ("isoc_ci_ac_i", {"indic_is": "I_IUEM", **_NET}),
    "tin00098": ("isoc_ci_ac_i", {"indic_is": "I_IUSELL", **_NET}),
    "tin00101": ("isoc_ci_ac_i", {"indic_is": "I_IHIF", **_NET}),
    "tin00102": ("isoc_ci_ac_i", {"indic_is": "I_IUJOB", **_NET}),
    "tin00103": ("isoc_ci_ac_i", {"indic_is": "I_IUOLC", **_NET}),
    "tin00127": ("isoc_ci_ac_i", {"indic_is": "I_IUSNET", **_NET}),
    "tin00110": ("isoc_ec_evaln2", {"indic_is": "E_ETURN", "unit": "PC_TURN", "size_emp": "GE10", "nace_r2": "C10-S951_X_K"}),
    "tin00111": ("isoc_ec_eseln2", {"indic_is": "E_ESELL", "unit": "PC_ENT", "size_emp": "GE10", "nace_r2": "C10-S951_X_K"}),
    "tesem040": ("nama_10_a10_e", {"unit": "PCH_PRE_PER", "na_item": "EMP_DC", "nace_r2": "TOTAL"}),
    "tesem050": ("lfsi_emp_a", {"indic_em": "EMP_LFS", "unit": "PC_POP", "age": "Y55-64", "sex": "T"}),
    "tesem070": ("lfsa_ergaed", {"unit": "PC", "age": "Y20-29", "sex": "T", "isced11": "TOTAL"}),
    "tesem080": ("lfsa_ergaed", {"unit": "PC", "age": "Y20-64", "sex": "T", "isced11": "ED0-2"}),
    "tesem090": ("lfsa_ergan", {"unit": "PC", "age": "Y20-64", "sex": "T", "citizen": "NEU27_2020_FOR"}),
    "tesem210": ("ilc_li04", {"statinfo": "MED_EI", "wstatus": "UNE", "rskpovth": "B_60", "sex": "T", "age": "Y_GE18", "unit": "PC"}),
    "tespm100": ("ilc_pnp3", {"sex": "T", "unit": "PC"}),
    "tespn020": ("ilc_pnp2", {"sex": "T", "age": "Y_GE65"}),
    "tepsr_spi110": ("ilc_li02", {"statinfo": "MED_EI", "rskpovth": "B_60", "sex": "T", "age": "Y_LT18", "unit": "PC"}),
    "tsc00006": ("rd_p_femres", {"sectperf": "TOTAL", "unit": "PC_FTE"}),
    "tps00103": ("spr_exp_pens", {"unit": "PC_GDP", "spdepm": "TOTAL", "spdepb": "TOTAL"}),
    "tps00151": ("ilc_li07", {"statinfo": "MED_EI", "rskpovth": "B_60", "unit": "PC", "sex": "T", "age": "Y_GE18", "isced11": "ED0-2"}),
    "tps00170": ("migr_resfirst", {"unit": "PER", "duration": "TOTAL", "citizen": "TOTAL", "reason": "TOTAL"}),
    "tps00178": ("migr_pop3ctb", {"c_birth": "FOR", "age": "TOTAL", "unit": "NR", "sex": "T"}),
    "tps00192": ("migr_asydcfsta", {"unit": "PER", "citizen": "EXT_EU27_2020", "sex": "T", "age": "TOTAL", "decision": "TOTAL"}),
    "sdg_01_10": ("ilc_peps01n", {"unit": "PC", "sex": "T", "age": "TOTAL"}),
    "sdg_10_30": ("ilc_li11", {"statinfo": "MED_EI", "rskpovth": "B_60", "sex": "T", "age": "TOTAL", "unit": "PC"}),
    "cei_pc034": ("env_wasgen", {"unit": "KG_HAB", "hazard": "HAZ_NHAZ", "nace_r2": "TOTAL_HH", "waste": "TOTAL"}),
    "cei_pc040": ("env_waspac", {"unit": "KG_HAB", "wst_oper": "GEN", "waste": "W1501"}),
    "cei_pc050": ("env_waspac", {"unit": "KG_HAB", "wst_oper": "GEN", "waste": "W150102"}),
    "tipsna50": ("nama_10_an6", {"unit": "PC_GDP", "asset10": "N111G"}),
}
# Dimensões e nomes que só estas bases têm
NOMES_DIM_BASE = {"waste": "Tipo de resíduo", "hazard": "Perigosidade", "asset10": "Tipo de investimento", "spdepb": "Tipo de pensão", "decision": "Decisão",
                  "duration": "Duração", "rskpovth": "Limiar de pobreza"}
NOMES_BASE: dict[str, dict[str, str]] = {
    "waste": {"W1501": "Todas as embalagens", "W150101": "Papel e cartão", "W150102": "Plástico", "W150103": "Madeira", "W150104": "Metal", "W150107": "Vidro", "W150199": "Outras",
              "TOTAL": "Todos os resíduos", "W01-05": "Químicos e hospitalares", "W06": "Metal", "W071": "Vidro", "W072": "Papel e cartão", "W073": "Borracha", "W074": "Plástico", "W075": "Madeira",
              "W076": "Têxteis", "W08A": "Equipamentos elétricos e outros", "W081": "Veículos em fim de vida", "W0841": "Pilhas e baterias", "W091": "Restos de comida", "W092": "Resíduos de plantas",
              "W101": "Lixo doméstico e equiparado", "W103": "Refugo da triagem", "W11": "Lamas", "W121": "Obras e demolições", "W124": "Cinzas e escórias", "W126": "Solos"},
    "hazard": {"HAZ_NHAZ": "Todos", "HAZ": "Perigosos", "NHAZ": "Não perigosos"},
    "asset10": {"N11G": "Todo o investimento", "N111G": "Habitação", "N112G": "Outras construções", "N1131G": "Material de transporte", "N1132G": "Equipamento informático e de comunicações",
                "N11OG": "Outras máquinas e equipamentos", "N115G": "Recursos biológicos cultivados", "N117G": "Propriedade intelectual"},
    "spdepb": {"TOTAL": "Todas as pensões", "OLD": "Velhice", "AOLD": "Velhice antecipada", "PART": "Parciais", "DIS": "Invalidez", "SRV": "Sobrevivência",
               "ERRC": "Reforma antecipada por incapacidade", "ERLM": "Reforma antecipada por desemprego"},
    "decision": {"TOTAL": "Todas as decisões", "POS": "Positivas", "POS_RFG": "Estatuto de refugiado", "POS_HUM": "Razões humanitárias", "POS_SPROT": "Proteção subsidiária", "NEG": "Negativas"},
    "reason": {"TOTAL": "Todos os motivos", "FAM": "Família", "EDUC": "Estudos", "EMP": "Trabalho", "OTH": "Outros motivos"},
    "duration": {"TOTAL": "Qualquer duração", "M3-5": "De 3 a 5 meses", "M6-11": "De 6 a 11 meses", "M_GE12": "12 meses ou mais"},
    "nace_r2": {"C10-S951_X_K": "Todas as atividades", "TOTAL_HH": "Atividades económicas e famílias", "EP_HH": "Famílias", "G-U_X_G4677": "Serviços", "C10-C12": "Alimentação, bebidas e tabaco",
                "C13-C15": "Têxteis, vestuário e calçado", "C29_C30": "Automóveis e outro material de transporte", "D_E": "Energia, água e resíduos", "G45": "Comércio e reparação de automóveis",
                "G46": "Comércio por grosso", "G47": "Comércio a retalho", "I55": "Alojamento", "L": "Imobiliário", "ICT": "Tecnologias de informação e comunicação"},
    "size_emp": {"GE10": "10 ou mais pessoas"},
    "sex": {"T": "Homens e mulheres"},
}

# Indicadores em que é a própria rubrica da tabela que se divide (a energia renovável por uso, os preços por tipo de bem…)
ESPECIAIS: dict[str, dict[str, tuple[str, dict[str, str]]]] = {
    "energia-renovavel": {"nrg_bal": ("Onde se usa", {"REN": "Total", "REN_ELC": "Eletricidade", "REN_TRA": "Transportes", "REN_HEAT_CL": "Aquecimento e arrefecimento"})},
    "idade-mediana": {"indic_de": ("Sexo", {"MEDAGEPOP": "Total", "MMEDAGEPOP": "Homens", "FMEDAGEPOP": "Mulheres"})},
    "populacao-com-65-ou-mais-anos": {"indic_de": ("Idade", {
        "PC_Y65_MAX": "65 ou mais anos", "PC_Y0_14": "Dos 0 aos 14 anos", "PC_Y15_24": "Dos 15 aos 24 anos", "PC_Y25_49": "Dos 25 aos 49 anos", "PC_Y50_64": "Dos 50 aos 64 anos",
        "PC_Y65_79": "Dos 65 aos 79 anos", "PC_Y80_MAX": "80 ou mais anos"})},
    "nivel-de-precos": {"ppp_cat18": ("Bens e serviços", {
        "E011": "Consumo das famílias", "A0101": "Alimentação", "A01010101": "Pão, arroz e massa", "A01010102": "Carne", "A01010103": "Peixe e marisco", "A01010104": "Leite, queijo e ovos",
        "A01010105": "Azeite, óleos e manteiga", "A01010106": "Fruta", "A01010107": "Legumes e batatas", "A01010108": "Açúcar e doces", "A01010109": "Refeições preparadas",
        "A010102": "Bebidas sem álcool", "A010201": "Bebidas alcoólicas", "A010203": "Tabaco", "A010301": "Roupa", "A010302": "Calçado", "A0104": "Habitação, água e energia",
        "A010405": "Eletricidade e gás", "A010501": "Móveis e tapetes", "A010503": "Eletrodomésticos", "A0106": "Saúde", "A010701": "Carros", "A010702": "Combustíveis",
        "A010703": "Transportes de passageiros", "A0108": "Comunicações", "A010801": "Telemóveis e computadores", "A0109": "Desporto, lazer e cultura", "A0110": "Educação",
        "A0111": "Restaurantes e hotéis", "A0112": "Outros bens e serviços"})},
    "contas-com-o-exterior": {"bop_item": ("Balança", {
        "CA": "Balança corrente", "G": "Bens", "S": "Serviços", "IN1": "Rendimento primário (juros, dividendos, salários)", "IN2": "Rendimento secundário (remessas, transferências)",
        "KA": "Balança de capital", "CKA": "Balança corrente e de capital"})},
    "produtividade": {"na_item": ("Medida", {"NLPR_HW": "Por hora trabalhada", "NLPR_PER": "Por pessoa empregada"})},
    "consumo-publico-em-percentagem-do-pib": {"na_item": ("Tipo de consumo", {"P3_S13": "Todo o consumo público", "P31_S13": "Individual (saúde, educação, apoio social)", "P32_S13": "Coletivo (defesa, justiça, segurança)"})},
}

# As componentes do PIB nas contas nacionais trimestrais (a despesa e, do lado da oferta, os ramos)
CONTAS_PIB = "namq_10_gdp"
COMPONENTES = {"B1GQ": "PIB", "P31_S14_S15": "Consumo das famílias", "P3_S13": "Consumo público", "P51G": "Investimento (FBCF)", "P6": "Exportações", "P7": "Importações",
               "P311_S14": "Bens duradouros das famílias", "P61": "Exportações de bens", "P62": "Exportações de serviços", "P71": "Importações de bens", "P72": "Importações de serviços"}


def nomear(dim: str, cod: str, limiar: bool = False, base: bool = False) -> tuple[str, str] | None:
    """O nome da categoria em português e, quando as há, o grupo a que pertence."""
    if base and (n := NOMES_BASE.get(dim, {}).get(cod)):
        return n, ""
    if dim == "age":
        n = nome_idade(cod)
        return (n, "") if n else None
    if dim == "ind_type":
        return GRUPOS.get(cod)
    if dim == "rskpovth":
        n = (LIMIARES if limiar else POBREZA).get(cod)
        return (n, "") if n else None
    if dim == "na_item":
        n = TIPOS_IMPOSTO.get(cod) or COMPONENTES.get(cod)
        return (n, "") if n else None
    if dim in ("partner", "citizen") or (base and dim == "c_birth" and re.fullmatch(r"[A-Z]{2}", cod)):
        if cod in AGREGADOS_PAIS:
            return AGREGADOS_PAIS[cod], ""
        return (f"@{cod}", "Países") if re.fullmatch(r"[A-Z]{2}", cod) else None  # @ES: o site põe o nome do país
    n = OUTRAS.get(dim, {}).get(cod)
    return (n, "") if n else None


def divide(dim: str, dataset: str, base: bool = False) -> bool:
    if base and dim in NOMES_DIM_BASE:
        return True
    return dim in NOMES_DIM and (dim != "na_item" or dataset in ("gov_10a_taxag", CONTAS_PIB))


def _primeiro(v):
    return v[0] if isinstance(v, list) else v


def _tabela(cliente: Cliente, dataset: str, filtros: dict, base: bool = False, especial: dict | None = None, geo: str = "PT") -> dict:
    fixos = {k: str(_primeiro(v)) for k, v in filtros.items() if not divide(k, dataset, base) and k != "geo" and k not in (especial or {})}
    params = {"format": "JSON", "lang": "en", "geo": geo, "lastTimePeriod": "6", **fixos}
    r = cliente.obter(URL + dataset, params=params, tamanho_maximo=60_000_000)
    return json.loads(r.texto)


def com_media_ue(j: dict, dims: list[dict], filtros: dict) -> None:
    """Junta a cada filtro o valor da União Europeia em cada categoria, no mesmo período («ue»), quando o Eurostat o publica."""
    ids, tamanhos, valores = j["id"], j["size"], j.get("value", {})
    v = {int(k): x for k, x in valores.items()} if isinstance(valores, dict) else dict(enumerate(valores))
    bases = {d["id"]: d["categorias"][0][0] for d in dims}
    for d in dims:
        linha = []
        for c in d["categorias"]:
            k = 0
            for dim, n in zip(ids, tamanhos, strict=True):
                indice = j["dimension"][dim]["category"]["index"]
                cod = c[0] if dim == d["id"] else d["periodo"] if dim == "time" else "EU27_2020" if dim == "geo" else bases.get(dim) or str(_primeiro(filtros.get(dim, ""))) or None
                i = indice.get(cod, 0 if n == 1 and dim not in ("time", "geo", d["id"]) else None)
                if i is None:
                    k = None
                    break
                k = k * n + i
            linha.append(None if k is None else v.get(k))
        if linha[0] is not None and sum(x is not None for x in linha) > 1:
            d["ue"] = linha


def filtros_de(j: dict, filtros: dict, dataset: str = "", da_base: bool = False, especial: dict | None = None) -> list[dict]:
    """As dimensões da resposta com mais do que uma categoria com valores, e o último valor de cada categoria (com as outras
    dimensões na categoria do indicador)."""
    ids, tamanhos, valores = j["id"], j["size"], j.get("value", {})
    v = {int(k): x for k, x in valores.items()} if isinstance(valores, dict) else {i: x for i, x in enumerate(valores) if x is not None}
    passo = [1] * len(ids)
    for i in range(len(ids) - 2, -1, -1):
        passo[i] = passo[i + 1] * tamanhos[i + 1]
    indice = [j["dimension"][d]["category"]["index"] for d in ids]
    com = [{k // passo[i] % tamanhos[i] for k in v} for i in range(len(ids))]

    def base(i: int) -> str | None:
        dim, cod = ids[i], {x: c for c, x in indice[i].items()}
        if dim in filtros:
            return str(_primeiro(filtros[dim]))
        presentes = [cod[x] for x in sorted(com[i])]
        return next((c for c in ("TOTAL", "T", "TOT_HF") if c in presentes), presentes[0] if presentes else None)

    bases = [None if d == "time" else base(i) for i, d in enumerate(ids)]
    if any(b is not None and b not in indice[i] for i, b in enumerate(bases)):
        return []
    fixo = sum(indice[i][b] * passo[i] for i, b in enumerate(bases) if b is not None)
    it = ids.index("time")
    tempos = sorted(indice[it], reverse=True)
    sinais = j.get("status", {})

    saida = []
    for i, dim in enumerate(ids):
        nome_esp, cats_esp = (especial or {}).get(dim, (None, {}))
        if not (nome_esp or divide(dim, dataset, da_base)) or bases[i] is None:
            continue
        cod = {x: c for c, x in indice[i].items()}
        presentes = [cod[x] for x in sorted(com[i])]
        limiar = dim == "rskpovth" and "TOTAL" not in presentes
        cats, vistos = [], set()
        for c in ([bases[i]] if bases[i] in presentes else []) + [c for c in presentes if c != bases[i]]:
            n = ((cats_esp[c], "") if c in cats_esp else None) if nome_esp else nomear(dim, c, limiar, da_base)
            if dim == "na_item" and dataset == CONTAS_PIB and c not in COMPONENTES:
                continue
            if n and n[0] not in vistos:
                vistos.add(n[0])
                cats.append([c, n[0], n[1]] if n[1] else [c, n[0]])
        if nome_esp:  # pela ordem da lista
            cats.sort(key=lambda c: list(cats_esp).index(c[0]))
        if dim == "age" and len(cats) > MAX_CATEGORIAS:  # idades ano a ano: ficam os escalões
            cats = [c for c in cats if not re.fullmatch(r"Y\d+", c[0]) or c[0] == bases[i]]
        if len(cats) < 2 or cats[0][0] != bases[i]:
            continue
        d = {"id": dim, "nome": nome_esp or "Componente" if nome_esp or dataset == CONTAS_PIB and dim == "na_item" else (NOMES_DIM_BASE.get(dim) if da_base else None) or NOMES_DIM[dim], "categorias": cats}
        # O período mais recente em que o indicador e pelo menos metade das categorias têm valor
        melhor = None
        for t in tempos:
            linha = []
            for c in cats:
                k = fixo + (indice[i][c[0]] - indice[i][bases[i]]) * passo[i] + indice[it][t] * passo[it]
                linha.append(None if re.search("[efi]", str(sinais.get(str(k), ""))) else v.get(k))
            n = sum(x is not None for x in linha)
            if linha[0] is not None and n > 1 and (melhor is None or n > 1.5 * melhor[0]):
                melhor = (n, t, linha)
        if not melhor:  # nenhuma outra categoria tem valores na combinação do indicador: o filtro só daria páginas vazias
            continue
        d["periodo"], d["valores"] = melhor[1], melhor[2]
        saida.append(d)
    return saida


def _da_pagina(codigo: str, ind: dict) -> dict[str, float]:
    """Os valores de Portugal que a página mostra ao abrir (a mesma escolha de escolhasPorOmissao, em web/lib/eurostat.ts)."""
    j = json.loads((RAIZ / "data" / "eurostat" / f"{codigo}.json").read_text(encoding="utf-8"))
    dims, v = j["dimensoes"], j["valores"]
    passo = [1] * len(dims)
    for k in range(len(dims) - 2, -1, -1):
        passo[k] = passo[k + 1] * len(dims[k + 1]["categorias"])
    inicio, it = 0, None
    for k, d in enumerate(dims):
        cods = [c[0] for c in d["categorias"]]
        if d["id"] == "time":
            it = k
            continue
        vis = [c for c in cods if c not in ind.get("sem", {}).get(d["id"], [])]
        pedida = "PT" if d["id"] == "geo" else ind.get("omissao", {}).get(d["id"])
        e = pedida if pedida in cods else next((c for c in vis if c in ("TOTAL", "T")), None) or next((c for c in vis if d["id"] == "unit" and re.match(r"PC(_|$)", c)), vis[0])
        inicio += cods.index(e) * passo[k]
    ler = (lambda n: v.get(str(n))) if isinstance(v, dict) else (lambda n: v[n] if n < len(v) else None)
    saida = {t[0]: ler(inicio + n * passo[it]) for n, t in enumerate(dims[it]["categorias"])}
    return {t: x for t, x in saida.items() if x is not None}


def iguais_a_pagina(cliente: Cliente, dataset: str, filtros: dict[str, str], pagina: dict[str, float]) -> bool:
    """A combinação da base de dados dá, em todos os períodos comuns, o valor que a página mostra?"""
    j = json.loads(cliente.obter(URL + dataset, params={"format": "JSON", "lang": "en", "geo": "PT", **filtros}, tamanho_maximo=60_000_000).texto)
    if any(n != 1 for d, n in zip(j["id"], j["size"]) if d != "time"):
        return False
    tempo = {i: t for t, i in j["dimension"]["time"]["category"]["index"].items()}
    v = j["value"].items() if isinstance(j["value"], dict) else enumerate(j["value"])
    fonte = {tempo[int(k)]: x for k, x in v if x is not None}
    comuns = [t for t in pagina if t in fonte]
    return len(comuns) >= min(3, len(pagina)) and all(abs(pagina[t] - fonte[t]) <= 0.051 + abs(pagina[t]) * 1e-3 for t in comuns)


def atualizar_base(cliente: Cliente | None = None) -> bool:
    """Os filtros dos indicadores sem página própria, tirados das bases de dados completas (BASES)."""
    cliente = cliente or Cliente(tempo_limite=120)
    catalogo = json.loads(CATALOGO_BASE.read_text(encoding="utf-8"))["indicadores"]
    antes = json.loads(SAIDA_BASE.read_text(encoding="utf-8")) if SAIDA_BASE.exists() else {}
    saida, falhas = {}, []
    for codigo, (dataset, filtros) in BASES.items():
        if codigo not in catalogo:
            continue
        try:
            if not iguais_a_pagina(cliente, dataset, filtros, _da_pagina(codigo, catalogo[codigo])):
                falhas.append(f"{codigo}: {dataset} já não dá os valores da página")
                continue
            dims = filtros_de(_tabela(cliente, dataset, filtros, True), filtros, dataset, True)
        except Exception as e:  # noqa: BLE001 - fica o que havia
            falhas.append(f"{codigo}: {e}"[:160])
            if codigo in antes:
                saida[codigo] = antes[codigo]
            continue
        if dims:
            saida[codigo] = {"dataset": dataset, "fixos": {k: v for k, v in filtros.items() if k not in {d["id"] for d in dims}}, "filtros": dims}
    SAIDA_BASE.write_text(json.dumps(dict(sorted(saida.items())), ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"Filtros do Eurostat sem página própria: {len(saida)} indicadores, {sum(len(v['filtros']) for v in saida.values())} filtros; {len(falhas)} falhas.")
    for f in falhas:
        print("  ", f)
    return saida != antes


def atualizar(cliente: Cliente | None = None) -> bool:
    cliente = cliente or Cliente(tempo_limite=120)
    series = {s["id"]: s for s in yaml.safe_load(CATALOGO.read_text(encoding="utf-8"))["series"]}
    antes = json.loads(SAIDA.read_text(encoding="utf-8")) if SAIDA.exists() else {}
    saida: dict[str, dict] = {}
    falhas = []
    for s in series.values():
        if not s.get("slug") or s.get("por_confirmar"):
            continue
        base = s
        if s["fonte"]["adaptador"] == "derivada":
            base = next((series[i] for i in reversed(s["fonte"]["parametros"].get("series", [])) if i in series and series[i]["fonte"]["adaptador"] == "eurostat"), None)
        if not base or base["fonte"]["adaptador"] != "eurostat":
            continue
        p = base["fonte"]["parametros"]
        try:
            esp = ESPECIAIS.get(s["slug"])
            dims = filtros_de(_tabela(cliente, p["dataset"], p["filtros"], especial=esp), p["filtros"], p["dataset"], especial=esp)
            if dims and "EU27_2020" in (base.get("variantes") or {}).get("valores", {}):  # só onde a página já compara Portugal com a média da UE
                com_media_ue(_tabela(cliente, p["dataset"], p["filtros"], especial=esp, geo="EU27_2020"), dims, p["filtros"])
        except Exception as e:  # noqa: BLE001 - fica o que havia
            falhas.append(f"{s['slug']}: {e}"[:160])
            if s["slug"] in antes:
                saida[s["slug"]] = antes[s["slug"]]
            continue
        if dims:
            fixos = {k: str(_primeiro(v)) for k, v in p["filtros"].items() if k != "geo" and k not in {d["id"] for d in dims}}
            saida[s["slug"]] = {"dataset": p["dataset"], "fixos": fixos, "filtros": dims, **({"escala": base["fonte"]["escala"]} if base["fonte"].get("escala") else {})}
    SAIDA.parent.mkdir(parents=True, exist_ok=True)
    SAIDA.write_text(json.dumps(dict(sorted(saida.items())), ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"Filtros do Eurostat: {len(saida)} indicadores, {sum(len(v['filtros']) for v in saida.values())} filtros; {len(falhas)} falhas.")
    for f in falhas:
        print("  ", f)
    return saida != antes
