// Turn every <div class="eq" data-tex="..."></div> in the Markdown pages into native MathML.
// Run after editing an equation, from the site root:   npm i --no-save katex && node tools/equations.mjs
// The output is plain MathML (supported by current Chrome, Safari and Firefox), so pages load no
// maths JavaScript or fonts. data-tex keeps the source, and the script is idempotent.
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
const require = createRequire(path.join(process.cwd(), "package.json"));
const katex = require("katex");

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const files = ["projects", "_posts"].flatMap((d) =>
  fs.readdirSync(path.join(root, d)).filter((f) => f.endsWith(".md")).map((f) => path.join(root, d, f)));
const unescape = (s) => s.replace(/&#x27;/g, "'").replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
const RE = /<div class="eq" data-tex="([^"]*)">[\s\S]*?<\/div><!--\/eq-->/g;
let n = 0;
for (const f of files) {
  const src = fs.readFileSync(f, "utf8");
  const out = src.replace(RE, (_, tex) => {
    n++;
    const mml = katex.renderToString(unescape(tex), { output: "mathml", displayMode: true, throwOnError: true })
      .replace(/^<span class="katex">/, "").replace(/<\/span>$/, "")
      .replace(/<annotation encoding="application\/x-tex">[\s\S]*?<\/annotation>/, "");
    return `<div class="eq" data-tex="${tex}">${mml}</div><!--/eq-->`;
  });
  if (out !== src) fs.writeFileSync(f, out);
}
console.log(`rendered ${n} equations`);
