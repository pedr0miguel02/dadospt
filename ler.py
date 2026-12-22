import json, os, time, urllib.request, concurrent.futures as cf
os.makedirs('saida', exist_ok=True)
UA = {'User-Agent': 'Lusometro/0.1 (dados publicos; lusometropt@outlook.pt)'}
def ler(nome, url):
    for k in range(3):
        try:
            b = urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=75).read()
            open('saida/' + nome, 'wb').write(b); print(nome, len(b), flush=True); return
        except Exception as e:
            print(nome, 'falhou', e, flush=True); time.sleep(4 + 6 * k)
ESTADO = {}
I = 'https://www.ine.pt/ine/json_indicador/'
def ine(c):
    ler(f'ine-{c}-meta.json', f'{I}pindicaMeta.jsp?varcd={c}&lang=PT'); ler(f'ine-{c}.json', f'{I}pindica.jsp?op=2&varcd={c}&Dim1=T&lang=PT')
def anos(c, l):
    ler(f'ine-{c}-meta.json', f'{I}pindicaMeta.jsp?varcd={c}&lang=PT')
    for a in l: ler(f'ine-{c}-{a}.json', f'{I}pindica.jsp?op=2&varcd={c}&Dim1=S7A{a}&lang=PT')
with cf.ThreadPoolExecutor(4) as ex:
    list(ex.map(ine, ['0000843', '0000844', '0000853', '0007348', '0007349', '0007461', '0008890', '0009062', '0010206', '0008040', '0008041', '0004194', '0013480', '0013484', '0013485', '0013486', '0013487', '0013488', '0013489']))
