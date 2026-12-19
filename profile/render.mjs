import fs from "node:fs";
import { createHash } from "node:crypto";
import sharp from "sharp";
import subset from "subset-font";
import * as icons from "simple-icons";
process.chdir(import.meta.dirname);
const read = (f) => JSON.parse(fs.readFileSync(f));
const c = read("config.json");
const cached = fs.existsSync("data/github.json") && read("data/github.json");
const sample = cached.username !== c.username;
const seq = (n) => Array.from({ length: n }, (_, i) => i);
const noise = (i) => Math.abs(Math.sin(i * 123.456 + 1) * 43758) % 1;
function fixture() {
  const days = seq(365).map((i) => {
    const date = new Date(Date.UTC(2025, 0, 1 + i));
    const n = noise(i) < 0.33 ? 0 : 1 + Math.floor(noise(i + 500) * 4);
    return {
      date: date.toISOString().slice(0, 10),
      weekday: date.getUTCDay(),
      contributionCount: n,
    };
  });
  return {
    commits: 384,
    prs: 43,
    issues: 19,
    stars: 27,
    repos: 12,
    languages: { Java: 42, TypeScript: 28, JavaScript: 16, HTML: 9, CSS: 5 },
    calendar: {
      weeks: [{ contributionDays: days }],
      totalContributions: days.reduce((s, d) => s + d.contributionCount, 0),
    },
  };
}
const d = sample ? fixture() : cached;
const font = fs.readFileSync(
  "../node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-600-normal.woff2",
);
fs.mkdirSync("cards", { recursive: true });
const photo = await sharp(c.photo).rotate().resize(1000).png().toBuffer();
const [shadow, highlight] = c.portraitRange;
const toneStep = (highlight - shadow) / 6;
const [left, top, width] = c.crop.map((v) => Math.round(v * 1000));
const pixels = await sharp(photo)
  .extract({ left, top, width, height: width })
  .resize(40, 40)
  .removeAlpha()
  .greyscale()
  .raw()
  .toBuffer();
