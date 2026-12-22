"""The game and the effects studio from this folder, for working on them: like `python -m http.server 8765`, but it tells
the browser never to keep old copies, so a reload (and the studio's live reload) always gets the files as just saved.
Run from the project folder:  python tools/serve.py   then open http://localhost:8765/studio.html"""
import http.server, functools, os, sys

class Fresh(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()
    def log_message(self, *a):
        pass

class Server(http.server.ThreadingHTTPServer):
    request_queue_size = 128   # several pages loading at once (the studio's tabs, a check): the default 5 refused some of their files

port = int(os.environ.get('PORT') or (sys.argv[1] if len(sys.argv) > 1 else 8765))
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
Server(('127.0.0.1', port), functools.partial(Fresh, directory=root)).serve_forever()
