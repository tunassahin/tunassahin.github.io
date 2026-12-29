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
      intro: ["Bunlar tıp sınavı tarzında sorular, İngilizce ve şıklı. Her birinde sence en doğru şıkkı seç, emin olup olmadığını işaretle. Soruda bir sorun görürsen onu da işaretleyebilirsin.",
        "Yaklaşık yarım saat sürer. Ara verebilirsin: aynı telefonda, aynı tarayıcıda kaldığın yerden devam eder. Gizli sekmede açma, orada cevaplar kaybolabilir.",
        "Lütfen kitaba, internete ve yapay zekâya bakma, kimseye de sorma. Aklındaki cevap lazım. Bilmiyorsan \"Bilmiyorum\" de, tahmin etmek zorunda değilsin.",
        "Bazı sorularda kaynaktan gelen harf eksikleri var, çoğunlukla \"rt\" düşmüş: \"sho\" short, \"infeility\" infertility demek.",
        "Adını sormuyorum, cevapların hiçbir yere gönderilmiyor. Sonunda bana yollayacağın bir kod çıkıyor. Cevaplar ve notlar isimsiz olarak yayımlanabilir, o yüzden nota kişisel bir şey yazma. Ne için olduğunu sen bitirince anlatacağım, önceden söylersem cevaplarını etkiler. Sonra kısa bir ikinci bölüm daha olacak."],
      start: "Başla", go: "Devam et", of: (i) => `Soru ${i} / ${QUESTIONS.length}`, best: "En doğru şık", more: ["Hiçbiri doğru değil", "Bilmiyorum"], also: "Soruda sorun var mı? (istersen, birden fazla seçebilirsin)", flags: ["Birden fazla doğru şık var", "Bilgi eksik", "Soru bozuk ya da anlaşılmıyor", "Benim alanım değil"],
      sure: "Cevabından emin misin?", yes: "Eminim", no: "Emin değilim", note: "Not (istersen)", next: "Sonraki", back: "Geri", need: "Bir cevap seç lütfen.", needSure: "Emin olup olmadığını da işaretle lütfen.",
      last: "Hepsi cevaplandı", lock: "Bitirince cevaplar kilitlenir, değiştirilemez. Önce geri dönüp bakabilirsin.", finish: "Bitir ve kodu al", done: "Bitti, çok teşekkürler", send: "Bu kodu, linki sana gönderen kişiye yolla.", copy: "Kodu kopyala", copied: "Kopyalandı", manual: "Kopyalanamadı. Kodun üstüne basılı tut, tümünü seç ve kopyala.", left: (n) => `${n} karakter kaldı`, nosave: "Bu tarayıcı cevapları saklamıyor. Sayfayı kapatırsan ya da yenilersen baştan başlarsın. Linki normal bir sekmede açman daha iyi.",
    },
    en: {
      other: "Türkçe", title: "26 multiple-choice questions",
      intro: ["These are questions in the style of a medical exam. For each one, choose the option you think is best and say whether you are sure. If you see a problem with the question, you can mark that too.",
        "It takes about half an hour. You can take a break: on the same phone and in the same browser you go on where you stopped. Don't open it in a private tab, answers can get lost there.",
        "Please don't use books, the internet or AI, and don't ask anyone. I need the answer that is in your head. If you don't know, choose \"I don't know\". You don't have to guess.",
        "Some questions have lost letters in the source, mostly \"rt\": \"sho\" is short, \"infeility\" is infertility.",
        "I don't ask for your name, and your answers aren't sent anywhere. At the end you get a code that you can send me. The answers and notes may be published without names, so please write nothing personal in a note. I'll tell you what it is for when you have finished, because knowing it would change your answers. A short second part follows later."],
      start: "Start", go: "Go on", of: (i) => `Question ${i} of ${QUESTIONS.length}`, best: "Best option", more: ["None of them is right", "I don't know"], also: "Is there a problem with the question? (optional, you can choose several)", flags: ["More than one option is right", "Information is missing", "The question is broken or unclear", "It isn't my field"],
      sure: "Are you sure of your answer?", yes: "Sure", no: "Not sure", note: "Note (optional)", next: "Next", back: "Back", need: "Please choose an answer.", needSure: "Please say whether you are sure.",
      last: "All answered", lock: "When you finish, the answers are locked and can't be changed. You can go back and look first.", finish: "Finish and get the code", done: "Done, thank you very much", send: "Send this code to the person who gave you the link.", copy: "Copy the code", copied: "Copied", manual: "Copying didn't work. Hold the code, select all of it and copy it.", left: (n) => `${n} characters left`, nosave: "This browser doesn't keep the answers. If you close or reload the page, you start again. It is better to open the link in a normal tab.",
    },
  };
  const CODES = ["A", "B", "C", "D", "none", "unknown"], FLAGS = ["many", "missing", "broken", "field"], KEY = "question-check-2", LONGEST = 1000;
  const encode = (o) => "DR2-" + btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(o))));
  const box = document.getElementById("rc");
  const stored = () => { try { const s = JSON.parse(localStorage.getItem(KEY)); return s && s.v === 2 && Array.isArray(s.rows) ? s : null; } catch (e) { return null; } };
  let run = stored() || { v: 2, rev: 0, lang: (navigator.language || "tr").toLowerCase().startsWith("en") ? "en" : "tr", at: 0, rows: [], locked: false }, keeps = true;
  let t = T[run.lang];
  /* Another tab may have gone further. What it saved is never written over: this tab takes it and says so by returning false. */
  function save() {
    const other = stored();
    if (other && (other.locked || other.rev > run.rev)) { run = other; t = T[run.lang]; draw(); return false; }
    run.rev++;
    try { localStorage.setItem(KEY, JSON.stringify(run)); keeps = localStorage.getItem(KEY) !== null; } catch (e) { keeps = false; }
    return true;
  }
  window.addEventListener("storage", (e) => { const s = e.key === KEY && stored(); if (s && !run.locked && (s.locked || s.rev > run.rev)) { run = s; t = T[run.lang]; draw(); } });
  const el = (tag, props, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
  const show = (...kids) => { box.replaceChildren(...(keeps ? [] : [el("p", { className: "err", textContent: t.nosave })]), ...kids); document.documentElement.lang = run.lang; window.scrollTo(0, 0); };
  const line = (role) => { const e = el("p", { className: "err" }); e.setAttribute("role", role); return e; };
  const ready = (r) => !!r && CODES.includes(r.a) && (r.a === "unknown" || r.s === 0 || r.s === 1);
  let started = false;
  const draw = () => (run.locked ? end() : !started ? intro() : run.at < QUESTIONS.length ? ask(run.at) : last());

  function intro() {
    t = T[run.lang];
    show(el("button", { className: "lang", type: "button", textContent: t.other, onclick: () => { run.lang = run.lang === "tr" ? "en" : "tr"; if (save()) intro(); } }), el("h1", { textContent: t.title }), ...t.intro.map((s) => el("p", { textContent: s })),
      el("button", { type: "button", textContent: run.rows.some(Boolean) ? t.go : t.start, onclick: () => { started = true; step(run.at); } }));
  }
  function step(i) { run.at = i; if (save()) draw(); }
  function pick(type, name, value, label, checked) { return el("label", { className: "pick" }, el("input", { type, name, value, checked }), el("span", { textContent: label })); }
  function ask(i) {
    const [stem, options] = QUESTIONS[i], old = run.rows[i] || {}, err = line("alert"), left = el("p", { className: "n" });
    const best = el("fieldset", {}, el("legend", { textContent: t.best }), ...[...options.map((o, n) => `${CODES[n]}. ${o}`), ...t.more].map((o, n) => pick("radio", "a", CODES[n], o, old.a === CODES[n])));
    const sure = el("fieldset", { className: "small two" }, el("legend", { textContent: t.sure }), pick("radio", "s", "1", t.yes, old.s === 1), pick("radio", "s", "0", t.no, old.s === 0));
    const also = el("fieldset", { className: "small" }, el("legend", { textContent: t.also }), ...t.flags.map((o, n) => pick("checkbox", "f", FLAGS[n], o, (old.f || []).includes(FLAGS[n]))));
    const note = el("textarea", { id: "note", maxLength: LONGEST, value: old.c || "" }), form = el("form", {}, best, sure, also, el("label", { htmlFor: "note", textContent: t.note }), note, left, err);
    const value = (n) => (form.querySelector(`input[name=${n}]:checked`) || {}).value;
    const look = () => { sure.style.display = value("a") === "unknown" ? "none" : ""; const n = LONGEST - note.value.length; left.textContent = n <= 100 ? t.left(n) : ""; }; look();
    /* Every tap and every letter is kept at once, so a reload or a closed tab loses nothing. */
    form.addEventListener("input", (e) => {
      err.textContent = "";
      if (e.target.name === "a") form.querySelectorAll("input[name=s]").forEach((x) => { x.checked = false; });                // another answer: ask again how sure
      const a = value("a"), s = value("s");
      run.rows[i] = { a: a || null, s: a === "unknown" || s === undefined ? null : +s, f: [...form.querySelectorAll("input[name=f]:checked")].map((x) => x.value), c: note.value };
      look(); save();
    });
    form.addEventListener("submit", (e) => { e.preventDefault(); if (!value("a")) { err.textContent = t.need; return; } if (!ready(run.rows[i])) { err.textContent = t.needSure; return; } step(i + 1); });
    form.append(el("button", { type: "submit", textContent: t.next })); if (i) form.append(el("button", { type: "button", className: "ghost", textContent: t.back, onclick: () => step(i - 1) }));
    const bar = el("div", { className: "bar" }, el("i")); bar.firstChild.style.width = `${i / QUESTIONS.length * 100}%`;
    show(bar, el("p", { className: "n", textContent: t.of(i + 1) }), el("p", { className: "stem", textContent: stem }), form);
  }
  function last() {
    const open = QUESTIONS.findIndex((_, i) => !ready(run.rows[i]));
    if (open >= 0) return step(open);
    show(el("h1", { textContent: t.last }), el("p", { textContent: t.lock }), el("button", { type: "button", textContent: t.finish, onclick: () => { run.locked = true; if (save()) end(); } }), el("button", { type: "button", className: "ghost", textContent: t.back, onclick: () => step(QUESTIONS.length - 1) }));
  }
  function end() {
    const code = el("textarea", { id: "code", readOnly: true, value: encode({ v: 2, lang: run.lang, rows: run.rows.map((r) => [r.a, r.s, r.f, r.c.trim()]) }) }), said = line("status"); code.setAttribute("aria-label", t.copy);
    const b = el("button", { type: "button", textContent: t.copy, onclick: async () => {
      let ok = false; try { await navigator.clipboard.writeText(code.value); ok = true; } catch (e) { code.focus(); code.select(); try { ok = document.execCommand("copy"); } catch (f) { ok = false; } }
      if (ok) { b.textContent = t.copied; said.textContent = ""; } else { said.textContent = t.manual; code.focus(); code.select(); }
    } });
    show(el("h1", { textContent: t.done }), el("p", { textContent: t.send }), code, b, said);
  }
  if (!run.locked) { save(); }                                                         // finds out whether this browser keeps anything
  draw();
})();
