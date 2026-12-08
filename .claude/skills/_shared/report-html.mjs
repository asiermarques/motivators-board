// The look of every Report: an editorial almanac in the Board's materials (washi paper, sumi ink, a vermilion seal),
// with heatmaps dyed in indigo (aizome). Pure HTML and CSS: no JavaScript, nothing loaded from anywhere. Hover effects
// and the drawing of the charts are CSS only, and all motion stops under prefers-reduced-motion.
//
// See docs/DESIGN.md for the Board this follows: the Motivators' own colours only on their discs, vermilion only for
// what matters most (the Podium seals), Met as a full matcha circle and Unmet as an empty one, never crossed out.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

export const esc = (text) =>
  String(text).replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);

const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;
const safeColour = (colour) => (HEX.test(colour ?? "") ? colour : "#888888");

// ---------------------------------------------------------------------------------------------------------------------
// Fonts: the Board's own (src/fonts, SIL OFL), embedded so the Report stays a single file that loads nothing.

const FONTS = [
  ["Shippori Mincho", 500, "shippori-mincho-500-latin.woff2"],
  ["Shippori Mincho", 700, "shippori-mincho-700-latin.woff2"],
  ["Zen Kaku Gothic New", 400, "zen-kaku-gothic-new-400-latin.woff2"],
  ["Zen Kaku Gothic New", 500, "zen-kaku-gothic-new-500-latin.woff2"],
];

function fontFaces() {
  const root = fileURLToPath(new URL("../../../", import.meta.url));
  const dirs = [join(root, "src/fonts"), "src/fonts", "node_modules/motivators-board/src/fonts"];
  const dir = dirs.find((candidate) => existsSync(join(candidate, FONTS[0][2])));
  if (!dir) return "";
  return FONTS.filter(([, , file]) => existsSync(join(dir, file)))
    .map(
      ([family, weight, file]) =>
        `@font-face{font-family:"${family}";font-weight:${weight};font-style:normal;font-display:swap;` +
        `src:url(data:font/woff2;base64,${readFileSync(join(dir, file)).toString("base64")}) format("woff2")}`,
    )
    .join("\n");
}

// ---------------------------------------------------------------------------------------------------------------------
// Style

const range = (n) => Array.from({ length: n }, (_, i) => i);

/** Hover links that CSS alone can do with :has(): a heatmap's row and column. */
const LINKS = [
  ".heat:has(.cell:hover) .cell{opacity:.32}",
  range(40).map((i) => `.heat:has(.c${i}:hover) .c${i}`).join(",") + "{opacity:1}",
  range(80).map((i) => `.heat:has(.r${i}:hover) .r${i}`).join(",") + "{opacity:1}",
  range(40).map((i) => `.heat:has(.c${i}:hover) .hcol.c${i}`).join(",") + "{color:var(--ink)}",
  range(80).map((i) => `.heat:has(.r${i}:hover) .hrow.r${i}`).join(",") + "{color:var(--ink)}",
].join("\n");

