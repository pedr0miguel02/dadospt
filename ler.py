# Um pedido de cada vez, com pausa; se o INE disser que são pedidos a mais, espera o tempo que ele pede e, à terceira, desiste.
import json, os, sys, time, urllib.error, urllib.request
os.makedirs('saida', exist_ok=True)
UA = {'User-Agent': 'Lusometro/0.1 (dados publicos; lusometropt@outlook.pt)'}
I = 'https://www.ine.pt/ine/json_indicador/'
falhas = 0
def ler(nome, url):
    global falhas
    for k in range(2):
        time.sleep(3)
        try:
            b = urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=80).read()
            open('saida/' + nome, 'wb').write(b); print(nome, len(b), flush=True); falhas = 0; return b
        except urllib.error.HTTPError as e:
            print(nome, 'falhou', e.code, e.headers.get('Retry-After'), flush=True); time.sleep(min(int(e.headers.get('Retry-After') or 60), 180))
        except Exception as e:
            print(nome, 'falhou', e, flush=True); time.sleep(15)
    falhas += 1
    if falhas >= 3: print('o INE não está a responder: paro aqui', flush=True); sys.exit()
for c in ['0000843', '0000844', '0000853', '0007348', '0007349', '0007461', '0008890', '0009062', '0010206', '0013480', '0013484']:
    ler(f'ine-{c}.json', f'{I}pindica.jsp?op=2&varcd={c}&Dim1=T&lang=PT')
for a in [1864, 1878, 1890, 1900, 1911, 1920, 1930, 1940, 1950, 1960, 1970, 1981, 1991, 2001, 2011, 2021]:
    ler(f'ine-0014353-{a}.json', f'{I}pindica.jsp?op=2&varcd=0014353&Dim1=S7A{a}&lang=PT')
