"""Loopback-only static app plus one local scheduled ingestion worker."""
import argparse
import gzip
import json
import threading
from functools import partial, lru_cache
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from refresh_data import ROOT, read_json, run_refresh
from refresh_policies import refresh_policies
from refresh_guidance import refresh_guidance


@lru_cache(maxsize=16)
def compressed_file(path, modified_ns, size):
    # Keyed by the published file version; atomic replacement changes this key.
    return gzip.compress(path.read_bytes(), compresslevel=6, mtime=0)


class Handler(SimpleHTTPRequestHandler):
    def translate_path(self, path):
        # The catalog lives outside the frontend build directory: Vite can safely clean builds.
        if path.split('?')[0] == '/data.json':
            return str(ROOT / 'dist/data.json')
        if path.split('?')[0] == '/guidance.json':
            return str(ROOT / 'dist/guidance.json')
        if path.split('?')[0] == '/policies.json':
            return str(ROOT / 'dist/policies.json')
        return super().translate_path(path)

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        self.send_header('X-Content-Type-Options', 'nosniff')
        super().end_headers()

    def send_compressed(self, head=False):
        if 'gzip' not in self.headers.get('Accept-Encoding', ''):
            return False
        from pathlib import Path
        path = Path(self.translate_path(self.path))
        if path.is_dir():
            path = path / 'index.html'
        if not path.is_file() or path.suffix not in {'.html', '.js', '.css', '.json', '.svg', '.txt'}:
            return False
        stat = path.stat()
        body = compressed_file(path, stat.st_mtime_ns, stat.st_size)
        self.send_response(200)
        self.send_header('Content-Type', self.guess_type(str(path)))
        self.send_header('Content-Encoding', 'gzip')
        self.send_header('Vary', 'Accept-Encoding')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        if not head:
            self.wfile.write(body)
        return True

    def do_HEAD(self):
        if not self.send_compressed(head=True):
            super().do_HEAD()

    def do_GET(self):
        if self.path.split('?')[0] == '/api/refresh-status':
            state = read_json(ROOT / 'data/runtime/status.json', {'status': 'not-started'})
            body = json.dumps(state, ensure_ascii=False).encode()
            self.send_response(200)
            self.send_header('Content-Type', 'application/json; charset=utf-8')
            self.send_header('Content-Length', str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return
        if not self.send_compressed():
            super().do_GET()


def worker(stop):
    while not stop.is_set():
        try:
            run_refresh()
        except Exception as exc:
            print('Refresh worker failure: ' + type(exc).__name__, flush=True)
        stop.wait(30)


def policy_worker(stop):
    while not stop.is_set():
        try:
            refresh_policies()
            refresh_guidance()
        except Exception as exc:
            print('Guidance check failure: ' + type(exc).__name__, flush=True)
        stop.wait(60)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--port', type=int, default=4173)
    args = parser.parse_args()
    web = ROOT / 'web-dist'
    if not web.exists():
        web.mkdir()
    server = ThreadingHTTPServer(('127.0.0.1', args.port), partial(Handler, directory=str(web)))
    stop = threading.Event()
    thread = threading.Thread(target=worker, args=(stop,), daemon=True)
    thread.start()
    threading.Thread(target=policy_worker,args=(stop,),daemon=True).start()
    print(f'Local app: http://127.0.0.1:{args.port} — daily 04:00 KST refresh + startup catch-up', flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        stop.set()
        server.server_close()
