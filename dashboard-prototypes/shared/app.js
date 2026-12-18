/* Shared prototype runtime: example data, the three account states the real
   dashboard has to handle, the chart and the rating control.
   Every number below is EXAMPLE data for one made-up account; the copy for
   the manager note is the production copy from get-growth-data.ts. */
(function () {
  "use strict";

  const SUPPORT_EMAIL = "hello@ignited.social";
  const MANAGER = { name: "Maya", initial: "M" };
  const HANDLE = "northside.cuts";
  const TODAY = new Date(Date.UTC(2026, 11, 14));
  const START = new Date(Date.UTC(2026, 8, 15));

  // ---------- deterministic example series (one snapshot a day) ----------
  function rng(seed) {
    let s = seed >>> 0;
    return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  }
  const DAY = 86400000;
  const days = Math.round((TODAY - START) / DAY) + 1;
  const r = rng(20260915);
  const snapshots = [];
  let followers = 3412;
  let following = 1180;
  let posts = 186;
  for (let i = 0; i < days; i++) {
    if (i > 0) {
      const ramp = 3 + 13 * Math.min(1, i / 60);
      followers += Math.round(ramp + (r() * 14 - 6));
      following += Math.round(r() * 24 - 6);
      if (i % 9 === 0) following -= 40; // regular clean-up of the follow list
      if (r() < 0.17) posts += 1;
    }
    snapshots.push({
      date: new Date(START.getTime() + i * DAY),
      followers,
      following,
      posts,
    });
  }

  // ---------- formatting ----------
  const nf = new Intl.NumberFormat("en-GB");
  const fmt = (n) => (n === null || n === undefined ? "—" : nf.format(n));
  const signed = (n) => (n === null ? "—" : (n > 0 ? "+" : n < 0 ? "−" : "") + nf.format(Math.abs(n)));
  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const dShort = (d) => `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
  const dLong = (d) => `${dShort(d)} ${d.getUTCFullYear()}`;

  // ---------- targeting, as onboarding stores it (EXAMPLE answers) ----------
  const TARGETING = {
    goals: [
      "Grow my follower count",
      "Drive sales for my products or services",
      "Build a loyal community",
    ],
    priorityGoal: "Drive sales for my products or services",
    niche: "Barbershop",
    targetAudience:
      "Men 18 to 40 around Hackney who want a sharp fade and a regular barber they can book online.",
    locations: ["Hackney", "Shoreditch", "Dalston", "Stoke Newington"],
    locationAccuracy: "Local only",
    targetGender: "Male",
    maxFollowing: "6,000",
    inspirationalProfiles: ["@example.fadehouse", "@example.eastcuts", "@example.chairnumber3"],
    hashtags: ["#hackneybarber", "#skinfade", "#eastlondonbarber", "#londonbarber"],
    additionalInfo:
      "Saturdays are fully booked, so please push weekday appointments. We don't do colour, so skip hair-colour accounts.",
  };

  // ---------- the three states the page must handle ----------
  function view(state) {
    const last = snapshots[snapshots.length - 1];
    const first = snapshots[0];
    if (state === "setup") {
      return {
        state,
        stats: { followers: null, following: null, posts: null, totalGrowth: null },
        trackingSince: null,
        updatedAt: null,
        hasHistory: false,
        note: "Your campaign is being set up. Your stats appear here as soon as we can read your Instagram account.",
      };
    }
    if (state === "first") {
      return {
        state,
        stats: { followers: first.followers, following: first.following, posts: first.posts, totalGrowth: null },
        trackingSince: TODAY,
        updatedAt: TODAY,
        hasHistory: false,
        note: "We've taken your first account snapshot. Daily snapshots start building your growth chart from here.",
      };
    }
    const gained = last.followers - first.followers;
    return {
      state: "live",
      stats: { followers: last.followers, following: last.following, posts: last.posts, totalGrowth: gained },
      trackingSince: START,
      updatedAt: TODAY,
      hasHistory: true,
      note: `You've gained ${nf.format(gained)} followers since we started tracking. Keep posting, we'll keep targeting.`,
    };
  }

  // ---------- chart series per range / metric ----------
  function series(range, metric) {
    let pts;
    if (range === "7d") pts = snapshots.slice(-8);
    else if (range === "4w") pts = snapshots.slice(-29);
    else pts = snapshots.filter((_, i) => (snapshots.length - 1 - i) % 7 === 0); // weekly since start
    if (metric === "growth") {
      return pts.slice(1).map((p, i) => ({ date: p.date, value: p.followers - pts[i].followers }));
    }
    const out = pts.map((p) => ({ date: p.date, value: p[metric] }));
    return range === "12m" ? out : out.slice(1);
  }
  const RANGE_WORDS = { "7d": "last 7 days", "4w": "last 4 weeks", "12m": "since tracking started" };
  const METRIC_WORDS = { followers: "Followers", following: "Following", growth: "New followers" };

  // ---------- svg helpers ----------
  const NS = "http://www.w3.org/2000/svg";
  function el(tag, attrs, parent) {
    const n = document.createElementNS(NS, tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }
  function niceTicks(min, max, count) {
    const span = max - min || 1;
    const raw = span / count;
    const mag = Math.pow(10, Math.floor(Math.log10(raw)));
    const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) || 10 * mag;
    const lo = Math.floor(min / step) * step;
    const hi = Math.ceil(max / step) * step;
    const ticks = [];
    for (let v = lo; v <= hi + step / 2; v += step) ticks.push(Math.round(v * 100) / 100);
    return ticks;
  }

  /** Draws the follower chart into `host`, coloured by the page's --chart-* variables. */
  function chart(host, opts) {
    const o = Object.assign({ range: "4w", metric: "followers", animate: true, axisLeft: true }, opts);
    const data = series(o.range, o.metric);
    // Colours and faces come from the page: --chart-line, --chart-fill, --chart-grid, --chart-text, --chart-dot, --font-axis.
    const cs = getComputedStyle(host);
    const v = (n, d) => cs.getPropertyValue(n).trim() || d;
    const ink = v("--chart-line", "#111");
    const text = v("--chart-text", "#555");
    const grid = v("--chart-grid", "#ddd");
    const fillArea = v("--chart-fill", "transparent");
    const dotFill = v("--chart-dot", "#fff");
    const axisFont = v("--font-axis", "sans-serif");
    const uiFont = v("--font-ui", "sans-serif");

    host.innerHTML = "";
    host.dataset.hover = "false";
    host.classList.add("chart");
    host.tabIndex = 0;
    const W = host.clientWidth || 600;
    const H = host.clientHeight || 280;
    const pad = { t: 16, r: 12, b: 30, l: o.axisLeft ? 52 : 12 };
    const iw = W - pad.l - pad.r;
    const ih = H - pad.t - pad.b;

    const bars = o.metric === "growth";
    const vals = data.map((d) => d.value);
    let lo = Math.min(...vals);
    let hi = Math.max(...vals);
    if (bars) lo = Math.min(0, lo);
    else {
      const padV = (hi - lo) * 0.15 || 10;
      lo -= padV;
      hi += padV;
    }
    const ticks = niceTicks(lo, hi, 4);
    lo = ticks[0];
    hi = ticks[ticks.length - 1];
    const x = (i) => pad.l + (data.length === 1 ? iw / 2 : (i / (data.length - 1)) * iw);
    const bw = Math.max(3, iw / data.length - 3);
    const xb = (i) => pad.l + (i + 0.5) * (iw / data.length);
    const y = (v) => pad.t + ih - ((v - lo) / (hi - lo)) * ih;
    const px = bars ? xb : x;

    const first = data[0];
    const last = data[data.length - 1];
    const summary = bars
      ? `${METRIC_WORDS[o.metric]}, ${RANGE_WORDS[o.range]}: ${signed(vals.reduce((a, b) => a + b, 0))} in total, from ${dShort(first.date)} to ${dShort(last.date)}.`
      : `${METRIC_WORDS[o.metric]}, ${RANGE_WORDS[o.range]}: ${fmt(first.value)} on ${dShort(first.date)} to ${fmt(last.value)} on ${dShort(last.date)}.`;
    host.setAttribute("role", "img");
    host.setAttribute("aria-label", summary + " Use left and right arrow keys to read each day.");

    const svg = el("svg", { viewBox: `0 0 ${W} ${H}`, "aria-hidden": "true" }, host);
    const g = el("g", {}, svg);
    ticks.forEach((t) => {
      el("line", { x1: pad.l, x2: W - pad.r, y1: y(t), y2: y(t), stroke: grid, "stroke-width": t === 0 && bars ? 2 : 1 }, g);
      if (o.axisLeft) {
        const tx = el("text", { x: pad.l - 10, y: y(t) + 4, "text-anchor": "end", fill: text, "font-size": 12, "font-family": uiFont }, g);
        tx.textContent = bars ? fmt(t) : nf.format(t);
      }
    });
    // x labels: first, middle, last
    [0, Math.floor((data.length - 1) / 2), data.length - 1].forEach((i, k) => {
      const tx = el("text", {
        x: px(i),
        y: H - 8,
        "text-anchor": k === 0 && !bars ? "start" : k === 2 && !bars ? "end" : "middle",
        fill: text,
        "font-size": 12,
        "letter-spacing": "0.04em",
        "font-family": axisFont,
        "font-weight": 600,
      }, g);
      tx.textContent = dShort(data[i].date).toUpperCase();
    });

    if (bars) {
      const bg = el("g", { class: o.animate ? "chart__fade" : "" }, svg);
      data.forEach((d, i) => {
        const y0 = y(0);
        const y1 = y(d.value);
        el("rect", { x: xb(i) - bw / 2, y: Math.min(y0, y1), width: bw, height: Math.max(2, Math.abs(y1 - y0)), rx: 2, fill: ink, opacity: d.value < 0 ? 0.45 : 1 }, bg);
      });
    } else {
      const pts = data.map((d, i) => `${x(i).toFixed(1)},${y(d.value).toFixed(1)}`);
      el("path", { d: `M${pad.l},${pad.t + ih} L${pts.join(" L")} L${x(data.length - 1)},${pad.t + ih} Z`, fill: fillArea, class: o.animate ? "chart__fade" : "" }, svg);
      const line = el("path", { d: "M" + pts.join(" L"), stroke: ink, class: "chart__line" }, svg);
      if (o.animate) {
        const len = line.getTotalLength();
        line.style.strokeDasharray = len;
        line.style.setProperty("--len", len);
        line.classList.add("chart__draw");
      }
      el("circle", { cx: x(data.length - 1), cy: y(last.value), r: 5, fill: ink }, svg);
    }
    if (o.after) o.after({ svg, el, x: px, y, data, pad, W, H, ink });

    // hover / keyboard read-out
    const rule = el("line", { y1: pad.t, y2: pad.t + ih, stroke: ink, "stroke-width": 1.5, "stroke-dasharray": "3 4", opacity: 0 }, svg);
    const dot = el("circle", { r: 6, fill: dotFill, stroke: ink, "stroke-width": 3, opacity: 0 }, svg);
    const tip = document.createElement("div");
    tip.className = "chart__tip";
    tip.setAttribute("aria-live", "polite");
    host.appendChild(tip);
    let idx = -1;
    function show(i) {
      idx = Math.max(0, Math.min(data.length - 1, i));
      const d = data[idx];
      const cx = px(idx);
      const cy = bars ? y(Math.max(0, d.value)) : y(d.value);
      rule.setAttribute("x1", cx);
      rule.setAttribute("x2", cx);
      rule.setAttribute("opacity", 0.6);
      dot.setAttribute("cx", cx);
      dot.setAttribute("cy", cy);
      dot.setAttribute("opacity", bars ? 0 : 1);
      const range = o.range === "12m" ? "Week to " : "";
      tip.innerHTML = `<b>${bars ? signed(d.value) : fmt(d.value)}</b>${range}${dLong(d.date)}`;
      const sx = (cx / W) * host.clientWidth;
      tip.style.left = Math.max(60, Math.min(host.clientWidth - 60, sx)) + "px";
      tip.style.top = (cy / H) * host.clientHeight - 8 + "px";
      host.dataset.hover = "true";
    }
    function hide() {
      idx = -1;
      rule.setAttribute("opacity", 0);
      dot.setAttribute("opacity", 0);
      host.dataset.hover = "false";
    }
    host.onpointermove = (e) => {
      const rect = host.getBoundingClientRect();
      const sx = ((e.clientX - rect.left) / rect.width) * W;
      let best = 0;
      data.forEach((_, i) => {
        if (Math.abs(px(i) - sx) < Math.abs(px(best) - sx)) best = i;
      });
      show(best);
    };
    host.onpointerleave = hide;
    host.onblur = hide;
    host.onkeydown = (e) => {
      if (e.key === "ArrowRight") show(idx < 0 ? data.length - 1 : idx + 1);
      else if (e.key === "ArrowLeft") show(idx < 0 ? data.length - 1 : idx - 1);
      else if (e.key === "Home") show(0);
      else if (e.key === "End") show(data.length - 1);
      else if (e.key === "Escape") hide();
      else return;
      e.preventDefault();
    };
    return { data, summary };
  }

  /** Keeps a chart sized to its box. */
  function liveChart(host, getOpts) {
    // getOpts() returns null while there is no history: the page owns the empty state then.
    const run = (animate) => {
      const o = getOpts();
      if (o) chart(host, Object.assign({}, o, { animate }));
    };
    let lastW = Math.round(host.getBoundingClientRect().width);
    let t;
    new ResizeObserver(([e]) => {
      const w = Math.round(e.contentRect.width);
      if (w === lastW) return;
      lastW = w;
      clearTimeout(t);
      t = setTimeout(() => run(false), 80);
    }).observe(host);
    return { redraw: (animate = true) => run(animate), draw: () => run(true) };
  }

  /** Wires a .pills group: buttons carry data-value; calls onChange(value). */
  function pills(group, value, onChange) {
    const buttons = group.querySelectorAll("button");
    const set = (v) => buttons.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.value === v)));
    set(value);
    buttons.forEach((b) =>
      b.addEventListener("click", () => {
        set(b.dataset.value);
        onChange(b.dataset.value);
      }),
    );
  }

  // ---------- rating ----------
  const STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><polygon points="12 2.5 15 8.6 21.7 9.6 16.8 14.3 18 21 12 17.8 6 21 7.2 14.3 2.3 9.6 9 8.6"/></svg>';
  let savedRating = null;
  function stars(host, noteEl) {
    host.className = "stars";
    host.setAttribute("role", "radiogroup");
    host.setAttribute("aria-label", `Rate ${MANAGER.name} from 1 to 5 stars`);
    host.innerHTML = [1, 2, 3, 4, 5]
      .map((n) => `<button type="button" role="radio" data-n="${n}" aria-label="${n} star${n > 1 ? "s" : ""}">${STAR}</button>`)
      .join("");
    const btns = [...host.querySelectorAll("button")];
    const paint = (v) => btns.forEach((b) => (b.dataset.on = String(+b.dataset.n <= v)));
    const sync = () => {
      paint(savedRating || 0);
      btns.forEach((b) => {
        b.setAttribute("aria-checked", String(+b.dataset.n === savedRating));
        b.tabIndex = (savedRating ? +b.dataset.n === savedRating : b.dataset.n === "1") ? 0 : -1;
      });
      noteEl.textContent = savedRating
        ? `Saved. You rated ${MANAGER.name} ${savedRating} out of 5. You can change it any time.`
        : `How is ${MANAGER.name} doing? Pick 1 to 5 stars.`;
    };
    noteEl.setAttribute("aria-live", "polite");
    host.onmouseleave = () => paint(savedRating || 0);
    btns.forEach((b, i) => {
      b.onmouseenter = () => paint(+b.dataset.n);
      b.onkeydown = (e) => {
        const step = e.key === "ArrowRight" || e.key === "ArrowUp" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowDown" ? -1 : 0;
        if (!step) return;
        e.preventDefault();
        const next = btns[Math.max(0, Math.min(4, i + step))];
        next.focus();
        next.click();
      };
      b.onclick = () => {
        const v = +b.dataset.n;
        btns.forEach((x) => (x.disabled = true));
        paint(v);
        noteEl.textContent = "Saving your rating…";
        setTimeout(() => {
          savedRating = v;
          btns.forEach((x) => (x.disabled = false));
          sync();
          host.querySelector(`[data-n="${v}"]`).focus();
        }, 450);
      };
    });
    sync();
  }

  // ---------- links ----------
  function mailto(subject, body) {
    const p = new URLSearchParams({ subject });
    if (body) p.set("body", body);
    return `mailto:${SUPPORT_EMAIL}?${p.toString().replace(/\+/g, "%20")}`;
  }
  const emailManager = () => mailto(`Message for ${MANAGER.name}`, `Instagram: @${HANDLE}\n\n`);
  const changeTargeting = () => mailto("Change my targeting", `Instagram: @${HANDLE}\n\nWhat I'd like to change:\n`);

  // ---------- prototype bar ----------
  function protoBar(current, state, onState) {
    const bar = document.createElement("div");
    bar.className = "proto";
    bar.setAttribute("aria-label", "Prototype controls, not part of the design");
    bar.innerHTML = `
      <strong>Prototype</strong>
      <a href="index.html">All</a>
      <a href="a-contact-sheet.html" ${current === "a" ? 'aria-current="page"' : ""}>A</a>
      <a href="b-riso-print.html" ${current === "b" ? 'aria-current="page"' : ""}>B</a>
      <a href="c-split-flap.html" ${current === "c" ? 'aria-current="page"' : ""}>C</a>
      <span class="proto__sep" aria-hidden="true"></span>
      <strong>Account</strong>
      <button type="button" data-s="live">Tracking 3 months</button>
      <button type="button" data-s="first">First day</button>
      <button type="button" data-s="setup">Setting up</button>
      <button type="button" class="proto__toggle" aria-expanded="true">Hide</button>`;
    document.body.appendChild(bar);
    const toggle = bar.querySelector(".proto__toggle");
    toggle.addEventListener("click", () => {
      const open = toggle.getAttribute("aria-expanded") === "true";
      toggle.setAttribute("aria-expanded", String(!open));
      toggle.textContent = open ? "Prototype" : "Hide";
      bar.dataset.collapsed = String(open);
    });
    const btns = bar.querySelectorAll("button[data-s]");
    const set = (s) => btns.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.s === s)));
    set(state);
    btns.forEach((b) =>
      b.addEventListener("click", () => {
        set(b.dataset.s);
        const u = new URL(location.href);
        u.searchParams.set("state", b.dataset.s);
        history.replaceState(null, "", u);
        onState(b.dataset.s);
      }),
    );
  }

  const initialState = () => {
    const s = new URLSearchParams(location.search).get("state");
    return ["live", "first", "setup"].includes(s) ? s : "live";
  };

  /** Fills [data-t] elements with targeting values and chips. */
  function fillTargeting(root) {
    const t = TARGETING;
    const notSet = '<span class="not-set">Not set</span>';
    const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
    const chipList = (items, cls = "") =>
      items.length ? `<ul class="chips">${items.map((i) => `<li class="chip ${cls}">${esc(i)}</li>`).join("")}</ul>` : notSet;
    const map = {
      goals: () =>
        t.goals.length
          ? `<ul class="goal-list">${t.goals.map((g) => `<li${g === t.priorityGoal ? ' class="is-priority"' : ""}>${esc(g)}${g === t.priorityGoal ? ' <span class="goal-first">First</span>' : ""}</li>`).join("")}</ul>`
          : notSet,
      niche: () => (t.niche ? esc(t.niche) : notSet),
      audience: () => (t.targetAudience ? esc(t.targetAudience) : notSet),
      locations: () => chipList(t.locations),
      reach: () => (t.locationAccuracy ? esc(t.locationAccuracy) : notSet),
      gender: () => (t.targetGender ? esc(t.targetGender) : notSet),
      max: () => (t.maxFollowing ? esc(t.maxFollowing) : notSet),
      similar: () => chipList(t.inspirationalProfiles, "chip--handle"),
      hashtags: () => chipList(t.hashtags, "chip--tag"),
      notes: () => (t.additionalInfo ? esc(t.additionalInfo) : notSet),
    };
    root.querySelectorAll("[data-t]").forEach((n) => (n.innerHTML = map[n.dataset.t]()));
  }

  window.IG = {
    MANAGER, HANDLE, TODAY, START, TARGETING, snapshots,
    fmt, signed, dShort, dLong, view, series, chart, liveChart, pills, stars,
    mailto, emailManager, changeTargeting, protoBar, initialState, fillTargeting,
  };
})();
