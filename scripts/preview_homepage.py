"""Preview homepage assets locally with a synthetic guest API, without a site database."""

import json
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1] / "allimquran"


class Handler(SimpleHTTPRequestHandler):
	def do_GET(self):
		path = urlsplit(self.path).path
		if path in ("/", "/home"):
			page = ROOT / "website_content/pages/home"
			html = (
				'<!doctype html><html lang="en"><head><meta charset="utf-8">'
				'<meta name="viewport" content="width=device-width,initial-scale=1">'
				"<title>ALLIM local scroll review</title><style>"
			)
			html += (page / "css.css").read_text() + "</style></head><body>"
			html += (page / "main_section_html.html").read_text()
			html += "<script>" + (page / "javascript.js").read_text() + "</script></body></html>"
			return self.reply(html.encode(), "text/html; charset=utf-8")
		if path.startswith("/api/method/allimquran.account_storage."):
			return self.reply(json.dumps({"message": {"mode": "guest"}}).encode(), "application/json")
		if path.startswith("/assets/allimquran/"):
			file = (ROOT / "public" / path.removeprefix("/assets/allimquran/")).resolve()
			if file.is_relative_to(ROOT / "public") and file.is_file():
				return self.reply(file.read_bytes(), self.guess_type(str(file)))
		self.send_error(404)

	def reply(self, body, content_type):
		self.send_response(200)
		self.send_header("Content-Type", content_type)
		self.send_header("Content-Length", str(len(body)))
		self.end_headers()
		self.wfile.write(body)


if __name__ == "__main__":
	print("Local visual preview: http://127.0.0.1:18142/?lang=ru", flush=True)
	ThreadingHTTPServer(("127.0.0.1", 18142), Handler).serve_forever()
