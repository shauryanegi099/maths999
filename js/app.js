/* ============================================================
   THE CHANCE LAB — application shell, routing, rendering, quiz
   ============================================================ */
(function () {
  "use strict";
  const C = window.COURSE;
  const W = window.WIDGETS;
  const app = document.getElementById("app");

  /* ----- progress (localStorage) ----- */
  const PKEY = "chancelab.progress.v1";
  function loadProg() { try { return new Set(JSON.parse(localStorage.getItem(PKEY) || "[]")); } catch (e) { return new Set(); } }
  function saveProg(s) { localStorage.setItem(PKEY, JSON.stringify([...s])); }
  let progress = loadProg();

  const lessonOrder = C.chapters.flatMap((ch) => ch.lessons);
  const totalLessons = lessonOrder.length;

  /* ----- icons ----- */
  const ICON = {
    dice: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="8.5" cy="8.5" r="1.2" fill="currentColor" stroke="none"/><circle cx="15.5" cy="15.5" r="1.2" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none"/></svg>',
    shuffle: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M3 6h4l10 12h4M3 18h4l3-3.5M14 8l3-2M21 6l-3 3M21 18l-3-3"/></svg>',
    group: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="9" cy="9" r="3.4"/><circle cx="16" cy="11" r="2.6"/><path d="M3.5 19c.6-3 3-4.5 5.5-4.5S14 16 14.6 19M15 16c1.8 0 3.5.9 4 3"/></svg>',
    coin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><ellipse cx="12" cy="7" rx="8" ry="3.4"/><path d="M4 7v6c0 1.9 3.6 3.4 8 3.4s8-1.5 8-3.4V7"/><path d="M4 13v3c0 1.9 3.6 3.4 8 3.4s8-1.5 8-3.4v-3"/></svg>',
    filter: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M3 5h18l-7 8v6l-4-2v-4z"/></svg>',
    reverse: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M4 9a8 8 0 0 1 14-3l2 2M20 15a8 8 0 0 1-14 3l-2-2"/><path d="M18 4v4h-4M6 20v-4h4"/></svg>',
    function: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M5 19c2 0 3-1 3.5-4l2-9C11 3 12.5 3 14 4M8 11h6"/><path d="M16 11l4 6M20 11l-4 6"/></svg>',
    balance: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M12 3v18M6 21h12M3 8l4-3 4 3M13 8l4-3 4 3"/><path d="M3 8l-1.5 4a2.5 2.5 0 0 0 5 0L5 8M17 8l-1.5 4a2.5 2.5 0 0 0 5 0L19 8"/></svg>',
    terminal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="3" y="4" width="18" height="16" rx="3"/><path d="M7 9l3 3-3 3M13 15h4"/></svg>',
    target: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1.3" fill="currentColor" stroke="none"/></svg>',
    pulse: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M3 12h4l2-6 4 13 2-7h6"/></svg>',
    grid: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>',
    integral: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M9 20c2.5 0 2.5-2 3-8s.5-8 3-8c1 0 1.6.5 2 1M6 16c.4.5 1 1 2 1M16 7c-.4-.5-1-1-2-1"/></svg>',
    bell: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M3 18c3 0 4-12 9-12s6 12 9 12"/><path d="M3 18h18"/></svg>',
    wave: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M3 16c0-7 3-10 6-10s3 10 6 10 6-3 6-10"/></svg>',
    box: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M3 12h3M18 12h3M6 7h8v10H6zM10 7v10"/></svg>',
    scatter: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M4 20V4M4 20h16"/><circle cx="8" cy="15" r="1.3" fill="currentColor" stroke="none"/><circle cx="12" cy="11" r="1.3" fill="currentColor" stroke="none"/><circle cx="15" cy="9" r="1.3" fill="currentColor" stroke="none"/><circle cx="18" cy="6" r="1.3" fill="currentColor" stroke="none"/><circle cx="10" cy="13" r="1.3" fill="currentColor" stroke="none"/></svg>',
    sigma: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M17 5H7l6 7-6 7h10"/></svg>',
    chart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M4 20V4M4 20h16M8 16v-4M12 16V8M16 16v-6"/></svg>',
    stats: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M4 4v16h16"/><path d="M8 14l3-4 3 2 4-6"/></svg>',
    estimate: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.5 5.5l2 2M16.5 16.5l2 2M18.5 5.5l-2 2M7.5 16.5l-2 2"/></svg>',
  };
  function dieFace(n, color) {
    const P = { TL: [28, 28], TR: [72, 28], ML: [28, 50], MR: [72, 50], BL: [28, 72], BR: [72, 72], C: [50, 50] };
    const sets = { 1: ["C"], 2: ["TL", "BR"], 3: ["TL", "C", "BR"], 4: ["TL", "TR", "BL", "BR"], 5: ["TL", "TR", "C", "BL", "BR"], 6: ["TL", "ML", "BL", "TR", "MR", "BR"] };
    const pips = sets[n].map((k) => '<circle cx="' + P[k][0] + '" cy="' + P[k][1] + '" r="8" fill="' + color + '"/>').join("");
    return '<svg viewBox="0 0 100 100">' + pips + "</svg>";
  }

  /* ----- math + code rendering ----- */
  function renderMath(node) {
    if (!window.renderMathInElement) { setTimeout(() => renderMath(node), 80); return; }
    try {
      window.renderMathInElement(node, {
        delimiters: [
          { left: "$$", right: "$$", display: true },
          { left: "\\[", right: "\\]", display: true },
          { left: "\\(", right: "\\)", display: false },
        ],
        throwOnError: false,
      });
    } catch (e) {}
  }
  function escapeHTML(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }
  function pyHL(raw) {
    const TOK = /(#[^\n]*)|("(?:\\.|[^"])*"|'(?:\\.|[^'])*')|(\b(?:import|from|as|def|return|for|in|if|elif|else|while|and|or|not|True|False|None|lambda|class|with|yield|print|range|len|sum|int|float|abs|np|plt)\b)/g;
    return escapeHTML(raw).replace(TOK, function (m, cmt, str, kw) {
      if (cmt) return '<span class="cmt">' + cmt + "</span>";
      if (str) return '<span class="str">' + str + "</span>";
      if (kw) return '<span class="kw">' + kw + "</span>";
      return m;
    });
  }

  const lessonTitle = (id) => C.lessons[id].title;
  function chapterOf(id) { return C.chapters.find((ch) => ch.lessons.includes(id)); }

  /* =========================================== TOP NAV + SIDEBAR */
  function buildChrome() {
    const topnav = document.getElementById("topnav");
    topnav.innerHTML = C.chapters.map((ch) => '<a href="#/l/' + ch.lessons[0] + '" data-ch="' + ch.id + '">' + ch.label.split("/")[1].trim() + "</a>").join("");

    const sb = document.getElementById("sidebar");
    sb.innerHTML = '<div class="side-title">Curriculum</div>' + C.chapters.map((ch) =>
      '<div class="side-chapter" data-tint="' + ch.tint + '">' +
        '<div class="side-chapter-label">' + ch.label + "</div>" +
        ch.lessons.map((id) => {
          const L = C.lessons[id];
          return '<a class="side-link" href="#/l/' + id + '" data-id="' + id + '">' +
            '<span class="sl-num">' + L.num + '</span><span class="sl-title">' + L.title + '</span><span class="sl-done">✓</span></a>';
        }).join("") +
      "</div>").join("");
  }

  function updateChrome(activeId) {
    const pct = Math.round((progress.size / totalLessons) * 100);
    document.getElementById("progPct").textContent = pct;
    document.querySelectorAll(".side-link").forEach((a) => {
      a.classList.toggle("active", a.dataset.id === activeId);
      a.classList.toggle("done", progress.has(a.dataset.id));
    });
    const ach = activeId ? chapterOf(activeId) : null;
    document.querySelectorAll("#topnav a").forEach((a) => a.classList.toggle("active", ach && a.dataset.ch === ach.id));
  }

  function closeSidebar() {
    document.getElementById("sidebar").classList.remove("open");
    document.getElementById("sidebarScrim").classList.remove("show");
  }

  /* =================================================== HOME VIEW */
  function homeView() {
    const v = document.createElement("section");
    v.className = "view";
    v.setAttribute("data-tint", "cyan");
    const done = progress.size;
    v.innerHTML =
      '<div class="hero">' +
        '<div class="reveal" style="animation-delay:.02s"><span class="hero-kicker"><span class="dot"></span> Probability &amp; Statistics · interactive</span></div>' +
        '<h1 class="reveal" style="animation-delay:.08s">MASTER <span class="grad-text">CHANCE</span><br><span class="stroke">BY PLAYING</span> WITH IT.</h1>' +
        '<p class="hero-sub reveal" style="animation-delay:.16s">The complete exam syllabus — counting, probability, random variables, every distribution, statistics, the CLT and estimation — rebuilt as a lab you can poke, roll, flip and slide. Deep ideas, simply explained, then made playable.</p>' +
        '<div class="hero-cta reveal" style="animation-delay:.24s">' +
          '<a class="btn btn-primary" href="#/l/' + lessonOrder[0] + '">Start the journey <span>→</span></a>' +
          '<a class="btn btn-ghost" href="#/l/normal">Jump to the Normal curve</a>' +
        "</div>" +
        '<div class="hero-dice reveal" id="heroDice" style="animation-delay:.3s"></div>' +
        '<div class="hero-stats reveal" style="animation-delay:.36s">' +
          '<div class="hstat"><div class="n">' + totalLessons + '</div><div class="l">lessons</div></div>' +
          '<div class="hstat"><div class="n">15</div><div class="l">interactive labs</div></div>' +
          '<div class="hstat"><div class="n">E·M·H</div><div class="l">tiered questions</div></div>' +
          '<div class="hstat"><div class="n">' + done + "/" + totalLessons + '</div><div class="l">you\'ve explored</div></div>' +
        "</div>" +
      "</div>" +
      '<div class="section-head reveal"><div class="eyebrow">// the full syllabus, mapped</div><h2>Seven stops from counting to inference.</h2><p>Work top to bottom, or dive into whatever you\'re stuck on. Every card opens a full lesson: explanations, live simulators, Python implementations, easy→hard problems, and exam-style "explain it" questions.</p></div>' +
      C.chapters.map((ch) =>
        '<div class="chapter-block" data-tint="' + ch.tint + '">' +
          '<div class="chapter-bar"><span class="cb-tag">' + ch.label + '</span><span class="cb-line"></span></div>' +
          '<div class="card-grid">' +
            ch.lessons.map((id) => {
              const L = C.lessons[id];
              return '<a class="lesson-card ' + (progress.has(id) ? "done" : "") + '" data-tint="' + L.tint + '" href="#/l/' + id + '">' +
                '<span class="lc-badge">✓ done</span>' +
                '<div class="lc-top"><span class="lc-num">' + L.num + '</span><span class="lc-icon">' + (ICON[L.icon] || ICON.dice) + "</span></div>" +
                "<h3>" + L.title + "</h3><p>" + L.blurb + "</p>" +
                '<div class="lc-foot">open lesson <span class="arrow">→</span></div></a>';
            }).join("") +
          "</div>" +
        "</div>").join("");
    return v;
  }

  function mountHeroDice(v) {
    const host = v.querySelector("#heroDice"); if (!host) return;
    const colors = ["#34e7ff", "#ff3ba0", "#c4ff3d", "#ffb02e", "#9d7bff"];
    for (let i = 0; i < 5; i++) {
      const d = document.createElement("button"); d.className = "hero-die";
      let n = 1 + (Math.random() * 6 | 0);
      d.innerHTML = dieFace(n, colors[i]);
      d.onclick = () => {
        let ticks = 0; const iv = setInterval(() => { n = 1 + (Math.random() * 6 | 0); d.innerHTML = dieFace(n, colors[i]); d.style.transform = "rotate(" + (Math.random() * 30 - 15) + "deg) translateY(-4px)"; if (++ticks > 7) { clearInterval(iv); d.style.transform = ""; } }, 60);
      };
      host.appendChild(d);
    }
  }

  /* ================================================= LESSON VIEW */
  function sectionHTML(s) {
    if (s.type === "text") return '<div class="prose">' + s.html + "</div>";
    if (s.type === "formula") return '<div class="formula-card"><div class="fx">$$' + s.tex + "$$</div>" + (s.caption ? '<div class="cap">' + s.caption + "</div>" : "") + "</div>";
    if (s.type === "callout") {
      const lbl = { key: "Key idea", tip: "Pro tip", warn: "Watch out" }[s.variant] || "Note";
      return '<div class="callout ' + s.variant + '"><span class="ic">' + lbl + "</span>" + s.html + "</div>";
    }
    if (s.type === "example") {
      return '<div class="example">' +
        '<div class="example-head"><span class="tag">Example</span><span class="ttl">' + s.title + "</span></div>" +
        '<div class="example-body"><div class="problem">' + s.problem + "</div>" +
        '<button class="steps-toggle"><span class="chev">▸</span> reveal worked solution</button>' +
        '<div class="steps-wrap"><div class="steps-inner"><ol class="steps">' +
          s.steps.map((st) => "<li>" + st.html + "</li>").join("") +
        '</ol><div class="answer-pill"><span class="lbl">Answer</span><span class="val">' + s.answer + "</span></div></div></div>" +
        "</div></div>";
    }
    if (s.type === "code") {
      return '<div class="code-card"><div class="code-head"><span class="dots"><i></i><i></i><i></i></span>' +
        (s.title ? "<span>" + s.title + "</span>" : "") + '<span class="lang">' + (s.lang || "python") + "</span></div>" +
        "<pre><code>" + pyHL(s.code) + "</code></pre></div>";
    }
    if (s.type === "widget") {
      return '<div class="widget"><div class="widget-head"><span class="wdot"></span><span class="wttl">' + s.title + '</span><span class="wbadge">live lab</span></div>' +
        (s.caption ? '<div class="widget-cap">' + s.caption + "</div>" : "") +
        '<div class="widget-stage" data-widget="' + s.id + '" data-config="' + (s.config || "") + '"></div></div>';
    }
    return "";
  }

  function explainersHTML(xs) {
    if (!xs || !xs.length) return "";
    return '<div class="explainers"><div class="explainers-head"><span class="ic">🎓</span><div><h3>Explain it in the exam</h3><div class="sub">The conceptual / derivation questions examiners love. Answer aloud, then reveal the model answer.</div></div></div>' +
      xs.map((x) => '<div class="xpl"><div class="xpl-q"><span class="tag">Explain</span><span class="qt">' + x.q + '</span><span class="chev">▸</span></div><div class="xpl-a-wrap"><div class="xpl-a-inner"><div class="xpl-a">' + x.a + "</div></div></div></div>").join("") +
      "</div>";
  }

  const DIFF = { easy: "Easy", med: "Medium", hard: "Hard" };
  function quizHTML(quiz) {
    if (!quiz || !quiz.length) return "";
    const ord = { easy: 0, med: 1, hard: 2 };
    const sorted = quiz.map((q, i) => [q, i]).sort((a, b) => (ord[a[0].diff] ?? 1) - (ord[b[0].diff] ?? 1));
    return '<div class="quiz">' +
      '<div class="quiz-head"><span class="qh-ic">🎯</span><h3>Test yourself</h3><span class="qscore">score <b id="qscore">0</b> / ' + quiz.length + "</span></div>" +
      '<div class="quiz-filter"><button class="qf-chip on" data-f="all">All</button><button class="qf-chip" data-f="easy">Easy</button><button class="qf-chip" data-f="med">Medium</button><button class="qf-chip" data-f="hard">Hard</button></div>' +
      '<div class="quiz-body">' +
      sorted.map((pair, i) => {
        const q = pair[0]; const diff = q.diff || "med";
        const inner = q.type === "mcq"
          ? '<div class="choices">' + q.choices.map((c, ci) => '<button class="choice" data-correct="' + (ci === q.answer) + '" data-i="' + ci + '"><span class="mk">' + String.fromCharCode(65 + ci) + "</span><span>" + c + "</span></button>").join("") + "</div>"
          : '<div class="num-answer"><input type="text" inputmode="decimal" placeholder="your answer…"><button class="btn-sm q-check">Check</button></div>';
        return '<div class="q" data-type="' + q.type + '" data-diff="' + diff + '" data-answer="' + (q.type === "num" ? q.answer : "") + '" data-tol="' + (q.tol != null ? q.tol : 0) + '">' +
          '<div class="q-head"><span class="q-num">Q' + (i + 1) + '</span><span class="diff-badge ' + diff + '">' + DIFF[diff] + "</span></div>" +
          '<div class="q-text">' + q.q + "</div>" + inner +
          '<div class="q-explain"><b>Why:</b> ' + q.explain + "</div></div>";
      }).join("") +
      "</div></div>";
  }

  function plainBlock(html) {
    if (!html) return "";
    return '<div class="plain-card"><div class="plain-head"><span class="pi">💡</span><span>In plain English — start here</span></div><div class="plain-body">' + html + "</div></div>";
  }

  function lessonView(id) {
    const L = C.lessons[id];
    const ch = chapterOf(id);
    const idx = lessonOrder.indexOf(id);
    const prev = idx > 0 ? lessonOrder[idx - 1] : null;
    const next = idx < lessonOrder.length - 1 ? lessonOrder[idx + 1] : null;
    const v = document.createElement("section");
    v.className = "view";
    v.setAttribute("data-tint", L.tint);
    v.innerHTML =
      '<div class="lesson-hero reveal">' +
        '<div class="crumb"><a href="#/home">Lab home</a><span class="sep">/</span><span>' + ch.label + '</span><span class="sep">/</span><span style="color:var(--text-dim)">' + L.num + "</span></div>" +
        '<div class="lh-num">LESSON ' + L.num + "</div><h1>" + L.title + '</h1><p class="lh-sub">' + L.subtitle + "</p>" +
      "</div>" +
      '<div class="lesson-body reveal" style="animation-delay:.08s">' +
        plainBlock(L.plain) +
        L.sections.map(sectionHTML).join("") +
        explainersHTML(L.explainers) +
        quizHTML(L.quiz) +
        '<div class="complete-bar"><span class="ct">Feel solid on <b>' + L.title + '</b>? Mark it done to track your progress.</span>' +
        '<button class="btn btn-primary btn-complete ' + (progress.has(id) ? "done" : "") + '" id="completeBtn">' + (progress.has(id) ? "✓ Completed" : "Mark complete") + "</button></div>" +
        '<div class="lesson-nav">' +
          (prev ? '<a class="lnav prev" href="#/l/' + prev + '"><div class="dir">← previous</div><div class="t">' + lessonTitle(prev) + "</div></a>" : '<div class="lnav prev disabled"><div class="dir">← previous</div><div class="t">—</div></div>') +
          (next ? '<a class="lnav next" href="#/l/' + next + '"><div class="dir">next →</div><div class="t">' + lessonTitle(next) + "</div></a>" : '<a class="lnav next" href="#/home"><div class="dir">next →</div><div class="t">Back to lab home</div></a>') +
        "</div>" +
      "</div>";
    return v;
  }

  /* ----- bind dynamic behaviour ----- */
  function bindLesson(v, id) {
    v.querySelectorAll(".steps-toggle").forEach((btn) => {
      btn.onclick = () => {
        const wrap = btn.nextElementSibling;
        const open = wrap.classList.toggle("open");
        btn.querySelector(".chev").style.transform = open ? "rotate(90deg)" : "";
        btn.childNodes[1].textContent = open ? " hide worked solution" : " reveal worked solution";
      };
    });
    v.querySelectorAll(".xpl-q").forEach((q) => { q.onclick = () => q.parentElement.classList.toggle("open"); });

    // quiz difficulty filter
    v.querySelectorAll(".qf-chip").forEach((chip) => {
      chip.onclick = () => {
        v.querySelectorAll(".qf-chip").forEach((c) => c.classList.toggle("on", c === chip));
        const f = chip.dataset.f;
        v.querySelectorAll(".q").forEach((q) => q.classList.toggle("hide", f !== "all" && q.dataset.diff !== f));
      };
    });

    let score = 0;
    const scoreEl = v.querySelector("#qscore");
    v.querySelectorAll(".q").forEach((q) => {
      if (q.dataset.type === "mcq") {
        q.querySelectorAll(".choice").forEach((ch) => {
          ch.onclick = () => {
            if (q.dataset.answered) return; q.dataset.answered = "1";
            const correct = ch.dataset.correct === "true";
            ch.classList.add(correct ? "correct" : "wrong");
            if (!correct) { const right = q.querySelector('.choice[data-correct="true"]'); if (right) right.classList.add("correct"); }
            q.querySelectorAll(".choice").forEach((c) => c.classList.add("locked"));
            q.querySelector(".q-explain").classList.add("show");
            if (correct) { score++; scoreEl.textContent = score; }
          };
        });
      } else {
        const input = q.querySelector("input"), btn = q.querySelector(".q-check");
        const check = () => {
          if (q.dataset.answered) return;
          const val = parseFloat(input.value.replace(/[, ]/g, ""));
          if (isNaN(val)) { input.classList.add("no"); return; }
          q.dataset.answered = "1";
          const ans = parseFloat(q.dataset.answer), tol = parseFloat(q.dataset.tol);
          const ok = Math.abs(val - ans) <= tol + 1e-9;
          input.classList.add(ok ? "ok" : "no"); input.readOnly = true; btn.disabled = true;
          if (!ok) btn.textContent = "answer: " + ans; else { score++; scoreEl.textContent = score; btn.textContent = "✓ correct"; }
          q.querySelector(".q-explain").classList.add("show");
        };
        btn.onclick = check;
        input.onkeydown = (e) => { if (e.key === "Enter") check(); };
      }
    });

    const cbtn = v.querySelector("#completeBtn");
    if (cbtn) cbtn.onclick = () => {
      if (progress.has(id)) { progress.delete(id); cbtn.classList.remove("done"); cbtn.textContent = "Mark complete"; }
      else { progress.add(id); cbtn.classList.add("done"); cbtn.textContent = "✓ Completed"; }
      saveProg(progress); updateChrome(id);
    };

    if (W && W._clearResize) W._clearResize();
    v.querySelectorAll(".widget-stage[data-widget]").forEach((stage) => {
      const fn = W[stage.dataset.widget];
      if (fn) { try { fn(stage, stage.dataset.config || undefined); } catch (e) { stage.innerHTML = '<div style="color:var(--text-mute);font-size:13px">(this lab failed to load)</div>'; console.error(e); } }
    });
  }

  /* ===================================================== ROUTER */
  function route() {
    const h = location.hash.replace(/^#\/?/, "");
    let view, id = null;
    if (h.indexOf("l/") === 0) { id = h.slice(2); if (!C.lessons[id]) { id = null; view = "home"; } else view = "lesson"; }
    else view = "home";

    app.innerHTML = "";
    document.body.setAttribute("data-tint", id ? C.lessons[id].tint : "cyan");
    let v;
    if (view === "lesson") { v = lessonView(id); app.appendChild(v); bindLesson(v, id); }
    else { v = homeView(); app.appendChild(v); mountHeroDice(v); }
    renderMath(v);
    updateChrome(id);
    closeSidebar();
    window.scrollTo(0, 0);
  }

  /* ===================================================== EXTRAS */
  function scrollRail() {
    const fill = document.getElementById("scrollFill");
    const onScroll = () => {
      const st = document.documentElement.scrollTop || document.body.scrollTop;
      const sh = (document.documentElement.scrollHeight - document.documentElement.clientHeight) || 1;
      fill.style.width = Math.min(100, (st / sh) * 100) + "%";
    };
    window.addEventListener("scroll", onScroll, { passive: true }); onScroll();
  }

  function particles() {
    const cv = document.getElementById("particles");
    if (!cv) return;
    const ctx = cv.getContext("2d");
    let W2, H2, pts, dpr = window.devicePixelRatio || 1;
    const glyphs = ["+", "×", "÷", "∑", "∫", "P", "λ", "μ", "σ", "∞", "?", "!"];
    function resize() {
      W2 = window.innerWidth; H2 = window.innerHeight;
      cv.style.width = W2 + "px"; cv.style.height = H2 + "px";
      cv.width = W2 * dpr; cv.height = H2 * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = Math.min(46, Math.floor(W2 / 34));
      pts = Array.from({ length: n }, () => ({
        x: Math.random() * W2, y: Math.random() * H2,
        vx: (Math.random() - .5) * .25, vy: (Math.random() - .5) * .25,
        g: glyphs[Math.random() * glyphs.length | 0], s: 10 + Math.random() * 14, a: .04 + Math.random() * .10,
      }));
    }
    function tick() {
      ctx.clearRect(0, 0, W2, H2);
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      pts.forEach((p) => {
        p.x += p.vx; p.y += p.vy;
        if (p.x < -20) p.x = W2 + 20; if (p.x > W2 + 20) p.x = -20;
        if (p.y < -20) p.y = H2 + 20; if (p.y > H2 + 20) p.y = -20;
        ctx.font = p.s + 'px "JetBrains Mono", monospace';
        ctx.fillStyle = "rgba(160,180,255," + p.a + ")";
        ctx.fillText(p.g, p.x, p.y);
      });
      requestAnimationFrame(tick);
    }
    resize(); window.addEventListener("resize", resize); tick();
  }

  /* ===================================================== INIT */
  function init() {
    buildChrome();
    scrollRail();
    particles();

    const bd = document.getElementById("brandDie");
    const faces = ["⚀", "⚁", "⚂", "⚃", "⚄", "⚅"];
    setInterval(() => { bd.textContent = faces[Math.random() * 6 | 0]; }, 2600);

    document.getElementById("navToggle").onclick = () => {
      const sb = document.getElementById("sidebar");
      const open = sb.classList.toggle("open");
      document.getElementById("sidebarScrim").classList.toggle("show", open);
    };
    document.getElementById("sidebarScrim").onclick = closeSidebar;
    document.getElementById("resetProg").onclick = () => { progress = new Set(); saveProg(progress); route(); };

    window.addEventListener("hashchange", route);
    route();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
