import json, os, time, urllib.request, concurrent.futures as cf
os.makedirs('saida', exist_ok=True)
UA = {'User-Agent': 'Lusometro/0.1 (dados publicos; lusometropt@outlook.pt)'}
def ler(nome, url):
    for k in range(3):
        try:
            b = urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60).read()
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
def tudo(c, desde=0):
    ler(f'ine-{c}-meta.json', f'{I}pindicaMeta.jsp?varcd={c}&lang=PT')
    d = json.loads(open(f'saida/ine-{c}-meta.json', encoding='utf-8').read()); d = d[0] if isinstance(d, list) else d
    t = d['Dimensoes']['Categoria_Dim'][0]
    for k in t:
        if k.startswith('Dim_Num1_') and int(k[-4:]) >= desde: ler(f'ine-{c}-{k[-4:]}.json', f'{I}pindica.jsp?op=2&varcd={c}&Dim1={k[9:]}&lang=PT')
with cf.ThreadPoolExecutor(3) as ex:
    f = {c: ex.submit(tudo, c) for c in ['0014353', '0014359', '0014164', '0014358', '0014361', '0014374', '0014380', '0014404', '0014406', '0014407', '0014360', '0010247']}
    for c, x in f.items():
        try: x.result()
        except Exception as e: print(c, 'erro', e, flush=True)
