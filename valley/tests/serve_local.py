"""Loopback only. Verify reuse, version isolation and old links without opening a profile."""
import gzip
from http.client import HTTPConnection
from pathlib import Path
from tempfile import TemporaryDirectory
import sys
import threading
import unittest
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from serve import ENTRY_FILES, GameFiles, ValleyServer, same_build, DEFAULT


def local(directory,port=0):
    return ValleyServer(('127.0.0.1',port),lambda *args,**kwargs:GameFiles(*args,directory=str(directory),**kwargs))


class Launch(unittest.TestCase):
    def setUp(self):
        self.http=local(DEFAULT)
        self.port=self.http.server_port
        self.addCleanup(self.http.server_close)
        threading.Thread(target=self.http.serve_forever,kwargs={'poll_interval':.05},daemon=True).start()
        self.addCleanup(self.http.shutdown)

    def read(self,path,method='GET',headers=None):
        conn=HTTPConnection('127.0.0.1',self.port,timeout=4)
        try:
            conn.request(method,path,headers=headers or {})
            r=conn.getresponse()
            return r.status,r.headers,r.read()
        finally:conn.close()

    def test_single_build_and_version(self):
        with self.assertRaises(OSError),local(DEFAULT,self.port):pass
        self.assertTrue(same_build(self.port,DEFAULT))
        with TemporaryDirectory() as folder:
            other=Path(folder)
            for path in ENTRY_FILES:
                f=other/path
                f.parent.mkdir(exist_ok=True,parents=True)
                content=(DEFAULT/path).read_bytes()
                f.write_bytes(content if path!='runtime/valley.js' else content[:-1]+bytes([content[-1]^1]))
            self.assertFalse(same_build(self.port,other))

    def test_existing_link(self):
        for path in ('/','/game'):
            for method in ('HEAD','GET'):
                query='?journey=2&event=voyage'
                status,h,body=self.read(path+query,method)
                self.assertEqual((status,h['Location'],h['Cache-Control'],body),(302,'/game/'+query,'no-store',b''))
        for path in ('/game/','/game/index.html','/game/adventure.html?event=voyage'):
            status,h,body=self.read(path)
            self.assertEqual((status,h['Cache-Control']),(200,'no-store'))
            self.assertIn(b'html',body.lower())
            self.assertEqual(self.read(path,headers={'If-Modified-Since':h['Last-Modified']})[0],200)

    def test_compression(self):
        source='/game/runtime/valley.js?v=test'
        raw=(DEFAULT/'runtime/valley.js').read_bytes()
        for method in ('GET', 'HEAD'):
            code,h,b=self.read(source,method,{'Accept-Encoding':'gzip, deflate, br'})
            self.assertEqual((code,h['Content-Encoding'],h['Vary']),(200,'gzip','Accept-Encoding'))
            self.assertLess(int(h['Content-Length']),len(raw))
            if method=='GET':
                self.assertEqual(len(b),int(h['Content-Length']))
                self.assertEqual(gzip.decompress(b),raw)
            else:self.assertEqual(b,b'')
        for accepted in ('br','identity','gzip;q=0, *;q=.5'):
            _,h,b=self.read(source,headers={'Accept-Encoding':accepted})
            self.assertNotIn('Content-Encoding',h)
            self.assertEqual(b,raw)
        self.assertNotIn('Content-Encoding',self.read('/game/assets/night-title.webp',headers={'Accept-Encoding':'gzip'})[1])

    def test_model_transfer_and_range(self):
        raw=(DEFAULT/'assets'/'valley-kit.glb').read_bytes()
        url='/game/assets/valley-kit.glb?v=qa'
        accepted={'Accept-Encoding':'gzip'}
        status,h,body=self.read(url,headers=accepted)
        self.assertEqual((status,h['Content-Type'],h['Content-Encoding'],h['Vary']),
                         (200,'model/gltf-binary','gzip','Accept-Encoding'))
        self.assertEqual(int(h['Content-Length']),len(body))
        self.assertLess(len(body),len(raw))
        self.assertEqual(gzip.decompress(body),raw)
        self.assertEqual(self.read(url,headers=accepted)[2],body)
        for headers in (dict(accepted,Range='bytes=0-23'),{'Accept-Encoding':'identity'}):
            status,h,body=self.read(url,headers=headers)
            self.assertNotIn('Content-Encoding',h)
            self.assertIn(status,(200,206))
            self.assertEqual(body,raw[:24] if status==206 else raw)

    def test_streams_budget_and_key(self):
        from serve import ModelStreams
        with TemporaryDirectory() as d:
            p=Path(d)/'cast.glb'
            p.write_bytes(b'1234'*8)
            cache=ModelStreams(32)
            first=cache.get(p,100,32)
            self.assertEqual(cache.size,len(first))
            self.assertIs(cache.get(p,100,32),first)
            p.write_bytes(b'1235'*8)
            self.assertEqual(gzip.decompress(cache.get(p,101,32)),p.read_bytes())
            self.assertEqual(len(cache.data),1)
            p.write_bytes(bytes(range(90)))
            self.assertEqual(gzip.decompress(cache.get(p,102,90)),p.read_bytes())
            self.assertLessEqual(cache.size,32)

    def test_assets(self):
        for ext,mime in [('glb','model/gltf-binary'),('webp','image/webp'),('mp3','audio/mpeg'),('wasm','application/wasm')]:
            file=next(DEFAULT.rglob('*.'+ext))
            status,h,body=self.read('/game/'+file.relative_to(DEFAULT).as_posix()+'?v=1','HEAD')
            self.assertEqual((status,h['Content-Type'],body),(200,mime,b''))
        self.assertEqual(self.read('/game/assets/')[0],403)


if __name__=='__main__':
    unittest.main()
