"""Descarrega originais do Commons, um a um, respeitando o Retry-After. python3 baixa.py LISTA PASTA"""
import sys,os,time,hashlib,subprocess,urllib.parse,re
UA="LusometroBot/1.0 (https://www.lusometro.pt; lusometropt@outlook.pt)"
L,P=sys.argv[1:3]; os.makedirs(P,exist_ok=True)
nome=lambda f: re.sub(r'[^A-Za-z0-9À-ÿ._ ()-]','_',f)
while True:
    fal=[x.strip() for x in open(L) if x.strip() and not os.path.exists(P+'/'+nome(x.strip().split('|')[0]))]
    if not fal: print('fim',flush=True); break
    x=fal[0]; f,_,w=x.partition('|'); n=f.replace(' ','_'); h=hashlib.md5(n.encode()).hexdigest(); q=urllib.parse.quote(n); b='https://upload.wikimedia.org/wikipedia/commons/'; s=f'{h[0]}/{h[:2]}/{q}'
    u=b+s if not w else f'{b}thumb/{s}/{w}px-{q}'+('.jpg' if n.lower().endswith(('.tif','.tiff')) else '')
    o=P+'/'+nome(f)
    r=subprocess.run(['curl','-s','-m','90','-A',UA,'-o',o+'.p','-D','-','-w','\nC=%{http_code}',u],capture_output=True,text=True).stdout
    c=r.rsplit('C=',1)[-1]
    if c=='200': os.replace(o+'.p',o); print('ok',f,flush=True); time.sleep(3); continue
    m=re.search(r'retry-after: (\d+)',r,re.I); e=int(m.group(1)) if m else 60
    print(c,f,'espera',e,flush=True)
    if c in('404','400','403'): open(o,'w').write('ERRO '+c); continue
    time.sleep(e+5)