const esc = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const css = `
@keyframes pop{0%,2%,98%,100%{opacity:0;transform:scale(.25)}5%,95%{opacity:1;transform:none}}
@keyframes drop{0%,2%,98%,100%{opacity:0;transform:translateY(-48px)}6%,95%{opacity:1;transform:none}}
@keyframes flip{0%,2%,98%,100%{opacity:0;transform:perspective(400px) rotateY(90deg)}7%,95%{opacity:1;transform:none}}
@keyframes glow{0%,10%,21%,100%{filter:none}15%{filter:brightness(1.65)}}
@keyframes pulse{0%,4%,100%{fill:var(--base)}7%,96%{fill:var(--hot)}}
@media(prefers-reduced-motion:no-preference){
.a{transform-box:fill-box;transform-origin:center;animation:var(--fx,pop) 12s ease-in-out infinite backwards;animation-delay:var(--t)}
.shine{animation:glow 12s infinite var(--t)}
.run{animation:pulse 12s infinite var(--t)}
}`;
const rows = [];
for (const dark of [false, true]) {
  const [bg, b, ink, mut, ...q] = (
    dark
      ? "140A0B 2E1A1C FBF3EC A98F8B 24100F 5A0D12 9A1218 E1141A FF5A5E"
      : "FBF3EC EAD3CC 1E0B0C 7A5E5A F1E2DD F7C6BF F08A80 E1141A 9A0B10"
  )
    .split(" ")
    .map((x) => "#" + x);
  const hot = q[4],
    red = q[3];
  let body = "",
    letters = "";
  const motion = (t, fx = "pop") =>
    t == null ? "" : ` class="a" style="--t:${Math.round(t)}ms;--fx:${fx}"`;
  const rect = (x, y, w, h, color, r = 4, t, fx) =>
    (body += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${color}"${motion(t, fx)}/>`);
  const sq = (x, y, w, col, t) => rect(x, y, w, w, col, Math.min(4, w / 5), t);
  function txt(x, y, s, size = 24, color = ink, t, align = "start") {
    letters += s;
    body += `<text x="${x}" y="${y}" font-size="${size}" fill="${color}" text-anchor="${align}"${motion(t)}>${esc(s)}</text>`;
  }
  function title(s, side = "", w = 1280) {
    [1, 2, 3, 4].forEach((k, i) =>
      sq(34 + (i % 2) * 12, 30 + Math.floor(i / 2) * 12, 10, q[k], i * 80),
    );
    txt(72, 52, s, 29);
    if (side) txt(w - 34, 50, side, 19, mut, null, "end");
  }
  function icon(name, x, y, size, col) {
    const id = name
      .replaceAll(" ", "")
      .replace("++", "plusplus")
      .replace(".", "dot")
      .toLowerCase();
    const logo = icons["si" + id[0].toUpperCase() + id.slice(1)];
    const line = {
      Java: "M4 10h13v4a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z M17 11h2a3 3 0 0 1-3 5 M2 22h18 M9 7c-4-3 5-3 1-6 M13 8l2-4",
      LinkedIn: "M2 2h20v20H2z M7 10v8 M7 6v1 M11 10v8 M11 13q6-7 6 0v5",
      Email: "M2 5h20v14H2z M2 6l10 8 10-8",
    };
    body +=
      `<g transform="translate(${x} ${y}) scale(${size / 24})">` +
      (logo
        ? `<path fill="${col}" d="${logo.path}"/>`
        : `<path fill="none" stroke="${col}" stroke-width="1.8" d="${line[name] || "M8 5L1 12l7 7 M16 5l7 7-7 7 M14 3l-4 18"}"/>`) +
      "</g>";
  }
  async function save(id, w, h, alt, url = "", pair = false, data = false) {
    if (data && sample) {
      txt(w - 32, h - 18, "Sample data", 17, mut, null, "end");
      alt += " (Sample data)";
    }
    const encoded = (
      await subset(font, [...new Set(letters)].sort().join(""), {
        targetFormat: "woff2",
      })
    ).toString("base64");
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" font-family="JB,monospace"><title>${esc(alt)}</title><style>@font-face{font-family:JB;src:url(data:font/woff2;base64,${encoded}) format('woff2')}${css}</style><rect x="1" y="1" width="${w - 2}" height="${h - 2}" rx="22" fill="${bg}" stroke="${b}" stroke-width="2"/>${body}</svg>`;
    fs.writeFileSync(`cards/${id}-${dark ? "dark" : "light"}.svg`, svg);
    body = letters = "";
    if (dark) return;
    if (!pair) rows.push([]);
    const path = "profile/cards/" + id;
    const pic = `<picture><source media="(prefers-color-scheme: dark)" srcset="${path}-dark.svg"><img width="${w === 1280 ? 100 : w === 630 ? 49 : 23}%" src="${path}-light.svg" alt="${esc(alt)}"></picture>`;
    rows.at(-1).push(url ? `<a href="${esc(url)}">${pic}</a>` : pic);
  }
  const shades = (
    dark
      ? "401114 751016 9A1218 E1141A FF5A5E FF9189 FFD0C8"
      : "FAD5CC F7B1A9 F08A80 E1141A A20E14 710910 39080C"
  )
    .split(" ")
    .map((x) => "#" + x);
  pixels.forEach((v, i) => {
    const x = i % 40,
      y = Math.floor(i / 40),
      f = (y + 0.5) / 40;
    const j = c.outline.findIndex((a) => a[0] >= f);
    let color = q[0];
    if (j > 0) {
      const a = c.outline[j - 1],
        z = c.outline[j],
        edge = (k) =>
          40 * (a[k] + ((z[k] - a[k]) * (f - a[0])) / (z[0] - a[0]));
      if (x + 0.5 >= edge(1) && x + 0.5 <= edge(2))
        color =
          shades[
            Math.max(
              0,
              Math.min(6, Math.round(dark ? (v - shadow) / toneStep : (highlight - v) / toneStep)),
            )
          ];
    }
    sq(31 + x * 9, 31 + y * 9, 7.6, color, (x + y) * 14);
  });
  const glyph = {
    B: [30, 17, 17, 30, 17, 17, 30],
    C: [15, 16, 16, 16, 16, 16, 15],
    D: [30, 17, 17, 17, 17, 17, 30],
    E: [31, 16, 16, 30, 16, 16, 31],
    F: [31, 16, 16, 30, 16, 16, 16],
    G: [15, 16, 16, 23, 17, 17, 15],
    H: [17, 17, 17, 31, 17, 17, 17],
    J: [7, 2, 2, 2, 2, 18, 12],
    K: [17, 18, 20, 24, 20, 18, 17],
    M: [17, 27, 21, 21, 17, 17, 17],
    N: [17, 25, 25, 21, 19, 19, 17],
    O: [14, 17, 17, 17, 17, 17, 14],
    P: [30, 17, 17, 30, 16, 16, 16],
    Q: [14, 17, 17, 17, 21, 18, 13],
    R: [30, 17, 17, 30, 20, 18, 17],
    S: [15, 16, 16, 14, 1, 1, 30],
    U: [17, 17, 17, 17, 17, 17, 14],
    V: [17, 17, 17, 17, 17, 10, 4],
    W: [17, 17, 17, 21, 21, 21, 10],
    X: [17, 17, 10, 4, 10, 17, 17],
    Y: [17, 17, 10, 4, 4, 4, 4],
    Z: [31, 1, 2, 4, 8, 16, 31],
    L: [16, 16, 16, 16, 16, 16, 31],
    A: [14, 17, 17, 31, 17, 17, 17],
    I: [31, 4, 4, 4, 4, 4, 31],
    T: [31, 4, 4, 4, 4, 4, 4],
  };
  const cols = Math.max(34, c.name.length * 6 + 4),
    step = 816 / cols;
  for (let x = 0; x < cols; x++)
    for (let y = 0; y < 9; y++) {
      const i = x - Math.floor((cols - c.name.length * 6) / 2),
        on =
          glyph[c.name.toUpperCase()[Math.floor(i / 6)]]?.[y - 1] &
          (16 >> i % 6);
      const X = 433 + x * step,
        Y = 151 + (y - 4.5) * step;
      sq(
        X,
        Y,
        (step * 5) / 6,
        q[noise(x * 9 + y) > 0.79 ? 1 : 0],
        x * 9 + y * 12,
      );
      if (on) {
        body += `<g class="shine" style="--t:${x * 46}ms">`;
        sq(X, Y, (step * 5) / 6, dark ? hot : red, 410 + x * 37 + y * 14);
        body += "</g>";
      }
    }
  txt(434, 313, c.role, 23, ink, 650);
  sq(435, 349, 15, red, 850);
  txt(464, 365, c.location, 22, mut, 950);
  await save("header", 1280, 420, c.name + " · " + c.role + " " + c.location);
  title("git log --graph", "main");
  c.about.forEach(([msg, date], i) => {
    const y = 105 + i * 54,
      t = i * 270;
    if (i)
      for (let k = 0; k < 5; k++)
        sq(42, y - 54 + k * 9, 5, q[2], t - 220 + k * 43);
    sq(35, y - 18, 19, i ? q[2] : red, t);
    txt(
      81,
      y,
      createHash("sha1").update(msg).digest("hex").slice(0, 7),
      23,
      hot,
      t,
    );
    if (!i) txt(206, y, "(HEAD -> main)", 22, hot, t);
    txt(i ? 206 : 414, y, msg, 23, ink, t + 90);
    txt(1240, y, date, 21, mut, t + 130, "end");
  });
  await save("about", 1280, 312, c.about.map((a) => a.join(" · ")).join(" / "));
  title("Toolbox", "stack");
  c.stack.forEach((name, i) => {
    const x = 36 + (i % 8) * 153,
      y = 82 + Math.floor(i / 8) * 153;
    body += "<g" + motion(i * 85, "flip") + ">";
    rect(x, y, 137, 137, q[0], 12);
    icon(name, x + 44, y + 23, 49, ink);
    txt(x + 68, y + 109, name, 19, ink, null, "middle");
    body += "</g>";
  });
  await save(
    "stack",
    1280,
    100 + 153 * Math.ceil(c.stack.length / 8),
    c.stack.join(", "),
  );
  const stats = {
    Commits: d.commits,
    PRs: d.prs,
    Issues: d.issues,
    Stars: d.stars,
    Repos: d.repos,
  };
  title("Activity", "log scale", 630);
  const max = Math.log1p(Math.max(1, ...Object.values(stats)));
  Object.entries(stats).forEach(([key, v], i) => {
    const n = Math.ceil((10 * Math.log1p(v)) / max),
      x = 83 + i * 116;
    for (let j = 0; j < n; j++)
      for (let k = 0; k < 4; k++)
        rect(
          x - 39 + k * 20,
          303 - j * 20,
          17,
          17,
          q[2 + Math.floor(j / 4)],
          3,
          80 * i + j * 95 + k * 24,
          "drop",
        );
    txt(x, 305 - n * 20, v, 25, ink, n * 95 + 80 * i, "middle");
    txt(x, 355, key, 20, mut, null, "middle");
  });
  await save(
    "stats",
    630,
    404,
    Object.entries(stats)
      .map((a) => a.join(" "))
      .join(", "),
    "",
    false,
    true,
  );
  title("Languages", "bytes", 630);
  const langs = Object.entries(d.languages)
    .filter((a) => a[1] > 0)
    .sort((a, b) => b[1] - a[1]);
  const sum = (a) => a.reduce((s, l) => s + l[1], 0);
  const total = sum(langs);
  if (langs.length > 6) langs.push(["Other", sum(langs.splice(5))]);
  let count = 0;
  const legend = [];
  langs.forEach(([name, v], i) => {
    const color = [hot, red, q[2], mut, q[1], ink][i];
    const end = Math.round((sum(langs.slice(0, i + 1)) * 100) / total);
    const pct = end - count;
    for (; count < end; count++)
      sq(
        34 + (count % 10) * 27,
        93 + Math.floor(count / 10) * 27,
        23,
        color,
        count * 14,
      );
    const y = 231 + (i - (langs.length - 1) / 2) * 46;
    sq(332, y - 17, 18, color, i * 120);
    txt(365, y, name, Math.min(21, 245 / name.length), ink, i * 120);
    txt(596, y, pct + "%", 21, mut, i * 120, "end");
    legend.push(name + " " + pct + "%");
  });
  if (!total) txt(35, 214, "No language data", 24, mut);
  await save(
    "languages",
    630,
    404,
    "Languages · " + legend.join(", "),
    "",
    true,
    true,
  );
  const days = d.calendar.weeks.flatMap((w) => w.contributionDays);
  let run = [],
    best = [],
    current = [];
  days.forEach((day, i) => {
    if (day.contributionCount) run.push(i);
    else if (i !== days.length - 1) run = [];
    if (run.length > best.length) best = run.slice();
  });
  current = run;
  const range = (a) =>
    a.length ? days[a[0]].date + " / " + days[a.at(-1)].date : "No active days";
  title("Contributions", days[0].date + " / " + days.at(-1).date);
  const levels = [
    "NONE",
    "FIRST_QUARTILE",
    "SECOND_QUARTILE",
    "THIRD_QUARTILE",
    "FOURTH_QUARTILE",
  ];
  days.forEach((day, i) => {
    const x = 34 + Math.floor((i + days[0].weekday) / 7) * 16,
      y = 125 + day.weekday * 16;
    const level = sample
      ? day.contributionCount
      : levels.indexOf(day.contributionLevel);
    const k = best.indexOf(i);
    if (day.date.endsWith("-01") && x < 835)
      txt(
        x,
        109,
        new Date(day.date).toLocaleString("en-US", {
          month: "short",
          timeZone: "UTC",
        }),
        16,
        mut,
      );
    if (k >= 0)
      body += `<g class="run" fill="${hot}" style="--base:${q[level]};--hot:${hot};--t:${900 + Math.floor((1100 * k) / best.length)}ms">`;
    sq(x, y, 13, k >= 0 ? "inherit" : q[level], i * 2.1);
    if (k >= 0) body += "</g>";
  });
  txt(34, 276, "Less", 17, mut);
  q.forEach((col, i) => sq(90 + 20 * i, 262, 14, col, i * 80));
  txt(202, 276, "More", 17, mut);
  [
    ["Total", d.calendar.totalContributions],
    ["Current", current.length, range(current)],
    ["Longest", best.length, range(best)],
  ].forEach(([label, n, dates], i) => {
    const y = 104 + i * 71;
    txt(936, y, label, 22, mut);
    txt(1244, y, n + (i ? " days" : ""), 25, hot, 400 + i * 200, "end");
    if (dates) txt(936, y + 26, dates, 18, mut);
  });
  await save(
    "streak",
    1280,
    324,
    `${d.calendar.totalContributions} contributions · Current ${current.length} days · Longest ${best.length} days`,
    "",
    false,
    true,
  );
  title("Selected projects", "git remote -v");
  await save("projects", 1280, 84, "Selected projects");
  for (const [i, [name, url, desc, lang, tags]] of c.projects.entries()) {
    for (let j = 0; j < 9; j++)
      sq(
        34 + (j % 3) * 10,
        33 + Math.floor(j / 3) * 10,
        8,
        q[1 + ((j + i) % 4)],
        j * 90,
      );
    txt(80, 59, name, 29, ink, 280);
    txt(594, 58, "↗", 30, hot, null, "end");
    let line = "",
      y = 110;
    for (const word of desc.split(" ")) {
      if ((line + word).length > 41) {
        txt(34, y, line.trim(), 22, mut, 450);
        line = "";
        y += 31;
      }
      line += word + " ";
    }
    txt(34, y, line.trim(), 22, mut, 550);
    sq(35, 213, 16, red, 780);
    txt(62, 229, lang, 20, ink, 800);
    let x = 596;
    for (const tag of [...tags].reverse()) {
      const w = tag.length * 11 + 24;
      x -= w;
      rect(x, 200, w, 40, q[0], 7, 920);
      txt(x + 12, 226, tag, 18, hot, 950);
      x -= 10;
    }
    await save(
      "project-" + (i + 1),
      630,
      270,
      name + " · " + desc + " " + lang,
      url,
      i % 2,
    );
  }
  for (const [i, [name, url]] of Object.entries(c.links).entries()) {
    body += "<g" + motion(170 * i, "flip") + ">";
    icon(name, 27, 32, 36, hot);
    txt(81, 58, name, 24);
    if (url) txt(263, 59, "↗", 25, hot);
    else txt(82, 83, "Not set", 15, mut);
    body += "</g>";
    await save(
      "link-" + name.toLowerCase(),
      300,
      100,
      name + (url ? "" : " (not configured)"),
      name === "Email" && url && !url.startsWith("mailto:")
        ? "mailto:" + url
        : url,
      i,
    );
  }
  txt(34, 68, "git push origin main", 23);
  for (let i = 0; i < 33; i++)
    sq(359 + i * 17, 52, 14, q[2 + Math.floor(i / 11)], i * 43);
  txt(1244, 68, "Everything up-to-date", 22, hot, 1550, "end");
  await save(
    "footer",
    1280,
    118,
    "git push origin main · Everything up-to-date",
  );
}
fs.writeFileSync(
  "../README.md",
  rows
    .map((row) => '<p align="center">' + row.join(" ") + "</p>")
    .join("\n\n") + "\n",
);
