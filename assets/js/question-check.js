/* 26 multiple-choice questions from a public data set. The page holds the questions only. Nothing is sent anywhere:
   at the end the visitor copies a code. Progress is kept in this browser until then. */
(function () {
  "use strict";
  const QUESTIONS = [
   [
    "What is the most common tumor of mediastinum?",
    [
     "Neurogenic",
     "Thymoma",
     "Lymphoma",
     "Metastatic tumor"
    ]
   ],
   [
    "Best way to monitor perfusion of free flap:",
    [
     "Pulse oximeter",
     "Laser doppler velocimetery",
     "Prick test",
     "Flourescin & dermo flourometer"
    ]
   ],
   [
    "A 50 years old patient presented with progressive jaundice. Liver function test was done in which conju!gated serum bilirubin-4.8% and total bilirubin-6.7%, alkaline phosphatase- 550 IU, SGOT-50, SGPT-65. Most probable diagnosis is;",
    [
     "Jaundice due to choledocholithiasis",
     "Dubin-Johnson syndrome",
     "Viral hepatitis",
     "Malignant obstructive jaundice"
    ]
   ],
   [
    "Drug not given in PCOD in a 30-year-old lady with infeility?",
    [
     "Clomiphene",
     "Tamoxifen",
     "OCPs",
     "Metformin"
    ]
   ],
   [
    "Which of the following procedures can be used to treat an oro-antral fistula resulting from posterior surgery: (Or) Oro-antral fistula in maxillary 3rd molar region is best/commonly treated by",
    [
     "Buccal mucoperiosteal flap",
     "Palatal mucoperiosteal flap",
     "Bridge flap",
     "Palatal island flap"
    ]
   ],
   [
    "Which of the following anticholinergic agent does not cross the blood brain barrier?",
    [
     "Glycopyrrolate",
     "Atropine",
     "Hyoscine butylbromide",
     "Hyoscine hydrobromide"
    ]
   ],
   [
    "A 55- year old diabetic patient presents with transient obscuration in vision for 2-3 days followed by sudden loss of vision. Which of the following would be the best test to evaluate the symptoms?",
    [
     "Serum ACE levels",
     "Quantiferon-Gold TB test",
     "Elevated homocysteine levels",
     "Serum creatinine levels"
    ]
   ],
   [
    "A 75 year old chronic smoker who is diabetic and edentulous for the last 30 years has a bilateral body fracture, best treatment modality is",
    [
     "ORIF with reconstruction plate",
     "Gunning splints",
     "Two mini plates",
     "Wire osteosynthesis"
    ]
   ],
   [
    "Tuberculin test is a cheap and easily available test. In which of the following situations there is high failure in the interpretation of the test?",
    [
     "High percentage of immunized people",
     "HIV cases are less",
     "High prevalence of disease",
     "Environmental mycobacterium infections are less"
    ]
   ],
   [
    "Routine examination of a 17 years old asymptomatic boy reveals sho PR interval, and delta wave on ECG. The least effective measure for the boy would be:",
    [
     "Hotter monitoring",
     "Treadmill stress test",
     "Beta blocker",
     "Reassurance"
    ]
   ],
   [
    "Golgi tendon organs detect:",
    [
     "Static muscle length",
     "Dynamic muscle length",
     "Muscle tension",
     "Muscle action"
    ]
   ],
   [
    "Which of the following is the most common systemic symptom during migration of larval phase of Helminths like Ancylostoma, Strongyloides and Ascaris?",
    [
     "Asymptomatic",
     "Pneumonitis",
     "Liver failure",
     "Larva migrans"
    ]
   ],
   [
    "Infected mandibular angle fracture is treated by?",
    [
     "Mini plates",
     "Reconstruction plates",
     "Champy plate at upper border",
     "IMF + ID"
    ]
   ],
   [
    "An 18 years old girl presents with primary amenorrhea. On evaluation, she was having a karyotype of 45X0 and infantile uterus. What should he done next?",
    [
     "H to induce pubey",
     "Vaginoplasty",
     "Clitoroplasty",
     "Bilateral gonadectomy"
    ]
   ],
   [
    "Median rhomboid glossitis is due to:",
    [
     "Inflammation of the tongue",
     "Persistence of tuberculum impar",
     "Hypertrophy of filiform papillae",
     "Atrophy of filiform papillae"
    ]
   ],
   [
    "Methacholine acts at which receptor?",
    [
     "M1",
     "M2",
     "M3",
     "M4"
    ]
   ],
   [
    "Brachcephaly with narrow foramen magnum is seen in:",
    [
     "Down syndrome.",
     "Fanconi syndrome.",
     "Achondroplasia.",
     "Cleidocranial dysplasia."
    ]
   ],
   [
    "Which of the following is carcinoma of the skin, spreads by local invasion and has no tendency to metastasise?",
    [
     "Malignant melanoma",
     "Basal cell carcinoma",
     "Fibrosarcoma",
     "Leukoplakia"
    ]
   ],
   [
    "Vitamin K:",
    [
     "Helps in formation of prothrombin",
     "Inhibition of antithrombin",
     "Prevention of capillary fragility",
     "Stimulation of hematopoiesis in red bone marrow"
    ]
   ],
   [
    "Moality associated with emergency abdominal aoic surgery is:",
    [
     "10%",
     "20%",
     "40%",
     ">50%"
    ]
   ],
   [
    "An abnormal resorption pattern in primary teeth, delayed\neruption of permanent teeth and a Large tongue are the\nfeatures of:",
    [
     "Addison's disease",
     "Hypothyroidism",
     "Hyperthyroidism",
     "Von-Recklinghausen disease"
    ]
   ],
   [
    "Calculate the base deficit in a patient of weight 75 kg with a pH = 6.96, pCO2 = 30 mm Hg and HCO3- = 6 mEq/L:",
    [
     "300 mEq",
     "400 mEq",
     "500 mEq",
     "800 mEq"
    ]
   ],
   [
    "A 55 yr old patient presented to the opd with complaint of pain in back. On examination his limbs seemed to be bent with overlying warm and thick skin. Patient also complain of decreased hearing over a few days. On biochemical analysis his serum ALP was raised. X-ray obtained showed the following features. Most probable diagnosis?",
    [
     "Osteoporosis",
     "Osteopetrosis",
     "Pagets disease",
     "Renal osteodystrophy"
    ]
   ],
   [
    "Recommnended daily intake of iodine in pregnancy-",
    [
     "90 microgram",
     "120 microgram",
     "150 microgram",
     "250 microgram"
    ]
   ],
   [
    "A 22-year-old female gives the history of recurrent joint pains. She has now developed petechial hemorrhages. She is most likely to have:",
    [
     "Megakaryocytic thrombocytopenia",
     "Amegakaryocytic thrombocytopenia",
     "Platelet function defects",
     "Acquired factor VIII inhibitors"
    ]
   ],
   [
    "Which of the following is considered as high risk infant?",
    [
     "Working mother",
     "Antenatal preeclampsia",
     "Third child",
     "Twins"
    ]
   ]
  ];
  const T = {
    tr: {
      other: "English", title: "26 soruluk şıklı test",
      intro: ["Bunlar tıp sınavı tarzında sorular, İngilizce ve şıklı. Her birinde sence en doğru şıkkı seç, emin olup olmadığını işaretle.",
        "Yaklaşık yarım saat sürer. Ara verebilirsin: aynı telefonda, aynı tarayıcıda kaldığın yerden devam eder.",
        "Lütfen kitaba, internete ve yapay zekâya bakma, kimseye de sorma. Aklındaki cevap lazım. Bilmediğin ya da alanın olmayan soruda bunu işaretlemen yeterli.",
        "Bazı sorularda kaynaktan gelen harf eksikleri var, çoğunlukla \"rt\" düşmüş: \"sho\" short, \"infeility\" infertility demek.",
        "Adını sormuyorum, cevapların hiçbir yere gönderilmiyor. Sonunda bana yollayacağın bir kod çıkıyor. Cevaplar isimsiz olarak yayımlanabilir. Ne için olduğunu sen bitirince anlatacağım, önceden söylersem cevaplarını etkiler. Sonra kısa bir ikinci bölüm daha olacak."],
      start: "Başla", go: "Devam et", of: (i) => `Soru ${i} / ${QUESTIONS.length}`, best: "En doğru şık", or: "Şık seçemiyorsan", more: ["Birden fazla doğru şık var", "Doğru şık yok", "Bilgi eksik ya da soru bozuk", "Bilmiyorum ya da alanım değil"],
      sure: "Emin misin?", yes: "Eminim", no: "Emin değilim", note: "Not (istersen)", next: "Sonraki", back: "Geri", need: "Bir cevap seç lütfen.", needSure: "Emin olup olmadığını da işaretle lütfen.",
      last: "Hepsi cevaplandı", lock: "Bitirince cevaplar kilitlenir, değiştirilemez. Önce geri dönüp bakabilirsin.", finish: "Bitir ve kodu al", done: "Bitti, çok teşekkürler", send: "Bu kodu, linki sana gönderen kişiye yolla.", copy: "Kodu kopyala", copied: "Kopyalandı",
    },
    en: {
      other: "Türkçe", title: "26 multiple-choice questions",
      intro: ["These are questions in the style of a medical exam. For each one, choose the option you think is best and say whether you are sure.",
        "It takes about half an hour. You can take a break: on the same phone and in the same browser you go on where you stopped.",
        "Please don't use books, the internet or AI, and don't ask anyone. I need the answer that is in your head. If you don't know or it isn't your field, just say so.",
        "Some questions have lost letters in the source, mostly \"rt\": \"sho\" is short, \"infeility\" is infertility.",
        "I don't ask for your name, and your answers aren't sent anywhere. At the end you get a code that you can send me. The answers may be published without names. I'll tell you what it is for when you have finished, because knowing it would change your answers. A short second part follows later."],
      start: "Start", go: "Go on", of: (i) => `Question ${i} of ${QUESTIONS.length}`, best: "Best option", or: "If you can't choose one", more: ["More than one option is right", "No option is right", "Information is missing or the question is broken", "I don't know, or it isn't my field"],
      sure: "Are you sure?", yes: "Sure", no: "Not sure", note: "Note (optional)", next: "Next", back: "Back", need: "Please choose an answer.", needSure: "Please say whether you are sure.",
      last: "All answered", lock: "When you finish, the answers are locked and can't be changed. You can go back and look first.", finish: "Finish and get the code", done: "Done, thank you very much", send: "Send this code to the person who gave you the link.", copy: "Copy the code", copied: "Copied",
    },
  };
  const CODES = ["A", "B", "C", "D", "many", "none", "broken", "unknown"], KEY = "question-check-1";
  const encode = (o) => "DR1-" + btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(o))));
  const box = document.getElementById("rc");
  let run = { v: 1, lang: (navigator.language || "tr").toLowerCase().startsWith("en") ? "en" : "tr", at: 0, rows: [], locked: false };
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.v === 1 && Array.isArray(s.rows)) run = s; } catch (e) { /* no storage: it works without */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(run)); } catch (e) { /* the same */ } };
  let t = T[run.lang];
  const el = (tag, props, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
  const show = (...kids) => { box.replaceChildren(...kids); document.documentElement.lang = run.lang; window.scrollTo(0, 0); };
  const alertLine = () => { const e = el("p", { className: "err" }); e.setAttribute("role", "alert"); return e; };

  function intro() {
    t = T[run.lang];
    show(el("button", { className: "lang", type: "button", textContent: t.other, onclick: () => { run.lang = run.lang === "tr" ? "en" : "tr"; save(); intro(); } }), el("h1", { textContent: t.title }), ...t.intro.map((s) => el("p", { textContent: s })),
      el("button", { type: "button", textContent: run.rows.length ? t.go : t.start, onclick: () => step(run.at) }));
  }
  function step(i) { run.at = i; save(); if (i < QUESTIONS.length) ask(i); else last(); }
  function pick(name, value, label, checked) { return el("label", { className: "pick" }, el("input", { type: "radio", name, value, checked }), el("span", { textContent: label })); }
  function ask(i) {
    const [stem, options] = QUESTIONS[i], old = run.rows[i] || {}, from = Date.now(), err = alertLine();
    const best = el("fieldset", {}, el("legend", { textContent: t.best }), ...options.map((o, n) => pick("a", CODES[n], `${CODES[n]}. ${o}`, old.a === CODES[n])));
    const other = el("fieldset", { className: "small" }, el("legend", { textContent: t.or }), ...t.more.map((o, n) => pick("a", CODES[n + 4], o, old.a === CODES[n + 4])));
    const sure = el("fieldset", { className: "small two" }, el("legend", { textContent: t.sure }), pick("s", "1", t.yes, old.s === 1), pick("s", "0", t.no, old.s === 0));
    const note = el("textarea", { id: "note", maxLength: 300, value: old.c || "" }), form = el("form", {}, best, other, sure, el("label", { htmlFor: "note", textContent: t.note }), note, err);
    const value = (n) => (form.querySelector(`input[name=${n}]:checked`) || {}).value;
    const hide = () => { sure.hidden = value("a") === "unknown"; sure.style.display = sure.hidden ? "none" : ""; }; form.addEventListener("change", () => { err.textContent = ""; hide(); }); hide();
    const keep = () => { const a = value("a"), s = value("s"); if (a) run.rows[i] = { a, s: a === "unknown" || s === undefined ? null : +s, c: note.value.trim(), t: (old.t || 0) + Math.round((Date.now() - from) / 1000) }; save(); return a; };
    form.addEventListener("submit", (e) => { e.preventDefault(); const a = value("a"); if (!a) { err.textContent = t.need; return; } if (a !== "unknown" && value("s") === undefined) { err.textContent = t.needSure; return; } keep(); step(i + 1); });
    form.append(el("button", { type: "submit", textContent: t.next })); if (i) form.append(el("button", { type: "button", className: "ghost", textContent: t.back, onclick: () => { keep(); step(i - 1); } }));
    const bar = el("div", { className: "bar" }, el("i")); bar.firstChild.style.width = `${i / QUESTIONS.length * 100}%`;
    show(bar, el("p", { className: "n", textContent: t.of(i + 1) }), el("p", { className: "stem", textContent: stem }), form);
  }
  function last() {
    const open = QUESTIONS.findIndex((_, i) => { const r = run.rows[i]; return !r || (r.a !== "unknown" && r.s === null); });
    if (open >= 0) return step(open);
    show(el("h1", { textContent: t.last }), el("p", { textContent: t.lock }), el("button", { type: "button", textContent: t.finish, onclick: () => { run.locked = true; save(); end(); } }), el("button", { type: "button", className: "ghost", textContent: t.back, onclick: () => step(QUESTIONS.length - 1) }));
  }
  function end() {
    const code = el("textarea", { id: "code", readOnly: true, value: encode({ v: 1, lang: run.lang, rows: run.rows.map((r) => [r.a, r.s, r.t, r.c]) }) }); code.setAttribute("aria-label", t.copy);
    const b = el("button", { type: "button", textContent: t.copy, onclick: async () => { try { await navigator.clipboard.writeText(code.value); } catch (e) { code.select(); document.execCommand("copy"); } b.textContent = t.copied; } });
    show(el("h1", { textContent: t.done }), el("p", { textContent: t.send }), code, b);
  }
  if (run.locked) end(); else intro();
})();