const STYLE = `
:root{color-scheme:light;
--paper:#f3efe6;--paper-2:#fbf9f4;--sand:#ebe5d8;--ink:#24221f;--ink-2:#55504a;--muted:#857e73;--line:#d8d0c1;--line-2:#e3dccf;
--seal:#c0412a;--seal-ink:#fdfbf7;--met:#4f7342;--unmet:#625c54;--rise:#2e4a73;--drop:#b4432b;--neutral:#b5ac9c;
--ai-1:#1b2740;--ai-2:#243a5e;--ai-3:#30507c;--ai-4:#4a6c98;--ai-5:#7792b8;--ai-6:#a9bcd5;--ai-7:#d6dfea;
--ai-ink-dark:#f3efe6;--ai-ink-light:#1b2740;
--wash:rgb(48 80 124 / .085);--rake:rgb(36 34 31 / .04);
--font-display:"Shippori Mincho","Hiragino Mincho ProN","Yu Mincho",Georgia,serif;
--font-text:"Zen Kaku Gothic New","Hiragino Sans","Segoe UI",sans-serif;
--ease:cubic-bezier(.22,1,.36,1)}
@media (prefers-color-scheme:dark){:root{color-scheme:dark;
--paper:#161513;--paper-2:#201e1b;--sand:#1c1a18;--ink:#ebe6dc;--ink-2:#c9c2b6;--muted:#9a9388;--line:#38342e;--line-2:#2b2824;
--seal:#d24f36;--seal-ink:#fdfbf7;--met:#93b682;--unmet:#a39d92;--rise:#8fb0dc;--drop:#e5806a;--neutral:#4d4840;
--ai-1:#dbe5f2;--ai-2:#b3c6e0;--ai-3:#8aa7cc;--ai-4:#5f82b0;--ai-5:#3e5d88;--ai-6:#2c4263;--ai-7:#222e42;
--ai-ink-dark:#161513;--ai-ink-light:#ebe6dc;
--wash:rgb(95 130 176 / .10);--rake:rgb(235 230 220 / .03)}}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%;overflow-x:clip}
body{margin:0;color:var(--ink);font:400 15px/1.6 var(--font-text);
background:radial-gradient(70rem 42rem at 92% -8%,var(--wash),transparent 62%),var(--paper);min-height:100vh}
main{max-width:1240px;margin:0 auto;padding:clamp(2rem,6vw,4.5rem) clamp(1.1rem,4vw,3rem) 4rem}

/* Masthead */
.mast{display:grid;grid-template-columns:1fr auto;gap:2rem;align-items:end;padding-bottom:2.2rem;border-bottom:1px solid var(--line)}
.eyebrow{font-size:.72rem;letter-spacing:.22em;text-transform:uppercase;color:var(--muted);font-weight:500}
h1{font-family:var(--font-display);font-weight:700;font-size:clamp(2.6rem,7vw,5.2rem);line-height:1;letter-spacing:-.01em;margin:.9rem 0 .2rem}
.brush{display:block;width:min(15rem,60%);height:auto;color:var(--ink);margin:.6rem 0 1rem}
.dek{color:var(--ink-2);font-size:1.02rem;margin:0;max-width:40rem}
.side{writing-mode:vertical-rl;font-size:.7rem;letter-spacing:.28em;text-transform:uppercase;color:var(--muted);
border-left:1px solid var(--line);padding-left:.9rem;align-self:stretch;display:flex;justify-content:space-between}
.side b{color:var(--seal);font-weight:500}

/* Key figures */
.figures{display:grid;grid-template-columns:repeat(auto-fit,minmax(13rem,1fr));border-bottom:1px solid var(--line)}
.figure{padding:1.6rem 1.4rem 1.7rem;border-left:1px solid var(--line)}
.figure:first-child{border-left:0;padding-left:0}
.k{font-size:.7rem;letter-spacing:.2em;text-transform:uppercase;color:var(--muted);font-weight:500}
.v{font-family:var(--font-display);font-weight:500;font-size:2.7rem;line-height:1.1;margin-top:.5rem;font-variant-numeric:lining-nums}
.v small{font-size:1.1rem;color:var(--muted);margin-left:.15rem}
.v.names{font-size:1.35rem;line-height:1.35;display:flex;flex-direction:column;gap:.15rem}
.s{color:var(--ink-2);font-size:.85rem;margin-top:.35rem}
.gauge{position:relative;height:18px;margin-top:.8rem}
.gauge::before{content:"";position:absolute;left:0;right:0;top:8px;height:1px;background:var(--line)}
.gauge .fill{position:absolute;left:0;top:7px;height:3px;border-radius:2px;background:var(--ink);width:calc(var(--v)*100%)}
.gauge .tick{position:absolute;top:12px;width:1px;height:6px;background:var(--muted);opacity:.6}
.gauge .dot{position:absolute;top:3px;width:11px;height:11px;margin-left:-5.5px;border-radius:50%;background:var(--seal);left:calc(var(--v)*100%);box-shadow:0 0 0 3px var(--paper)}
.move{display:flex;align-items:baseline;gap:.5rem;flex-wrap:wrap}
.move .t{font-family:var(--font-display);font-size:1.35rem;font-weight:700}
.arrow{font-family:var(--font-display);font-size:1.05rem;color:var(--muted);white-space:nowrap}

/* Sections */
.sec{display:grid;grid-template-columns:minmax(12rem,15rem) minmax(0,1fr);gap:clamp(1.2rem,4vw,3.5rem);padding:3.2rem 0;border-bottom:1px solid var(--line)}
.sec-h{position:sticky;top:2rem;align-self:start}
.sec.full{grid-template-columns:minmax(0,1fr);padding:2.6rem 0}
.split{display:grid;grid-template-columns:minmax(0,1.6fr) minmax(16rem,1fr);gap:clamp(1.2rem,3vw,2.5rem);align-items:start}
.split .step-k{margin-top:0}
.split .cards{grid-template-columns:1fr}
.sec-n{font-family:var(--font-display);font-size:.95rem;color:var(--seal);letter-spacing:.08em}
h2{font-family:var(--font-display);font-weight:700;font-size:1.65rem;line-height:1.2;margin:.35rem 0 .7rem}
.sec-h p{color:var(--ink-2);font-size:.88rem;margin:0}
.panel{position:relative;background:repeating-linear-gradient(to bottom,transparent 0 11px,var(--rake) 11px 12px),var(--sand);
border:1px solid var(--line-2);border-radius:6px;padding:clamp(1rem,2.5vw,1.8rem)}
.chart svg{width:100%;margin:0 auto}
.legend{display:flex;flex-wrap:wrap;gap:.4rem 1.2rem;margin-top:1rem;color:var(--ink-2);font-size:.78rem}
.legend span{display:inline-flex;align-items:center;gap:.45rem}
.sw{display:inline-block;width:18px;height:3px;border-radius:2px;background:var(--c)}
.ramp{display:inline-flex;gap:2px}.ramp i{width:14px;height:10px;border-radius:2px}

/* Atoms */
.disc{display:inline-block;flex:none;width:.72rem;height:.72rem;border-radius:50%;background:var(--c);box-shadow:inset 0 0 0 1px rgb(0 0 0 / .12)}
.mark{display:inline-block;width:.62rem;height:.62rem;border-radius:50%;flex:none}
.mark.met{background:var(--met)}
.mark.unmet{border:1.6px solid var(--unmet)}
.seal{display:inline-grid;place-items:center;flex:none;width:1.75rem;height:1.75rem;border-radius:50%;background:var(--seal);color:var(--seal-ink);
font:700 .9rem/1 var(--font-display);transform:rotate(-7deg);box-shadow:inset 0 0 0 2px var(--seal),inset 0 0 0 3px rgb(255 255 255 / .5)}
.seal.quiet{background:transparent;color:var(--ink);box-shadow:inset 0 0 0 1px var(--line)}

/* Heatmap */
.heat{display:grid;gap:3px;font-variant-numeric:lining-nums tabular-nums}
.hcol{display:flex;flex-direction:column;align-items:center;justify-content:flex-end;gap:.45rem;padding-bottom:.55rem;color:var(--ink-2);transition:color .2s}
.hcol .vt{writing-mode:vertical-rl;transform:rotate(180deg);font-size:.8rem;white-space:nowrap}
.hcol.wide .vt{writing-mode:horizontal-tb;transform:none;font-family:var(--font-display);font-size:.95rem}
.hrow{display:flex;flex-direction:column;justify-content:center;padding-right:1rem;min-width:0;overflow-wrap:anywhere;color:var(--ink-2);transition:color .2s;min-height:2.9rem}
.hrow b{font-weight:500;font-size:.92rem;display:flex;align-items:center;gap:.5rem}
.hrow small{color:var(--muted);font-size:.72rem}
.cell{position:relative;display:grid;place-items:center;min-height:2.9rem;border-radius:4px;font:500 1.05rem/1 var(--font-display);transition:opacity .25s,transform .25s var(--ease)}
.cell:hover{transform:scale(1.07);z-index:3;box-shadow:0 8px 18px -10px rgb(0 0 0 / .45)}
.cell.empty{background:transparent;color:var(--muted);box-shadow:inset 0 0 0 1px var(--line)}
.cell .mark{position:absolute;top:5px;right:5px;width:8px;height:8px}
.cell .mark.met{box-shadow:0 0 0 1.5px var(--paper-2)}
.cell .mark.unmet{border-color:currentColor}
.ai-1,.ai-2,.ai-3,.ai-4{color:var(--ai-ink-dark)}.ai-5,.ai-6,.ai-7{color:var(--ai-ink-light)}
${range(7).map((i) => `.ai-${i + 1}{background:var(--ai-${i + 1})}`).join("")}
.tip{position:absolute;bottom:calc(100% + 9px);left:50%;transform:translate(-50%,4px);opacity:0;pointer-events:none;white-space:nowrap;z-index:5;
background:var(--ink);color:var(--paper);font:400 .74rem/1.35 var(--font-text);padding:.4rem .6rem;border-radius:4px;transition:opacity .18s,transform .18s}
.cell:hover .tip{opacity:1;transform:translate(-50%,0)}
.cell.end .tip{left:auto;right:0;transform:translate(0,4px)}.cell.end:hover .tip{transform:none}
.foot{margin-top:4px}
.foot.hrow b{font-family:var(--font-display);font-weight:700}
.tail{display:flex;align-items:center;justify-content:flex-end;padding-left:.8rem;font:500 1.05rem/1 var(--font-display);gap:.3rem}
.tail.rise{color:var(--rise)}.tail.drop{color:var(--drop)}.tail.flat{color:var(--muted)}
${LINKS}

/* Bump chart */
svg{display:block;max-width:100%;height:auto;overflow:visible}
svg text{fill:var(--ink);font:400 13.5px var(--font-text)}
svg .date{font:500 14px var(--font-display);fill:var(--ink)}
svg .delta{font-size:11px;fill:var(--muted);letter-spacing:.04em}
svg .num{font:500 13.5px var(--font-display);fill:var(--muted)}
svg .guide{stroke:var(--line);stroke-width:1;stroke-dasharray:2 4}
.series{transition:opacity .3s}
.series .stroke{fill:none;stroke:var(--c);stroke-linecap:round;stroke-linejoin:round}
.series.neutral .stroke{stroke-width:1.6}
.series.rise .stroke,.series.drop .stroke{stroke-width:2.8}
.series.swing .stroke{stroke-width:2.2}
.series .hit{fill:none;stroke:transparent;stroke-width:18;pointer-events:stroke}
.series .node{fill:var(--c);stroke:var(--sand);stroke-width:2}
.series .node.met{fill:var(--met)}
.series .node.unmet{fill:var(--sand);stroke:var(--unmet);stroke-width:1.8}
.series .lbl.strong{font-weight:500}
.series .lead{stroke:var(--line);stroke-width:1}
.bump:hover .series{opacity:.13}
.bump .series:hover{opacity:1}
.bump .series:hover .stroke{stroke-width:3.6}

/* Met / unmet tracks */
.tracks .seg{stroke-width:3;stroke-linecap:round}
.tracks .seg.up{stroke:var(--met)}
.tracks .seg.down{stroke:var(--drop)}
.tracks .seg.stuck{stroke:var(--unmet);stroke-width:2;stroke-dasharray:3 5;opacity:.8}
.tracks .seg.kept{stroke:var(--met);stroke-width:2;opacity:.45}
.tracks .seg.flat{stroke:var(--line);stroke-width:1.5}
.tracks .st.met{fill:var(--met);stroke:var(--sand);stroke-width:2.5}
.tracks .st.unmet{fill:var(--sand);stroke:var(--unmet);stroke-width:2}
.tracks .st.none{fill:var(--muted);opacity:.7}
.tracks .now{font-size:12.5px;fill:var(--muted)}
.tracks .now.met{fill:var(--met);font-weight:500}
.tracks .now.unmet{fill:var(--drop);font-weight:500}
.track{transition:opacity .3s}
.tracks:hover .track{opacity:.35}.tracks .track:hover{opacity:1}
.sw.dash{background:none;border-top:2px dashed var(--unmet);height:0}

/* Podium and steps */
.podium{display:flex;flex-direction:column;gap:.45rem;margin-top:.2rem}
.pl{display:flex;align-items:center;gap:.55rem;font:500 1rem/1.3 var(--font-text)}
.podium .pl{font:700 1.08rem/1.3 var(--font-display)}
.pl .mark{margin-left:.2rem}
.step .v{font-size:2.3rem}
.step-k{margin:1.1rem 0 .55rem}
.step li .tail{margin-left:auto;padding:0;font-size:.85rem}
.fchange{margin-left:auto;display:inline-flex;align-items:center;gap:.4rem;color:var(--muted)}
.mark.none{border:1.6px dashed var(--line)}

/* Met and unmet bars */
.fbars{display:grid;grid-template-columns:1fr auto 1fr;gap:.55rem 1.1rem;align-items:center}
.fh{font-size:.68rem;letter-spacing:.2em;text-transform:uppercase;color:var(--muted)}.fh.l{text-align:right}
.fl,.fr{display:flex;align-items:center;gap:.6rem;height:1.1rem}.fl{justify-content:flex-end}
.fm .pl{min-width:9.5rem}
.bar{display:block;height:14px;border-radius:3px;width:calc(var(--w)*100%)}
.bar.met{background:var(--met);transform-origin:left}
.bar.unmet{transform-origin:right;box-shadow:inset 0 0 0 1.5px var(--unmet);
background:repeating-linear-gradient(135deg,var(--unmet) 0 1.2px,transparent 1.2px 5px)}
.fl .n,.fr .n{font:500 .95rem/1 var(--font-display);color:var(--ink-2);min-width:1ch}

/* Lists */
.cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(15rem,1fr));gap:1rem}
.card{background:var(--paper-2);border:1px solid var(--line-2);border-radius:6px;padding:1.1rem 1.2rem;box-shadow:0 1px 1px rgb(36 34 31 / .05),0 10px 22px -16px rgb(36 34 31 / .35)}
.card h3{font:700 1.15rem/1.2 var(--font-display);margin:0 0 .8rem}
.card ul{list-style:none;margin:0;padding:0;display:grid;gap:.55rem}
.card li{display:flex;align-items:center;gap:.6rem}
.card li .mark{margin-left:auto}
.empty-note{color:var(--ink-2);font-family:var(--font-display);font-size:1.1rem}
.notes{margin-top:2.5rem;color:var(--muted);font-size:.8rem}
.notes summary{cursor:pointer;letter-spacing:.16em;text-transform:uppercase;font-size:.7rem}
.notes ul{margin:.8rem 0 0;padding-left:1.1rem}
footer{margin-top:2.5rem;color:var(--muted);font-size:.75rem;display:flex;justify-content:space-between;gap:1rem;flex-wrap:wrap}

@media (max-width:60rem){.mast{grid-template-columns:1fr}.split{grid-template-columns:1fr}.side{display:none}.sec{grid-template-columns:1fr}.sec-h{position:static}
.figure{border-left:0;padding-left:0;padding-right:1rem}}

/* Motion: decoration on top of a complete static state */
@media (prefers-reduced-motion:no-preference){
.mast>*,.figure,.sec{animation:rise .9s var(--ease) both}
.mast>:nth-child(2){animation-delay:.08s}.figure{animation-delay:calc(.15s + var(--i,0)*.07s)}.sec{animation-delay:.35s}
.series .stroke{stroke-dasharray:1;stroke-dashoffset:1;animation:draw 1.5s var(--ease) forwards;animation-delay:calc(.45s + var(--i,0)*55ms)}
.series .node,.series .lbl{animation:fade .6s var(--ease) both;animation-delay:calc(1.1s + var(--i,0)*40ms)}
.track{animation:rise .7s var(--ease) both;animation-delay:calc(.5s + var(--i,0)*70ms)}
.cell{animation:cell-in .7s var(--ease) both;animation-delay:calc(.4s + var(--d,0)*18ms)}
.seal{animation:stamp .5s var(--ease) both;animation-delay:calc(.5s + var(--i,0)*.12s)}
.gauge .fill{animation:grow 1.2s var(--ease) both .4s;transform-origin:left}
.bar{animation:grow 1s var(--ease) both;animation-delay:calc(.4s + var(--i,0)*45ms)}
.brush path{stroke-dasharray:1;stroke-dashoffset:1;animation:draw 1.2s var(--ease) forwards .25s}
}
@keyframes rise{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
@keyframes fade{from{opacity:0}to{opacity:1}}
@keyframes draw{to{stroke-dashoffset:0}}
@keyframes cell-in{from{opacity:0;transform:scale(.82)}to{opacity:1;transform:none}}
@keyframes stamp{from{opacity:0;transform:scale(1.6) rotate(-35deg)}to{opacity:1;transform:rotate(-7deg)}}
@keyframes grow{from{transform:scaleX(0)}to{transform:scaleX(1)}}
@media print{body{background:#fff}.sec-h{position:static}.tip{display:none}*{animation:none!important}}
`;

