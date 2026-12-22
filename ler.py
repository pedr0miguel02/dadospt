import json, os, time, urllib.request, concurrent.futures as cf
os.makedirs('saida', exist_ok=True)
UA = {'User-Agent': 'Lusometro/0.1 (dados publicos; lusometropt@outlook.pt)'}
def ler(nome, url):
    for k in range(3):
        try:
            b = urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=240).read()
            open('saida/' + nome, 'wb').write(b); print(nome, len(b), flush=True); return
        except Exception as e:
            print(nome, 'falhou', e, flush=True); time.sleep(4 + 6 * k)
J = 'https://apiestatisticas.justica.gov.pt/OpenData/api/PT/'
P, T1, A1, MP = 'Policias/CriminalidadeRegistada/CSV/Download', 'Tribunais/Judiciais1Instancia/CSV/Download', 'Tribunais/AdministrativosFiscais1Instancia/CSV/Download', 'Tribunais/ServicosMinisterioPublico/CSV/Download'
for n, u in {
    'crimes': P + 'CrimesRegistadosAutoridadesPoliciais', 'lesados-sexo': P + 'LesadosOfendidosIdentificadosSexoCrime', 'lesados-idade': P + 'LesadosOfendidosIdentificadosEscalaoEtarioCrime',
    'suspeitos-sexo': P + 'AgentesSuspeitosIdentificadosSexoCrime', 'suspeitos-idade': P + 'AgentesSuspeitosIdentificadosEscalaoEtarioCrime', 'armas': P + 'AlgunsCrimesRegistadosTipoArmaUtilizada',
    'condenados': T1 + 'CondenadosEmProcessosCrimes', 'duracao': T1 + 'DuracoesMediasProcessosFindos', 'duracao2006': T1 + 'DuracoesMediasProcessosFindosAte2006', 'movimento': T1 + 'MovimentoProcessos', 'escaloes': T1 + 'EscaloesDuracaoProcessosFindos',
    'insolvencias': T1 + 'InsolvenciasDecretadas', 'movimento-adm': A1 + 'MovimentoProcessos', 'duracao-adm': A1 + 'DuracoesMediasProcessosFindos', 'inquerito': MP + 'MovimentoProcessosInquerito', 'civil': 'RegistoNotariado/RegistoCivil/CSV/DownloadNumeroActos',
    'pessoal': 'Tribunais/PessoalServico/CSV/DownloadPessoalTribunais', 'mapa': 'MinisterioJustica/Equipamentos/CSV/DownloadTodosEquipamentos',
}.items():
    ler(f'dgpj-{n}.csv', J + u); time.sleep(1)
I = 'https://www.ine.pt/ine/json_indicador/'
def ine(c):
    ler(f'ine-{c}-meta.json', f'{I}pindicaMeta.jsp?varcd={c}&lang=PT'); ler(f'ine-{c}.json', f'{I}pindica.jsp?op=2&varcd={c}&Dim1=T&lang=PT')
for c in '0014041 0008662 0013560 0005365 0005366 0005367 0005368 0005369 0013073 0013074 0013075 0013118 0013119 0013120 0013121 0013190 0010723 0010724 0010725 0012252 0010720'.split():
    ine(c)
