/* ============================================================
   THE CHANCE LAB — interactive widgets
   Each widget is WIDGETS[id](mountEl, config). Plain-script global.
   ============================================================ */
(function () {
  "use strict";

  const C = {
    cyan: "#34e7ff", magenta: "#ff3ba0", lime: "#c4ff3d", amber: "#ffb02e",
    violet: "#9d7bff", red: "#ff5d5d", green: "#46e6a0",
    dim: "#a4a8c8", mute: "#6f7398", line: "#262a44", grid: "#1c1f33",
    ink: "#0c0c16", panel: "#1d2036",
  };

  /* ---- resize registry (cleared by app between lessons) ---- */
  let REDRAWS = [];
  function onResize(fn) { REDRAWS.push(fn); }
  let rT;
  window.addEventListener("resize", () => {
    clearTimeout(rT);
    rT = setTimeout(() => REDRAWS.forEach((f) => { try { f(); } catch (e) {} }), 150);
  });

  /* ---- math helpers ---- */
  function lgamma(x) {
    const g = 7, c = [0.99999999999980993, 676.5203681218851, -1259.1392167224028,
      771.32342877765313, -176.61502916214059, 12.507343278686905,
      -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
    if (x < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * x)) - lgamma(1 - x);
    x -= 1; let a = c[0]; const t = x + g + 0.5;
    for (let i = 1; i < g + 2; i++) a += c[i] / (x + i);
    return 0.5 * Math.log(2 * Math.PI) + (x + 0.5) * Math.log(t) - t + Math.log(a);
  }
  function nPr(n, r) { if (r < 0 || r > n) return 0; let p = 1; for (let i = 0; i < r; i++) p *= (n - i); return p; }
  function nCr(n, r) { if (r < 0 || r > n) return 0; r = Math.min(r, n - r); let c = 1; for (let i = 0; i < r; i++) c = c * (n - i) / (i + 1); return Math.round(c); }
  function fact(n) { let f = 1; for (let i = 2; i <= n; i++) f *= i; return f; }
  function binomPMF(n, k, p) {
    if (k < 0 || k > n) return 0;
    if (p <= 0) return k === 0 ? 1 : 0;
    if (p >= 1) return k === n ? 1 : 0;
    const lc = lgamma(n + 1) - lgamma(k + 1) - lgamma(n - k + 1);
    return Math.exp(lc + k * Math.log(p) + (n - k) * Math.log(1 - p));
  }
  function poissonPMF(lam, k) { if (k < 0) return 0; return Math.exp(-lam + k * Math.log(lam) - lgamma(k + 1)); }
  function geomPMF(p, k) { if (k < 1) return 0; return Math.pow(1 - p, k - 1) * p; }
  function fmt(x) {
    if (!isFinite(x)) return "∞";
    if (Math.abs(x) >= 1e15) return x.toExponential(3);
    return Math.round(x).toLocaleString();
  }

  function accentOf(el) {
    const a = getComputedStyle(el).getPropertyValue("--accent").trim();
    return a || C.cyan;
  }

  /* ---- canvas helper ---- */
  function setup(canvas, h) {
    const dpr = window.devicePixelRatio || 1;
    const w = Math.max(260, canvas.clientWidth || canvas.parentElement.clientWidth || 600);
    canvas.width = w * dpr; canvas.height = h * dpr; canvas.style.height = h + "px";
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    return { ctx, w, h };
  }
  function el(tag, cls, html) { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }

  /* ---- shared bar chart ---- */
  function barChart(ctx, w, h, items, opts) {
    opts = opts || {};
    const padL = 38, padR = 12, padT = 14, padB = 30;
    const cw = w - padL - padR, ch = h - padT - padB;
    const maxV = opts.max || Math.max(0.0001, ...items.map((d) => Math.max(d.value, d.theo || 0)));
    const n = items.length;
    const gap = Math.min(10, cw / n * 0.25);
    const bw = (cw - gap * (n - 1)) / n;
    // gridlines
    ctx.strokeStyle = C.grid; ctx.lineWidth = 1; ctx.fillStyle = C.mute;
    ctx.font = '10px "JetBrains Mono", monospace'; ctx.textAlign = "right"; ctx.textBaseline = "middle";
    for (let i = 0; i <= 4; i++) {
      const y = padT + ch - (ch * i / 4);
      ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(w - padR, y); ctx.stroke();
      ctx.fillText((maxV * i / 4).toFixed(opts.dp != null ? opts.dp : 2), padL - 6, y);
    }
    // bars
    items.forEach((d, i) => {
      const x = padL + i * (bw + gap);
      const bh = Math.max(0, (d.value / maxV) * ch);
      const y = padT + ch - bh;
      const grad = ctx.createLinearGradient(0, y, 0, padT + ch);
      grad.addColorStop(0, opts.color); grad.addColorStop(1, opts.color + "33");
      ctx.fillStyle = grad;
      roundRect(ctx, x, y, bw, bh, Math.min(5, bw / 2)); ctx.fill();
      // theoretical marker
      if (d.theo != null) {
        const ty = padT + ch - (d.theo / maxV) * ch;
        ctx.fillStyle = "#ffffff"; ctx.globalAlpha = .9;
        ctx.fillRect(x - 1, ty - 1.5, bw + 2, 3); ctx.globalAlpha = 1;
      }
      // label
      ctx.fillStyle = C.dim; ctx.textAlign = "center"; ctx.textBaseline = "top";
      ctx.font = '10px "JetBrains Mono", monospace';
      if (n <= 22 || i % 2 === 0) ctx.fillText(d.label, x + bw / 2, padT + ch + 7);
    });
  }
  function roundRect(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2); if (h <= 0) { return; }
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }

  const WIDGETS = {};

  /* ============================================ COUNTING CALC */
  WIDGETS["counting-calc"] = function (root) {
    const acc = accentOf(root);
    root.appendChild(el("div", null, `
      <div class="ctrl-row" style="margin-bottom:6px">
        <div class="ctrl"><label>n (total) <span class="v" id="cc-n">8</span></label>
          <input type="range" id="cc-n-r" min="0" max="25" value="8"></div>
        <div class="ctrl"><label>r (chosen) <span class="v" id="cc-r">3</span></label>
          <input type="range" id="cc-r-r" min="0" max="25" value="3"></div>
      </div>`));
    const out = el("div", "calc-out");
    root.appendChild(out);
    root.appendChild(el("div", null, `
      <div class="ctrl" style="margin-top:18px;max-width:340px">
        <label>Multiplication rule — stages, comma separated</label>
        <input class="num-in" id="cc-stage" value="6,4,3,7" placeholder="e.g. 6,4,3,7">
      </div>
      <div class="calc-out" id="cc-stage-out" style="margin-top:10px"></div>`));

    const nR = root.querySelector("#cc-n-r"), rR = root.querySelector("#cc-r-r");
    const nV = root.querySelector("#cc-n"), rV = root.querySelector("#cc-r");
    function render() {
      let n = +nR.value, r = +rR.value;
      if (r > n) { r = n; rR.value = n; }
      rR.max = nR.value; nV.textContent = n; rV.textContent = r;
      out.innerHTML = `
        <div class="calc-line"><span class="k">n! &nbsp;(arrange all n)</span><span class="val">${fmt(fact(n))}</span></div>
        <div class="calc-line"><span class="k">P(n, r) = n!/(n−r)! &nbsp;(order matters)</span><span class="val">${fmt(nPr(n, r))}</span></div>
        <div class="calc-line"><span class="k">C(n, r) = n!/(r!(n−r)!) &nbsp;(order doesn't)</span><span class="val">${fmt(nCr(n, r))}</span></div>
        <div class="calc-line" style="border-style:dashed"><span class="k">overcount removed (÷ r!)</span><span class="val">${r > 0 ? "÷ " + fmt(fact(r)) : "÷ 1"}</span></div>`;
    }
    const stage = root.querySelector("#cc-stage"), sOut = root.querySelector("#cc-stage-out");
    function renderStage() {
      const parts = stage.value.split(/[,×x*\s]+/).map((s) => parseFloat(s)).filter((x) => !isNaN(x));
      const prod = parts.reduce((a, b) => a * b, 1);
      sOut.innerHTML = `<div class="calc-line"><span class="k">${parts.join(" × ") || "—"}</span><span class="val">${parts.length ? fmt(prod) : "—"}</span></div>`;
    }
    nR.oninput = render; rR.oninput = render; stage.oninput = renderStage;
    render(); renderStage();
  };

  /* ============================================ COIN — LLN */
  WIDGETS["coin-lln"] = function (root) {
    const acc = accentOf(root);
    root.appendChild(el("div", null, `
      <div class="ctrl-row">
        <button class="btn-run" id="lln-1">Flip ×1</button>
        <button class="btn-sm" id="lln-100">Flip ×100</button>
        <button class="btn-sm" id="lln-auto">▶ Auto-run</button>
        <button class="btn-sm" id="lln-reset">Reset</button>
      </div>`));
    const ro = el("div", "readout", `
      <div class="ro"><div class="rv" id="lln-flips">0</div><div class="rl">flips</div></div>
      <div class="ro"><div class="rv" id="lln-heads">0</div><div class="rl">heads</div></div>
      <div class="ro"><div class="rv" id="lln-prop">—</div><div class="rl">proportion</div></div>
      <div class="ro"><div class="rv" id="lln-dist">—</div><div class="rl">|p − 0.5|</div></div>`);
    root.appendChild(ro);
    const cv = el("canvas"); root.appendChild(cv);
    const lastFlip = el("div"); lastFlip.style.cssText = "margin-top:12px;font-family:var(--font-mono);font-size:13px;color:var(--text-dim)";
    root.appendChild(lastFlip);

    let flips = 0, heads = 0, hist = [], auto = null;
    function record() {
      const p = heads / flips;
      if (hist.length === 0 || flips % Math.max(1, Math.floor(flips / 400)) === 0 || flips < 50) {
        hist.push([flips, p]); if (hist.length > 600) hist.shift();
      } else { hist[hist.length - 1] = [flips, p]; }
    }
    function flip(n) {
      let face = "";
      for (let i = 0; i < n; i++) { const h = Math.random() < 0.5; if (h) heads++; flips++; face = h ? "H" : "T"; record(); }
      lastFlip.textContent = "last: " + (n === 1 ? (face === "H" ? "🪙 Heads" : "🪙 Tails") : n + " flips added");
      draw();
    }
    function reset() { flips = 0; heads = 0; hist = []; lastFlip.textContent = ""; stopAuto(); draw(); }
    function draw() {
      const { ctx, w, h } = setup(cv, 240);
      root.querySelector("#lln-flips").textContent = flips.toLocaleString();
      root.querySelector("#lln-heads").textContent = heads.toLocaleString();
      root.querySelector("#lln-prop").textContent = flips ? (heads / flips).toFixed(4) : "—";
      root.querySelector("#lln-dist").textContent = flips ? Math.abs(heads / flips - 0.5).toFixed(4) : "—";
      const padL = 40, padR = 12, padT = 12, padB = 22, cw = w - padL - padR, ch = h - padT - padB;
      // y grid 0..1
      ctx.strokeStyle = C.grid; ctx.fillStyle = C.mute; ctx.font = '10px "JetBrains Mono", monospace';
      ctx.textAlign = "right"; ctx.textBaseline = "middle";
      [0, .25, .5, .75, 1].forEach((v) => {
        const y = padT + ch - v * ch;
        ctx.strokeStyle = v === .5 ? "#3a4170" : C.grid; ctx.lineWidth = v === .5 ? 1.5 : 1;
        ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(w - padR, y); ctx.stroke();
        ctx.fillStyle = v === .5 ? acc : C.mute; ctx.fillText(v.toFixed(2), padL - 6, y);
      });
      ctx.fillStyle = acc; ctx.textAlign = "left"; ctx.fillText("true p = 0.5", padL + 6, padT + ch - .5 * ch - 9);
      if (hist.length > 1) {
        const maxN = hist[hist.length - 1][0];
        ctx.beginPath();
        hist.forEach((pt, i) => {
          const x = padL + (pt[0] / maxN) * cw, y = padT + ch - pt[1] * ch;
          i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
        });
        ctx.strokeStyle = acc; ctx.lineWidth = 2; ctx.shadowColor = acc; ctx.shadowBlur = 8; ctx.stroke(); ctx.shadowBlur = 0;
        const last = hist[hist.length - 1];
        const lx = padL + cw, ly = padT + ch - last[1] * ch;
        ctx.fillStyle = acc; ctx.beginPath(); ctx.arc(lx, ly, 4, 0, 7); ctx.fill();
      }
    }
    function stopAuto() { if (auto) cancelAnimationFrame(auto); auto = null; root.querySelector("#lln-auto").textContent = "▶ Auto-run"; }
    root.querySelector("#lln-1").onclick = () => flip(1);
    root.querySelector("#lln-100").onclick = () => flip(100);
    root.querySelector("#lln-reset").onclick = reset;
    root.querySelector("#lln-auto").onclick = function () {
      if (auto) { stopAuto(); return; }
      this.textContent = "⏸ Stop";
      const step = () => { flip(40); if (flips < 50000) auto = requestAnimationFrame(step); else stopAuto(); };
      step();
    };
    onResize(draw); draw();
  };

  /* ============================================ TWO-DICE SUM */
  WIDGETS["dice-sum"] = function (root) {
    const acc = accentOf(root);
    root.appendChild(el("div", null, `
      <div class="ctrl-row">
        <button class="btn-run" id="ds-1">Roll ×1</button>
        <button class="btn-sm" id="ds-100">Roll ×100</button>
        <button class="btn-sm" id="ds-auto">▶ Auto-run</button>
        <button class="btn-sm" id="ds-reset">Reset</button>
        <label style="display:flex;gap:8px;align-items:center;font-family:var(--font-mono);font-size:12px;color:var(--text-dim)">
          <input type="checkbox" id="ds-theo" checked> show theoretical</label>
      </div>`));
    const ro = el("div", "readout", `
      <div class="ro"><div class="rv" id="ds-rolls">0</div><div class="rl">rolls</div></div>
      <div class="ro"><div class="rv" id="ds-mode">—</div><div class="rl">most common</div></div>
      <div class="ro"><div class="rv" id="ds-last">—</div><div class="rl">last roll</div></div>`);
    root.appendChild(ro);
    const cv = el("canvas"); root.appendChild(cv);

    let counts = new Array(13).fill(0), rolls = 0, auto = null, lastA = 0, lastB = 0;
    const theoW = [0, 0, 1, 2, 3, 4, 5, 6, 5, 4, 3, 2, 1]; // ways to make sum index
    function roll(n) {
      for (let i = 0; i < n; i++) { lastA = 1 + (Math.random() * 6 | 0); lastB = 1 + (Math.random() * 6 | 0); counts[lastA + lastB]++; rolls++; }
      draw();
    }
    function reset() { counts = new Array(13).fill(0); rolls = 0; stop(); draw(); }
    function draw() {
      const { ctx, w, h } = setup(cv, 260);
      const showTheo = root.querySelector("#ds-theo").checked;
      const items = [];
      for (let s = 2; s <= 12; s++) {
        items.push({ label: "" + s, value: rolls ? counts[s] / rolls : 0, theo: showTheo ? theoW[s] / 36 : null });
      }
      barChart(ctx, w, h, items, { color: acc, max: 0.20, dp: 2 });
      root.querySelector("#ds-rolls").textContent = rolls.toLocaleString();
      let mx = 0, mi = 7; for (let s = 2; s <= 12; s++) if (counts[s] > mx) { mx = counts[s]; mi = s; }
      root.querySelector("#ds-mode").textContent = rolls ? mi : "—";
      root.querySelector("#ds-last").textContent = rolls ? (lastA + "+" + lastB + "=" + (lastA + lastB)) : "—";
    }
    function stop() { if (auto) cancelAnimationFrame(auto); auto = null; root.querySelector("#ds-auto").textContent = "▶ Auto-run"; }
    root.querySelector("#ds-1").onclick = () => roll(1);
    root.querySelector("#ds-100").onclick = () => roll(100);
    root.querySelector("#ds-reset").onclick = reset;
    root.querySelector("#ds-theo").onchange = draw;
    root.querySelector("#ds-auto").onclick = function () {
      if (auto) { stop(); return; } this.textContent = "⏸ Stop";
      const step = () => { roll(60); if (rolls < 100000) auto = requestAnimationFrame(step); else stop(); }; step();
    };
    onResize(draw); draw();
  };

  /* ============================================ VENN PLAYGROUND */
  WIDGETS["venn"] = function (root) {
    const acc = accentOf(root);
    const presets = [
      { id: "A", label: "A", regs: ["aonly", "both"] },
      { id: "B", label: "B", regs: ["bonly", "both"] },
      { id: "AandB", label: "A ∩ B", regs: ["both"] },
      { id: "AorB", label: "A ∪ B", regs: ["aonly", "bonly", "both"] },
      { id: "Ac", label: "Aᶜ", regs: ["bonly", "outside"] },
      { id: "AorBc", label: "(A ∪ B)ᶜ", regs: ["outside"] },
      { id: "AnotB", label: "A ∩ Bᶜ", regs: ["aonly"] },
      { id: "sym", label: "A △ B", regs: ["aonly", "bonly"] },
    ];
    const chips = el("div", "venn-toggles");
    presets.forEach((p) => { const b = el("button", "venn-chip", p.label); b.dataset.id = p.id; chips.appendChild(b); });
    root.appendChild(chips);
    const cv = el("canvas"); cv.style.maxWidth = "440px"; cv.style.margin = "0 auto"; root.appendChild(cv);
    const expr = el("div"); expr.style.cssText = "text-align:center;margin-top:12px;font-family:var(--font-mono);font-size:14px;color:var(--text-dim)";
    root.appendChild(expr);

    let active = new Set(["aonly", "both"]);
    let geo = {};
    function regionAt(mx, my) {
      const dA = Math.hypot(mx - geo.ax, my - geo.cy), dB = Math.hypot(mx - geo.bx, my - geo.cy);
      const inA = dA < geo.r, inB = dB < geo.r;
      if (inA && inB) return "both"; if (inA) return "aonly"; if (inB) return "bonly"; return "outside";
    }
    function matchPreset() {
      for (const p of presets) { if (p.regs.length === active.size && p.regs.every((r) => active.has(r))) return p.label; }
      return active.size === 0 ? "∅ (nothing selected)" : "custom region";
    }
    function syncChips() {
      const lbl = matchPreset();
      expr.innerHTML = "shaded: <b style='color:" + acc + "'>" + lbl + "</b>";
      chips.querySelectorAll(".venn-chip").forEach((b) => {
        const p = presets.find((x) => x.id === b.dataset.id);
        b.classList.toggle("on", p.regs.length === active.size && p.regs.every((r) => active.has(r)));
      });
    }
    function regionCanvas(W, H, region) {
      const c = document.createElement("canvas"); c.width = W; c.height = H; const x = c.getContext("2d");
      const A = () => { x.beginPath(); x.arc(geo.ax, geo.cy, geo.r, 0, 7); };
      const B = () => { x.beginPath(); x.arc(geo.bx, geo.cy, geo.r, 0, 7); };
      x.fillStyle = acc;
      if (region === "both") { x.save(); A(); x.clip(); B(); x.clip(); x.fillRect(0, 0, W, H); x.restore(); }
      else if (region === "aonly") { x.save(); A(); x.clip(); x.fillRect(0, 0, W, H); x.globalCompositeOperation = "destination-out"; B(); x.fill(); x.restore(); }
      else if (region === "bonly") { x.save(); B(); x.clip(); x.fillRect(0, 0, W, H); x.globalCompositeOperation = "destination-out"; A(); x.fill(); x.restore(); }
      else if (region === "outside") { x.save(); x.fillRect(0, 0, W, H); x.globalCompositeOperation = "destination-out"; A(); x.fill(); B(); x.fill(); x.restore(); }
      return c;
    }
    function draw() {
      const { ctx, w, h } = setup(cv, 300);
      geo = { r: Math.min(h * 0.34, w * 0.26), cy: h / 2, ax: 0, bx: 0 };
      geo.ax = w / 2 - geo.r * 0.62; geo.bx = w / 2 + geo.r * 0.62;
      // S box
      ctx.strokeStyle = C.line; ctx.lineWidth = 1.5; roundRect(ctx, 8, 8, w - 16, h - 16, 12); ctx.stroke();
      ctx.fillStyle = C.mute; ctx.font = '12px "JetBrains Mono", monospace'; ctx.textAlign = "left"; ctx.textBaseline = "top";
      ctx.fillText("S", 16, 14);
      // shaded regions
      ctx.globalAlpha = .42;
      active.forEach((reg) => ctx.drawImage(regionCanvas(w, h, reg), 0, 0));
      ctx.globalAlpha = 1;
      // outlines
      ctx.lineWidth = 2; ctx.strokeStyle = acc;
      ctx.beginPath(); ctx.arc(geo.ax, geo.cy, geo.r, 0, 7); ctx.stroke();
      ctx.beginPath(); ctx.arc(geo.bx, geo.cy, geo.r, 0, 7); ctx.stroke();
      ctx.fillStyle = "#fff"; ctx.font = '700 20px "Syne", sans-serif'; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText("A", geo.ax - geo.r * 0.55, geo.cy - geo.r * 0.6);
      ctx.fillText("B", geo.bx + geo.r * 0.55, geo.cy - geo.r * 0.6);
      syncChips();
    }
    cv.style.cursor = "pointer";
    cv.onclick = (e) => {
      const rect = cv.getBoundingClientRect();
      const reg = regionAt(e.clientX - rect.left, e.clientY - rect.top);
      active.has(reg) ? active.delete(reg) : active.add(reg); draw();
    };
    chips.querySelectorAll(".venn-chip").forEach((b) => b.onclick = () => {
      active = new Set(presets.find((p) => p.id === b.dataset.id).regs); draw();
    });
    onResize(draw); draw();
  };

  /* ============================================ BAYES MACHINE */
  WIDGETS["bayes"] = function (root) {
    const acc = accentOf(root);
    root.appendChild(el("div", null, `
      <div class="ctrl-row">
        <div class="ctrl"><label>Prevalence (have it) <span class="v" id="by-pv">1%</span></label>
          <input type="range" id="by-pv-r" min="0.1" max="50" step="0.1" value="1"></div>
        <div class="ctrl"><label>Sensitivity (true +) <span class="v" id="by-se">99%</span></label>
          <input type="range" id="by-se-r" min="50" max="100" step="0.5" value="99"></div>
        <div class="ctrl"><label>Specificity (true −) <span class="v" id="by-sp">95%</span></label>
          <input type="range" id="by-sp-r" min="50" max="100" step="0.5" value="95"></div>
      </div>`));
    const ro = el("div", "readout", `
      <div class="ro"><div class="rv" id="by-post">—</div><div class="rl">P(sick | positive)</div></div>
      <div class="ro"><div class="rv" id="by-pos">—</div><div class="rl">test positives / 1000</div></div>
      <div class="ro"><div class="rv" id="by-tp">—</div><div class="rl">true positives</div></div>
      <div class="ro"><div class="rv" id="by-fp">—</div><div class="rl">false positives</div></div>`);
    root.appendChild(ro);
    const waffle = el("div", "waffle"); for (let i = 0; i < 1000; i++) waffle.appendChild(document.createElement("i"));
    root.appendChild(waffle);
    root.appendChild(el("div", "legend", `
      <span><i style="background:var(--red)"></i> sick &amp; tests + (true positive)</span>
      <span><i style="background:var(--amber)"></i> healthy &amp; tests + (false positive)</span>
      <span><i style="background:#2c3350"></i> tests negative</span>`));

    const cells = waffle.querySelectorAll("i");
    const pv = root.querySelector("#by-pv-r"), se = root.querySelector("#by-se-r"), sp = root.querySelector("#by-sp-r");
    function render() {
      const prev = +pv.value / 100, sens = +se.value / 100, spec = +sp.value / 100;
      root.querySelector("#by-pv").textContent = (+pv.value) + "%";
      root.querySelector("#by-se").textContent = (+se.value) + "%";
      root.querySelector("#by-sp").textContent = (+sp.value) + "%";
      const post = (prev * sens) / (prev * sens + (1 - prev) * (1 - spec));
      const sick = Math.round(prev * 1000);
      const tp = Math.round(sick * sens);
      const fp = Math.round((1000 - sick) * (1 - spec));
      root.querySelector("#by-post").textContent = (post * 100).toFixed(1) + "%";
      root.querySelector("#by-pos").textContent = (tp + fp);
      root.querySelector("#by-tp").textContent = tp;
      root.querySelector("#by-fp").textContent = fp;
      // paint waffle: first tp red, next fp amber, rest neutral.  Shuffle-ish layout = interleave for visual spread
      cells.forEach((c, i) => { c.className = ""; });
      let painted = 0;
      // scatter true positives and false positives across the grid so the rarity is visible
      const idx = [...Array(1000).keys()];
      for (let i = 0; i < tp; i++) cells[idx[i]].className = "tp";
      for (let i = 0; i < fp; i++) cells[idx[tp + i]].className = "fp";
    }
    [pv, se, sp].forEach((s) => s.oninput = render);
    render();
  };

  /* ============================================ DISTRIBUTION EXPLORER */
  WIDGETS["dist-explorer"] = function (root, config) {
    const acc = accentOf(root);
    const startKind = config === "poisson" ? "poisson" : "binomial";
    root.appendChild(el("div", null, `
      <div class="seg" id="de-seg" style="margin-bottom:16px">
        <button data-k="binomial">Binomial</button>
        <button data-k="poisson">Poisson</button>
        <button data-k="geometric">Geometric</button>
      </div>
      <div class="ctrl-row" id="de-ctrls"></div>`));
    const ro = el("div", "readout", `
      <div class="ro"><div class="rv" id="de-mean">—</div><div class="rl">mean E[X]</div></div>
      <div class="ro"><div class="rv" id="de-var">—</div><div class="rl">variance</div></div>
      <div class="ro"><div class="rv" id="de-sd">—</div><div class="rl">std dev</div></div>
      <div class="ro"><div class="rv" id="de-mode">—</div><div class="rl">most likely</div></div>`);
    root.appendChild(ro);
    const cv = el("canvas"); root.appendChild(cv);
    const ctrls = root.querySelector("#de-ctrls");
    let kind = startKind;
    const state = { n: 20, p: 0.4, lam: 4, gp: 0.3 };

    function buildCtrls() {
      if (kind === "binomial") ctrls.innerHTML = `
        <div class="ctrl"><label>n (trials) <span class="v" id="de-n">${state.n}</span></label>
          <input type="range" id="de-n-r" min="1" max="50" value="${state.n}"></div>
        <div class="ctrl"><label>p (success) <span class="v" id="de-p">${state.p.toFixed(2)}</span></label>
          <input type="range" id="de-p-r" min="0.01" max="0.99" step="0.01" value="${state.p}"></div>`;
      else if (kind === "poisson") ctrls.innerHTML = `
        <div class="ctrl"><label>λ (avg rate) <span class="v" id="de-l">${state.lam.toFixed(1)}</span></label>
          <input type="range" id="de-l-r" min="0.2" max="25" step="0.1" value="${state.lam}"></div>`;
      else ctrls.innerHTML = `
        <div class="ctrl"><label>p (success) <span class="v" id="de-gp">${state.gp.toFixed(2)}</span></label>
          <input type="range" id="de-gp-r" min="0.05" max="0.95" step="0.01" value="${state.gp}"></div>`;
      ctrls.querySelectorAll("input").forEach((i) => i.oninput = onInput);
    }
    function onInput(e) {
      const id = e.target.id;
      if (id === "de-n-r") { state.n = +e.target.value; root.querySelector("#de-n").textContent = state.n; }
      if (id === "de-p-r") { state.p = +e.target.value; root.querySelector("#de-p").textContent = state.p.toFixed(2); }
      if (id === "de-l-r") { state.lam = +e.target.value; root.querySelector("#de-l").textContent = state.lam.toFixed(1); }
      if (id === "de-gp-r") { state.gp = +e.target.value; root.querySelector("#de-gp").textContent = state.gp.toFixed(2); }
      draw();
    }
    function draw() {
      const { ctx, w, h } = setup(cv, 280);
      let items = [], mean, vari, modeK = 0, modeP = -1;
      if (kind === "binomial") {
        for (let k = 0; k <= state.n; k++) { const pk = binomPMF(state.n, k, state.p); items.push({ label: "" + k, value: pk }); if (pk > modeP) { modeP = pk; modeK = k; } }
        mean = state.n * state.p; vari = state.n * state.p * (1 - state.p);
      } else if (kind === "poisson") {
        const kmax = Math.min(40, Math.ceil(state.lam + 4 * Math.sqrt(state.lam) + 3));
        for (let k = 0; k <= kmax; k++) { const pk = poissonPMF(state.lam, k); items.push({ label: "" + k, value: pk }); if (pk > modeP) { modeP = pk; modeK = k; } }
        mean = state.lam; vari = state.lam;
      } else {
        const kmax = Math.min(40, Math.ceil(Math.log(0.01) / Math.log(1 - state.gp)) + 1);
        for (let k = 1; k <= kmax; k++) { const pk = geomPMF(state.gp, k); items.push({ label: "" + k, value: pk }); if (pk > modeP) { modeP = pk; modeK = k; } }
        mean = 1 / state.gp; vari = (1 - state.gp) / (state.gp * state.gp);
      }
      barChart(ctx, w, h, items, { color: acc, dp: 2 });
      root.querySelector("#de-mean").textContent = mean.toFixed(2);
      root.querySelector("#de-var").textContent = vari.toFixed(2);
      root.querySelector("#de-sd").textContent = Math.sqrt(vari).toFixed(2);
      root.querySelector("#de-mode").textContent = modeK;
    }
    root.querySelectorAll("#de-seg button").forEach((b) => {
      b.classList.toggle("on", b.dataset.k === kind);
      b.onclick = () => { kind = b.dataset.k; root.querySelectorAll("#de-seg button").forEach((x) => x.classList.toggle("on", x.dataset.k === kind)); buildCtrls(); draw(); };
    });
    buildCtrls(); onResize(draw); draw();
  };

  /* ============================================ EXPECTATION SPINNER */
  WIDGETS["expectation"] = function (root) {
    const acc = accentOf(root);
    root.appendChild(el("div", null, `
      <div style="font-family:var(--font-mono);font-size:12px;color:var(--text-dim);margin-bottom:8px">prize wheel — edit values & probabilities (auto-normalised)</div>
      <div class="jt-wrap"><table class="jtable" id="ex-tbl">
        <tr><th>outcome value</th><th>weight</th></tr>
        ${[100, 50, 0, -50].map((v) => `<tr><td><input value="${v}"></td><td><input value="1"></td></tr>`).join("")}
      </table></div>
      <div class="ctrl-row" style="margin-top:14px">
        <button class="btn-run" id="ex-spin">▶ Spin ×2000</button>
        <button class="btn-sm" id="ex-reset">Reset runs</button>
      </div>`));
    const ro = el("div", "readout", `
      <div class="ro"><div class="rv" id="ex-ev">—</div><div class="rl">theoretical E[X]</div></div>
      <div class="ro"><div class="rv" id="ex-avg">—</div><div class="rl">running average</div></div>
      <div class="ro"><div class="rv" id="ex-var">—</div><div class="rl">variance</div></div>
      <div class="ro"><div class="rv" id="ex-spins">0</div><div class="rl">spins</div></div>`);
    root.appendChild(ro);
    const cv = el("canvas"); root.appendChild(cv);

    let spins = 0, sum = 0, hist = [], anim = null, EV = 0;
    function readModel() {
      const rows = [...root.querySelectorAll("#ex-tbl tr")].slice(1);
      const vals = [], ws = [];
      rows.forEach((r) => { const i = r.querySelectorAll("input"); const v = parseFloat(i[0].value) || 0; const w = Math.max(0, parseFloat(i[1].value) || 0); vals.push(v); ws.push(w); });
      const tot = ws.reduce((a, b) => a + b, 0) || 1; const probs = ws.map((w) => w / tot);
      EV = vals.reduce((a, v, i) => a + v * probs[i], 0);
      const EX2 = vals.reduce((a, v, i) => a + v * v * probs[i], 0);
      return { vals, probs, EV, vari: EX2 - EV * EV };
    }
    function sample(m) { const r = Math.random(); let c = 0; for (let i = 0; i < m.probs.length; i++) { c += m.probs[i]; if (r <= c) return m.vals[i]; } return m.vals[m.vals.length - 1]; }
    function draw() {
      const m = readModel();
      root.querySelector("#ex-ev").textContent = m.EV.toFixed(2);
      root.querySelector("#ex-var").textContent = m.vari.toFixed(1);
      root.querySelector("#ex-avg").textContent = spins ? (sum / spins).toFixed(2) : "—";
      root.querySelector("#ex-spins").textContent = spins.toLocaleString();
      const { ctx, w, h } = setup(cv, 220);
      const padL = 44, padR = 12, padT = 12, padB = 22, cw = w - padL - padR, ch = h - padT - padB;
      const allV = [...hist.map((p) => p[1]), m.EV];
      let lo = Math.min(...allV), hi = Math.max(...allV); if (lo === hi) { lo -= 1; hi += 1; }
      const pad = (hi - lo) * 0.15; lo -= pad; hi += pad;
      const Y = (v) => padT + ch - ((v - lo) / (hi - lo)) * ch;
      ctx.strokeStyle = C.grid; ctx.fillStyle = C.mute; ctx.font = '10px "JetBrains Mono", monospace'; ctx.textAlign = "right"; ctx.textBaseline = "middle";
      for (let i = 0; i <= 4; i++) { const v = lo + (hi - lo) * i / 4, y = Y(v); ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(w - padR, y); ctx.stroke(); ctx.fillText(v.toFixed(0), padL - 6, y); }
      // E[X] reference
      const ey = Y(m.EV); ctx.strokeStyle = acc; ctx.setLineDash([5, 4]); ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(padL, ey); ctx.lineTo(w - padR, ey); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = acc; ctx.textAlign = "left"; ctx.fillText("E[X]=" + m.EV.toFixed(2), padL + 6, ey - 9);
      if (hist.length > 1) {
        const maxN = hist[hist.length - 1][0];
        ctx.beginPath(); hist.forEach((p, i) => { const x = padL + (p[0] / maxN) * cw, y = Y(p[1]); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
        ctx.strokeStyle = "#fff"; ctx.globalAlpha = .85; ctx.lineWidth = 2; ctx.stroke(); ctx.globalAlpha = 1;
      }
    }
    function spin() {
      const m = readModel(); stop();
      const target = spins + 2000;
      const step = () => {
        for (let i = 0; i < 40 && spins < target; i++) { sum += sample(m); spins++; if (spins % 5 === 0 || spins < 30) { hist.push([spins, sum / spins]); if (hist.length > 500) hist.shift(); } }
        draw(); if (spins < target) anim = requestAnimationFrame(step);
      }; step();
    }
    function stop() { if (anim) cancelAnimationFrame(anim); anim = null; }
    function reset() { spins = 0; sum = 0; hist = []; stop(); draw(); }
    root.querySelector("#ex-spin").onclick = spin;
    root.querySelector("#ex-reset").onclick = reset;
    root.querySelectorAll("#ex-tbl input").forEach((i) => i.oninput = () => { reset(); });
    onResize(draw); draw();
  };

  /* ============================================ PMF -> CDF */
  WIDGETS["pmf-cdf"] = function (root) {
    const acc = accentOf(root);
    const init = [10, 25, 35, 20, 8, 2];
    root.appendChild(el("div", null, `
      <div style="font-family:var(--font-mono);font-size:12px;color:var(--text-dim);margin-bottom:10px">drag the weights for X = 0…5 — the PMF (bars) auto-normalises and the CDF (line) accumulates.</div>
      <div class="ctrl-row" id="pc-ctrls"></div>`));
    const cv = el("canvas"); root.appendChild(cv);
    const ro = el("div", "readout", `
      <div class="ro"><div class="rv" id="pc-mean">—</div><div class="rl">E[X]</div></div>
      <div class="ro"><div class="rv" id="pc-var">—</div><div class="rl">variance</div></div>
      <div class="ro"><div class="rv" id="pc-check">—</div><div class="rl">Σ P(x)</div></div>`);
    root.appendChild(ro);
    const ctrls = root.querySelector("#pc-ctrls");
    init.forEach((v, i) => {
      const c = el("div", "ctrl"); c.style.minWidth = "92px";
      c.innerHTML = `<label>P(X=${i}) <span class="v" id="pc-v${i}"></span></label><input type="range" min="0" max="100" value="${v}" id="pc-r${i}">`;
      ctrls.appendChild(c);
    });
    function draw() {
      const w_ = init.map((_, i) => +root.querySelector("#pc-r" + i).value);
      const tot = w_.reduce((a, b) => a + b, 0) || 1;
      const p = w_.map((x) => x / tot);
      p.forEach((pi, i) => root.querySelector("#pc-v" + i).textContent = pi.toFixed(2));
      const mean = p.reduce((a, pi, i) => a + i * pi, 0);
      const ex2 = p.reduce((a, pi, i) => a + i * i * pi, 0);
      root.querySelector("#pc-mean").textContent = mean.toFixed(2);
      root.querySelector("#pc-var").textContent = (ex2 - mean * mean).toFixed(2);
      root.querySelector("#pc-check").textContent = "1.00";
      const { ctx, w, h } = setup(cv, 280);
      const padL = 38, padR = 14, padT = 14, padB = 28, cw = w - padL - padR, ch = h - padT - padB;
      ctx.strokeStyle = C.grid; ctx.fillStyle = C.mute; ctx.font = '10px "JetBrains Mono", monospace'; ctx.textAlign = "right"; ctx.textBaseline = "middle";
      for (let i = 0; i <= 4; i++) { const y = padT + ch - ch * i / 4; ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(w - padR, y); ctx.stroke(); ctx.fillText((i / 4).toFixed(2), padL - 6, y); }
      const n = p.length, gap = 14, bw = (cw - gap * (n - 1)) / n;
      // PMF bars
      p.forEach((pi, i) => {
        const x = padL + i * (bw + gap), bh = pi * ch, y = padT + ch - bh;
        const g = ctx.createLinearGradient(0, y, 0, padT + ch); g.addColorStop(0, acc); g.addColorStop(1, acc + "22");
        ctx.fillStyle = g; roundRect(ctx, x, y, bw, bh, 5); ctx.fill();
        ctx.fillStyle = C.dim; ctx.textAlign = "center"; ctx.textBaseline = "top"; ctx.fillText("" + i, x + bw / 2, padT + ch + 7);
      });
      // CDF staircase
      let cum = 0; ctx.strokeStyle = "#fff"; ctx.lineWidth = 2; ctx.globalAlpha = .92; ctx.beginPath();
      const xc = (i) => padL + i * (bw + gap) + bw / 2;
      ctx.moveTo(padL, padT + ch);
      p.forEach((pi, i) => {
        const y0 = padT + ch - cum * ch; cum += pi; const y1 = padT + ch - cum * ch;
        ctx.lineTo(xc(i), y0); ctx.lineTo(xc(i), y1);
        if (i < n - 1) ctx.lineTo(xc(i + 1), y1);
      });
      ctx.lineTo(w - padR, padT + ch - cum * ch); ctx.stroke();
      ctx.globalAlpha = 1;
      // CDF dots
      cum = 0; p.forEach((pi, i) => { cum += pi; ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(xc(i), padT + ch - cum * ch, 3.5, 0, 7); ctx.fill(); });
      ctx.fillStyle = "#fff"; ctx.textAlign = "right"; ctx.textBaseline = "top"; ctx.font = '10px "JetBrains Mono", monospace';
      ctx.fillText("— CDF F(x)", w - padR, padT);
      ctx.fillStyle = acc; ctx.fillText("▮ PMF p(x)", w - padR, padT + 14);
    }
    init.forEach((_, i) => root.querySelector("#pc-r" + i).oninput = draw);
    onResize(draw); draw();
  };

  /* ============================================ JOINT TABLE */
  WIDGETS["joint"] = function (root) {
    const acc = accentOf(root);
    const Xs = [1, 2, 3], Ys = [1, 2, 3];
    const data = [[0.2, 0.2, 0], [0, 0.1, 0.2], [0.1, 0, 0.2]]; // rows = Y, cols = X
    const wrap = el("div", "jt-wrap"); root.appendChild(wrap);
    root.appendChild(el("div", null, `
      <div class="ctrl-row" style="margin-top:14px;align-items:center">
        <div class="ctrl" style="min-width:120px"><label>P( X = <span class="v" id="jq-x">?</span> | Y = <span class="v" id="jq-y">?</span> )</label>
          <div style="display:flex;gap:8px">
            <select class="num-in" id="jq-xs">${Xs.map((x) => `<option>${x}</option>`).join("")}</select>
            <select class="num-in" id="jq-ys">${Ys.map((y) => `<option>${y}</option>`).join("")}</select>
          </div></div>
        <button class="btn-sm" id="jt-norm">Normalise to 1</button>
      </div>`));
    const ro = el("div", "readout", `
      <div class="ro"><div class="rv" id="jt-sum">—</div><div class="rl">Σ total</div></div>
      <div class="ro"><div class="rv" id="jt-cond">—</div><div class="rl">conditional</div></div>
      <div class="ro" style="min-width:170px"><div class="rv" id="jt-ind" style="font-size:18px">—</div><div class="rl">independent?</div></div>`);
    root.appendChild(ro);

    function build() {
      let html = `<table class="jtable"><tr><th class="corner">P(x,y)</th>${Xs.map((x) => `<th>X=${x}</th>`).join("")}<th class="marg">P(Y)</th></tr>`;
      Ys.forEach((y, r) => {
        html += `<tr><th>Y=${y}</th>`;
        Xs.forEach((x, c) => { html += `<td><input data-r="${r}" data-c="${c}" value="${data[r][c]}"></td>`; });
        html += `<td class="marg" id="my${r}">—</td></tr>`;
      });
      html += `<tr><th class="marg">P(X)</th>${Xs.map((x, c) => `<td class="marg" id="mx${c}">—</td>`).join("")}<td class="marg" id="mtot">—</td></tr></table>`;
      wrap.innerHTML = html;
      wrap.querySelectorAll("input").forEach((i) => i.oninput = () => { data[+i.dataset.r][+i.dataset.c] = parseFloat(i.value) || 0; calc(); });
    }
    function calc() {
      const mY = Ys.map((_, r) => data[r].reduce((a, b) => a + b, 0));
      const mX = Xs.map((_, c) => Ys.reduce((a, _, r) => a + data[r][c], 0));
      const tot = mX.reduce((a, b) => a + b, 0);
      Ys.forEach((_, r) => root.querySelector("#my" + r).textContent = mY[r].toFixed(2));
      Xs.forEach((_, c) => root.querySelector("#mx" + c).textContent = mX[c].toFixed(2));
      root.querySelector("#mtot").textContent = tot.toFixed(2);
      root.querySelector("#jt-sum").textContent = tot.toFixed(2);
      // conditional
      const qx = +root.querySelector("#jq-xs").value, qy = +root.querySelector("#jq-ys").value;
      root.querySelector("#jq-x").textContent = qx; root.querySelector("#jq-y").textContent = qy;
      const ci = Xs.indexOf(qx), ri = Ys.indexOf(qy);
      const cond = mY[ri] > 0 ? data[ri][ci] / mY[ri] : NaN;
      root.querySelector("#jt-cond").textContent = isNaN(cond) ? "—" : cond.toFixed(3);
      // independence (only meaningful if normalised)
      let indep = Math.abs(tot - 1) < 0.02;
      if (indep) { for (let r = 0; r < Ys.length; r++) for (let c = 0; c < Xs.length; c++) { if (Math.abs(data[r][c] - mX[c] * mY[r]) > 0.005) indep = false; } }
      const ind = root.querySelector("#jt-ind");
      if (Math.abs(tot - 1) >= 0.02) { ind.textContent = "normalise first"; ind.style.color = C.amber; }
      else { ind.textContent = indep ? "✓ independent" : "✗ dependent"; ind.style.color = indep ? C.green : C.red; }
    }
    root.querySelector("#jt-norm").onclick = () => {
      const tot = Ys.reduce((a, _, r) => a + data[r].reduce((x, y) => x + y, 0), 0) || 1;
      for (let r = 0; r < Ys.length; r++) for (let c = 0; c < Xs.length; c++) data[r][c] = +(data[r][c] / tot).toFixed(4);
      build(); calc();
    };
    root.querySelector("#jq-xs").onchange = calc; root.querySelector("#jq-ys").onchange = calc;
    build(); calc();
  };

  /* ============================ continuous-math helpers ============================ */
  function erf(x) { const s = x < 0 ? -1 : 1; x = Math.abs(x); const t = 1 / (1 + 0.3275911 * x); const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x); return s * y; }
  function normCDF(x, mu, sd) { return 0.5 * (1 + erf((x - mu) / (sd * Math.SQRT2))); }
  function normPDF(x, mu, sd) { return Math.exp(-0.5 * ((x - mu) / sd) * ((x - mu) / sd)) / (sd * Math.sqrt(2 * Math.PI)); }
  function gauss() { let u = 0, v = 0; while (u === 0) u = Math.random(); while (v === 0) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }

  // generic continuous-curve plot with optional shaded interval + vertical marks
  function contPlot(cv, fn, xmin, xmax, opts) {
    opts = opts || {};
    const { ctx, w, h } = setup(cv, opts.h || 250);
    const padL = 42, padR = 14, padT = 14, padB = 28, cw = w - padL - padR, ch = h - padT - padB;
    const N = 260, pts = []; let ymax = 0;
    for (let i = 0; i <= N; i++) { const x = xmin + (xmax - xmin) * i / N; const y = Math.max(0, fn(x)); pts.push([x, y]); if (y > ymax) ymax = y; }
    ymax = opts.ymax || ymax * 1.18 || 1;
    const X = (x) => padL + ((x - xmin) / (xmax - xmin)) * cw;
    const Y = (y) => padT + ch - (y / ymax) * ch;
    ctx.strokeStyle = C.grid; ctx.fillStyle = C.mute; ctx.font = '10px "JetBrains Mono", monospace';
    ctx.textAlign = "center"; ctx.textBaseline = "top";
    for (let i = 0; i <= 5; i++) { const x = xmin + (xmax - xmin) * i / 5; ctx.beginPath(); ctx.moveTo(X(x), padT); ctx.lineTo(X(x), padT + ch); ctx.stroke(); ctx.fillText((Math.round(x * 100) / 100), X(x), padT + ch + 6); }
    // shade
    if (opts.shade) {
      const [lo, hi] = opts.shade;
      ctx.beginPath(); ctx.moveTo(X(Math.max(lo, xmin)), Y(0));
      for (let i = 0; i <= N; i++) { const x = pts[i][0]; if (x >= lo && x <= hi) ctx.lineTo(X(x), Y(pts[i][1])); }
      ctx.lineTo(X(Math.min(hi, xmax)), Y(0)); ctx.closePath();
      ctx.fillStyle = opts.color + "44"; ctx.fill();
    }
    // marks (vertical dashed lines)
    (opts.marks || []).forEach((m) => { ctx.strokeStyle = m.c || C.mute; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.moveTo(X(m.x), padT); ctx.lineTo(X(m.x), padT + ch); ctx.stroke(); ctx.setLineDash([]); if (m.label) { ctx.fillStyle = m.c || C.mute; ctx.textAlign = "center"; ctx.fillText(m.label, X(m.x), padT + 1); } });
    // curve
    ctx.beginPath(); pts.forEach((p, i) => { i ? ctx.lineTo(X(p[0]), Y(p[1])) : ctx.moveTo(X(p[0]), Y(p[1])); });
    ctx.strokeStyle = opts.color; ctx.lineWidth = 2.4; ctx.shadowColor = opts.color; ctx.shadowBlur = 8; ctx.stroke(); ctx.shadowBlur = 0;
    return { X, Y, ctx, w, h };
  }
  function quantile(a, q) { const p = (a.length - 1) * q, b = Math.floor(p), r = p - b; return a[b + 1] !== undefined ? a[b] + r * (a[b + 1] - a[b]) : a[b]; }

  /* ============================================ CONTINUOUS DIST */
  WIDGETS["cont-dist"] = function (root, config) {
    const acc = accentOf(root);
    let kind = config === "exponential" ? "exp" : "uniform";
    const st = { a: 2, b: 8, lam: 0.5, lo: 3, hi: 6 };
    root.appendChild(el("div", null, '<div class="seg" id="cd-seg" style="margin-bottom:14px"><button data-k="uniform">Uniform</button><button data-k="exp">Exponential</button></div><div class="ctrl-row" id="cd-ctrls"></div>'));
    const ro = el("div", "readout", '<div class="ro"><div class="rv" id="cd-mean">—</div><div class="rl">mean</div></div><div class="ro"><div class="rv" id="cd-var">—</div><div class="rl">variance</div></div><div class="ro"><div class="rv" id="cd-prob">—</div><div class="rl">P(lo ≤ X ≤ hi)</div></div>');
    root.appendChild(ro);
    const cv = el("canvas"); root.appendChild(cv);
    const ctrls = root.querySelector("#cd-ctrls");

    function dom() { return kind === "uniform" ? [st.a - 1, st.b + 1] : [0, Math.max(6, 6 / st.lam)]; }
    function buildCtrls() {
      const [dlo, dhi] = dom();
      if (kind === "uniform") ctrls.innerHTML =
        '<div class="ctrl"><label>a <span class="v" id="cd-a">' + st.a + '</span></label><input type="range" id="cd-a-r" min="0" max="9" step="0.5" value="' + st.a + '"></div>' +
        '<div class="ctrl"><label>b <span class="v" id="cd-b">' + st.b + '</span></label><input type="range" id="cd-b-r" min="1" max="10" step="0.5" value="' + st.b + '"></div>';
      else ctrls.innerHTML = '<div class="ctrl"><label>λ (rate) <span class="v" id="cd-l">' + st.lam.toFixed(2) + '</span></label><input type="range" id="cd-l-r" min="0.1" max="2" step="0.05" value="' + st.lam + '"></div>';
      ctrls.innerHTML += '<div class="ctrl"><label>area from <span class="v" id="cd-lo">' + st.lo + '</span></label><input type="range" id="cd-lo-r" min="' + dlo + '" max="' + dhi + '" step="0.1" value="' + st.lo + '"></div>' +
        '<div class="ctrl"><label>area to <span class="v" id="cd-hi">' + st.hi + '</span></label><input type="range" id="cd-hi-r" min="' + dlo + '" max="' + dhi + '" step="0.1" value="' + st.hi + '"></div>';
      ctrls.querySelectorAll("input").forEach((i) => i.oninput = onInput);
    }
    function onInput(e) {
      const id = e.target.id, val = +e.target.value;
      if (id === "cd-a-r") st.a = Math.min(val, st.b - 0.5);
      if (id === "cd-b-r") st.b = Math.max(val, st.a + 0.5);
      if (id === "cd-l-r") st.lam = val;
      if (id === "cd-lo-r") st.lo = Math.min(val, st.hi);
      if (id === "cd-hi-r") st.hi = Math.max(val, st.lo);
      if (id === "cd-a-r" || id === "cd-b-r" || id === "cd-l-r") buildCtrls();
      draw();
    }
    function pdf(x) { if (kind === "uniform") return (x >= st.a && x <= st.b) ? 1 / (st.b - st.a) : 0; return x >= 0 ? st.lam * Math.exp(-st.lam * x) : 0; }
    function draw() {
      const [dlo, dhi] = dom();
      contPlot(cv, pdf, dlo, dhi, { color: acc, shade: [st.lo, st.hi] });
      let mean, vari, prob;
      if (kind === "uniform") { mean = (st.a + st.b) / 2; vari = (st.b - st.a) ** 2 / 12; prob = (Math.min(st.hi, st.b) - Math.max(st.lo, st.a)) / (st.b - st.a); prob = Math.max(0, prob); }
      else { mean = 1 / st.lam; vari = 1 / (st.lam * st.lam); prob = Math.exp(-st.lam * Math.max(0, st.lo)) - Math.exp(-st.lam * Math.max(0, st.hi)); }
      root.querySelector("#cd-mean").textContent = mean.toFixed(2);
      root.querySelector("#cd-var").textContent = vari.toFixed(2);
      root.querySelector("#cd-prob").textContent = prob.toFixed(3);
      ["a", "b", "l", "lo", "hi"].forEach((k) => { const e = root.querySelector("#cd-" + k); if (e) e.textContent = k === "l" ? st.lam.toFixed(2) : st[k === "lo" ? "lo" : k === "hi" ? "hi" : k]; });
    }
    root.querySelectorAll("#cd-seg button").forEach((b) => { b.classList.toggle("on", b.dataset.k === kind); b.onclick = () => { kind = b.dataset.k; st.lo = kind === "uniform" ? 3 : 0.5; st.hi = kind === "uniform" ? 6 : 2; root.querySelectorAll("#cd-seg button").forEach((x) => x.classList.toggle("on", x.dataset.k === kind)); buildCtrls(); draw(); }; });
    buildCtrls(); onResize(draw); draw();
  };

  /* ============================================ NORMAL DIST */
  WIDGETS["normal"] = function (root) {
    const acc = accentOf(root);
    const st = { mu: 0, sd: 1, lo: -1, hi: 1 };
    root.appendChild(el("div", null,
      '<div class="ctrl-row">' +
      '<div class="ctrl"><label>μ (mean) <span class="v" id="n-mu">0</span></label><input type="range" id="n-mu-r" min="-5" max="5" step="0.5" value="0"></div>' +
      '<div class="ctrl"><label>σ (std dev) <span class="v" id="n-sd">1.0</span></label><input type="range" id="n-sd-r" min="0.4" max="4" step="0.1" value="1"></div>' +
      '<button class="btn-sm" id="n-std" style="align-self:flex-end">↺ standardize (Z)</button>' +
      "</div>" +
      '<div class="ctrl-row" style="margin-top:6px">' +
      '<div class="ctrl"><label>shade from <span class="v" id="n-lo">-1</span></label><input type="range" id="n-lo-r" min="-12" max="12" step="0.1" value="-1"></div>' +
      '<div class="ctrl"><label>shade to <span class="v" id="n-hi">1</span></label><input type="range" id="n-hi-r" min="-12" max="12" step="0.1" value="1"></div>' +
      "</div>"));
    const ro = el("div", "readout",
      '<div class="ro"><div class="rv" id="n-prob">—</div><div class="rl">P(lo ≤ X ≤ hi)</div></div>' +
      '<div class="ro"><div class="rv" id="n-zlo">—</div><div class="rl">z(lo)</div></div>' +
      '<div class="ro"><div class="rv" id="n-zhi">—</div><div class="rl">z(hi)</div></div>' +
      '<div class="ro"><div class="rv" id="n-68">—</div><div class="rl">within μ±σ</div></div>');
    root.appendChild(ro);
    const cv = el("canvas"); root.appendChild(cv);
    root.appendChild(el("div", "curve-legend", '<span><i style="background:' + acc + '"></i> density f(x)</span><span><i style="background:' + acc + '88"></i> shaded P</span><span><i style="background:#6f7398"></i> μ±σ, μ±2σ</span>'));
    const ids = ["mu", "sd", "lo", "hi"];
    function draw() {
      root.querySelector("#n-mu").textContent = st.mu; root.querySelector("#n-sd").textContent = st.sd.toFixed(1);
      root.querySelector("#n-lo").textContent = st.lo.toFixed(1); root.querySelector("#n-hi").textContent = st.hi.toFixed(1);
      const xmin = st.mu - 4 * st.sd, xmax = st.mu + 4 * st.sd;
      contPlot(cv, (x) => normPDF(x, st.mu, st.sd), xmin, xmax, {
        color: acc, shade: [st.lo, st.hi],
        marks: [{ x: st.mu - st.sd, c: "#6f7398" }, { x: st.mu + st.sd, c: "#6f7398" }, { x: st.mu - 2 * st.sd, c: "#454c70" }, { x: st.mu + 2 * st.sd, c: "#454c70" }],
      });
      const p = normCDF(st.hi, st.mu, st.sd) - normCDF(st.lo, st.mu, st.sd);
      root.querySelector("#n-prob").textContent = p.toFixed(4);
      root.querySelector("#n-zlo").textContent = ((st.lo - st.mu) / st.sd).toFixed(2);
      root.querySelector("#n-zhi").textContent = ((st.hi - st.mu) / st.sd).toFixed(2);
      root.querySelector("#n-68").textContent = ((normCDF(st.mu + st.sd, st.mu, st.sd) - normCDF(st.mu - st.sd, st.mu, st.sd)) * 100).toFixed(1) + "%";
    }
    root.querySelector("#n-mu-r").oninput = (e) => { st.mu = +e.target.value; draw(); };
    root.querySelector("#n-sd-r").oninput = (e) => { st.sd = +e.target.value; draw(); };
    root.querySelector("#n-lo-r").oninput = (e) => { st.lo = Math.min(+e.target.value, st.hi); draw(); };
    root.querySelector("#n-hi-r").oninput = (e) => { st.hi = Math.max(+e.target.value, st.lo); draw(); };
    root.querySelector("#n-std").onclick = () => { st.mu = 0; st.sd = 1; st.lo = -1; st.hi = 1; root.querySelector("#n-mu-r").value = 0; root.querySelector("#n-sd-r").value = 1; root.querySelector("#n-lo-r").value = -1; root.querySelector("#n-hi-r").value = 1; draw(); };
    onResize(draw); draw();
  };

  /* ============================================ BOX PLOT + DISPERSION */
  WIDGETS["boxplot"] = function (root) {
    const acc = accentOf(root);
    root.appendChild(el("div", null,
      '<div class="ctrl" style="max-width:520px"><label>data set (comma separated)</label><input class="num-in" id="bp-data" value="7, 8, 8, 9, 10, 10, 11, 12, 13, 14, 15, 21"></div>' +
      '<div class="ctrl-row" style="margin-top:10px"><button class="btn-sm" id="bp-rand">🎲 random data</button></div>'));
    const ro = el("div", "readout",
      '<div class="ro"><div class="rv" id="bp-med">—</div><div class="rl">median</div></div>' +
      '<div class="ro"><div class="rv" id="bp-q1">—</div><div class="rl">Q1</div></div>' +
      '<div class="ro"><div class="rv" id="bp-q3">—</div><div class="rl">Q3</div></div>' +
      '<div class="ro"><div class="rv" id="bp-iqr">—</div><div class="rl">IQR</div></div>' +
      '<div class="ro"><div class="rv" id="bp-mean">—</div><div class="rl">mean</div></div>' +
      '<div class="ro"><div class="rv" id="bp-sd">—</div><div class="rl">std dev</div></div>' +
      '<div class="ro"><div class="rv" id="bp-range">—</div><div class="rl">range</div></div>');
    root.appendChild(ro);
    const cv = el("canvas"); root.appendChild(cv);
    const input = root.querySelector("#bp-data");
    function draw() {
      const a = input.value.split(/[, \n]+/).map((x) => parseFloat(x)).filter((x) => !isNaN(x)).sort((p, q) => p - q);
      if (a.length < 3) return;
      const q1 = quantile(a, .25), med = quantile(a, .5), q3 = quantile(a, .75), iqr = q3 - q1;
      const lo = q1 - 1.5 * iqr, hi = q3 + 1.5 * iqr;
      const out = a.filter((x) => x < lo || x > hi);
      const whiskLo = Math.min(...a.filter((x) => x >= lo)), whiskHi = Math.max(...a.filter((x) => x <= hi));
      const mean = a.reduce((s, x) => s + x, 0) / a.length;
      const sd = Math.sqrt(a.reduce((s, x) => s + (x - mean) * (x - mean), 0) / a.length);
      root.querySelector("#bp-med").textContent = med.toFixed(1); root.querySelector("#bp-q1").textContent = q1.toFixed(1);
      root.querySelector("#bp-q3").textContent = q3.toFixed(1); root.querySelector("#bp-iqr").textContent = iqr.toFixed(1);
      root.querySelector("#bp-mean").textContent = mean.toFixed(2); root.querySelector("#bp-sd").textContent = sd.toFixed(2);
      root.querySelector("#bp-range").textContent = (a[a.length - 1] - a[0]).toFixed(1);
      const { ctx, w, h } = setup(cv, 170);
      const padL = 24, padR = 24, cw = w - padL - padR, cy = 86;
      const dmin = a[0], dmax = a[a.length - 1], span = (dmax - dmin) || 1;
      const X = (v) => padL + ((v - dmin) / span) * cw;
      // axis
      ctx.strokeStyle = C.grid; ctx.fillStyle = C.mute; ctx.font = '10px "JetBrains Mono", monospace'; ctx.textAlign = "center"; ctx.textBaseline = "top";
      for (let i = 0; i <= 5; i++) { const v = dmin + span * i / 5; ctx.beginPath(); ctx.moveTo(X(v), cy + 44); ctx.lineTo(X(v), cy + 50); ctx.stroke(); ctx.fillText(Math.round(v * 10) / 10, X(v), cy + 53); }
      // whiskers
      ctx.strokeStyle = acc; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(X(whiskLo), cy); ctx.lineTo(X(q1), cy); ctx.moveTo(X(q3), cy); ctx.lineTo(X(whiskHi), cy); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(X(whiskLo), cy - 12); ctx.lineTo(X(whiskLo), cy + 12); ctx.moveTo(X(whiskHi), cy - 12); ctx.lineTo(X(whiskHi), cy + 12); ctx.stroke();
      // box
      const g = ctx.createLinearGradient(0, cy - 26, 0, cy + 26); g.addColorStop(0, acc + "55"); g.addColorStop(1, acc + "11");
      ctx.fillStyle = g; roundRect(ctx, X(q1), cy - 26, X(q3) - X(q1), 52, 6); ctx.fill();
      ctx.strokeStyle = acc; ctx.lineWidth = 2; roundRect(ctx, X(q1), cy - 26, X(q3) - X(q1), 52, 6); ctx.stroke();
      // median
      ctx.beginPath(); ctx.moveTo(X(med), cy - 26); ctx.lineTo(X(med), cy + 26); ctx.strokeStyle = "#fff"; ctx.lineWidth = 2.5; ctx.stroke();
      // mean dot
      ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(X(mean), cy, 3.5, 0, 7); ctx.fill();
      // outliers
      ctx.fillStyle = C.red; out.forEach((o) => { ctx.beginPath(); ctx.arc(X(o), cy, 4, 0, 7); ctx.fill(); });
      ctx.fillStyle = C.mute; ctx.textAlign = "left"; ctx.fillText("◆ red = outliers (beyond 1.5×IQR)", padL, 8);
    }
    input.oninput = draw;
    root.querySelector("#bp-rand").onclick = () => { const arr = Array.from({ length: 11 + (Math.random() * 6 | 0) }, () => Math.round(5 + gauss() * 4 + 10)); if (Math.random() < .6) arr.push(Math.round(30 + Math.random() * 8)); input.value = arr.join(", "); draw(); };
    onResize(draw); draw();
  };

  /* ============================================ SCATTER (cov / corr) */
  WIDGETS["scatter"] = function (root) {
    const acc = accentOf(root);
    let target = 0.7, N = 90, pts = [];
    root.appendChild(el("div", null,
      '<div class="ctrl-row"><div class="ctrl" style="min-width:220px"><label>target correlation r <span class="v" id="sc-r">0.70</span></label><input type="range" id="sc-r-r" min="-1" max="1" step="0.05" value="0.7"></div>' +
      '<button class="btn-sm" id="sc-shuffle">🎲 resample</button></div>'));
    const ro = el("div", "readout",
      '<div class="ro"><div class="rv" id="sc-rs">—</div><div class="rl">sample r</div></div>' +
      '<div class="ro"><div class="rv" id="sc-cov">—</div><div class="rl">covariance</div></div>' +
      '<div class="ro"><div class="rv" id="sc-rel" style="font-size:16px">—</div><div class="rl">relationship</div></div>');
    root.appendChild(ro);
    const cv = el("canvas"); root.appendChild(cv);
    function gen() { pts = []; const r = target; for (let i = 0; i < N; i++) { const z1 = gauss(), z2 = gauss(); const x = z1; const y = r * z1 + Math.sqrt(Math.max(0, 1 - r * r)) * z2; pts.push([x, y]); } }
    function stats() {
      const n = pts.length; const mx = pts.reduce((s, p) => s + p[0], 0) / n, my = pts.reduce((s, p) => s + p[1], 0) / n;
      let sxy = 0, sx = 0, sy = 0; pts.forEach((p) => { sxy += (p[0] - mx) * (p[1] - my); sx += (p[0] - mx) ** 2; sy += (p[1] - my) ** 2; });
      const cov = sxy / n; const r = sxy / Math.sqrt(sx * sy); return { cov, r, mx, my };
    }
    function draw() {
      const s = stats();
      root.querySelector("#sc-r").textContent = target.toFixed(2);
      root.querySelector("#sc-rs").textContent = s.r.toFixed(2);
      root.querySelector("#sc-cov").textContent = s.cov.toFixed(2);
      const rel = root.querySelector("#sc-rel");
      const ar = Math.abs(s.r);
      rel.textContent = ar < .15 ? "none" : ar < .4 ? "weak" : ar < .7 ? "moderate" : "strong";
      rel.style.color = ar < .15 ? C.mute : (s.r > 0 ? C.green : C.red);
      rel.textContent += s.r > 0 ? " +" : (ar < .15 ? "" : " −");
      const { ctx, w, h } = setup(cv, 280);
      const pad = 34, cw = w - pad * 2, ch = h - pad * 2;
      const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
      const xmin = Math.min(...xs), xmax = Math.max(...xs), ymin = Math.min(...ys), ymax = Math.max(...ys);
      const X = (x) => pad + ((x - xmin) / ((xmax - xmin) || 1)) * cw;
      const Y = (y) => pad + ch - ((y - ymin) / ((ymax - ymin) || 1)) * ch;
      ctx.strokeStyle = C.grid; ctx.lineWidth = 1;
      ctx.strokeRect(pad, pad, cw, ch);
      // regression line: slope = cov/var(x)
      const vx = xs.reduce((a, x) => a + (x - s.mx) ** 2, 0) / pts.length;
      const slope = s.cov / vx, intc = s.my - slope * s.mx;
      ctx.strokeStyle = acc; ctx.lineWidth = 2; ctx.setLineDash([6, 4]);
      ctx.beginPath(); ctx.moveTo(X(xmin), Y(slope * xmin + intc)); ctx.lineTo(X(xmax), Y(slope * xmax + intc)); ctx.stroke(); ctx.setLineDash([]);
      // points
      pts.forEach((p) => { ctx.fillStyle = acc; ctx.globalAlpha = .8; ctx.beginPath(); ctx.arc(X(p[0]), Y(p[1]), 3.4, 0, 7); ctx.fill(); }); ctx.globalAlpha = 1;
      ctx.fillStyle = C.mute; ctx.font = '11px "JetBrains Mono", monospace'; ctx.textAlign = "left"; ctx.textBaseline = "bottom";
      ctx.fillText("X →", w - pad - 24, h - 8); ctx.save(); ctx.translate(12, pad + 24); ctx.rotate(-Math.PI / 2); ctx.fillText("Y →", 0, 0); ctx.restore();
    }
    root.querySelector("#sc-r-r").oninput = (e) => { target = +e.target.value; gen(); draw(); };
    root.querySelector("#sc-shuffle").onclick = () => { gen(); draw(); };
    gen(); onResize(draw); draw();
  };

  /* ============================================ CENTRAL LIMIT THEOREM */
  WIDGETS["clt"] = function (root) {
    const acc = accentOf(root);
    let pop = "uniform", n = 5, means = [];
    const POPS = {
      uniform: { draw: () => Math.random(), mu: 0.5, sd: Math.sqrt(1 / 12), lbl: "Uniform(0,1)" },
      exp: { draw: () => -Math.log(1 - Math.random()), mu: 1, sd: 1, lbl: "Exponential(1)" },
      bern: { draw: () => (Math.random() < 0.3 ? 1 : 0), mu: 0.3, sd: Math.sqrt(0.21), lbl: "Bernoulli(0.3)" },
      dice: { draw: () => 1 + (Math.random() * 6 | 0), mu: 3.5, sd: Math.sqrt(35 / 12), lbl: "Die(1–6)" },
    };
    root.appendChild(el("div", null,
      '<div class="seg" id="clt-seg" style="margin-bottom:14px"><button data-k="uniform">Uniform</button><button data-k="exp">Exponential</button><button data-k="bern">Bernoulli</button><button data-k="dice">Die</button></div>' +
      '<div class="ctrl-row"><div class="ctrl" style="min-width:200px"><label>sample size n <span class="v" id="clt-n">5</span></label><input type="range" id="clt-n-r" min="1" max="50" value="5"></div>' +
      '<button class="btn-run" id="clt-go">▶ draw 3000 sample means</button><button class="btn-sm" id="clt-reset">Reset</button></div>'));
    const ro = el("div", "readout",
      '<div class="ro"><div class="rv" id="clt-pm">—</div><div class="rl">population μ</div></div>' +
      '<div class="ro"><div class="rv" id="clt-ps">—</div><div class="rl">population σ</div></div>' +
      '<div class="ro"><div class="rv" id="clt-se">—</div><div class="rl">σ/√n (predicted)</div></div>' +
      '<div class="ro"><div class="rv" id="clt-obs">—</div><div class="rl">observed SD of means</div></div>');
    root.appendChild(ro);
    const cv = el("canvas"); root.appendChild(cv);
    function drawBatch() {
      const P = POPS[pop];
      for (let i = 0; i < 3000; i++) { let s = 0; for (let j = 0; j < n; j++) s += P.draw(); means.push(s / n); }
      draw();
    }
    function draw() {
      const P = POPS[pop];
      root.querySelector("#clt-pm").textContent = P.mu.toFixed(2);
      root.querySelector("#clt-ps").textContent = P.sd.toFixed(2);
      root.querySelector("#clt-se").textContent = (P.sd / Math.sqrt(n)).toFixed(3);
      const { ctx, w, h } = setup(cv, 270);
      if (!means.length) { ctx.fillStyle = C.mute; ctx.font = '13px "JetBrains Mono", monospace'; ctx.textAlign = "center"; ctx.fillText("press “draw sample means” to watch the bell appear", w / 2, h / 2); root.querySelector("#clt-obs").textContent = "—"; return; }
      const mn = Math.min(...means), mx = Math.max(...means), span = (mx - mn) || 1;
      const bins = 34, counts = new Array(bins).fill(0);
      means.forEach((m) => { let b = Math.floor((m - mn) / span * bins); if (b >= bins) b = bins - 1; if (b < 0) b = 0; counts[b]++; });
      const mean = means.reduce((s, x) => s + x, 0) / means.length;
      const obs = Math.sqrt(means.reduce((s, x) => s + (x - mean) * (x - mean), 0) / means.length);
      root.querySelector("#clt-obs").textContent = obs.toFixed(3);
      const padL = 30, padR = 14, padT = 14, padB = 24, cw = w - padL - padR, ch = h - padT - padB;
      const maxC = Math.max(...counts);
      const bw = cw / bins;
      counts.forEach((c, i) => { const bh = (c / maxC) * ch, x = padL + i * bw, y = padT + ch - bh; const g = ctx.createLinearGradient(0, y, 0, padT + ch); g.addColorStop(0, acc); g.addColorStop(1, acc + "22"); ctx.fillStyle = g; ctx.fillRect(x, y, bw - 1, bh); });
      // overlay normal(mu, sd/sqrt n)
      const se = P.sd / Math.sqrt(n);
      ctx.beginPath();
      for (let i = 0; i <= 120; i++) { const x = mn + span * i / 120; const dens = normPDF(x, P.mu, se); const binW = span / bins; const expected = dens * binW * means.length; const yy = padT + ch - (expected / maxC) * ch; const xx = padL + ((x - mn) / span) * cw; i ? ctx.lineTo(xx, yy) : ctx.moveTo(xx, yy); }
      ctx.strokeStyle = "#fff"; ctx.lineWidth = 2; ctx.globalAlpha = .9; ctx.stroke(); ctx.globalAlpha = 1;
      ctx.fillStyle = "#fff"; ctx.font = '11px "JetBrains Mono", monospace'; ctx.textAlign = "right"; ctx.textBaseline = "top";
      ctx.fillText("— normal curve", w - padR, padT);
    }
    root.querySelectorAll("#clt-seg button").forEach((b) => { b.classList.toggle("on", b.dataset.k === pop); b.onclick = () => { pop = b.dataset.k; means = []; root.querySelectorAll("#clt-seg button").forEach((x) => x.classList.toggle("on", x.dataset.k === pop)); draw(); }; });
    root.querySelector("#clt-n-r").oninput = (e) => { n = +e.target.value; root.querySelector("#clt-n").textContent = n; means = []; draw(); };
    root.querySelector("#clt-go").onclick = drawBatch;
    root.querySelector("#clt-reset").onclick = () => { means = []; draw(); };
    onResize(draw); draw();
  };

  /* ============================================ MLE (discrete / coin) */
  WIDGETS["mle"] = function (root) {
    const acc = accentOf(root);
    const st = { n: 20, k: 13, log: false };
    root.appendChild(el("div", null,
      '<div class="ctrl-row"><div class="ctrl" style="min-width:180px"><label>flips n <span class="v" id="ml-n">20</span></label><input type="range" id="ml-n-r" min="1" max="100" value="20"></div>' +
      '<div class="ctrl" style="min-width:180px"><label>heads observed k <span class="v" id="ml-k">13</span></label><input type="range" id="ml-k-r" min="0" max="20" value="13"></div>' +
      '<button class="btn-sm" id="ml-log" style="align-self:flex-end">show log-likelihood</button></div>'));
    const ro = el("div", "readout",
      '<div class="ro"><div class="rv" id="ml-hat">—</div><div class="rl">MLE p̂ = k/n</div></div>' +
      '<div class="ro"><div class="rv" id="ml-lmax">—</div><div class="rl">peak likelihood</div></div>');
    root.appendChild(ro);
    const cv = el("canvas"); root.appendChild(cv);
    function L(p) { if (p <= 0) return st.k === 0 ? 1 : 0; if (p >= 1) return st.k === st.n ? 1 : 0; return Math.exp(lgamma(st.n + 1) - lgamma(st.k + 1) - lgamma(st.n - st.k + 1) + st.k * Math.log(p) + (st.n - st.k) * Math.log(1 - p)); }
    function draw() {
      root.querySelector("#ml-k-r").max = st.n; if (st.k > st.n) { st.k = st.n; root.querySelector("#ml-k-r").value = st.n; }
      root.querySelector("#ml-n").textContent = st.n; root.querySelector("#ml-k").textContent = st.k;
      const hat = st.k / st.n;
      root.querySelector("#ml-hat").textContent = hat.toFixed(3);
      root.querySelector("#ml-lmax").textContent = L(hat).toExponential(2);
      const fn = st.log ? (p) => { const v = L(p); return v > 0 ? Math.log(v) : -50; } : L;
      // for plotting, normalize
      let ymax = -Infinity, ymin = Infinity;
      for (let i = 1; i < 200; i++) { const y = fn(i / 200); if (y > ymax) ymax = y; if (y > -49 && y < ymin) ymin = y; }
      const { X, Y } = contPlot(cv, (p) => { const y = fn(p); return st.log ? (y - ymin) : y; }, 0.001, 0.999, { color: acc, ymax: st.log ? (ymax - ymin) * 1.1 : ymax * 1.1, marks: [{ x: hat, c: "#fff", label: "p̂=" + hat.toFixed(2) }] });
    }
    root.querySelector("#ml-n-r").oninput = (e) => { st.n = +e.target.value; draw(); };
    root.querySelector("#ml-k-r").oninput = (e) => { st.k = +e.target.value; draw(); };
    root.querySelector("#ml-log").onclick = (e) => { st.log = !st.log; e.target.textContent = st.log ? "show likelihood" : "show log-likelihood"; e.target.classList.toggle("on"); draw(); };
    onResize(draw); draw();
  };

  /* ---- expose ---- */
  WIDGETS._clearResize = function () { REDRAWS = []; };
  window.WIDGETS = WIDGETS;
})();