// ---------------------------------------------------------------------------------------------------------------------
// Page

/** A whole Report: no JavaScript, a CSP that allows only its own styles, embedded fonts and data: images. */
export function page({ lang, title, body, footer }) {
  return `<!DOCTYPE html>
<html lang="${esc(lang)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; font-src data:; img-src data:">
<meta name="robots" content="noindex">
<title>${esc(title)}</title>
<style>${fontFaces()}
${STYLE}</style>
</head>
<body>
<main>
${body}
<footer>${footer}</footer>
</main>
</body>
</html>
`;
}

/** The heading of a Report, with a brushstroke under it and a vertical note on its side, like the Board's scale. */
export function masthead({ eyebrow, title, dek, side }) {
  return `<header class="mast"><div>
<div class="eyebrow">${esc(eyebrow)}</div>
<h1>${esc(title)}</h1>
<svg class="brush" viewBox="0 0 240 14" aria-hidden="true"><path d="M3 8 C 60 4, 150 3, 236 6" pathLength="1" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/><path d="M3 8 C 70 9, 150 8, 200 7" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" opacity=".5"/></svg>
${dek ? `<p class="dek">${dek}</p>` : ""}
</div>${side ? `<div class="side" aria-hidden="true">${side}</div>` : ""}</header>`;
}

