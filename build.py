import io,json,gzip,sqlite3,tarfile,tempfile,urllib.request,os
get=lambda r:tarfile.open(fileobj=io.BytesIO(urllib.request.urlopen('https://codeload.github.com/ProjectIgnis/%s/tar.gz/refs/heads/master'%r).read()),mode='r:gz')
S={};C={}
t=get('CardScripts')
for m in t.getmembers():
    p=m.name.split('/')[1:]
    if m.isfile() and p[-1].endswith('.lua') and (len(p)==1 or p[0] in('official','pre-release')): S[p[-1]]=t.extractfile(m).read().decode('utf8','replace')
t=get('BabelCDB')
for m in sorted(t.getmembers(),key=lambda m:m.name):
    n=m.name.split('/')[-1]
    if not(n=='cards.cdb' or n.startswith(('release-','prerelease-')) and n.endswith('.cdb')): continue
    f=tempfile.NamedTemporaryFile(delete=False);f.write(t.extractfile(m).read());f.close()
    for r in sqlite3.connect(f.name).execute('select id,name,desc,'+','.join('str%d'%i for i in range(1,17))+',alias,setcode,type,atk,def,level,race,attribute from texts join datas using(id)'):
        al,sc,ty,a,d,lv,race,att=r[19:];l=ty&0x4000000
        C[r[0]]={'n':r[1],'x':r[2],'s':r[3:19],'al':al,'sc':[v for v in((sc>>16*i)&0xffff for i in range(4)) if v],'ty':ty,'a':a,'d':0 if l else d,'lm':d if l else 0,'lv':lv&255,'ls':lv>>24&255,'rs':lv>>16&255,'r':str(race),'at':att}
    os.unlink(f.name)
open('site/data.bin','wb').write(gzip.compress(json.dumps({'C':C,'S':S},separators=(',',':')).encode(),9))
print(len(C),'Karten',len(S),'Skripte',os.path.getsize('site/data.bin'),'Bytes')
