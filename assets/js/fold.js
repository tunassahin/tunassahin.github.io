/* On phones, the longer technical sections of a project page start closed and open with a tap.
   The first section and the ones with a calculator or a game stay open. Without JavaScript everything is open.
   hidden="until-found" lets the browser's own page search still find the text, where it is supported. */
(function () {
  "use strict";
  if (!window.matchMedia("(max-width: 640px)").matches) return;
  const prose = document.querySelector(".project .prose");
  if (!prose) return;
  const live = !!prose.querySelector("[data-calc], [data-play]");
  [...prose.querySelectorAll(":scope > h2")].forEach((h, i) => {
    const body = document.createElement("div"); body.className = "fold-body";
    let n = h.nextElementSibling; const parts = [];
    while (n && n.tagName !== "H2") { parts.push(n); n = n.nextElementSibling; }
    if (!parts.length) return;
    const keep = i === 0 || parts.some((p) => p.matches("[data-calc], [data-play]") || p.querySelector("[data-calc], [data-play], .phone"));
    if (keep || (!live && i === 1)) return;            // pages with nothing to try keep a second section open
    h.after(body); body.append(...parts);
    const b = document.createElement("button"); b.type = "button"; b.append(...h.childNodes);
    h.append(b); h.classList.add("fold");
    const set = (open) => { b.setAttribute("aria-expanded", open); if (open) body.removeAttribute("hidden"); else body.setAttribute("hidden", "until-found"); };
    b.addEventListener("click", () => set(b.getAttribute("aria-expanded") !== "true"));
    body.addEventListener("beforematch", () => set(true));
    set(!!location.hash && !!(h.matches(location.hash) || body.querySelector(location.hash)));
  });
})();