/** The row of key figures under the masthead. Each figure: { label, value (HTML), sub (HTML) }. */
export function figures(items) {
  return `<div class="figures">${items
    .map((item, i) => `<div class="figure" style="--i:${i}"><div class="k">${esc(item.label)}</div><div class="v${item.names ? " names" : ""}">${item.value}</div>${item.sub ? `<div class="s">${item.sub}</div>` : ""}</div>`)
    .join("")}</div>`;
}

/** A 0–1 measure on a hairline, with ticks at the thresholds that name it. */
export function gauge(value, ticks = []) {
  const v = Math.max(0, Math.min(1, value));
  return `<div class="gauge" style="--v:${v}" aria-hidden="true"><span class="fill"></span>${ticks.map((t) => `<span class="tick" style="left:${t * 100}%"></span>`).join("")}<span class="dot"></span></div>`;
}

export function section({ index, title, intro, content }) {
  return `<section class="sec"><header class="sec-h"><div class="sec-n">${String(index).padStart(2, "0")}</div><h2>${esc(title)}</h2>${intro ? `<p>${intro}</p>` : ""}</header><div class="sec-body">${content}</div></section>`;
}

/** A section with no heading: its content takes the whole width. */
export function band(content) {
  return `<section class="sec full">${content}</section>`;
}

