/* Six plates with a row of holes, for people: the same drawings and the same question that the AI models get in
   SketchBench holes. Nothing is sent anywhere. At the end the visitor copies a code, tools/read_codes.py scores it. */
(function () {
  "use strict";
  const T = {
    en: {
      other: "Türkçe", title: "Six plates with holes",
      intro: ["Each drawing shows a plate with five holes in a row. The question is the same every time: how far is the centre of each hole from the left edge?",
        "It takes about 5 minutes and is only adding up. Use a calculator if you like, but no AI and no help from others. Answer only from what is in the drawing.",
        "I compare people with AI models on the same drawings. I don't ask for your name, and your answers aren't sent anywhere. At the end you get a code that you can send me. The answers may be published without names."],
      role: "Which fits you best?", roles: { "": "Choose", eng: "Engineer", shop: "Workshop: machining, welding, assembly", tech: "Technician or drafter", stu: "Engineering student", other: "Something else" },
      need: "Please choose one.", start: "Start", q: "Distance from the left edge, in mm", hole: (i) => `Hole ${i}`, turn: "On a phone, turn it sideways to see the whole drawing.", note: "Comment (optional)", next: "Next", of: (i) => `Drawing ${i} of ${IDS.length}`,
      num: "Please write a number for every hole", skip: "I can't answer this one",
      done: "Done, thank you", copy: "Copy the code", copied: "Copied", send: "Send this code to the person who gave you the link.",
      after: (g) => `Now I can tell you: in three of the six drawings one dimension was missing. It could be worked out from the overall length. You got ${g} of those three right. AI models sometimes put the neighbouring number into the gap, and I want to know whether people do that too. Please don't tell anyone who hasn't done it yet.`,
    },
    tr: {
      other: "English", title: "Altı delikli plaka",
      intro: ["Her çizimde yan yana beş deliği olan bir plaka var. Soru hep aynı: her deliğin merkezi sol kenardan kaç mm uzakta?",
        "Yaklaşık 5 dakika sürer, sadece toplama var. İstersen hesap makinesi kullan, ama yapay zekâ kullanma ve kimseye sorma. Sadece çizimde olana göre cevap ver.",
        "Aynı çizimlerde insanlarla yapay zekâyı karşılaştırıyorum. Adını sormuyorum, cevapların hiçbir yere gönderilmiyor. Sonunda bana gönderebileceğin bir kod çıkıyor. Cevaplar isimsiz olarak yayımlanabilir."],
      role: "Hangisi sana en yakın?", roles: { "": "Seç", eng: "Mühendis", shop: "Atölye: talaşlı imalat, kaynak, montaj", tech: "Teknisyen ya da teknik ressam", stu: "Mühendislik öğrencisi", other: "Başka" },
      need: "Birini seç lütfen.", start: "Başla", q: "Sol kenardan uzaklık, mm", hole: (i) => `${i}. delik`, turn: "Telefondaysan yan çevir, çizimin tamamı görünür.", note: "Yorum (istersen)", next: "Sonraki", of: (i) => `Çizim ${i} / ${IDS.length}`,
      num: "Her delik için bir sayı yaz lütfen", skip: "Buna cevap veremiyorum",
      done: "Bitti, teşekkürler", copy: "Kodu kopyala", copied: "Kopyalandı", send: "Bu kodu, linki sana gönderen kişiye yolla.",
      after: (g) => `Şimdi söyleyebilirim: altı çizimin üçünde bir ölçü eksikti. Toplam boydan hesaplanabiliyordu. O üçünden ${g} tanesini doğru yaptın. Yapay zekâ bazen boşluğa yandaki sayıyı koyuyor, insanlar da yapıyor mu diye merak ediyorum. Daha yapmamış olanlara söyleme lütfen.`,
    },
  };
  const RIGHT = {"p1": [65, 85, 150, 225, 270], "p2": [45, 110, 130, 200, 245], "p3": [20, 80, 170, 250, 300]};      // the three with a missing number
  const IDS = ["p1", "p2", "p3", "p4", "p5", "p6"];
  const number = (s) => { const t = s.trim().replace(",", "."); return /^-?\d+(\.\d+)?$/.test(t) ? Number(t) : null; };
  const encode = (o) => "RC2-" + btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(o))));
  if (typeof module !== "undefined") module.exports = { number, encode };
  if (typeof document === "undefined") return;

  const box = document.getElementById("rc");
  let lang = (navigator.language || "en").toLowerCase().startsWith("tr") ? "tr" : "en", t = T[lang];
  const order = IDS.map((id) => [Math.random(), id]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  const run = { v: 2, lang, role: "", rows: [] };
  const el = (tag, props, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
  const show = (...kids) => { box.replaceChildren(...kids); document.documentElement.lang = lang; window.scrollTo(0, 0); };

  function intro() {
    t = T[lang];
    const role = el("select", { id: "role" }, ...Object.entries(t.roles).map(([v, s]) => el("option", { value: v, textContent: s }))), err = el("p", { className: "err" });
    err.setAttribute("role", "alert");
    show(el("button", { className: "lang", textContent: t.other, onclick: () => { lang = lang === "en" ? "tr" : "en"; intro(); } }),
      el("h1", { textContent: t.title }), ...t.intro.map((s) => el("p", { textContent: s })),       el("label", { htmlFor: "role", textContent: t.role }), role, err,
      el("button", { textContent: t.start, onclick: () => { if (!role.value) { err.textContent = t.need; return; } run.role = role.value; run.lang = lang; run.w = window.innerWidth; ask(0); } }));
  }
  function ask(i) {
    const id = order[i], from = Date.now(), err = el("p", { className: "err" });
    err.setAttribute("role", "alert");
    const a = [1, 2, 3, 4, 5].map((n) => el("input", { id: `h${n}`, inputMode: "decimal", autocomplete: "off" })), c = el("textarea", { id: "c", maxLength: 300 });
    const go = (v) => { run.rows.push([id, v, Math.round((Date.now() - from) / 1000), c.value.trim()]); if (i + 1 < order.length) ask(i + 1); else end(); };
    const next = () => {
      const v = a.map((x) => number(x.value)), open = v.indexOf(null);
      if (open < 0) go(v); else { err.textContent = t.num; a[open].focus(); }
    };
    a.forEach((x, n) => { x.onkeydown = (e) => { if (e.key === "Enter") { if (n < 4) a[n + 1].focus(); else next(); } }; });
    show(el("p", { className: "n", textContent: t.of(i + 1) }), el("div", { className: "sheet" }, el("img", { src: `/assets/human/${id}.png`, alt: t.of(i + 1) })), el("p", { className: "n turn", textContent: t.turn }),
      el("p", { className: "ask", textContent: t.q }), el("div", { className: "five" }, ...a.map((x, n) => el("label", { htmlFor: x.id }, t.hole(n + 1), x))), el("label", { htmlFor: "c", textContent: t.note }), c, err,
      el("button", { textContent: t.next, onclick: next }), el("button", { className: "lang", textContent: t.skip, onclick: () => go(null) }));
  }
  function end() {
    const good = run.rows.filter(([id, v]) => id in RIGHT && v !== null && v.every((x, n) => Math.abs(x - RIGHT[id][n]) <= 0.5)).length;
    const code = el("textarea", { id: "code", readOnly: true, value: encode(run) });
    code.setAttribute("aria-label", t.copy);
    const b = el("button", { textContent: t.copy, onclick: async () => { try { await navigator.clipboard.writeText(code.value); } catch { code.select(); document.execCommand("copy"); } b.textContent = t.copied; } });
    show(el("h1", { textContent: t.done }), el("p", { textContent: t.send }), code, b, el("p", { textContent: t.after(good) }));
  }
  intro();
})();
