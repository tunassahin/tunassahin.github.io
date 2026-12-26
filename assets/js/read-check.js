/* Eight beam drawings for people: the same kind of drawing and the same first question that the AI models got in
   SketchBench hard. Nothing is sent anywhere. At the end the visitor copies a code, tools/read_codes.py scores it. */
(function () {
  "use strict";
  const T = {
    en: {
      other: "Türkçe", title: "Eight beam drawings",
      intro: ["Each drawing shows a beam on two supports, with loads. The question is the same every time: what does support B carry, in kN?",
        "It takes about 15 minutes. Please use a calculator and paper, but no AI and no help from others. Answer only from what is in the drawing.",
        "I compare people with AI models on the same kind of drawing. I don't ask for your name, and your answers aren't sent anywhere. At the end you get a code that you can send me. The answers may be published without names."],
      hint: "Reminder: take moments about A. Add up load × distance from A for every load, then divide by the length of the beam.",
      role: "Which fits you best?", roles: { "": "Choose", eng: "Engineer", shop: "Workshop: machining, welding, assembly", tech: "Technician or drafter", stu: "Engineering student", other: "Something else" },
      need: "Please choose one.", start: "Start", q: "Reaction at support B, in kN", turn: "On a phone, turn it sideways to see the whole drawing.", note: "Comment (optional)", next: "Next", of: (i) => `Drawing ${i} of 8`,
      num: "Please write a number, for example 12.5", skip: "I can't answer this one",
      done: "Done, thank you", copy: "Copy the code", copied: "Copied", send: "Send this code to the person who gave you the link.",
      after: (g) => `Now I can tell you: in four of the eight drawings one dimension was missing. It could be worked out from the total length. On those four you got ${g} right. AI models sometimes put the neighbouring number into the gap, and I want to know whether people do that too. Please don't tell anyone who hasn't done it yet.`,
    },
    tr: {
      other: "English", title: "Sekiz kiriş çizimi",
      intro: ["Her çizimde iki mesnete oturan bir kiriş ve yükler var. Soru hep aynı: B mesnedi kaç kN taşıyor?",
        "Yaklaşık 15 dakika sürer. Hesap makinesi ve kâğıt kullan, ama yapay zekâ kullanma ve kimseye sorma. Sadece çizimde olana göre cevap ver.",
        "Aynı tür çizimlerde insanlarla yapay zekâyı karşılaştırıyorum. Adını sormuyorum, cevapların hiçbir yere gönderilmiyor. Sonunda bana gönderebileceğin bir kod çıkıyor. Cevaplar isimsiz olarak yayımlanabilir."],
      hint: "Hatırlatma: A'ya göre moment al. Her yük için yük × A'ya uzaklık çarpımını topla, sonra kirişin boyuna böl.",
      role: "Hangisi sana en yakın?", roles: { "": "Seç", eng: "Mühendis", shop: "Atölye: talaşlı imalat, kaynak, montaj", tech: "Teknisyen ya da teknik ressam", stu: "Mühendislik öğrencisi", other: "Başka" },
      need: "Birini seç lütfen.", start: "Başla", q: "B mesnedindeki tepki, kN", turn: "Telefondaysan yan çevir, çizimin tamamı görünür.", note: "Yorum (istersen)", next: "Sonraki", of: (i) => `Çizim ${i} / 8`,
      num: "Bir sayı yaz lütfen, örneğin 12,5", skip: "Buna cevap veremiyorum",
      done: "Bitti, teşekkürler", copy: "Kodu kopyala", copied: "Kopyalandı", send: "Bu kodu, linki sana gönderen kişiye yolla.",
      after: (g) => `Şimdi söyleyebilirim: sekiz çizimin dördünde bir ölçü eksikti. Toplam boydan hesaplanabiliyordu. O dördünden ${g} tanesini doğru yaptın. Yapay zekâ bazen boşluğa yandaki sayıyı koyuyor, insanlar da yapıyor mu diye merak ediyorum. Daha yapmamış olanlara söyleme lütfen.`,
    },
  };
  const RIGHT = { d1: 9.7778, d2: 11.9444, d3: 45, d4: 30.5 }, IDS = ["d1", "d2", "d3", "d4", "d5", "d6", "d7", "d8"];   // d1 to d4 lack a dimension
  const number = (s) => { const t = s.trim().replace(",", "."); return /^-?\d+(\.\d+)?$/.test(t) ? Number(t) : null; };
  const encode = (o) => "RC1-" + btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(o))));
  if (typeof module !== "undefined") module.exports = { number, encode };
  if (typeof document === "undefined") return;

  const box = document.getElementById("rc");
  let lang = (navigator.language || "en").toLowerCase().startsWith("tr") ? "tr" : "en", t = T[lang];
  const order = IDS.map((id) => [Math.random(), id]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  const run = { v: 1, lang, role: "", rows: [] };
  const el = (tag, props, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
  const show = (...kids) => { box.replaceChildren(...kids); document.documentElement.lang = lang; window.scrollTo(0, 0); };

  function intro() {
    t = T[lang];
    const role = el("select", { id: "role" }, ...Object.entries(t.roles).map(([v, s]) => el("option", { value: v, textContent: s }))), err = el("p", { className: "err" });
    err.setAttribute("role", "alert");
    show(el("button", { className: "lang", textContent: t.other, onclick: () => { lang = lang === "en" ? "tr" : "en"; intro(); } }),
      el("h1", { textContent: t.title }), ...t.intro.map((s) => el("p", { textContent: s })), el("p", { className: "n", textContent: t.hint }),
      el("label", { htmlFor: "role", textContent: t.role }), role, err,
      el("button", { textContent: t.start, onclick: () => { if (!role.value) { err.textContent = t.need; return; } run.role = role.value; run.lang = lang; ask(0); } }));
  }
  function ask(i) {
    const id = order[i], from = Date.now(), err = el("p", { className: "err" });
    err.setAttribute("role", "alert");
    const a = el("input", { id: "a", inputMode: "decimal", autocomplete: "off" }), c = el("textarea", { id: "c", maxLength: 300 });
    const go = (v) => { run.rows.push([id, v, Math.round((Date.now() - from) / 1000), c.value.trim()]); if (i + 1 < order.length) ask(i + 1); else end(); };
    const next = () => { const v = number(a.value); if (v === null) { err.textContent = t.num; a.focus(); } else go(v); };
    a.onkeydown = (e) => { if (e.key === "Enter") next(); };
    show(el("p", { className: "n", textContent: t.of(i + 1) }), el("div", { className: "sheet" }, el("img", { src: `/assets/human/${id}.png`, alt: t.of(i + 1) })), el("p", { className: "n turn", textContent: t.turn }),
      el("label", { htmlFor: "a", textContent: t.q }), a, el("label", { htmlFor: "c", textContent: t.note }), c, err,
      el("button", { textContent: t.next, onclick: next }), el("button", { className: "lang", textContent: t.skip, onclick: () => go(null) }));
  }
  function end() {
    const good = run.rows.filter(([id, v]) => id in RIGHT && v !== null && Math.abs(v / RIGHT[id] - 1) <= 0.02).length;
    const code = el("textarea", { id: "code", readOnly: true, value: encode(run) });
    code.setAttribute("aria-label", t.copy);
    const b = el("button", { textContent: t.copy, onclick: async () => { try { await navigator.clipboard.writeText(code.value); } catch { code.select(); document.execCommand("copy"); } b.textContent = t.copied; } });
    show(el("h1", { textContent: t.done }), el("p", { textContent: t.send }), code, b, el("p", { textContent: t.after(good) }));
  }
  intro();
})();
