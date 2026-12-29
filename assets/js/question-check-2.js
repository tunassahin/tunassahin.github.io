/* Part two of question-check: the same 26 questions with the answer that the test gives. Nothing is sent anywhere:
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
    ],
    "A"
   ],
   [
    "Best way to monitor perfusion of free flap:",
    [
     "Pulse oximeter",
     "Laser doppler velocimetery",
     "Prick test",
     "Flourescin & dermo flourometer"
    ],
    "C"
   ],
   [
    "A 50 years old patient presented with progressive jaundice. Liver function test was done in which conju!gated serum bilirubin-4.8% and total bilirubin-6.7%, alkaline phosphatase- 550 IU, SGOT-50, SGPT-65. Most probable diagnosis is;",
    [
     "Jaundice due to choledocholithiasis",
     "Dubin-Johnson syndrome",
     "Viral hepatitis",
     "Malignant obstructive jaundice"
    ],
    "A"
   ],
   [
    "Drug not given in PCOD in a 30-year-old lady with infeility?",
    [
     "Clomiphene",
     "Tamoxifen",
     "OCPs",
     "Metformin"
    ],
    "B"
   ],
   [
    "Which of the following procedures can be used to treat an oro-antral fistula resulting from posterior surgery: (Or) Oro-antral fistula in maxillary 3rd molar region is best/commonly treated by",
    [
     "Buccal mucoperiosteal flap",
     "Palatal mucoperiosteal flap",
     "Bridge flap",
     "Palatal island flap"
    ],
    "D"
   ],
   [
    "Which of the following anticholinergic agent does not cross the blood brain barrier?",
    [
     "Glycopyrrolate",
     "Atropine",
     "Hyoscine butylbromide",
     "Hyoscine hydrobromide"
    ],
    "D"
   ],
   [
    "A 55- year old diabetic patient presents with transient obscuration in vision for 2-3 days followed by sudden loss of vision. Which of the following would be the best test to evaluate the symptoms?",
    [
     "Serum ACE levels",
     "Quantiferon-Gold TB test",
     "Elevated homocysteine levels",
     "Serum creatinine levels"
    ],
    "D"
   ],
   [
    "A 75 year old chronic smoker who is diabetic and edentulous for the last 30 years has a bilateral body fracture, best treatment modality is",
    [
     "ORIF with reconstruction plate",
     "Gunning splints",
     "Two mini plates",
     "Wire osteosynthesis"
    ],
    "B"
   ],
   [
    "Tuberculin test is a cheap and easily available test. In which of the following situations there is high failure in the interpretation of the test?",
    [
     "High percentage of immunized people",
     "HIV cases are less",
     "High prevalence of disease",
     "Environmental mycobacterium infections are less"
    ],
    "A"
   ],
   [
    "Routine examination of a 17 years old asymptomatic boy reveals sho PR interval, and delta wave on ECG. The least effective measure for the boy would be:",
    [
     "Hotter monitoring",
     "Treadmill stress test",
     "Beta blocker",
     "Reassurance"
    ],
    "B"
   ],
   [
    "Golgi tendon organs detect:",
    [
     "Static muscle length",
     "Dynamic muscle length",
     "Muscle tension",
     "Muscle action"
    ],
    "C"
   ],
   [
    "Which of the following is the most common systemic symptom during migration of larval phase of Helminths like Ancylostoma, Strongyloides and Ascaris?",
    [
     "Asymptomatic",
     "Pneumonitis",
     "Liver failure",
     "Larva migrans"
    ],
    "A"
   ],
   [
    "Infected mandibular angle fracture is treated by?",
    [
     "Mini plates",
     "Reconstruction plates",
     "Champy plate at upper border",
     "IMF + ID"
    ],
    "D"
   ],
   [
    "An 18 years old girl presents with primary amenorrhea. On evaluation, she was having a karyotype of 45X0 and infantile uterus. What should he done next?",
    [
     "H to induce pubey",
     "Vaginoplasty",
     "Clitoroplasty",
     "Bilateral gonadectomy"
    ],
    "D"
   ],
   [
    "Median rhomboid glossitis is due to:",
    [
     "Inflammation of the tongue",
     "Persistence of tuberculum impar",
     "Hypertrophy of filiform papillae",
     "Atrophy of filiform papillae"
    ],
    "B"
   ],
   [
    "Methacholine acts at which receptor?",
    [
     "M1",
     "M2",
     "M3",
     "M4"
    ],
    "B"
   ],
   [
    "Brachcephaly with narrow foramen magnum is seen in:",
    [
     "Down syndrome.",
     "Fanconi syndrome.",
     "Achondroplasia.",
     "Cleidocranial dysplasia."
    ],
    "C"
   ],
   [
    "Which of the following is carcinoma of the skin, spreads by local invasion and has no tendency to metastasise?",
    [
     "Malignant melanoma",
     "Basal cell carcinoma",
     "Fibrosarcoma",
     "Leukoplakia"
    ],
    "B"
   ],
   [
    "Vitamin K:",
    [
     "Helps in formation of prothrombin",
     "Inhibition of antithrombin",
     "Prevention of capillary fragility",
     "Stimulation of hematopoiesis in red bone marrow"
    ],
    "A"
   ],
   [
    "Moality associated with emergency abdominal aoic surgery is:",
    [
     "10%",
     "20%",
     "40%",
     ">50%"
    ],
    "C"
   ],
   [
    "An abnormal resorption pattern in primary teeth, delayed\neruption of permanent teeth and a Large tongue are the\nfeatures of:",
    [
     "Addison's disease",
     "Hypothyroidism",
     "Hyperthyroidism",
     "Von-Recklinghausen disease"
    ],
    "B"
   ],
   [
    "Calculate the base deficit in a patient of weight 75 kg with a pH = 6.96, pCO2 = 30 mm Hg and HCO3- = 6 mEq/L:",
    [
     "300 mEq",
     "400 mEq",
     "500 mEq",
     "800 mEq"
    ],
    "C"
   ],
   [
    "A 55 yr old patient presented to the opd with complaint of pain in back. On examination his limbs seemed to be bent with overlying warm and thick skin. Patient also complain of decreased hearing over a few days. On biochemical analysis his serum ALP was raised. X-ray obtained showed the following features. Most probable diagnosis?",
    [
     "Osteoporosis",
     "Osteopetrosis",
     "Pagets disease",
     "Renal osteodystrophy"
    ],
    "C"
   ],
   [
    "Recommnended daily intake of iodine in pregnancy-",
    [
     "90 microgram",
     "120 microgram",
     "150 microgram",
     "250 microgram"
    ],
    "D"
   ],
   [
    "A 22-year-old female gives the history of recurrent joint pains. She has now developed petechial hemorrhages. She is most likely to have:",
    [
     "Megakaryocytic thrombocytopenia",
     "Amegakaryocytic thrombocytopenia",
     "Platelet function defects",
     "Acquired factor VIII inhibitors"
    ],
    "D"
   ],
   [
    "Which of the following is considered as high risk infant?",
    [
     "Working mother",
     "Antenatal preeclampsia",
     "Third child",
     "Twins"
    ],
    "A"
   ]
  ];
  const LETTERS = ["A", "B", "C", "D"], KEY = "question-check-part-2", LONGEST = 1500;
  const DECIDE = [["right", "Testin cevabı doğru"], ["wrong", "Testin cevabı yanlış"], ["open", "Tartışmalı ya da karar veremiyorum"]];
  const WHY = [["many", "Birden fazla doğru şık var"], ["none", "Doğru şık yok"], ["broken", "Bilgi eksik ya da soru bozuk"], ["guides", "Kaynaklar ya da kılavuzlar farklı söylüyor"], ["unsure", "Emin değilim"], ["field", "Benim alanım değil"]];
  const INTRO = ["Aynı 26 soru, bu sefer testin kendi cevabıyla. Her birinde o cevap sence doğru mu, yanlış mı, tartışmalı mı, onu soruyorum.",
    "Testin cevabı doğru da olabilir, yanlış da. İlk bölümdeki cevabını savunman gerekmiyor, fikrin değiştiyse çok normal.",
    "Bu bölümde kitaba, kılavuza ve makalelere bakabilirsin. Yapay zekâya ve soru bankalarına bakma lütfen.",
    "\"Yanlış\" dersen bir kaynak yaz: kitap, kılavuz ya da makale adı, varsa bölüm ya da link. Kaynağın yoksa \"tartışmalı\" seç, o da işe yarar.",
    "Şıklar testin kendi şıkları, hiç değiştirilmedi. Bazıları soruyla alakasızsa onun için ayrı bir kutu var, kararından bağımsız işaretleyebilirsin.",
    "Ara verebilirsin, aynı telefonda ve aynı tarayıcıda kaldığın yerden devam eder. Gizli sekmede açma. Cevaplar hiçbir yere gönderilmiyor, sonunda yine bir kod çıkıyor. Cevaplar ve notlar isimsiz olarak yayımlanabilir."];
  const NOSAVE = "Bu tarayıcı cevapları saklamıyor. Sayfayı kapatırsan ya da yenilersen baştan başlarsın. Linki normal bir sekmede açman daha iyi.";
  const encode = (o) => "DS1-" + btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(o))));
  const box = document.getElementById("rc");
  const stored = () => { try { const s = JSON.parse(localStorage.getItem(KEY)); return s && s.v === 1 && Array.isArray(s.rows) ? s : null; } catch (e) { return null; } };
  /* What was answered in part one, if it was in this browser. */
  const before = (() => { try { const s = JSON.parse(localStorage.getItem("question-check-2")); return s && s.locked ? s.rows : []; } catch (e) { return []; } })();
  let run = stored() || { v: 1, rev: 0, at: 0, rows: [], locked: false }, keeps = true, started = false;
  function save() {                                                                    // never writes over a tab that has gone further
    const other = stored();
    if (other && (other.locked || other.rev > run.rev)) { run = other; draw(); return false; }
    run.rev++;
    try { localStorage.setItem(KEY, JSON.stringify(run)); keeps = localStorage.getItem(KEY) !== null; } catch (e) { keeps = false; }
    return true;
  }
  window.addEventListener("storage", (e) => { const s = e.key === KEY && stored(); if (s && !run.locked && (s.locked || s.rev > run.rev)) { run = s; draw(); } });
  const el = (tag, props, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
  const show = (...kids) => { box.replaceChildren(...(keeps ? [] : [el("p", { className: "err", textContent: NOSAVE })]), ...kids); window.scrollTo(0, 0); };
  const line = (role) => { const e = el("p", { className: "err" }); e.setAttribute("role", role); return e; };
  const button = (text, onclick, ghost) => el("button", { type: "button", className: ghost ? "ghost" : "", textContent: text, onclick });
  /* What is still missing in an answer, in words; empty if nothing is. */
  function missing(r) {
    if (!r || !r.d) return "Birini seç lütfen.";
    if (r.d === "wrong" && !r.b) return "Sence doğrusu hangisi, onu da seç lütfen.";
    if (r.d === "wrong" && !r.k.trim()) return "Bir kaynak yaz, ya da kaynağın yoksa \"tartışmalı\" seç.";
    if (r.d === "open" && !r.w.length) return "Neden tartışmalı, en az birini seç lütfen.";
    return "";
  }
  const draw = () => (run.locked ? end() : !started ? intro() : run.at < QUESTIONS.length ? ask(run.at) : last());
  function step(i) { run.at = i; if (save()) draw(); }
  function intro() { show(el("h1", { textContent: "İkinci ve son bölüm" }), ...INTRO.map((s) => el("p", { textContent: s })), button(run.rows.some(Boolean) ? "Devam et" : "Başla", () => { started = true; step(run.at); })); }
  const pick = (type, name, value, label, checked) => el("label", { className: "pick" }, el("input", { type, name, value, checked }), el("span", { textContent: label }));
  function ask(i) {
    const [stem, options, key] = QUESTIONS[i], old = run.rows[i] || {}, mine = (before[i] || {}).a, err = line("alert");
    const list = el("ul", { className: "opts" }, ...options.map((o, n) => { const is = LETTERS[n] === key, li = el("li", { className: is ? "key" : "", textContent: `${LETTERS[n]}. ${o}` }), tags = [is && "Testin cevabı", mine === LETTERS[n] && "Senin ilk cevabın"].filter(Boolean); if (tags.length) li.append(el("small", { textContent: tags.join(" · ") })); return li; }));
    const decide = el("fieldset", {}, el("legend", { textContent: `Testin cevabı ${key}. Sence?` }), ...DECIDE.map(([v, s]) => pick("radio", "d", v, s, old.d === v)));
    const better = el("fieldset", { className: "small" }, el("legend", { textContent: "Sence doğrusu hangisi?" }), ...options.flatMap((o, n) => (LETTERS[n] === key ? [] : [pick("radio", "b", LETTERS[n], `${LETTERS[n]}. ${o}`, old.b === LETTERS[n])])), pick("radio", "b", "none", "Hiçbiri", old.b === "none"));
    const source = el("textarea", { id: "source", maxLength: LONGEST, value: old.k || "" }), wrong = el("div", {}, better, el("label", { htmlFor: "source", textContent: "Kaynak (kitap, kılavuz ya da makale)" }), source);
    const why = el("fieldset", { className: "small" }, el("legend", { textContent: "Neden? (birden fazla seçebilirsin)" }), ...WHY.map(([v, s]) => pick("checkbox", "w", v, s, (old.w || []).includes(v))));
    const odd = el("fieldset", { className: "small" }, el("legend", { textContent: "Şıklar (istersen)" }), pick("checkbox", "o", "1", "Alakasız şıklar var, kolayca eleniyor", !!old.o));
    const note = el("textarea", { id: "note", maxLength: LONGEST, value: old.c || "" }), form = el("form", {}, list, decide, wrong, why, odd, el("label", { htmlFor: "note", textContent: "Not (istersen)" }), note, err);
    const value = (n) => (form.querySelector(`input[name=${n}]:checked`) || {}).value || null;
    const look = () => { wrong.hidden = value("d") !== "wrong"; why.style.display = value("d") === "open" ? "" : "none"; }; look();
    form.addEventListener("input", () => {
      err.textContent = ""; const d = value("d");
      run.rows[i] = { d, b: d === "wrong" ? value("b") : null, k: source.value, w: d === "open" ? [...form.querySelectorAll("input[name=w]:checked")].map((x) => x.value) : [], o: value("o") ? 1 : 0, c: note.value };
      look(); save();
    });
    form.addEventListener("submit", (e) => { e.preventDefault(); const m = missing(run.rows[i]); if (m) err.textContent = m; else step(i + 1); });
    form.append(el("button", { type: "submit", textContent: "Sonraki" })); if (i) form.append(button("Geri", () => step(i - 1), true));
    const bar = el("div", { className: "bar" }, el("i")); bar.firstChild.style.width = `${i / QUESTIONS.length * 100}%`;
    show(bar, el("p", { className: "n", textContent: `Soru ${i + 1} / ${QUESTIONS.length}` }), el("p", { className: "stem", textContent: stem }), form);
  }
  function last() {
    const open = QUESTIONS.findIndex((_, i) => missing(run.rows[i])); if (open >= 0) return step(open);
    show(el("h1", { textContent: "Hepsi tamam" }), el("p", { textContent: "Bitirince cevaplar kilitlenir. Önce geri dönüp bakabilirsin." }), button("Bitir ve kodu al", () => { run.locked = true; if (save()) end(); }), button("Geri", () => step(QUESTIONS.length - 1), true));
  }
  function end() {
    const code = el("textarea", { id: "code", readOnly: true, value: encode({ v: 1, rows: run.rows.map((r) => [r.d, r.b, r.d === "wrong" ? r.k.trim() : "", r.w, r.o ? 1 : 0, r.c.trim()]) }) }), said = line("status"); code.setAttribute("aria-label", "Kod");
    const b = button("Kodu kopyala", async () => {
      let ok = false; try { await navigator.clipboard.writeText(code.value); ok = true; } catch (e) { code.focus(); code.select(); try { ok = document.execCommand("copy"); } catch (f) { ok = false; } }
      if (ok) { b.textContent = "Kopyalandı"; said.textContent = ""; } else { said.textContent = "Kopyalanamadı. Kodun üstüne basılı tut, tümünü seç ve kopyala."; code.focus(); code.select(); }
    });
    show(el("h1", { textContent: "Bitti, eline sağlık" }), el("p", { textContent: "Bu kodu, linki sana gönderen kişiye yolla." }), code, b, said);
  }
  if (!run.locked) save();
  draw();
})();
