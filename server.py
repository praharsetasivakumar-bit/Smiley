"""Local web server for Drawing Studio. Run: python server.py [port]"""
import sys
import webbrowser
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8000
ROOT = Path(__file__).resolve().parent

handler = partial(SimpleHTTPRequestHandler, directory=str(ROOT))
with ThreadingHTTPServer(("127.0.0.1", PORT), handler) as server:
    url = f"http://localhost:{PORT}"
    print(f"Drawing Studio running at {url}  (Ctrl+C to stop)")
    webbrowser.open(url)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nServer stopped.")
