import subprocess,os,json,re,time,urllib.parse,hashlib
os.makedirs('saida/k',exist_ok=True); os.makedirs('saida/e',exist_ok=True)
UA="LusometroBot/1.0 (https://www.lusometro.pt; lusometropt@outlook.pt)"
def p(u,o):
    r=subprocess.run(["curl","-sSL","-m","90","-A",UA,"-o",o,"-w","%{http_code} %{size_download}",u],capture_output=True,text=True).stdout; print(o,r,flush=True); return r[:3]
for u in json.load(open('ecb.json')): p(u.replace(' ','%20'),'saida/e/'+re.sub(r'[^A-Za-z0-9._-]','_','_'.join(u.split('/')[-2:]))); time.sleep(.7)
for k,l in json.load(open('cand.json')).items():
    for i,f in enumerate(l):
        n=f.replace(' ','_'); h=hashlib.md5(n.encode()).hexdigest(); q=urllib.parse.quote(n); b='https://upload.wikimedia.org/wikipedia/commons/'; e='.png' if n.lower().endswith('.png') else '.jpg'
        s='500' ; o=f'saida/k/{k}--{i}{e}'; time.sleep(2.6)
        if p(f"{b}thumb/{h[0]}/{h[:2]}/{q}/{s}px-{q}",o)!='200': time.sleep(3); p(f"{b}{h[0]}/{h[:2]}/{q}",o)
