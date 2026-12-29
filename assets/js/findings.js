/* The list of findings: filter by benchmark, kind and words. The table is in the page, so it can be read without JavaScript.
   The filter is in the address (?benchmark=FinQA), so a filtered list can be linked. */
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id), rows = [...document.querySelectorAll("#find-table tbody tr")];
  const b = $("find-b"), k = $("find-k"), q = $("find-q"), note = $("find-n");
  const plain = (s) => s.toLowerCase().replace(/−/g, "-").replace(/,(?=\d{3})/g, "").replace(/\s+/g, " ");
  const words = rows.map((r) => plain(r.textContent + " " + r.id));

  function fill(select, key) {
    const n = new Map(); rows.forEach((r) => n.set(r.dataset[key], (n.get(r.dataset[key]) || 0) + 1));
    n.forEach((c, name) => { const o = document.createElement("option"); o.value = name; o.textContent = `${name} (${c})`; select.append(o); });
  }
  fill(b, "b"); fill(k, "k");

  function show(keepHash) {
    const want = plain(q.value).split(" ").filter(Boolean); let n = 0;
    rows.forEach((r, i) => {
      const on = (!b.value || r.dataset.b === b.value) && (!k.value || r.dataset.k === k.value) && want.every((w) => words[i].includes(w));
      r.hidden = !on; n += on;
    });
    note.textContent = n === rows.length ? `${n} rows` : `${n} of ${rows.length} rows`;
    $("find-none").hidden = n > 0; $("find-table").hidden = n === 0;
    const p = new URLSearchParams();
    if (b.value) p.set("benchmark", b.value); if (k.value) p.set("kind", k.value); if (q.value.trim()) p.set("search", q.value.trim());
    try { history.replaceState(null, "", location.pathname + (String(p) ? "?" + p : "") + (keepHash ? location.hash : "")); } catch (e) { /* opened as a file */ }
  }

  const asked = new URLSearchParams(location.search);
  b.value = asked.get("benchmark") || ""; k.value = asked.get("kind") || ""; q.value = asked.get("search") || "";
  if (b.selectedIndex < 0) b.value = ""; if (k.selectedIndex < 0) k.value = "";
  $("find-bar").hidden = false; show(true);
  [b, k].forEach((x) => x.addEventListener("change", () => show())); q.addEventListener("input", () => show());
  $("find-bar").addEventListener("submit", (e) => e.preventDefault());

  /* A link to a row that the filter hides opens the full list. */
  function toRow() {
    const r = rows.find((x) => "#" + x.id === location.hash); if (!r) return;
    if (r.hidden) { b.value = k.value = q.value = ""; show(true); }
    r.scrollIntoView({ block: "center", behavior: "instant" });
  }
  window.addEventListener("hashchange", toRow); toRow();
})();
