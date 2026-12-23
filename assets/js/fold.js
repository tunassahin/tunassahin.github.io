/* On phones, long sections start closed and open with a tap. Without JavaScript everything is open.
   - project pages: every section after the first, except the ones with something to try;
   - sections marked data-fold (About) and the items of a data-fold-each list (Work with me).
   hidden="until-found" lets the browser's own page search still find the text, where it is supported. */
(function () {
  "use strict";
  if (!window.matchMedia("(max-width: 640px)").matches) return;

  function fold(head, body, open) {
    const b = document.createElement("button"); b.type = "button";
    const text = document.createElement("span"); text.append(...head.childNodes); b.append(text);
    head.append(b); head.classList.add("fold"); body.classList.add("fold-body");
    const set = (on) => { b.setAttribute("aria-expanded", on); if (on) body.removeAttribute("hidden"); else body.setAttribute("hidden", "until-found"); };
    b.addEventListener("click", () => set(b.getAttribute("aria-expanded") !== "true"));
    body.addEventListener("beforematch", () => set(true));
    let here = null; try { here = location.hash && document.querySelector(location.hash); } catch (e) { /* not a selector */ }
    set(!!open || !!(here && (here.contains(head) || body.contains(here))));
  }

  const TRY = "[data-calc], [data-play], [data-drag], [data-map], [data-fun], .phone";
  const prose = document.querySelector(".project .prose");
  if (prose) {
    const live = !!document.querySelector(".project").querySelector("[data-calc], [data-play]");
    [...prose.querySelectorAll(":scope > h2")].forEach((h, i) => {
      const parts = []; let n = h.nextElementSibling;
      while (n && n.tagName !== "H2" && !n.classList.contains("errata-end")) { parts.push(n); n = n.nextElementSibling; }
      if (!parts.length || i === 0 || (!live && i === 1) || parts.some((p) => p.matches(TRY) || p.querySelector(TRY))) return;
      const body = document.createElement("div"); h.after(body); body.append(...parts); fold(h, body);
    });
  }
  document.querySelectorAll("section[data-fold]").forEach((s) => { s.classList.add("folded"); fold(s.querySelector(".sec-label"), s.querySelector(".sec-label").nextElementSibling); });
  document.querySelectorAll("[data-fold-each] > *").forEach((x) => {
    const h = x.querySelector("h3"), body = document.createElement("div");
    body.append(...[...x.children].filter((c) => c !== h)); x.append(body); fold(h, body);
  });
})();