export function dataNotes(problems, label) {
  if (!problems.length) return "";
  return `<details class="notes"><summary>${esc(label)} (${problems.length})</summary><ul>${problems.map((p) => `<li>${esc(p)}</li>`).join("")}</ul></details>`;
}

export const disc = (colour) => `<span class="disc" style="--c:${safeColour(colour)}"></span>`;
export const seal = (n, i = 0, quiet = false) => `<span class="seal${quiet ? " quiet" : ""}" style="--i:${i}">${n}</span>`;
/** Met: a full circle. Unmet: the same circle, empty. None: nothing. */
export const mark = (fulfilment, label) => (fulfilment ? `<span class="mark ${fulfilment}" role="img" aria-label="${esc(label)}" title="${esc(label)}"></span>` : "");

/** The indigo step of a Position: `ai-1` (Position 1, the deepest dye) … `ai-7` (the last, the palest). */
export function aiClass(position, count) {
  return `ai-${count <= 1 ? 1 : 1 + Math.round(((position - 1) / (count - 1)) * 6)}`;
}

export function aiRamp() {
  return `<span class="ramp" aria-hidden="true">${range(7).map((i) => `<i class="ai-${i + 1}"></i>`).join("")}</span>`;
}

// ---------------------------------------------------------------------------------------------------------------------
// Heatmap

