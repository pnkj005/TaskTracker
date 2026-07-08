(function () {
  "use strict";

  var STORE_TASKS = "fieldledger.tasks.v1";
  var STORE_MARKS = "fieldledger.marks.v1";
  var STORE_VIEW = "fieldledger.view.v1";
  var STORE_THEME = "fieldledger.theme.v1";

  var DOW = ["S", "M", "T", "W", "T", "F", "S"];
  var MONTH_NAMES = ["January","February","March","April","May","June","July","August","September","October","November","December"];

  var today = new Date();
  today.setHours(0, 0, 0, 0);

  var state = {
    tasks: loadJSON(STORE_TASKS, []),
    marks: loadJSON(STORE_MARKS, {}),
    view: loadJSON(STORE_VIEW, { year: today.getFullYear(), month: today.getMonth() })
  };

  function loadJSON(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) { return fallback; }
  }
  function save() {
    localStorage.setItem(STORE_TASKS, JSON.stringify(state.tasks));
    localStorage.setItem(STORE_MARKS, JSON.stringify(state.marks));
    localStorage.setItem(STORE_VIEW, JSON.stringify(state.view));
  }

  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

  function dateKey(y, m, d) {
    return y + "-" + String(m + 1).padStart(2, "0") + "-" + String(d).padStart(2, "0");
  }
  function markKey(y, m, d, taskId) { return dateKey(y, m, d) + "|" + taskId; }

  function isFutureDate(y, m, d) {
    var dt = new Date(y, m, d);
    dt.setHours(0, 0, 0, 0);
    return dt.getTime() > today.getTime();
  }

  var els = {
    monthTitle: document.getElementById("monthTitle"),
    prevMonth: document.getElementById("prevMonth"),
    nextMonth: document.getElementById("nextMonth"),
    gotoToday: document.getElementById("gotoToday"),
    heroPct: document.getElementById("heroPct"),
    addForm: document.getElementById("addForm"),
    taskInput: document.getElementById("taskInput"),
    dowRow: document.getElementById("dowRow"),
    dayRow: document.getElementById("dayRow"),
    ledgerBody: document.getElementById("ledgerBody"),
    emptyState: document.getElementById("emptyState"),
    ledgerTable: document.getElementById("ledgerTable"),
    chartHost: document.getElementById("chartHost"),
    statStreak: document.getElementById("statStreak"),
    statBest: document.getElementById("statBest"),
    statTicks: document.getElementById("statTicks"),
    statTasks: document.getElementById("statTasks"),
    themeToggle: document.getElementById("themeToggle")
  };

  function daysInMonth(y, m) { return new Date(y, m + 1, 0).getDate(); }

  function render() {
    var y = state.view.year, m = state.view.month;
    var nDays = daysInMonth(y, m);
    els.monthTitle.textContent = MONTH_NAMES[m] + " " + y;

    // header rows
    els.dowRow.innerHTML = "<th class=\"task-col\"></th>";
    els.dayRow.innerHTML = "<th class=\"task-col\">Task</th>";
    for (var d = 1; d <= nDays; d++) {
      var dow = new Date(y, m, d).getDay();
      var weekend = dow === 0 || dow === 6;
      var isToday = (y === today.getFullYear() && m === today.getMonth() && d === today.getDate());
      var thDow = document.createElement("th");
      thDow.className = "day-col" + (weekend ? " weekend" : "") + (isToday ? " is-today" : "");
      thDow.innerHTML = "<span class=\"ddow\">" + DOW[dow] + "</span>";
      els.dowRow.appendChild(thDow);

      var thDay = document.createElement("th");
      thDay.className = "day-col" + (weekend ? " weekend" : "") + (isToday ? " is-today" : "");
      thDay.innerHTML = "<span class=\"dnum\">" + d + "</span>";
      els.dayRow.appendChild(thDay);
    }

    // body rows
    els.ledgerBody.innerHTML = "";
    els.emptyState.style.display = state.tasks.length ? "none" : "block";
    els.ledgerTable.style.display = state.tasks.length ? "table" : "none";

    state.tasks.forEach(function (task, idx) {
      var tr = document.createElement("tr");
      tr.className = "row-enter";
      tr.style.animationDelay = (idx * 22) + "ms";

      var tdName = document.createElement("td");
      tdName.className = "task-col";
      tdName.innerHTML = "<div class=\"task-name\"><span title=\"" + escapeHtml(task.name) + "\">" + escapeHtml(task.name) + "</span></div>";
      var delBtn = document.createElement("button");
      delBtn.className = "task-del";
      delBtn.type = "button";
      delBtn.setAttribute("aria-label", "Delete task " + task.name);
      delBtn.textContent = "×";
      delBtn.addEventListener("click", function () { removeTask(task.id); });
      tdName.querySelector(".task-name").appendChild(delBtn);
      tr.appendChild(tdName);

      for (var d2 = 1; d2 <= nDays; d2++) {
        var dow2 = new Date(y, m, d2).getDay();
        var weekend2 = dow2 === 0 || dow2 === 6;
        var isToday2 = (y === today.getFullYear() && m === today.getMonth() && d2 === today.getDate());
        var td = document.createElement("td");
        td.className = "cell" + (weekend2 ? " weekend" : "");
        var key = markKey(y, m, d2, task.id);
        var done = !!state.marks[key];
        var future = isFutureDate(y, m, d2);
        var btn = document.createElement("button");
        btn.type = "button";
        btn.className = "checkcell" + (done ? " done" : "") + (isToday2 ? " today-outline" : "");
        btn.disabled = future;
        btn.setAttribute("aria-label", task.name + " on " + MONTH_NAMES[m] + " " + d2 + (done ? ", done" : ", not done"));
        (function (k, b) {
          b.addEventListener("click", function () {
            if (state.marks[k]) delete state.marks[k]; else state.marks[k] = true;
            save();
            render();
          });
        })(key, btn);
        td.appendChild(btn);
        tr.appendChild(td);
      }
      els.ledgerBody.appendChild(tr);
    });

    computeStatsAndChart(y, m, nDays);
    save();
  }

  function escapeHtml(s) {
    return s.replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[c];
    });
  }

  function removeTask(id) {
    state.tasks = state.tasks.filter(function (t) { return t.id !== id; });
    Object.keys(state.marks).forEach(function (k) {
      if (k.split("|")[1] === id) delete state.marks[k];
    });
    save();
    render();
  }

  els.addForm.addEventListener("submit", function (e) {
    e.preventDefault();
    var name = els.taskInput.value.trim();
    if (!name) return;
    state.tasks.push({ id: uid(), name: name });
    els.taskInput.value = "";
    save();
    render();
  });

  els.prevMonth.addEventListener("click", function () {
    state.view.month -= 1;
    if (state.view.month < 0) { state.view.month = 11; state.view.year -= 1; }
    save(); render();
  });
  els.nextMonth.addEventListener("click", function () {
    state.view.month += 1;
    if (state.view.month > 11) { state.view.month = 0; state.view.year += 1; }
    save(); render();
  });
  els.gotoToday.addEventListener("click", function () {
    state.view.year = today.getFullYear();
    state.view.month = today.getMonth();
    save(); render();
  });

  // ---------- Theme ----------
  function applyTheme(mode) {
    if (mode === "system") document.documentElement.removeAttribute("data-theme");
    else document.documentElement.setAttribute("data-theme", mode);
  }
  var savedTheme = localStorage.getItem(STORE_THEME) || "light";
  applyTheme(savedTheme);
  els.themeToggle.addEventListener("click", function () {
    var cur = localStorage.getItem(STORE_THEME) || "light";
    var next = cur === "dark" ? "light" : cur === "light" ? "system" : "dark";
    localStorage.setItem(STORE_THEME, next);
    applyTheme(next);
  });

  // ---------- Chart + stats ----------
  function computeStatsAndChart(y, m, nDays) {
    var isCurrentMonth = (y === today.getFullYear() && m === today.getMonth());
    var isFutureMonth = (y > today.getFullYear()) || (y === today.getFullYear() && m > today.getMonth());
    var lastRelevantDay = isFutureMonth ? 0 : (isCurrentMonth ? today.getDate() : nDays);

    var totalTasks = state.tasks.length;
    var series = [];
    var totalTicks = 0;
    var bestDay = null, bestPct = -1;

    for (var d = 1; d <= lastRelevantDay; d++) {
      var doneCount = 0;
      state.tasks.forEach(function (task) {
        if (state.marks[markKey(y, m, d, task.id)]) doneCount++;
      });
      totalTicks += doneCount;
      var pct = totalTasks ? (doneCount / totalTasks) * 100 : 0;
      series.push({ day: d, pct: pct, done: doneCount });
      if (totalTasks && pct > bestPct) { bestPct = pct; bestDay = d; }
    }

    // hero pct = today's completion if current month & has tasks, else month-to-date average
    var heroPct = 0;
    if (totalTasks && series.length) {
      var sum = series.reduce(function (a, s) { return a + s.pct; }, 0);
      heroPct = Math.round(sum / series.length);
    }
    els.heroPct.innerHTML = heroPct + "<sup>%</sup>";

    // streak: consecutive 100% days ending at last relevant day
    var streak = 0;
    if (totalTasks) {
      for (var i = series.length - 1; i >= 0; i--) {
        if (series[i].pct >= 100) streak++; else break;
      }
    }
    els.statStreak.innerHTML = "<span class=\"flame\">●</span> " + streak + (streak === 1 ? " day" : " days");
    els.statBest.textContent = bestDay ? (MONTH_NAMES[m].slice(0, 3) + " " + bestDay + " · " + Math.round(bestPct) + "%") : "—";
    els.statTicks.textContent = totalTicks;
    els.statTasks.textContent = totalTasks;

    renderChart(series, isFutureMonth, totalTasks);
  }

  function renderChart(series, isFutureMonth, totalTasks) {
    els.chartHost.innerHTML = "";
    if (isFutureMonth || !totalTasks || !series.length) {
      var msg = !totalTasks ? "Add a task to see progress here." : (isFutureMonth ? "This month hasn't started yet." : "No data yet.");
      var div = document.createElement("div");
      div.className = "chart-empty";
      div.textContent = msg;
      els.chartHost.appendChild(div);
      return;
    }

    var W = 640, H = 168, padL = 8, padR = 8, padT = 14, padB = 22;
    var innerW = W - padL - padR, innerH = H - padT - padB;
    var n = series.length;

    function xAt(i) { return n === 1 ? padL + innerW / 2 : padL + (innerW * i) / (n - 1); }
    function yAt(pct) { return padT + innerH - (innerH * pct) / 100; }

    var svgNS = "http://www.w3.org/2000/svg";
    var svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("class", "chart-svg");
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", "Daily completion percentage across the month");

    // gridlines at 0/50/100
    [0, 50, 100].forEach(function (gv) {
      var gy = yAt(gv);
      var line = document.createElementNS(svgNS, "line");
      line.setAttribute("x1", padL); line.setAttribute("x2", W - padR);
      line.setAttribute("y1", gy); line.setAttribute("y2", gy);
      line.setAttribute("stroke", "var(--rule-soft)");
      line.setAttribute("stroke-width", "1");
      svg.appendChild(line);
      var lbl = document.createElementNS(svgNS, "text");
      lbl.setAttribute("x", 2); lbl.setAttribute("y", gy - 3);
      lbl.setAttribute("font-size", "8.5"); lbl.setAttribute("font-family", "IBM Plex Mono, monospace");
      lbl.setAttribute("fill", "var(--ink-faint)");
      lbl.textContent = gv;
      svg.appendChild(lbl);
    });

    // area fill
    var areaPts = series.map(function (s, i) { return xAt(i) + "," + yAt(s.pct); }).join(" L ");
    var areaPath = "M " + xAt(0) + "," + yAt(0) + " L " + areaPts + " L " + xAt(n - 1) + "," + yAt(0) + " Z";
    var defs = document.createElementNS(svgNS, "defs");
    var grad = document.createElementNS(svgNS, "linearGradient");
    grad.setAttribute("id", "areaGrad"); grad.setAttribute("x1", "0"); grad.setAttribute("y1", "0"); grad.setAttribute("x2", "0"); grad.setAttribute("y2", "1");
    var stop1 = document.createElementNS(svgNS, "stop"); stop1.setAttribute("offset", "0%"); stop1.setAttribute("stop-color", "var(--accent)"); stop1.setAttribute("stop-opacity", "0.32");
    var stop2 = document.createElementNS(svgNS, "stop"); stop2.setAttribute("offset", "100%"); stop2.setAttribute("stop-color", "var(--accent)"); stop2.setAttribute("stop-opacity", "0.02");
    grad.appendChild(stop1); grad.appendChild(stop2); defs.appendChild(grad); svg.appendChild(defs);

    var area = document.createElementNS(svgNS, "path");
    area.setAttribute("d", areaPath);
    area.setAttribute("fill", "url(#areaGrad)");
    area.setAttribute("stroke", "none");
    svg.appendChild(area);

    // line
    var linePts = series.map(function (s, i) { return (i === 0 ? "M " : "L ") + xAt(i) + "," + yAt(s.pct); }).join(" ");
    var linePath = document.createElementNS(svgNS, "path");
    linePath.setAttribute("d", linePts);
    linePath.setAttribute("fill", "none");
    linePath.setAttribute("stroke", "var(--accent)");
    linePath.setAttribute("stroke-width", "2");
    linePath.setAttribute("stroke-linecap", "round");
    linePath.setAttribute("stroke-linejoin", "round");
    svg.appendChild(linePath);

    // endpoint emphasis
    var lastS = series[n - 1];
    var ex = xAt(n - 1), ey = yAt(lastS.pct);
    var ring = document.createElementNS(svgNS, "circle");
    ring.setAttribute("cx", ex); ring.setAttribute("cy", ey); ring.setAttribute("r", "6");
    ring.setAttribute("fill", "var(--paper-raised)"); ring.setAttribute("stroke", "var(--accent)"); ring.setAttribute("stroke-width", "2");
    svg.appendChild(ring);
    var dot = document.createElementNS(svgNS, "circle");
    dot.setAttribute("cx", ex); dot.setAttribute("cy", ey); dot.setAttribute("r", "2.6");
    dot.setAttribute("fill", "var(--accent)");
    svg.appendChild(dot);

    // hover crosshair + hit targets
    var hoverLine = document.createElementNS(svgNS, "line");
    hoverLine.setAttribute("y1", padT); hoverLine.setAttribute("y2", H - padB);
    hoverLine.setAttribute("stroke", "var(--ink-faint)"); hoverLine.setAttribute("stroke-width", "1");
    hoverLine.setAttribute("stroke-dasharray", "2,2");
    hoverLine.style.opacity = "0";
    svg.appendChild(hoverLine);
    var hoverDot = document.createElementNS(svgNS, "circle");
    hoverDot.setAttribute("r", "4"); hoverDot.setAttribute("fill", "var(--accent)");
    hoverDot.setAttribute("stroke", "var(--paper-raised)"); hoverDot.setAttribute("stroke-width", "1.5");
    hoverDot.style.opacity = "0";
    svg.appendChild(hoverDot);

    var wrap = document.createElement("div");
    wrap.style.position = "relative";
    var tooltip = document.createElement("div");
    tooltip.className = "tooltip";
    wrap.appendChild(svg);
    wrap.appendChild(tooltip);
    els.chartHost.appendChild(wrap);

    var hitArea = document.createElementNS(svgNS, "rect");
    hitArea.setAttribute("x", padL); hitArea.setAttribute("y", 0);
    hitArea.setAttribute("width", innerW); hitArea.setAttribute("height", H);
    hitArea.setAttribute("fill", "transparent");
    svg.appendChild(hitArea);

    hitArea.addEventListener("mousemove", function (evt) {
      var rect = svg.getBoundingClientRect();
      var relX = ((evt.clientX - rect.left) / rect.width) * W;
      var idx = Math.round(((relX - padL) / innerW) * (n - 1));
      idx = Math.max(0, Math.min(n - 1, idx));
      var s = series[idx];
      var px = xAt(idx), py = yAt(s.pct);
      hoverLine.setAttribute("x1", px); hoverLine.setAttribute("x2", px);
      hoverLine.style.opacity = "1";
      hoverDot.setAttribute("cx", px); hoverDot.setAttribute("cy", py);
      hoverDot.style.opacity = "1";
      tooltip.style.left = ((px / W) * 100) + "%";
      tooltip.style.top = ((py / H) * 100) + "%";
      tooltip.innerHTML = MONTH_NAMES[state.view.month].slice(0, 3) + " " + s.day + " — " + Math.round(s.pct) + "% (" + s.done + "/" + totalTasks + ")";
      tooltip.classList.add("show");
    });
    hitArea.addEventListener("mouseleave", function () {
      hoverLine.style.opacity = "0";
      hoverDot.style.opacity = "0";
      tooltip.classList.remove("show");
    });
  }

  render();
})();
