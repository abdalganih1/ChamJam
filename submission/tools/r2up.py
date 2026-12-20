# رفع ملف (أي حجم، multipart) إلى R2 عبر S3 API. المفاتيح مشتقة من CLOUDFLARE_API_TOKEN.
import os, sys, json, hashlib, urllib.request, mimetypes, boto3
from boto3.s3.transfer import TransferConfig
acc, tok = os.environ['CLOUDFLARE_ACCOUNT_ID'], os.environ['CLOUDFLARE_API_TOKEN']
req = urllib.request.Request(f'https://api.cloudflare.com/client/v4/accounts/{acc}/tokens/verify', headers={'Authorization': 'Bearer ' + tok})
tid = json.load(urllib.request.urlopen(req))['result']['id']
s3 = boto3.client('s3', endpoint_url=f'https://{acc}.r2.cloudflarestorage.com', aws_access_key_id=tid,
                  aws_secret_access_key=hashlib.sha256(tok.encode()).hexdigest(), region_name='auto')
cfg = TransferConfig(multipart_threshold=64*1024*1024, multipart_chunksize=64*1024*1024, max_concurrency=4)
bucket = sys.argv[1]
for src, key in zip(sys.argv[2::2], sys.argv[3::2]):
    ct = mimetypes.guess_type(src)[0] or 'application/octet-stream'
    if src.endswith('.apk'): ct = 'application/vnd.android.package-archive'
    if ct.startswith('text/') or ct in ('application/json',): ct += '; charset=utf-8'
    s3.upload_file(src, bucket, key, ExtraArgs={'ContentType': ct}, Config=cfg)
    print('↑', key, os.path.getsize(src))

# PRUNE=<prefix>: احذف من R2 كل ملف تحت هذا المسار لم يُرفع الآن (حتى لا تبقى ملفات قديمة محذوفة من الحزمة)
prune = os.environ.get('PRUNE')
if prune:
    keep = set(sys.argv[3::2])
    for page in s3.get_paginator('list_objects_v2').paginate(Bucket=bucket, Prefix=prune.rstrip('/') + '/'):
        for o in page.get('Contents', []):
            if o['Key'] not in keep:
                s3.delete_object(Bucket=bucket, Key=o['Key']); print('✗', o['Key'])
