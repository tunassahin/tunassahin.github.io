/* "Guess first": questions about a page's calculator. The questions are in the page's front matter (guess:).
   After a guess, the inputs are set in the real calculator and the result is read back from it, before and after,
   so the number shown is always the one the calculator gives. tools/check_guess.py checks the marked answers. */
(function () {
  "use strict";
  const { el } = window.Calc;
  const rows = () => [...document.querySelectorAll(".calc .calc-field, .calc .calc-check")];
  const input = (r) => r.querySelector("input, select");
  const label = (r) => (r.querySelector(".calc-label") || r).textContent.trim();
  /* "Label", or "Label #2" for the second field with that name */
  function find(name) {
    const m = name.match(/^(.*?)(?: #(\d))?$/);
    return rows().filter((r) => label(r) === m[1])[(m[2] || 1) - 1];
  }
  function put(i, v) {
    if (i.type === "checkbox") { if (i.checked === v) return; i.checked = v; }
    else { if (i.value === String(v)) return; i.value = String(v); }
    i.dispatchEvent(new Event("input", { bubbles: true })); i.dispatchEvent(new Event("change", { bubbles: true }));
  }
  function read(name) {
    const d = [...document.querySelectorAll(".calc-results div")].find((x) => x.querySelector("dt")?.textContent === name);
    return d ? d.querySelector("dd").textContent.trim() : "";
  }

  function mount(calc, items) {
    const start = rows().map((r) => { const i = input(r); return [i, i.type === "checkbox" ? i.checked : i.value]; });
    const before = Object.fromEntries(items.map((q) => [q.read, read(q.read)]));
    const box = el("section", { class: "guess", "aria-label": "Guess first" }); calc.after(box);
    let k = 0, score = 0;
    function show(focus) {
      const q = items[k]; box.textContent = "";
      const h = el("p", { class: "play-q", tabindex: "-1", text: q.q });
      const opts = el("div", { class: "play-opts guess-opts" });
      q.options.forEach((o, i) => {
        const b = el("button", { type: "button", text: o });
        b.addEventListener("click", () => answer(q, i, opts));
        opts.append(b);
      });
      box.append(el("div", { class: "play-top" }, el("span", { text: "Guess first, then check" }), el("span", { text: `${k + 1} of ${items.length}` })), h, opts);
      if (focus) h.focus({ preventScroll: true });
    }
    function answer(q, i, opts) {
      const ok = i === q.answer; if (ok) score++;
      [...opts.children].forEach((b, j) => { b.disabled = true; if (j === q.answer) b.classList.add("is-right"); else if (j === i) b.classList.add("is-wrong"); });
      for (const [x, v] of start) if (x.isConnected) put(x, v);
      for (const [name, v] of Object.entries(q.set)) put(input(find(name)), v);
      const out = el("p", { class: "guess-out", role: "status", text: "Calculating…" });
      box.append(out);
      setTimeout(() => {
        out.textContent = "";
        out.append(el("b", { class: ok ? "yes" : "no", text: ok ? "Right. " : "No. " }), document.createTextNode(`${q.read}: ${before[q.read]} → `), el("b", { text: read(q.read) }), document.createTextNode(". " + q.why));
        const last = k + 1 === items.length;
        const next = el("button", { type: "button", class: "calc-btn", text: last ? "Start again" : "Next question" });
        next.addEventListener("click", () => { k = last ? 0 : k + 1; if (last) score = 0; show(true); });
        box.append(next, el("p", { class: "calc-note", text: (last ? `You got ${score} of ${items.length}. ` : "") + "The calculator above now shows this case. Change anything you like." }));
      }, 900);
    }
    show(false);
  }

  const data = document.getElementById("guess-data"), calc = document.querySelector(".calc[data-calc]");
  if (!data || !calc) return;
  let tries = 0;                                    // the calculator may still be on its way
  (function wait() {
    const items = JSON.parse(data.textContent);
    if (items.every((q) => read(q.read) && Object.keys(q.set).every(find))) mount(calc, items);
    else if (tries++ < 100) setTimeout(wait, 100);
  })();
})();