/**
 * A grid of cells dyed by Position. Hovering a cell lights its row and column (CSS :has) and shows its tip.
 *   columns: [{ title, colour?, wide? }]
 *   rows:    [{ label (HTML), sub?, cells: [{ position, count, mark?, markLabel?, tip } | null], tail?: { html, tone } }]
 *   footer:  an optional last row, drawn apart (e.g. the team average)
 */
export function heatmap({ columns, rows, footer, tailTitle }) {
  const hasTail = rows.some((row) => row.tail);
  // Date columns stay a readable width instead of stretching across the panel.
  const column = columns.every((c) => c.wide) ? "minmax(0,11rem)" : "minmax(0,1fr)";
  const template = `minmax(6.5rem,13rem) repeat(${columns.length},${column})${hasTail ? " minmax(3rem,auto)" : ""}`;
  const parts = [`<div class="heat" style="grid-template-columns:${template}"><div></div>`];
  columns.forEach((column, c) =>
    parts.push(`<div class="hcol c${c}${column.wide ? " wide" : ""}"><span class="vt">${esc(column.title)}</span>${column.colour ? disc(column.colour) : ""}</div>`),
  );
  if (hasTail) parts.push(`<div class="hcol"><span class="vt">${esc(tailTitle ?? "")}</span></div>`);
  const drawRow = (row, r, extra = "") => {
    parts.push(`<div class="hrow r${r}${extra}"><b>${row.label}</b>${row.sub ? `<small>${esc(row.sub)}</small>` : ""}</div>`);
    row.cells.forEach((cell, c) => {
      if (!cell) return parts.push(`<div class="cell empty r${r} c${c}${extra}" style="--d:${r + c}">–</div>`);
      parts.push(
        `<div class="cell ${aiClass(cell.position, cell.count)} r${r} c${c}${extra}${c >= columns.length - 2 ? " end" : ""}" style="--d:${r + c}">${cell.text ?? cell.position}${mark(cell.mark, cell.markLabel ?? "")}<span class="tip">${esc(cell.tip)}</span></div>`,
      );
    });
    if (hasTail) parts.push(`<div class="tail ${row.tail?.tone ?? ""}">${row.tail?.html ?? ""}</div>`);
  };
  rows.forEach((row, r) => drawRow(row, r));
  if (footer) drawRow(footer, rows.length, " foot");
  parts.push(`</div>`);
  return parts.join("");
}

// ---------------------------------------------------------------------------------------------------------------------
// Bump chart

/** Spreads labels that would overlap, keeping their order: each at least `gap` below the one above. */
function dodge(items, gap, min, max) {
  const sorted = [...items].sort((a, b) => a.y - b.y);
  for (let i = 0; i < sorted.length; i++) sorted[i].ly = Math.max(sorted[i].y, i ? sorted[i - 1].ly + gap : min);
  const overflow = sorted.length ? sorted.at(-1).ly - max : 0;
  if (overflow > 0) for (let i = sorted.length - 1; i >= 0; i--) sorted[i].ly = Math.min(sorted[i].ly - overflow, i < sorted.length - 1 ? sorted[i + 1].ly - gap : Infinity);
  return items;
}

