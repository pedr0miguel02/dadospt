import subprocess,os,re,time,hashlib,urllib.parse as U
os.makedirs('saida',exist_ok=True)
UA="LusometroBot/1.0 (https://www.lusometro.pt; lusometropt@outlook.pt)"
def p(u,o,t=1):
    r=subprocess.run(["curl","-sSL","-m","180","-A",UA,"-o",'saida/'+o,"-w","%{http_code} %{size_download}",u],capture_output=True,text=True); print(o,r.stdout,r.stderr[:120],flush=True); time.sleep(t); return r.stdout.startswith('200')
E='https://www.ecb.europa.eu/euro/'
for s in ('1','2'): p(E+U.quote(f'shared/img/Banknotes ES{s} Specimen 72dpi.zip'),f'es{s}.zip')
for v in (5,10,20,50,100,200):
    for l in ('front','back'): p(E+f'banknotes/future_banknotes/shared/img/banknote-design-proposal-h-{v}-{l}.jpg',f'h-{v}-{l}.jpg')
p(E+'banknotes/images/html/index.en.html','imgs.html'); p(E+'banknotes/reproduction/html/index.en.html','rep.html')
C=["Portugal currency 5 Escudos banknote of 1920, Alexandre Herculano.jpg","Portugal currency 5 Escudos banknote of 1925, Álvaro Vaz de Almada.jpg","Portugal currency 10 Escudos banknote of 1925, Eça de Queiroz.jpg","Banco de Portugal 50 Escudos banknote of 1933, Manuel Borges Carneiro..jpg","Portugal currency 100 Escudos banknote of 1935, João Pinto Ribeiro.jpg","Banknote 20 escudos de 1940 - Joaquim Mouzinho de Albuquerque.jpg","Portugal currency 50 Escudos banknote of 1949, Ramalho Ortigão..jpg","Portuguese 20 Escudo Bank Note.jpg","Pte Escudo.JPG","Escudo20a.jpg","Nota 100 Escudos PT Camilo Castelo Branco Frente.jpg","Nota 100 Escudos PT Camilo Castelo Branco Tras.jpg","Portugal 500 escudos 20880.jpg","Billete de quinientos escudos portugueses.jpg","Ultima Série das Notas do Escudo Português.png","POR-4-Imperial Treasury-2400 Reis (1798-99).jpg","AZO-11-Banco De Portugal-10 Mil Reis Ouro (1905).jpg","Quinhentos Escudos, 1922 - Emissão Alves dos Reis.png","Portugal 1828 20000 Res.jpg","Portugal500reis 1891.jpg"]
for i,n in enumerate(C):
    n=n.replace(' ','_'); h=hashlib.md5(n.encode()).hexdigest(); e=n.rsplit('.',1)[1].lower(); q=U.quote(n)
    p(f'https://upload.wikimedia.org/wikipedia/commons/{h[0]}/{h[:2]}/{q}',f'c{i:02d}.{e}',2.8)
