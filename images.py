import gzip,json,os,time,urllib.request,boto3
B=os.environ['R2_BUCKET']
s3=boto3.client('s3',endpoint_url='https://%s.r2.cloudflarestorage.com'%os.environ['R2_ACCOUNT_ID'],aws_access_key_id=os.environ['R2_KEY'],aws_secret_access_key=os.environ['R2_SECRET'],region_name='auto')
ids=json.loads(gzip.decompress(open('site/data.bin','rb').read()))['C'].keys()
have={o['Key'] for p in s3.get_paginator('list_objects_v2').paginate(Bucket=B) for o in p.get('Contents',[])}
todo=[i for i in ids if i+'.jpg' not in have];ok=fail=0;print(len(todo),'Bilder fehlen')
for i in todo:
    t=time.time()
    try:
        req=urllib.request.Request('https://images.ygoprodeck.com/images/cards_small/%s.jpg'%i,headers={'User-Agent':'PharaosArena'})
        data=urllib.request.urlopen(req,timeout=30).read()
    except Exception: fail+=1
    else:
        s3.put_object(Bucket=B,Key=i+'.jpg',Body=data,ContentType='image/jpeg');ok+=1
    if (ok+fail)%500==0: print(ok,'hochgeladen,',fail,'ohne Bild',flush=True)
    time.sleep(max(0,0.1-(time.time()-t)))
print('Fertig:',ok,'hochgeladen,',fail,'ohne Bild')
