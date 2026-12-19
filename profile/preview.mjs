import { createServer } from "node:http";
import { readFileSync } from "node:fs";
process.chdir(import.meta.dirname);
function panel(theme) {
  const html = readFileSync("../README.md", "utf8")
    .replace(/<source[^>]+>/g, "")
    .replaceAll("-light.svg", "-" + theme + ".svg");
  return (
    '<section id="' + theme + '"><h2>' + theme + "</h2>" + html + "</section>"
  );
}
createServer(({ url }, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (url === "/") {
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    return res.end(
      '<!doctype html><meta name="viewport" content="width=device-width"><title>Lalit | README preview</title><style>body{margin:0;font:16px system-ui;background:#eee}section{max-width:1012px;padding:24px;margin:auto;background:white}#dark{background:#0d1117;color:white}h2{text-transform:capitalize}img{vertical-align:middle}p{margin:12px 0}nav{text-align:center;padding:12px}</style><nav><a href="#light">Light</a> / <a href="#dark">Dark</a></nav>' +
        panel("light") +
        panel("dark"),
    );
  }
  if (/^\/profile\/cards\/[a-z0-9-]+\.svg$/.test(url)) {
    try {
      const svg = readFileSync(".." + url);
      res.setHeader("Content-Type", "image/svg+xml");
      return res.end(svg);
    } catch {}
  }
  res.writeHead(404).end();
}).listen(4173, "127.0.0.1", () => console.log("http://127.0.0.1:4173/"));
