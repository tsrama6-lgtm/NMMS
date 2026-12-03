/**
 * ============================================================================
 * NMMS MASTER HUB - UNIFIED CENTRAL ENGINE (v14.5 FINAL)
 * Portal: https://tsrama6-lgtm.github.io/NMMSMASTER/
 * Author: RAMACHANDRAN TS, ELT, GHSS ERASAKKANAYAKANUR
 * ============================================================================
 */

(function () {
  "use strict";

  const CLOUD_API_URL =
    "https://script.google.com/macros/s/AKfycbzTZuboy8c29rPzs-7vqSjgDH5eeGfmGfkv_1zGxN-E1DcHyTobuUYn7LyKDWjtmbnP/exec";

  const LANG_KEY = "nmms_lang_v1";
  const TR_CACHE_KEY = "nmms_tr_cache_v2";
  const PROFILE_KEY = "nmms_student_profile_v1";
  const OFFLINE_QUEUE_KEY = "nmms_offline_sync_queue_v1";
  const PAGE_ID = (location.pathname || "index").replace(/[^a-zA-Z0-9_-]/g, "_");
  const PROGRESS_KEY = "nmms_quiz_progress_" + PAGE_ID;

  window.NMMS_CONFIG = Object.assign(window.NMMS_CONFIG || {}, {
    CLOUD_API_URL: CLOUD_API_URL,
    AUTHOR: "RAMACHANDRAN TS, ELT, GHSS ERASAKKANAYAKANUR",
    PORTAL: "ENGLISH TEACHERS HUB THENI",
    REQUIRE_FULL_COMPLETION: true,
    VERSION: "14.5-FINAL"
  });

  let trCache = {};
  try {
    trCache = JSON.parse(localStorage.getItem(TR_CACHE_KEY) || "{}");
  } catch (e) {}

  function saveTrCache() {
    try {
      const keys = Object.keys(trCache);
      if (keys.length > 2500) {
        keys.slice(0, keys.length - 2000).forEach((k) => delete trCache[k]);
      }
      localStorage.setItem(TR_CACHE_KEY, JSON.stringify(trCache));
    } catch (e) {}
  }

  window.nmmsGetLang = function () {
    return localStorage.getItem(LANG_KEY) || "ta";
  };

  window.nmmsSetLang = function (lang) {
    localStorage.setItem(LANG_KEY, lang);
    const btn = document.getElementById("langBtn");
    if (btn) btn.textContent = lang === "en" ? "🌐 தமிழ்" : "🌐 English";
    if (typeof window.onNmmsLangChange === "function") {
      window.onNmmsLangChange(lang);
    }
  };

  window.nmmsToggleLang = function () {
    const next = window.nmmsGetLang() === "en" ? "ta" : "en";
    window.nmmsSetLang(next);
  };

  window.nmmsGetCachedTranslation = function (text, targetLang) {
    if (!text) return null;
    const tgt = targetLang || window.nmmsGetLang();
    const key = tgt + "::" + String(text).trim();
    return trCache[key] || null;
  };

  async function translateSingleText(text, sourceLang, targetLang) {
    const clean = String(text || "").trim();
    if (!clean || clean.startsWith("<svg")) return clean;
    const cacheKey = targetLang + "::" + clean;
    if (trCache[cacheKey]) return trCache[cacheKey];

    try {
      const url =
        "https://translate.googleapis.com/translate_a/single?client=gtx&sl=" +
        sourceLang +
        "&tl=" +
        targetLang +
        "&dt=t&q=" +
        encodeURIComponent(clean);
      const res = await fetch(url);
      const data = await res.json();
      if (Array.isArray(data) && Array.isArray(data[0])) {
        const translated = data[0].map((part) => (part && part[0]) || "").join("");
        if (translated) {
          trCache[cacheKey] = translated;
          saveTrCache();
          return translated;
        }
      }
    } catch (e) {}
    return clean;
  }

  window.nmmsTranslateBatch = async function (texts, callback) {
    const lang = window.nmmsGetLang();
    const list = Array.from(new Set((texts || []).filter(Boolean)));
    const tasks = list.map(function (t) {
      const hasTamil = /[\u0B80-\u0BFF]/.test(t);
      if (lang === "en" && hasTamil) {
        return translateSingleText(t, "ta", "en");
      }
      if (lang === "ta" && !hasTamil && /[A-Za-z]{3,}/.test(t)) {
        return translateSingleText(t, "en", "ta");
      }
      return Promise.resolve(t);
    });
    await Promise.all(tasks);
    if (typeof callback === "function") callback();
  };

  const STATIC_DOM_DICT = {
    "பாடப் பிரிவுகள் (Subjects — Live Now)": "Subjects (Live Now)",
    "விரைவில் இணைக்கப்படும் பிரிவுகள் (Upcoming Modules)": "Upcoming Modules",
    "ஆன்லைன் தரப்பட்டியல் & மாணவர் நிறைவு கண்காணிப்பு": "Online Leaderboard & Student Completion Monitor",
    "மொத்த மாணவர்கள்": "Total Students",
    "மொத்த தேர்வுகள்": "Total Attempts",
    "மொத்த இலக்குப் பாடங்கள்": "Total Target Lessons",
    "தேர்வைத் தொடங்கு": "Start Quiz",
    "அடுத்தது ➡": "Next ➡",
    "⬅ முந்தைய": "⬅ Previous",
    "சமர்ப்பி (Submit)": "Submit Quiz",
    "விடை ஆய்வு (Answer Review)": "Answer Review",
    "சரியானவை": "Correct",
    "தவறானவை": "Wrong"
  };

  window.nmmsApplyDomTranslations = function (root) {
    if (!root || window.nmmsGetLang() !== "en") return;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null, false);
    let node;
    while ((node = walker.nextNode())) {
      const txt = (node.nodeValue || "").trim();
      if (STATIC_DOM_DICT[txt]) {
        node.nodeValue = node.nodeValue.replace(txt, STATIC_DOM_DICT[txt]);
      }
    }
  };

  function enableMockTestTamilSupport() {
    if (!/mock-test/i.test(location.pathname)) return;
    if (typeof window.renderQuestion !== "function" || window.renderQuestion._nmmsWrapped) return;

    const origRenderQuestion = window.renderQuestion;
    window.renderQuestion = function (skipFetch) {
      origRenderQuestion.apply(this, arguments);
      if (window.nmmsGetLang() !== "ta" || !window.state || !window.state.questions) return;

      const q = window.state.questions[window.state.idx];
      if (!q) return;
      const texts = [q.q, ...(q.o || [])];
      const needsTamil = texts.some(
        (t) => t && !/[\u0B80-\u0BFF]/.test(t) && /[A-Za-z]{3,}/.test(t)
      );
      if (!needsTamil) return;

      const qEl = document.getElementById("qText");
      const cachedQ = window.nmmsGetCachedTranslation(q.q, "ta");
      if (qEl && cachedQ && cachedQ !== q.q) {
        qEl.innerHTML =
          `<div>${escapeHtml(cachedQ)}</div>` +
          `<div style="font-size:0.86rem;color:var(--muted);margin-top:4px;">(${escapeHtml(q.q)})</div>`;
      }

      const optSpans = document.querySelectorAll("#optionsBox .opt-btn span:last-child");
      (q.o || []).forEach((opt, i) => {
        const cOpt = window.nmmsGetCachedTranslation(opt, "ta");
        if (optSpans[i] && cOpt && cOpt !== opt) {
          optSpans[i].textContent = `${cOpt} (${opt})`;
        }
      });

      if (!skipFetch) {
        window.nmmsTranslateBatch(texts, function () {
          if (window.nmmsGetLang() === "ta") window.renderQuestion(true);
        });
      }
    };
    window.renderQuestion._nmmsWrapped = true;
  }

  const HOME_OLD_REGEX =
    /ஒவ்வொரு\s*பாடத்திலும்\s*10\s*அல்லது\s*20\s*வினாக்கள்\s*முடித்தாலே\s*அப்பாடம்\s*முழுமையாக\s*நிறைவு\s*செய்யப்பட்டதாகக்\s*\(100%\s*Lesson\s*Completed\)\s*கணக்கிடப்படும்\.?/g;
  const HOME_NEW_TEXT =
    "ஒவ்வொரு பாடத்திலும் உள்ள அனைத்து வினாக்களையும் முழுமையாக முடித்தால் மட்டுமே அப்பாடம் முழுமையாக நிறைவு செய்யப்பட்டதாகக் (100% Lesson Completed) கணக்கிடப்படும்.";

  const QUIZ_OLD_REGEX =
    /10\s*அல்லது\s*20\s*வினாக்கள்\s*முடித்தாலே\s*[இஅ]ப்பாடம்\s*முழுமையாக\s*நிறைவு\s*செய்யப்பட்டதாகக்\s*\((?:Full|100%)\s*Lesson\s*Completed\)\s*கணக்கிடப்படும்\.?/g;
  const QUIZ_NEW_TEXT =
    "இப்பாடத்தில் உள்ள அனைத்து வினாக்களையும் முழுமையாக முடித்தால் மட்டுமே இப்பாடம் முழுமையாக நிறைவு செய்யப்பட்டதாகக் (Full Lesson Completed) கணக்கிடப்படும்.";

  function updateNoticesAndQCount() {
    if (!document.body) return;

    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null, false);
    let node;
    while ((node = walker.nextNode())) {
      const v = node.nodeValue;
      if (!v) continue;
      if (HOME_OLD_REGEX.test(v)) node.nodeValue = v.replace(HOME_OLD_REGEX, HOME_NEW_TEXT);
      else if (QUIZ_OLD_REGEX.test(v)) node.nodeValue = v.replace(QUIZ_OLD_REGEX, QUIZ_NEW_TEXT);
    }

    const qSel = document.getElementById("qCount");
    if (qSel && qSel.options.length > 0 && qSel.dataset.nmmsLocked !== "1") {
      qSel.dataset.nmmsLocked = "1";
      let maxVal = 0;
      let maxOpt = qSel.options[qSel.options.length - 1];
      Array.from(qSel.options).forEach((opt) => {
        const n = parseInt(opt.value, 10);
        if (!isNaN(n) && n >= maxVal) {
          maxVal = n;
          maxOpt = opt;
        }
      });
      Array.from(qSel.options).forEach((opt) => {
        if (opt !== maxOpt) {
          opt.disabled = true;
          opt.hidden = true;
        } else {
          opt.selected = true;
          opt.disabled = false;
          opt.hidden = false;
        }
      });
      qSel.value = maxOpt.value;
    }
  }

  function detectFullBankSize() {
    const candidates = [
      window.QUESTION_BANK,
      window.allQuestions,
      window.fullLessonQuestions,
      window.questions,
      window.QUESTIONS
    ];
    for (let i = 0; i < candidates.length; i++) {
      if (Array.isArray(candidates[i]) && candidates[i].length > 0) {
        return candidates[i].length;
      }
    }
    return 0;
  }

  window.nmmsSyncScore = async function (payload) {
    const clean = Object.assign({}, payload || {});
    const bankTotal = Number(clean.bankTotal || detectFullBankSize() || 0);
    const total = Number(clean.total || 0);
    const isFull = bankTotal > 0 ? total >= bankTotal : total > 20;

    clean.bankTotal = bankTotal;
    clean.fullLessonQuestions = bankTotal;
    clean.lessonCompleted = isFull;
    clean.fullLessonCompleted = isFull;

    if (isFull) {
      try {
        localStorage.removeItem(PROGRESS_KEY);
      } catch (e) {}
    } else {
      const badge = document.getElementById("lessonCompleteBadge");
      if (badge) {
        badge.style.background = "var(--warning-bg, #fef3c7)";
        badge.style.color = "#92400e";
        badge.style.borderColor = "#f59e0b";
        badge.textContent = "⚠️ பகுதி பயிற்சி: அனைத்து வினாக்களையும் முடித்தால் மட்டுமே Full Lesson Completed எனப் பதிவாகும்.";
      }
    }

    try {
      const res = await fetch(CLOUD_API_URL, {
        method: "POST",
        mode: "no-cors",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(clean)
      });
      flushOfflineQueue();
      return res;
    } catch (e) {
      queueOfflineSubmission(clean);
      return null;
    }
  };

  function queueOfflineSubmission(item) {
    try {
      const q = JSON.parse(localStorage.getItem(OFFLINE_QUEUE_KEY) || "[]");
      q.push(item);
      localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(q.slice(-30)));
    } catch (e) {}
  }

  function flushOfflineQueue() {
    try {
      const q = JSON.parse(localStorage.getItem(OFFLINE_QUEUE_KEY) || "[]");
      if (!q.length) return;
      localStorage.removeItem(OFFLINE_QUEUE_KEY);
      q.forEach((entry) => {
        fetch(CLOUD_API_URL, {
          method: "POST",
          mode: "no-cors",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(entry)
        }).catch(() => queueOfflineSubmission(entry));
      });
    } catch (e) {}
  }

  const origFetch = window.fetch;
  if (typeof origFetch === "function") {
    window.fetch = async function (resource, init) {
      const urlStr = typeof resource === "string" ? resource : (resource && resource.url) || "";
      const response = await origFetch.apply(this, arguments);

      if (urlStr.includes("script.google.com") && (!init || !init.method || init.method.toUpperCase() === "GET")) {
        try {
          const json = await response.clone().json();
          if (json && Array.isArray(json.scores)) {
            const maxByLesson = {};
            json.scores.forEach((r) => {
              const l = String(r.lesson || "").trim();
              const t = Number(r.total || 0);
              if (l && t > (maxByLesson[l] || 0)) maxByLesson[l] = t;
            });

            const studentMap = {};
            json.scores.forEach((r) => {
              const name = String(r.studentName || r.name || "").trim();
              if (!name) return;
              const l = String(r.lesson || "").trim();
              const t = Number(r.total || 0);
              const pct = Number(r.percentage || r.pct || 0);
              const st = String(r.fullLessonStatus || "");
              const isFull =
                st === "Full Lesson Completed" ||
                (t > 20 && t >= (maxByLesson[l] || 0) && !st.includes("Partial"));

              const k = name.toLowerCase();
              if (!studentMap[k]) {
                studentMap[k] = { name, school: r.school || "", lessons: {}, sum: 0, cnt: 0 };
              }
              if (isFull) {
                if (l) studentMap[k].lessons[l] = true;
                studentMap[k].sum += pct;
                studentMap[k].cnt += 1;
              }
            });

            json.topStudents = Object.values(studentMap)
              .map((s) => ({
                name: s.name,
                school: s.school,
                lessonsDone: Object.keys(s.lessons).length,
                avgPct: s.cnt > 0 ? Math.round(s.sum / s.cnt) : 0
              }))
              .filter((s) => s.lessonsDone > 0)
              .sort((a, b) => b.lessonsDone - a.lessonsDone || b.avgPct - a.avgPct);

            return new Response(JSON.stringify(json), {
              status: response.status,
              statusText: response.statusText,
              headers: response.headers
            });
          }
        } catch (e) {}
      }
      return response;
    };
  }

  function setupAutoFillAndResume() {
    const nameEl = document.getElementById("studentName");
    const schoolEl = document.getElementById("schoolName") || document.getElementById("studentSchool");

    if (nameEl || schoolEl) {
      let saved = null;
      try {
        saved = JSON.parse(localStorage.getItem(PROFILE_KEY) || "null");
      } catch (e) {}

      if (saved) {
        if (nameEl && !nameEl.value) nameEl.value = saved.name || "";
        if (schoolEl && !schoolEl.value) schoolEl.value = saved.school || "";

        if (saved.name && nameEl && nameEl.parentElement && !document.getElementById("nmmsProfileChip")) {
          const chip = document.createElement("div");
          chip.id = "nmmsProfileChip";
          chip.style.cssText =
            "background:var(--success-bg,#d1fae5);color:var(--text,#065f46);border:1px solid var(--success,#10b981);padding:7px 11px;border-radius:10px;margin-bottom:10px;font-size:0.82rem;display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;";
          chip.innerHTML =
            `<span>👤 <b>${escapeHtml(saved.name)}</b>` +
            (saved.school ? ` • ${escapeHtml(saved.school)}` : "") +
            ` (Auto-filled)</span>` +
            `<button type="button" id="nmmsSwitchUserBtn" style="background:var(--primary,#4f46e5);color:#fff;border:none;padding:4px 10px;border-radius:7px;font-size:0.76rem;font-weight:700;cursor:pointer;">மாற்று / Change</button>`;
          nameEl.parentElement.parentElement.insertBefore(chip, nameEl.parentElement);

          document.getElementById("nmmsSwitchUserBtn").onclick = function () {
            localStorage.removeItem(PROFILE_KEY);
            if (nameEl) nameEl.value = "";
            if (schoolEl) schoolEl.value = "";
            chip.remove();
            if (nameEl) nameEl.focus();
          };
        }
      }

      const persistProfile = function () {
        const n = nameEl ? nameEl.value.trim() : "";
        const s = schoolEl ? schoolEl.value.trim() : "";
        if (n || s) {
          try {
            localStorage.setItem(PROFILE_KEY, JSON.stringify({ name: n, school: s }));
          } catch (e) {}
        }
      };
      if (nameEl) nameEl.addEventListener("input", persistProfile);
      if (schoolEl) schoolEl.addEventListener("input", persistProfile);
    }

    ["pickOption", "nextQuestion", "prevQuestion"].forEach(function (fnName) {
      if (typeof window[fnName] === "function" && !window[fnName]._nmmsHooked) {
        const orig = window[fnName];
        window[fnName] = function () {
          const r = orig.apply(this, arguments);
          try {
            if (window.state && Array.isArray(window.state.questions) && window.state.questions.length > 0) {
              const answeredCount = Object.keys(window.state.answers || {}).length;
              if (answeredCount > 0 && answeredCount < window.state.questions.length) {
                localStorage.setItem(
                  PROGRESS_KEY,
                  JSON.stringify({
                    idx: window.state.idx,
                    answers: window.state.answers,
                    streak: window.state.streak,
                    maxStreak: window.state.maxStreak,
                    xp: window.state.xp,
                    elapsedSec: window.state.elapsedSec,
                    mode: window.state.mode,
                    questions: window.state.questions
                  })
                );
              }
            }
          } catch (e) {}
          return r;
        };
        window[fnName]._nmmsHooked = true;
      }
    });

    const startCard = document.getElementById("startScreen");
    if (startCard && !document.getElementById("nmmsResumeBar")) {
      let savedProg = null;
      try {
        savedProg = JSON.parse(localStorage.getItem(PROGRESS_KEY) || "null");
      } catch (e) {}
      if (savedProg && Array.isArray(savedProg.questions) && savedProg.answers) {
        const done = Object.keys(savedProg.answers).length;
        if (done > 0 && done < savedProg.questions.length) {
          const bar = document.createElement("div");
          bar.id = "nmmsResumeBar";
          bar.style.cssText =
            "background:var(--warning-bg,#fef3c7);border:1.5px solid var(--warning,#f59e0b);color:#78350f;padding:10px 12px;border-radius:12px;margin-bottom:14px;display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;font-size:0.84rem;";
          bar.innerHTML =
            `<span>📌 <b>${done} / ${savedProg.questions.length}</b> வினாக்கள் முடித்துள்ளீர்கள் (வினா எண் ${(savedProg.idx || 0) + 1})</span>` +
            `<div style="display:flex;gap:6px;">` +
            `<button type="button" id="nmmsResumeGo" style="background:#10b981;color:#fff;border:none;padding:6px 12px;border-radius:8px;font-weight:800;cursor:pointer;">தொடரவும் / Resume</button>` +
            `<button type="button" id="nmmsResumeClear" style="background:#ef4444;color:#fff;border:none;padding:6px 10px;border-radius:8px;font-weight:700;cursor:pointer;">புதிதாக / Restart</button>` +
            `</div>`;
          startCard.prepend(bar);

          document.getElementById("nmmsResumeGo").onclick = function () {
            bar.remove();
            if (typeof window.startQuiz === "function") {
              if (savedProg.mode && typeof window.selectMode === "function") {
                window.selectMode(savedProg.mode);
              }
              window.startQuiz(savedProg.questions);
              window.state.idx = savedProg.idx || 0;
              window.state.answers = savedProg.answers || {};
              window.state.streak = savedProg.streak || 0;
              window.state.maxStreak = savedProg.maxStreak || 0;
              window.state.xp = savedProg.xp || 0;
              window.state.elapsedSec = savedProg.elapsedSec || 0;
              if (typeof window.renderQuestion === "function") window.renderQuestion();
            }
          };
          document.getElementById("nmmsResumeClear").onclick = function () {
            localStorage.removeItem(PROGRESS_KEY);
            bar.remove();
          };
        }
      }
    }
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function initMasterEngine() {
    const btn = document.getElementById("langBtn");
    if (btn) btn.textContent = window.nmmsGetLang() === "en" ? "🌐 தமிழ்" : "🌐 English";
    updateNoticesAndQCount();
    setupAutoFillAndResume();
    enableMockTestTamilSupport();
    flushOfflineQueue();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initMasterEngine);
  } else {
    initMasterEngine();
  }
  window.addEventListener("load", initMasterEngine);
})();