/**
 * Positions across time, one line per Motivator, Position 1 on top. Lines draw themselves; hovering one isolates it.
 *   columns: [{ label, delta? }]  delta: text shown between this column and the previous one
 *   series:  [{ title, colour, values: (number|null)[], marks: ("met"|"unmet"|null)[], tone: "rise"|"drop"|"swing"|"neutral" }]
 *            swing: moved a lot between sessions but ended near where it started
 *   count:   the last Position; format(v) writes a value
 */
export function bumpChart({ columns, series, count, format = (v) => String(v), markLabel = (m) => m, aria }) {
  const rowH = 40;
  const top = 78;
  const { labelW, width, x } = sessionGeometry(columns.length);
  const height = top + rowH * (count - 1) + 30;
  const y = (v) => top + (v - 1) * rowH;
  const parts = [];
  columns.forEach((column, i) => {
    parts.push(`<line class="guide" x1="${x(i)}" y1="${top - 22}" x2="${x(i)}" y2="${height - 10}"/>`);
    parts.push(`<text class="date" x="${x(i)}" y="22" text-anchor="middle">${esc(column.label)}</text>`);
    if (column.sub) parts.push(`<text class="delta" x="${x(i)}" y="44" text-anchor="middle">${esc(column.sub)}</text>`);
    if (i > 0 && column.delta)
      parts.push(`<text class="delta" x="${(x(i - 1) + x(i)) / 2}" y="46" text-anchor="middle">${esc(column.delta)}</text>`);
  });
  const ends = (side) =>
    dodge(
      series
        .map((s, k) => {
          const index = side === "left" ? s.values.findIndex((v) => v != null) : s.values.findLastIndex((v) => v != null);
          return index < 0 ? null : { k, index, y: y(s.values[index]) };
        })
        .filter(Boolean),
      17,
      top - 6,
      height - 16,
    );
  const left = new Map(ends("left").map((e) => [e.k, e]));
  const right = new Map(ends("right").map((e) => [e.k, e]));
  // Steady lines underneath, the ones that moved on top.
  const order = series.map((s, k) => k).sort((a, b) => (series[a].tone === "neutral" ? 0 : 1) - (series[b].tone === "neutral" ? 0 : 1));
  order.forEach((k, drawIndex) => {
    const s = series[k];
    const colour = { rise: "var(--rise)", drop: "var(--drop)", swing: "var(--ink-2)" }[s.tone] ?? "var(--neutral)";
    const segments = [];
    let current = [];
    s.values.forEach((v, i) => {
      if (v == null) {
        if (current.length) segments.push(current), (current = []);
      } else current.push([x(i), y(v)]);
    });
    if (current.length) segments.push(current);
    const d = (points) =>
      points.map(([px, py], i) => (i === 0 ? `M${px},${py}` : `C${(points[i - 1][0] + px) / 2},${points[i - 1][1]} ${(points[i - 1][0] + px) / 2},${py} ${px},${py}`)).join(" ");
    const g = [`<g class="series ${s.tone}" style="--c:${colour};--i:${drawIndex}"><title>${esc(s.title)}: ${s.values.map((v) => (v == null ? "–" : format(v))).join(" → ")}</title>`];
    for (const points of segments) {
      g.push(`<path class="hit" d="${d(points)}"/>`);
      g.push(`<path class="stroke" d="${d(points)}" pathLength="1"/>`);
    }
    s.values.forEach((v, i) => {
      if (v == null) return;
      const m = s.marks?.[i];
      g.push(`<circle class="node${m ? ` ${m}` : ""}" cx="${x(i)}" cy="${y(v)}" r="${m ? 5.5 : s.tone === "neutral" ? 3.4 : 4.4}"><title>${esc(s.title)} · ${esc(columns[i].label)}: ${format(v)}${m ? ` · ${esc(markLabel(m))}` : ""}</title></circle>`);
    });
    const strong = s.tone !== "neutral" ? " strong" : "";
    const l = left.get(k);
    const r = right.get(k);
    const colourDisc = (cx, cy) => `<circle cx="${cx}" cy="${cy}" r="5" fill="${safeColour(s.colour)}"/>`;
    if (l) {
      if (Math.abs(l.ly - l.y) > 2) g.push(`<line class="lead" x1="${x(l.index) - 7}" y1="${l.y}" x2="${x(l.index) - 12}" y2="${l.ly}"/>`);
      g.push(`<text class="num lbl" x="${x(l.index) - 15}" y="${l.ly + 4.5}" text-anchor="end">${format(s.values[l.index])}</text>`);
      g.push(colourDisc(x(l.index) - 50, l.ly));
      g.push(`<text class="lbl${strong}" x="${x(l.index) - 62}" y="${l.ly + 4.5}" text-anchor="end">${esc(s.title)}</text>`);
    }
    if (r) {
      if (Math.abs(r.ly - r.y) > 2) g.push(`<line class="lead" x1="${x(r.index) + 7}" y1="${r.y}" x2="${x(r.index) + 12}" y2="${r.ly}"/>`);
      g.push(`<text class="num lbl" x="${x(r.index) + 15}" y="${r.ly + 4.5}">${format(s.values[r.index])}</text>`);
      g.push(colourDisc(x(r.index) + 50, r.ly));
      g.push(`<text class="lbl${strong}" x="${x(r.index) + 62}" y="${r.ly + 4.5}">${esc(s.title)}</text>`);
    }
    g.push(`</g>`);
    parts.push(g.join(""));
  });
  return `<div class="chart"><svg class="bump" viewBox="0 0 ${width} ${height}" width="${width}" style="max-width:${width}px" role="img" aria-label="${esc(aria)}">${parts.join("")}</svg></div>`;
}

