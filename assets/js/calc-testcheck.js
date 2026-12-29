/* "Check your own test": the page part. The reading and checking is in testcheck-core.js; the file never leaves the browser. */
(function () {
  "use strict";
  const { el, selectField } = window.Calc, T = window.TestCheck, SHOWN = 25, LARGEST = 150e6;
  const SAMPLE = [
    ["question", "A", "B", "C", "D", "answer", "solution"],
    ["A 12 kg part is lifted 3 m. How much work is that? (g = 9.81 m/s²)", "353 J", "36 J", "353 kJ", "118 J", "A", "W = 12 * 9.81 * 3 = 353.2 J"],
    ["A shaft turns at 1500 rpm. What is that in rad/s?", "157", "1500", "25", "157", "A", "1500 / 60 * 2 * 3.1416 = 157.1"],
    ["Two pumps deliver 8 L/min each. How much is that in 2 min?", "24 L", "16 L", "32 L", "8 L", "A", "2 * 8 = 16, and 16 * 2 = 24"],
    ["Which clearance suits a sliding fit of a 20 mm shaft?", "7-41 µm", "0 µm", "1 mm", "5 mm", "A", ""],
    ["Which clearance suits a sliding fit of a 20 mm shaft", "7-41 µm", "0 µm", "1 mm", "5 mm", "C", ""],
    ["How many teeth should a small gear have at least?", "3-May", "17-20", "40-50", "100-120", "B", ""],
    ["What is the density of steel in kg/m³?", "7850", "2700", "1000", "", "D", ""],
  ];
  const KIND = {
    off: ["A calculation doesn't add up", "Worked out again, the left side gives another number. Rounding is allowed for."],
    marked: ["The right option is there twice", "A model can pick the right words and lose the point."],
    conflict: ["Same question, another answer", "The question is in the file more than once, and the key doesn't agree with itself."],
    key: ["The key points nowhere", "The marked option is empty, doesn't exist or can't be read."],
    empty: ["There is no answer", "The field is empty."],
    date: ["A date where a range should be", "Spreadsheets turn 5-10 into 5-Oct."],
    twice: ["A wrong option is there twice", "It costs nobody a point, but there is one option less to choose from."],
    scale: ["Two sides differ by a power of ten, 60, 3600 or 3.6", "Mostly a change of units, sometimes a slip. Look at these last."],
  };
  const csvCell = (s) => { s = String(s); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return /[",\n\r]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s; };
  const short = (s, n = 160) => { const c = [...String(s).replace(/\s+/g, " ").trim()]; return c.length > n ? c.slice(0, n).join("") + "…" : c.join(""); };
  const say = (x) => String(+x.toPrecision(6)).replace("-", "−"), many = (n, one, more) => `${n.toLocaleString("en")} ${n === 1 ? one : more}`;

  window.Calc.mount("testcheck", (box) => {
    const input = el("input", { type: "file", id: "test-file", accept: ".csv,.tsv,.json,.jsonl,.ndjson" });
    const drop = el("label", { class: "calc-drop", for: "test-file" }, input, el("strong", { text: "Choose a file or drop it here" }), el("span", { class: "calc-note", text: "CSV, TSV, JSON or JSONL, one question per row. It stays in your browser, nothing is uploaded." }));
    const sample = el("button", { type: "button", class: "calc-btn ghost", text: "Try it with a small test full of mistakes" });
    const setup = el("div", { class: "tc-setup" }), out = el("div", { class: "calc-out", "aria-live": "polite" });
    box.append(drop, el("div", { class: "g-fix" }, sample), setup, out);
    let run = 0;

    const fail = (text) => { run++; out.replaceChildren(el("p", { class: "calc-error", text })); };
    async function open(file) {
      setup.replaceChildren(); out.replaceChildren(el("p", { class: "calc-note", text: `Reading ${file.name} …` }));
      const mine = ++run;
      if (file.size > LARGEST) return fail("This file is larger than 150 MB. That is too much for a browser page. The command line tool can do it.");
      try {
        const bytes = new Uint8Array(await file.arrayBuffer()); let text, note = "";
        const wide = bytes[0] === 0xff && bytes[1] === 0xfe ? "utf-16le" : bytes[0] === 0xfe && bytes[1] === 0xff ? "utf-16be" : "";
        try { text = new TextDecoder(wide || "utf-8", { fatal: true }).decode(bytes); }
        catch (e) { text = new TextDecoder("windows-1252").decode(bytes); note = "The file isn't UTF-8, so I read it as Windows text. Some letters may look wrong."; }
        if (mine === run) start(file.name, T.readFile(file.name, text), note);
      } catch (e) { if (mine === run) fail(e.message); }
    }

    function start(name, rows, note) {
      const g = T.guess(rows), columns = [["", "none"], ...g.names.map((n) => [n, n])];
      const question = selectField("Question", columns, g.question), context = selectField("Text it belongs to, if any", columns, g.context), key = selectField("Right answer", columns, g.key), solution = selectField("Worked solution", columns, g.solution);
      const first = selectField("If the key is a number, the first option is", [["0", "0"], ["1", "1"]], String(g.first));
      const picks = g.names.map((n) => { const c = el("input", { type: "checkbox", value: n, checked: g.options.includes(n) }); return [c, el("label", {}, c, " " + n)]; });
      const options = el("fieldset", { class: "tc-options" }, el("legend", { class: "calc-label", text: "Options (none, if the answer is open)" }), ...picks.map(([, l]) => l));
      const read = () => ({ question: question.get(), context: context.get(), key: key.get(), solution: solution.get(), first: +first.get(), options: picks.filter(([c]) => c.checked).map(([c]) => c.value) });
      const again = () => { first.wrap.hidden = !read().options.length; check(name, rows, read()); };
      setup.replaceChildren(el("p", { class: "calc-note", text: `${name}: ${many(rows.length, "row", "rows")}. I guessed the columns. Correct them if I'm wrong.${rows.note ? " " + rows.note : ""}${note ? " " + note : ""}` }), ...(rows.warning ? [el("p", { class: "calc-warn", text: rows.warning })] : []),
        el("div", { class: "calc-grid" }, question.wrap, context.wrap, key.wrap, solution.wrap, first.wrap), options);
      setup.onchange = again; again();
    }

    async function check(name, rows, c) {
      const mine = ++run, found = [], count = { ok: 0, off: 0, scale: 0 }, did = [], add = (kind, rowsOf, what, detail = "", also = []) => found.push({ kind, rows: rowsOf, what, detail, also });
      const wait = el("p", { class: "calc-note", text: "Checking …" }); out.replaceChildren(wait);
      await new Promise((r) => setTimeout(r)); if (mine !== run) return;
      if (c.question && c.key && c.options.length) {
        const qs = T.questionsOf(rows, c), broken = qs.filter((q) => q.key === null || q.key >= q.options.length || q.key < 0).length;
        if (rows.length > 3 && broken > rows.length / 2) { out.replaceChildren(el("p", { class: "calc-warn", text: `In ${many(broken, "row", "rows")} the key doesn't lead to an option. I think that a column is chosen wrongly above, or the first option has another number.` })); return; }
        for (const f of T.contradictions(qs)) add(f.kind === "twice" && f.marked ? "marked" : f.kind, f.rows, f.note, T.text(rows[f.rows[0]][c.question]), f.also);
        did.push(many(rows.length, "question with options", "questions with options"));
      } else if (c.question && c.key) {
        const q = rows.map((r) => T.text(r[c.question])), a = rows.map((r) => T.text(r[c.key]));
        for (const f of T.repeated(rows.map((r) => T.whole(r, c)), a)) add("conflict", f.rows, f.note, q[f.rows[0]], f.also);
        a.forEach((x, i) => { if (!x.trim()) add("empty", [i], "no answer", q[i]); });
        did.push(many(rows.length, "question with an open answer", "questions with open answers"));
      }
      if (c.solution) {
        let last = performance.now();
        for (let i = 0; i < rows.length; i++) {
          const seen = new Set();
          for (const s of T.steps(T.text(rows[i][c.solution]))) {
            const same = (s.left + "=" + s.right).replace(/[^\d.+\-*/^()×·÷=]/g, ""); if (seen.has(same)) continue; seen.add(same);
            count[s.kind]++;
            if (s.kind !== "ok") add(s.kind, [i], `${short(s.left)} = ${short(s.right)}`, s.kind === "off" ? `It gives ${say(s.value)}.` : `The left side gives ${say(s.value)}.`);
          }
          if (performance.now() - last > 40) { wait.textContent = `Checking the calculations, row ${(i + 1).toLocaleString("en")} of ${rows.length.toLocaleString("en")} …`; await new Promise((r) => setTimeout(r)); if (mine !== run) return; last = performance.now(); }
        }
        did.push(many(count.ok + count.off + count.scale, "calculation", "calculations"));
      }
      report(name, found, did, rows);
    }

    function report(name, found, did, rows) {
      const place = (i) => (rows.places ? rows.places[i] : i), where = (f) => f.rows.map(place).join(" and ");
      const more = (f, n) => (f.also.length ? ` Also in ${f.also.length === 1 ? "row" : "rows"} ${f.also.slice(0, n).map(place).join(", ")}${f.also.length > n ? ` and ${(f.also.length - n).toLocaleString("en")} more, all in the report` : ""}.` : "");
      if (!did.length) { out.replaceChildren(el("p", { class: "calc-warn", text: "Choose the question and the right answer, or a column with worked solutions. Without them I can't check anything." })); return; }
      const hard = found.filter((f) => f.kind !== "scale" && f.kind !== "twice"), list = did.length > 1 ? did.slice(0, -1).join(", ") + " and " + did[did.length - 1] : did[0];
      const parts = [el("p", { class: hard.length || rows.warning ? "calc-warn" : "calc-ok", text: `I read ${list}. ${hard.length ? many(new Set(hard.flatMap((f) => [...f.rows, ...f.also])).size, "row needs", "rows need") + " a look." : rows.warning ? "I found no contradiction in the part I could read." : "No contradiction found."}` })];
      for (const [kind, [title, why]] of Object.entries(KIND)) {
        const these = found.filter((f) => f.kind === kind); if (!these.length) continue;
        const body = el("tbody"), line = (f) => body.append(el("tr", {}, el("td", { text: where(f) }), el("td", {}, el("span", { text: f.what + (f.also.length ? "." : "") + more(f, 8) }), f.detail ? el("small", { text: short(f.detail) }) : null)));
        these.slice(0, SHOWN).forEach(line);
        parts.push(el("h3", { text: `${title} (${these.length.toLocaleString("en")})` }), el("p", { class: "calc-note", text: why }),
          el("table", { class: "calc-table wide tc-table" }, el("thead", {}, el("tr", {}, el("th", { text: "Row" }), el("th", { text: "What I see" }))), body));
        if (these.length > SHOWN) parts.push(el("p", { class: "calc-note", text: `The other ${(these.length - SHOWN).toLocaleString("en")} are in the report.` }));
      }
      if (found.length) {
        const get = el("button", { type: "button", class: "calc-btn", text: "Download the report (CSV)" });
        get.addEventListener("click", () => {
          const csv = "\ufeff" + [["row", "kind", "what", "question or value", "also in rows"], ...found.map((f) => [where(f), KIND[f.kind][0], f.what, f.detail, f.also.map(place).join(" ")])].map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n";
          const a = el("a", { href: URL.createObjectURL(new Blob([csv], { type: "text/csv" })), download: name.replace(/\.[^.]+$/, "") + "-report.csv" });
          a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
        });
        parts.push(el("p", { class: "calc-note", text: "Rows are counted from 0, without the line of column names. In a spreadsheet, add 2." + (rows.places && !/^\d/.test(rows.places[0]) ? " The name in front is the list in the file." : "") }), get);
      }
      out.replaceChildren(...parts);
    }

    input.addEventListener("change", () => { if (input.files[0]) open(input.files[0]); input.value = ""; });
    ["dragover", "dragenter"].forEach((t) => drop.addEventListener(t, (e) => { e.preventDefault(); drop.classList.add("over"); }));
    ["dragleave", "drop"].forEach((t) => drop.addEventListener(t, (e) => { e.preventDefault(); drop.classList.remove("over"); }));
    drop.addEventListener("drop", (e) => { const f = e.dataTransfer.files[0]; if (f) open(f); });
    sample.addEventListener("click", () => { run++; start("sample.csv", T.readCSV(SAMPLE.map((r) => r.map((x) => `"${x}"`).join(",")).join("\n")), ""); });
  });
})();