/** Where the sessions sit across a chart: the same for every chart of a Person, so stacked charts line up. */
function sessionGeometry(sessions) {
  const labelW = 190;
  const colW = sessions <= 2 ? 300 : Math.max(150, Math.min(240, 760 / (sessions - 1)));
  const width = labelW * 2 + colW * Math.max(0, sessions - 1) + 40;
  return { labelW, colW, width, x: (i) => labelW + i * colW };
}

const LEVEL = { met: 1, unmet: -1 };

/**
 * Met and Unmet across sessions, one track per Motivator. Each session is a full circle (Met), an empty one (Unmet) or
 * a small dot (neither); the stretch between two sessions says what happened: it became met (matcha), it became unmet
 * (red), it stayed unmet (dashed), or nothing changed (a hairline). On the right, the state now and for how long.
 *   columns: [{ label }]
 *   rows:    [{ title, colour, states: ("met"|"unmet"|null)[], positions: (number|null)[] }]
 */
export function fulfilmentTrack({ columns, rows, labels, aria }) {
  const rowH = 38;
  const top = 46;
  const { labelW, width, x } = sessionGeometry(columns.length);
  const height = top + rowH * rows.length;
  const parts = [];
  columns.forEach((column, i) => {
    parts.push(`<line class="guide" x1="${x(i)}" y1="${top - 10}" x2="${x(i)}" y2="${height - 6}"/>`);
    parts.push(`<text class="date" x="${x(i)}" y="22" text-anchor="middle">${esc(column.label)}</text>`);
  });
  rows.forEach((row, r) => {
    const y = top + r * rowH + rowH / 2;
    const g = [`<g class="track" style="--i:${r}">`];
    g.push(`<text class="lbl" x="${labelW - 62}" y="${y + 4.5}" text-anchor="end">${esc(row.title)}</text>`);
    g.push(`<circle cx="${labelW - 50}" cy="${y}" r="5" fill="${safeColour(row.colour)}"/>`);
    row.states.forEach((state, i) => {
      if (i === 0) return;
      const from = row.states[i - 1];
      const delta = (LEVEL[state] ?? 0) - (LEVEL[from] ?? 0);
      const cls = delta > 0 ? "up" : delta < 0 ? "down" : state === "unmet" ? "stuck" : state === "met" ? "kept" : "flat";
      g.push(`<line class="seg ${cls}" x1="${x(i - 1) + 11}" y1="${y}" x2="${x(i) - 11}" y2="${y}"/>`);
    });
    row.states.forEach((state, i) => {
      const tip = `<title>${esc(row.title)} · ${esc(columns[i].label)}: ${esc(labels[state ?? "none"])}${row.positions[i] != null ? ` · ${row.positions[i]}` : ""}</title>`;
      if (state === "met") g.push(`<circle class="st met" cx="${x(i)}" cy="${y}" r="7.5">${tip}</circle>`);
      else if (state === "unmet") g.push(`<circle class="st unmet" cx="${x(i)}" cy="${y}" r="7">${tip}</circle>`);
      else g.push(`<circle class="st none" cx="${x(i)}" cy="${y}" r="2.6">${tip}</circle>`);
    });
    // The state now, and how many sessions in a row it has lasted.
    const now = row.states.at(-1);
    let streak = 0;
    for (let i = row.states.length - 1; i >= 0 && row.states[i] === now; i--) streak++;
    const since = streak > 1 ? ` · ${labels.streak(streak)}` : "";
    g.push(`<text class="now ${now ?? "none"}" x="${x(columns.length - 1) + 22}" y="${y + 4.5}">${esc(labels[now ?? "none"])}${esc(since)}</text>`);
    g.push(`</g>`);
    parts.push(g.join(""));
  });
  return `<div class="chart"><svg class="tracks" viewBox="0 0 ${width} ${height}" width="${width}" style="max-width:${width}px" role="img" aria-label="${esc(aria)}">${parts.join("")}</svg></div>`;
}
