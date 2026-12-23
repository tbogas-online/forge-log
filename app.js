(async () => {
  const STORAGE_KEY = "forge-log-entries-v1";
  const CUSTOM_KEY = "forge-log-custom-workouts-v1";
  const OVERRIDES_KEY = "forge-log-workout-overrides-v1";
  const MANUAL_PR_KEY = "forge-log-manual-prs-v1";
  const COACH_FEEDBACK_KEY = "forge-log-coach-feedback-v1";
  const PANELS_UI_KEY = "forge-log-panels-ui-v2";
  const LEGACY_CALENDAR_UI_KEY = "forge-log-calendar-ui-v1";
  const LAST_ACCESS_KEY = "forge-log-last-access-v1";
  const SYNC_SETTINGS_KEY = "forge-log-sync-settings-v1";
  const SYNC_REPO = "tbogas-online/forge-log";
  const SYNC_BRANCH = "main";
  const SYNC_FILE_PATH = "data/sync.json";

  const PANEL_IDS = ["workload", "coach", "calendar", "sessions", "prs", "detail"];

  const DEFAULT_PANELS_OPEN = {
    workload: true,
    coach: false,
    calendar: false,
    sessions: false,
    prs: false,
    detail: false,
  };

  const SECTION_HEADERS = [
    "STRENGTH ENDURANCE",
    "STRENGTH",
    "CONDITIONING",
    "SKILL",
    "ACCESSORY",
    "TEAM WORKOUT",
    "TEAM CONDITIONING",
    "PARTNER CONDITIONING",
    "HYBRID DOUBLES",
    "HYBRID",
  ];

  const state = {
    filter: "ALL",
    query: "",
    selectedId: null,
    mode: "detail", // detail | add | import-result | exercise | pr-form
    selectedExerciseId: null,
    prFormPreset: null,
    interval: "30", // 7 | 30 | 90 | all | custom
    lastPrBoard: [],
    customFrom: "",
    customTo: "",
    logs: loadLogs(),
    custom: loadCustom(),
    overrides: loadOverrides(),
    manualPrs: loadManualPrs(),
    coachFeedback: loadCoachFeedback(),
    detailExpanded: false,
    formulaVisible: false,
  };

  Object.assign(state, loadPanelsUi(state.custom));

  const els = {
    list: document.getElementById("workout-list"),
    detail: document.getElementById("detail"),
    detailPanel: document.getElementById("detail-panel"),
    detailPanelTitle: document.getElementById("detail-panel-title"),
    detailPanelMeta: document.getElementById("detail-panel-meta"),
    detailPanelClose: document.getElementById("detail-panel-close"),
    detailCollapseHint: document.getElementById("detail-collapse-hint"),
    stats: document.getElementById("stats"),
    search: document.getElementById("search"),
    filters: document.getElementById("filters"),
    addFooterBtn: document.getElementById("add-workout-footer-btn"),
    lastAccess: document.getElementById("last-access"),
    lastCodeUpdate: document.getElementById("last-code-update"),
    addWorkoutModal: document.getElementById("add-workout-modal"),
    addWorkoutHost: document.getElementById("add-workout-host"),
    addWorkoutClose: document.getElementById("add-workout-close"),
    addWorkoutBackdrop: document.getElementById("add-workout-backdrop"),
    exportBtn: document.getElementById("export-csv-btn"),
    exportBackupBtn: document.getElementById("export-backup-btn"),
    importBackupBtn: document.getElementById("import-backup-btn"),
    importBackupInput: document.getElementById("import-backup-input"),
    importCsvBtn: document.getElementById("import-csv-btn"),
    importCsvInput: document.getElementById("import-csv-input"),
    syncDevicesBtn: document.getElementById("sync-devices-btn"),
    syncDevicesModal: document.getElementById("sync-devices-modal"),
    syncDevicesHost: document.getElementById("sync-devices-host"),
    syncDevicesClose: document.getElementById("sync-devices-close"),
    syncDevicesBackdrop: document.getElementById("sync-devices-backdrop"),
    syncStatus: document.getElementById("sync-status"),
    prsGrid: document.getElementById("prs-grid"),
    prsRefresh: document.getElementById("prs-refresh"),
    prsAdd: document.getElementById("prs-add"),
    coachInsights: document.getElementById("coach-insights"),
    calendarGrid: document.getElementById("calendar-grid"),
    calendarTitle: document.getElementById("calendar-title"),
    calendarLegend: document.getElementById("calendar-legend"),
    calendarPanel: document.getElementById("calendar-panel"),
    calendarPanelMeta: document.getElementById("calendar-panel-meta"),
    calendarPrev: document.getElementById("calendar-prev"),
    calendarNext: document.getElementById("calendar-next"),
    workloadPanelMeta: document.getElementById("workload-panel-meta"),
    coachPanelMeta: document.getElementById("coach-panel-meta"),
    sessionsPanelMeta: document.getElementById("sessions-panel-meta"),
    prsPanelMeta: document.getElementById("prs-panel-meta"),
    chart: document.getElementById("workload-chart"),
    chartSummary: document.getElementById("workload-summary"),
    chartLegend: document.getElementById("workload-legend"),
    chartFormula: document.getElementById("workload-formula"),
    chartFormulaToggle: document.getElementById("workload-formula-toggle"),
    chartCaption: document.getElementById("workload-caption"),
    chartPeriod: document.getElementById("workload-period"),
    intervalPresets: document.getElementById("interval-presets"),
    intervalCustom: document.getElementById("interval-custom"),
    intervalFrom: document.getElementById("interval-from"),
    intervalTo: document.getElementById("interval-to"),
    intervalApply: document.getElementById("interval-apply"),
    balloon: document.getElementById("chart-balloon"),
    openBalloon: document.getElementById("open-balloon"),
    banner: document.getElementById("app-banner"),
  };

  const WORKOUT_TYPES = ["WOD", "HYBRID", "FBB", "RUN", "WALK", "HIT", "OTHER"];

  const LOAD_WEIGHTS = {
    WOD: 1.0,
    HYBRID: 1.25,
    FBB: 0.9,
    RUN: 0.35,
    WALK: 0.2,
    HIT: 1.2,
    OTHER: 0.8,
  };

  /** Extra load when the session log is marked as competition / event. */
  const COMPETITION_LOAD_BONUS = 1;

  const SERIES = [
    { key: "WOD", color: "#5ec8ff", label: "WOD" },
    { key: "HYBRID", color: "#ffb454", label: "Hybrid" },
    { key: "FBB", color: "#ff7a9a", label: "FBB" },
    { key: "RUN", color: "#7ddea0", label: "Run" },
    { key: "WALK", color: "#b8a4ff", label: "Walk" },
    { key: "HIT", color: "#ff6b4a", label: "HIT" },
    { key: "OTHER", color: "#b0a89a", label: "Other" },
  ];

  function loadManualPrs() {
    try {
      const items = JSON.parse(localStorage.getItem(MANUAL_PR_KEY) || "[]");
      return Array.isArray(items) ? items : [];
    } catch {
      return [];
    }
  }

  function saveManualPrs(opts) {
    localStorage.setItem(MANUAL_PR_KEY, JSON.stringify(state.manualPrs));
    if (!opts?.skipCloudPush) scheduleCloudPush();
  }

  function loadCoachFeedback() {
    try {
      const data = JSON.parse(localStorage.getItem(COACH_FEEDBACK_KEY) || "{}");
      return {
        kinds: data.kinds || {},
        suggestionTypes: data.suggestionTypes || {},
        dismissedIds: Array.isArray(data.dismissedIds) ? data.dismissedIds : [],
      };
    } catch {
      return { kinds: {}, suggestionTypes: {}, dismissedIds: [] };
    }
  }

  function saveCoachFeedback(opts) {
    localStorage.setItem(COACH_FEEDBACK_KEY, JSON.stringify(state.coachFeedback));
    if (!opts?.skipCloudPush) scheduleCloudPush();
  }

  function getDefaultCalendarMonth(custom = []) {
    const workouts = [...(window.WORKOUTS || []), ...custom].sort((a, b) =>
      b.date.localeCompare(a.date)
    );
    return (workouts[0]?.date || todayIso()).slice(0, 7);
  }

  function loadPanelsUi(custom) {
    let calendarMonth = getDefaultCalendarMonth(custom);

    try {
      const legacy = JSON.parse(localStorage.getItem(LEGACY_CALENDAR_UI_KEY) || "null");
      if (legacy && typeof legacy === "object" && typeof legacy.month === "string") {
        calendarMonth = legacy.month;
      }
    } catch {
      /* ignore */
    }

    try {
      const data = JSON.parse(localStorage.getItem(PANELS_UI_KEY) || "{}");
      if (typeof data.calendarMonth === "string") calendarMonth = data.calendarMonth;
    } catch {
      /* ignore */
    }

    return { panelsOpen: { ...DEFAULT_PANELS_OPEN }, calendarMonth };
  }

  function saveCalendarMonth() {
    localStorage.setItem(
      PANELS_UI_KEY,
      JSON.stringify({
        calendarMonth: state.calendarMonth,
      })
    );
  }

  function isPanelOpen(id) {
    return Boolean(state.panelsOpen[id]);
  }

  function syncPanel(id) {
    const panel = document.querySelector(`[data-panel="${id}"]`);
    const body = document.getElementById(`${id}-panel-body`);
    const toggle = document.querySelector(`[data-panel-toggle="${id}"]`);
    if (!panel || !body || !toggle) return;

    if (id === "detail" && !state.detailExpanded) {
      panel.hidden = true;
      panel.classList.add("is-collapsed");
      body.hidden = true;
      toggle.setAttribute("aria-expanded", "false");
      const closeBtn = document.getElementById("detail-panel-close");
      if (closeBtn) closeBtn.hidden = true;
      return;
    }

    if (id === "detail") {
      panel.hidden = false;
      const closeBtn = document.getElementById("detail-panel-close");
      if (closeBtn) closeBtn.hidden = false;
    }

    const open = isPanelOpen(id);
    panel.classList.toggle("is-collapsed", !open);
    body.hidden = !open;
    toggle.setAttribute("aria-expanded", String(open));
    const hint = toggle.querySelector(".panel-collapse-hint");
    if (hint) hint.textContent = open ? "Click to collapse" : "Click to expand";
  }

  function syncAllPanels() {
    for (const id of PANEL_IDS) syncPanel(id);
  }

  function setPanelOpen(id, open) {
    if (!PANEL_IDS.includes(id)) return;
    state.panelsOpen[id] = Boolean(open);
    syncPanel(id);
    if (id === "calendar" && state.panelsOpen.calendar) renderCalendar();
  }

  function togglePanel(id) {
    setPanelOpen(id, !isPanelOpen(id));
  }

  function recordCoachVote(insight, direction) {
    if (!insight?.kind || !["up", "down"].includes(direction)) return;
    const key = insight.kind;
    if (!state.coachFeedback.kinds[key]) {
      state.coachFeedback.kinds[key] = { up: 0, down: 0 };
    }
    state.coachFeedback.kinds[key][direction] += 1;

    if (insight.kind === "suggestion" && insight.type) {
      if (!state.coachFeedback.suggestionTypes[insight.type]) {
        state.coachFeedback.suggestionTypes[insight.type] = { up: 0, down: 0 };
      }
      state.coachFeedback.suggestionTypes[insight.type][direction] += 1;
    }

    if (insight.id && !state.coachFeedback.dismissedIds.includes(insight.id)) {
      state.coachFeedback.dismissedIds.push(insight.id);
    }

    saveCoachFeedback();
    renderCoach();
    showBanner(
      direction === "up"
        ? "Thanks — tip hidden. Coach will show more like this later."
        : "Got it — tip hidden. Coach will adjust future tips."
    );
  }

  function ensureSeedPrs() {
    if (!window.ForgePR?.SEED_PERFORMANCES?.length) return;
    const hasBackSquat = state.manualPrs.some((p) => p.exerciseId === "back-squat");
    if (hasBackSquat) return;
    state.manualPrs.push(...window.ForgePR.SEED_PERFORMANCES);
    saveManualPrs();
  }

  function loadLogs() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
    } catch {
      return {};
    }
  }

  function saveLogs(opts) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state.logs));
    if (!opts?.skipCloudPush) scheduleCloudPush();
  }

  function loadCustom() {
    try {
      const items = JSON.parse(localStorage.getItem(CUSTOM_KEY) || "[]");
      if (!Array.isArray(items)) return [];
      const seen = new Set(
        (window.WORKOUTS || []).map((w) => workoutContentKey(w))
      );
      const deduped = [];
      for (const item of items) {
        const key = workoutContentKey(item);
        if (seen.has(key)) continue;
        seen.add(key);
        deduped.push(item);
      }
      if (deduped.length !== items.length) {
        localStorage.setItem(CUSTOM_KEY, JSON.stringify(deduped));
      }
      return deduped;
    } catch {
      return [];
    }
  }

  function showBanner(message, isError = false) {
    if (!els.banner) return;
    els.banner.hidden = !message;
    els.banner.textContent = message || "";
    els.banner.classList.toggle("is-error", Boolean(isError));
    if (message) {
      clearTimeout(showBanner._timer);
      showBanner._timer = setTimeout(() => {
        els.banner.hidden = true;
        els.banner.textContent = "";
      }, 4200);
    }
  }

  function pulseSessionSaveFlash() {
    const flash = document.getElementById("save-flash");
    if (!flash) return;
    flash.hidden = false;
    flash.classList.add("is-on");
    clearTimeout(pulseSessionSaveFlash._timer);
    pulseSessionSaveFlash._timer = window.setTimeout(() => {
      flash.classList.remove("is-on");
      flash.hidden = true;
    }, 2200);
  }

  function saveCustom(opts) {
    localStorage.setItem(CUSTOM_KEY, JSON.stringify(state.custom));
    if (!opts?.skipCloudPush) scheduleCloudPush();
  }

  function loadOverrides() {
    try {
      const data = JSON.parse(localStorage.getItem(OVERRIDES_KEY) || "{}");
      return data && typeof data === "object" ? data : {};
    } catch {
      return {};
    }
  }

  function saveOverrides(opts) {
    localStorage.setItem(OVERRIDES_KEY, JSON.stringify(state.overrides));
    if (!opts?.skipCloudPush) scheduleCloudPush();
  }

  function isActivityType(type) {
    return type === "RUN" || type === "WALK";
  }

  function mergeWorkout(workout) {
    const override = state.overrides[workout.id];
    if (!override) return workout;
    const merged = { ...workout, ...override };
    if (override.activity === null) {
      delete merged.activity;
    } else if (override.activity) {
      merged.activity = { ...(workout.activity || {}), ...override.activity };
    }
    if (override.sections) merged.sections = override.sections;
    if (Object.prototype.hasOwnProperty.call(override, "rawText")) {
      merged.rawText = override.rawText;
    }
    return merged;
  }

  function workoutEditText(workout) {
    const raw = String(workout?.rawText || "").trim();
    if (raw) return raw;
    const body = sectionsToEditText(workout?.sections);
    if (!body.trim()) return "";
    const header =
      workout?.date && workout?.type && /^\d{4}-\d{2}-\d{2}$/.test(workout.date)
        ? `${isoToDmy(workout.date)} - ${workout.type}`
        : "";
    if (header && !body.includes(header)) {
      return `${header}\n\n${body}`;
    }
    return body;
  }

  function sectionsToEditText(sections) {
    const list = sections || [];
    const preamble = list.find((s) => s?.preamble)?.preamble || "";
    const parts = [];
    if (preamble) parts.push(preamble);
    for (const section of list) {
      const lines = [section.name];
      if (section.format) lines.push(section.format);
      if (section.content) lines.push(section.content);
      parts.push(lines.join("\n"));
    }
    return parts.join("\n\n");
  }

  function persistWorkoutUpdate(id, patch, opts = {}) {
    const customIdx = state.custom.findIndex((w) => w.id === id);
    const base =
      customIdx >= 0
        ? state.custom[customIdx]
        : (window.WORKOUTS || []).find((w) => w.id === id);
    if (!base) return false;

    const current = mergeWorkout(base);
    const next = { ...current, ...patch };
    if (patch.activity === null) {
      delete next.activity;
    } else if (patch.activity) {
      next.activity = { ...(current.activity || {}), ...patch.activity };
    }
    if (patch.sections) next.sections = patch.sections;
    const editedAt = new Date().toISOString();
    next.updatedAt = editedAt;

    if (customIdx >= 0) {
      state.custom[customIdx] = { ...next, custom: true };
      markLocalWorkoutEditGrace();
      saveCustom({ skipCloudPush: opts?.skipCloudPush });
      if (!opts?.skipCloudPush) scheduleCloudPush({ immediate: true });
      return true;
    }

    state.overrides[id] = {
      ...state.overrides[id],
      date: next.date,
      type: next.type,
      title: next.title,
      titleManual: next.titleManual,
      classTime: next.classTime,
      box: next.box,
      sections: next.sections,
      rawText: next.rawText,
      activity: next.activity ? next.activity : null,
      updatedAt: editedAt,
    };
    markLocalWorkoutEditGrace();
    saveOverrides(opts);
    if (!opts?.skipCloudPush) scheduleCloudPush({ immediate: true });
    return true;
  }

  function allWorkouts() {
    return [...(window.WORKOUTS || []), ...state.custom]
      .map(mergeWorkout)
      .filter((w) => !state.logs[w.id]?.deleted);
  }

  function formatDate(iso) {
    const d = new Date(`${iso}T12:00:00`);
    return d.toLocaleDateString("en-GB", {
      weekday: "short",
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  }

  function todayIso() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  function badgeClass(type) {
    return type.toLowerCase();
  }

  function typeIconSvg(type) {
    const key = String(type || "").toUpperCase();
    const solid = new Set(["ALL", "HIT", "OTHER"]);
    const paths = {
      ALL: '<path d="M3 3h4v4H3zm6 0h4v4H9zM3 9h4v4H3zm6 0h4v4H9z"/>',
      WOD: '<path d="M2 8h12M4 5.5v5M12 5.5v5M5.5 6.5v3M10.5 6.5v3"/>',
      HYBRID:
        '<circle cx="5.5" cy="8" r="2.5"/><path d="M8 8h6M11 5.5v5M13.5 6.5v3"/>',
      FBB: '<path d="M3 8h10M5 6v4M11 6v4M6.5 7v2M9.5 7v2"/>',
      RUN: '<path d="M3 11c2-3 3.5-4 5-4s3 1 5 4"/><path d="M9 4.5l1.2 1.2L12 4"/>',
      WALK:
        '<ellipse cx="5.5" cy="6" rx="1.6" ry="2.2" transform="rotate(-18 5.5 6)"/><ellipse cx="10.5" cy="10" rx="1.6" ry="2.2" transform="rotate(-18 10.5 10)"/>',
      HIT: '<path d="M9 2L4 9h4l-1 5 5-7H8l1-5z"/>',
      OTHER:
        '<circle cx="4" cy="8" r="1.1"/><circle cx="8" cy="8" r="1.1"/><circle cx="12" cy="8" r="1.1"/>',
      LOGGED: '<path d="M3.5 8.2l2.8 2.8 6.2-6.2"/>',
    };
    const body = paths[key] || paths.OTHER;
    const solidClass = solid.has(key) || (!paths[key] && solid.has("OTHER")) ? " is-solid" : "";
    return `<svg class="type-icon${solidClass}" viewBox="0 0 16 16" aria-hidden="true">${body}</svg>`;
  }

  function typeBadgeHtml(type) {
    const label = escapeHtml(type || "OTHER");
    return `<span class="badge ${badgeClass(type)}">${typeIconSvg(type)}${label}</span>`;
  }

  function isCompetitionSession(workout) {
    return Boolean(getLog(workout?.id)?.competition);
  }

  function sessionLoad(workout) {
    const base = LOAD_WEIGHTS[workout.type] ?? 1;
    let load;
    if (workout.type === "RUN" || workout.type === "WALK") {
      const km = Number(workout.activity?.distanceKm || 0);
      load = base + km * (workout.type === "RUN" ? 0.28 : 0.12);
      // Longer runs get a small distance bonus (runs only).
      if (workout.type === "RUN") {
        if (km >= 21) load += 0.55;
        else if (km >= 10) load += 0.4;
        else if (km >= 5) load += 0.25;
      }
    } else {
      load = base;
      const sectionNames = (workout.sections || []).map((s) => s.name);
      if (sectionNames.some((n) => /STRENGTH/.test(n))) load += 0.25;
      if (sectionNames.some((n) => /CONDITIONING|HYBRID|TEAM|PARTNER/.test(n))) {
        load += 0.35;
      }
      if (
        (workout.sections || []).some((s) =>
          /1RM|AMRAP|FOR TIME/i.test(`${s.format || ""} ${s.content || ""}`)
        )
      ) {
        load += 0.15;
      }
    }
    if (isCompetitionSession(workout) && isCompleted(workout)) {
      load += COMPETITION_LOAD_BONUS;
    }
    return Math.round(load * 100) / 100;
  }

  function weekStartIso(isoDate) {
    // Weeks run Sunday → Saturday.
    const d = new Date(`${isoDate}T12:00:00`);
    d.setDate(d.getDate() - d.getDay());
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const dayNum = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${dayNum}`;
  }

  function addDaysIso(iso, days) {
    const d = new Date(`${iso}T12:00:00`);
    d.setDate(d.getDate() + days);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const dayNum = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${dayNum}`;
  }

  function getIntervalRange() {
    const workouts = allWorkouts().slice().sort((a, b) => a.date.localeCompare(b.date));
    const dataStart = workouts[0]?.date || todayIso();
    const dataEnd = workouts[workouts.length - 1]?.date || todayIso();
    const today = todayIso();
    // Anchor "last N days" to the latest available session so historical logs stay visible
    const anchorEnd = dataEnd > today ? dataEnd : today;

    if (state.interval === "all") {
      return { from: dataStart, to: dataEnd, label: "All time" };
    }

    if (state.interval === "custom") {
      let from = state.customFrom || addDaysIso(anchorEnd, -29);
      let to = state.customTo || anchorEnd;
      if (from > to) [from, to] = [to, from];
      return { from, to, label: "Custom interval" };
    }

    const days = Number(state.interval) || 30;
    return {
      from: addDaysIso(anchorEnd, -(days - 1)),
      to: anchorEnd,
      label: `Last ${days} days`,
    };
  }

  function emptyLoadBucket(key, grain = "week") {
    return {
      week: key, // bucket start key (day or Sunday week-start)
      grain,
      total: 0,
      sessions: 0,
      runKm: 0,
      byType: Object.fromEntries(WORKOUT_TYPES.map((t) => [t, 0])),
      items: [],
    };
  }

  function rangeDaySpan(range) {
    if (!range?.from || !range?.to) return 0;
    return (
      Math.round(
        (new Date(`${range.to}T12:00:00`) - new Date(`${range.from}T12:00:00`)) / 86400000
      ) + 1
    );
  }

  /** Daily bars for short ranges; weekly (Sun–Sat) for longer ones. */
  function chartGrainForRange(range) {
    return rangeDaySpan(range) <= 14 ? "day" : "week";
  }

  function buildLoadBuckets(range, grain = "week") {
    const byKey = new Map();
    const from = range?.from;
    const to = range?.to;
    const step = grain === "day" ? 1 : 7;
    const bucketKey = (iso) => (grain === "day" ? iso : weekStartIso(iso));

    for (const w of allWorkouts()) {
      if (!isCompleted(w)) continue;
      if (from && w.date < from) continue;
      if (to && w.date > to) continue;
      const key = bucketKey(w.date);
      if (!byKey.has(key)) byKey.set(key, emptyLoadBucket(key, grain));
      const bucket = byKey.get(key);
      const load = sessionLoad(w);
      bucket.total += load;
      bucket.sessions += 1;
      bucket.byType[w.type] = (bucket.byType[w.type] || 0) + load;
      bucket.items.push({ ...w, load });
      if (w.type === "RUN" && w.activity?.distanceKm != null) {
        bucket.runKm += Number(w.activity.distanceKm);
      }
    }

    if (from && to) {
      let cursor = bucketKey(from);
      const last = bucketKey(to);
      while (cursor <= last) {
        if (!byKey.has(cursor)) byKey.set(cursor, emptyLoadBucket(cursor, grain));
        cursor = addDaysIso(cursor, step);
      }
    }

    return [...byKey.values()]
      .map((b) => ({
        ...b,
        total: Math.round(b.total * 100) / 100,
        runKm: Math.round(b.runKm * 100) / 100,
        items: b.items.slice().sort((a, c) => a.date.localeCompare(c.date)),
      }))
      .sort((a, b) => a.week.localeCompare(b.week));
  }

  function buildWeeklyLoad(range) {
    return buildLoadBuckets(range, "week");
  }

  function weekEndIso(weekStart) {
    return addDaysIso(weekStart, 6);
  }

  function bucketEndIso(bucket) {
    if (bucket?.grain === "day") return bucket.week;
    return weekEndIso(bucket.week);
  }

  function sundayWeekNumber(isoDate) {
    // Week 1 = week that contains Jan 1 (Sunday-start weeks).
    const d = new Date(`${isoDate}T12:00:00`);
    const yearStart = new Date(d.getFullYear(), 0, 1);
    const dayOfYear = Math.floor((d - yearStart) / 86400000) + 1;
    return Math.ceil((dayOfYear + yearStart.getDay()) / 7);
  }

  function weekLabel(weekStart) {
    return `W${sundayWeekNumber(weekStart)}`;
  }

  function bucketAxisLabel(bucket) {
    if (bucket.grain === "day") {
      const d = new Date(`${bucket.week}T12:00:00`);
      return d.toLocaleDateString("en-GB", { weekday: "short" });
    }
    return weekLabel(bucket.week);
  }

  function bucketSubLabel(bucket) {
    const d = new Date(`${bucket.week}T12:00:00`);
    return d.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
    });
  }

  function bucketHeadLabel(bucket) {
    if (bucket.grain === "day") {
      return formatPeriodDate(bucket.week);
    }
    return `${weekLabel(bucket.week)} · ${formatPeriodDate(bucket.week)} – ${formatPeriodDate(bucketEndIso(bucket))}`;
  }

  function formatPeriodDate(iso) {
    const d = new Date(`${iso}T12:00:00`);
    return d.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  }

  function formatShortDate(iso) {
    const d = new Date(`${iso}T12:00:00`);
    return d.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
    });
  }

  function syncFormulaVisibility() {
    if (!els.chartFormula || !els.chartFormulaToggle) return;
    els.chartFormula.hidden = !state.formulaVisible;
    els.chartFormulaToggle.hidden = state.formulaVisible;
  }

  function syncIntervalControls() {
    if (!els.intervalPresets) return;
    els.intervalPresets.querySelectorAll("[data-interval]").forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset.interval === state.interval);
    });
    if (els.intervalCustom) {
      els.intervalCustom.hidden = state.interval !== "custom";
    }
    const range = getIntervalRange();
    if (els.intervalFrom && !els.intervalFrom.value) els.intervalFrom.value = range.from;
    if (els.intervalTo && !els.intervalTo.value) els.intervalTo.value = range.to;
    if (state.interval === "custom") {
      if (els.intervalFrom) els.intervalFrom.value = state.customFrom || range.from;
      if (els.intervalTo) els.intervalTo.value = state.customTo || range.to;
    }
  }

  function activeTypeFilter() {
    return SERIES.some((s) => s.key === state.filter) ? state.filter : null;
  }

  function syncFilterButtons() {
    if (!els.filters) return;
    els.filters.querySelectorAll("[data-filter]").forEach((el) => {
      el.classList.toggle("is-active", el.dataset.filter === state.filter);
    });
  }

  function setTypeFilter(next) {
    state.filter = next || "ALL";
    syncFilterButtons();
    renderList();
    renderWorkload();
  }

  function weeksForChart(weeks) {
    const typeFilter = activeTypeFilter();
    if (!typeFilter) return weeks;
    return weeks.map((w) => {
      const value = Math.round((w.byType[typeFilter] || 0) * 100) / 100;
      const items = (w.items || []).filter((i) => i.type === typeFilter);
      const byType = Object.fromEntries(WORKOUT_TYPES.map((t) => [t, 0]));
      byType[typeFilter] = value;
      return {
        ...w,
        total: value,
        sessions: items.length,
        runKm:
          typeFilter === "RUN"
            ? Math.round(
                items.reduce((sum, i) => sum + Number(i.activity?.distanceKm || 0), 0) * 100
              ) / 100
            : 0,
        byType,
        items,
      };
    });
  }

  function renderWorkload() {
    const range = getIntervalRange();
    const grain = chartGrainForRange(range);
    const weeks = weeksForChart(buildLoadBuckets(range, grain));
    if (!els.chart) return;
    syncIntervalControls();
    syncFilterButtons();

    const typeFilter = activeTypeFilter();
    const series = typeFilter ? SERIES.filter((s) => s.key === typeFilter) : SERIES;

    const inRangeSessions = allWorkouts().filter((w) => {
      if (!isCompleted(w)) return false;
      if (w.date < range.from || w.date > range.to) return false;
      if (typeFilter && w.type !== typeFilter) return false;
      return true;
    });
    const firstSession = inRangeSessions
      .slice()
      .sort((a, b) => a.date.localeCompare(b.date))[0]?.date;
    const lastSession = inRangeSessions
      .slice()
      .sort((a, b) => b.date.localeCompare(a.date))[0]?.date;

    const totalLoad = weeks.reduce((s, w) => s + w.total, 0);
    const peak = weeks.reduce((m, w) => Math.max(m, w.total), 0);
    const activeBuckets = weeks.filter((w) => w.sessions > 0);
    const avg = activeBuckets.length ? totalLoad / activeBuckets.length : 0;
    const runKm = weeks.reduce((s, w) => s + w.runKm, 0);
    const bucketCount = weeks.length;
    const daySpan = rangeDaySpan(range);
    const bucketWord = grain === "day" ? "day" : "week";
    const bucketWordPlural = grain === "day" ? "days" : "weeks";

    if (els.chartCaption) {
      els.chartCaption.textContent =
        grain === "day"
          ? `${range.label}${typeFilter ? ` · ${typeFilter}` : ""} · ${bucketCount} ${bucketWordPlural} · daily bars`
          : `${range.label}${typeFilter ? ` · ${typeFilter}` : ""} · ${bucketCount} ${bucketWordPlural} · Sun–Sat buckets`;
    }

    if (els.chartPeriod) {
      els.chartPeriod.textContent = `${formatPeriodDate(range.from)} → ${formatPeriodDate(range.to)}  ·  ${daySpan} days${
        firstSession && lastSession
          ? `  ·  sessions ${formatPeriodDate(firstSession)}–${formatPeriodDate(lastSession)}`
          : "  ·  no sessions in range"
      }`;
    }

    if (els.workloadPanelMeta) {
      els.workloadPanelMeta.textContent = `${formatPeriodDate(range.from)} → ${formatPeriodDate(range.to)}`;
    }

    if (els.chartFormula) {
      els.chartFormula.textContent =
        `Load formula (completed sessions only): WOD 1.0 · Hybrid 1.25 · FBB 0.9 · HIT 1.2 · Other 0.8 · Run 0.35+0.28/km (+0.25 from 5km, +0.40 from 10km, +0.55 from 21km) · Walk 0.2+0.12/km · +0.25 strength · +0.35 conditioning/team · +0.15 hard effort (1RM/AMRAP/For Time) · +${COMPETITION_LOAD_BONUS} competition/event. Chart uses daily bars for ≤14 days, otherwise Sunday–Saturday weeks. Click a legend item to filter.`;
    }

    els.chartSummary.innerHTML = `
      <div class="stat"><strong>${totalLoad.toFixed(1)}</strong><span>Total load</span></div>
      <div class="stat"><strong>${avg.toFixed(1)}</strong><span>Avg / ${bucketWord}</span></div>
      <div class="stat"><strong>${peak.toFixed(1)}</strong><span>Peak ${bucketWord}</span></div>
      <div class="stat"><strong>${runKm.toFixed(1)}</strong><span>Run km</span></div>
    `;

    els.chartLegend.innerHTML =
      SERIES.map((s) => {
        const active = typeFilter === s.key;
        const dimmed = Boolean(typeFilter && !active);
        return `
      <button type="button" class="legend-item${active ? " is-active" : ""}${dimmed ? " is-dimmed" : ""}" data-legend-filter="${s.key}">
        <span class="legend-swatch" style="background:${s.color}"></span>${s.label}
      </button>`;
      }).join("") +
      `
      <button type="button" class="legend-item${!typeFilter ? " is-active" : ""}" data-legend-filter="ALL">
        <span class="legend-swatch" style="background:var(--accent);height:3px;width:14px;border-radius:99px"></span>Total load
      </button>`;

    els.chartLegend.querySelectorAll("[data-legend-filter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const next = btn.dataset.legendFilter;
        if (next === "ALL") {
          setTypeFilter("ALL");
          return;
        }
        setTypeFilter(state.filter === next ? "ALL" : next);
      });
    });

    const width = 920;
    const height = 280;
    const pad = { top: 28, right: 24, bottom: 54, left: 42 };
    const plotW = width - pad.left - pad.right;
    const plotH = height - pad.top - pad.bottom;
    const maxY = Math.max(peak * 1.15, 1);
    const barGroupW = plotW / Math.max(weeks.length, 1);
    const barW = Math.min(42, barGroupW * 0.62);

    const y = (v) => pad.top + plotH - (v / maxY) * plotH;
    const xCenter = (i) => pad.left + i * barGroupW + barGroupW / 2;

    const periodLabel = `Period: ${formatPeriodDate(range.from)} – ${formatPeriodDate(range.to)}`;

    const gridLines = [0, 0.25, 0.5, 0.75, 1]
      .map((t) => {
        const val = maxY * t;
        const yy = y(val);
        return `
          <line x1="${pad.left}" y1="${yy}" x2="${width - pad.right}" y2="${yy}" stroke="rgba(232,224,200,0.1)" />
          <text x="${pad.left - 8}" y="${yy + 4}" text-anchor="end" fill="#9a947f" font-size="11" font-family="IBM Plex Mono, monospace">${val.toFixed(1)}</text>
        `;
      })
      .join("");

    const stacks = weeks
      .map((week, i) => {
        let yCursor = 0;
        const rects = series.map((serie) => {
          const value = week.byType[serie.key] || 0;
          if (!value) return "";
          const y0 = yCursor;
          yCursor += value;
          const top = y(yCursor);
          const bottom = y(y0);
          const h = Math.max(bottom - top, 0);
          const cx = xCenter(i) - barW / 2;
          return `<rect x="${cx}" y="${top}" width="${barW}" height="${h}" fill="${serie.color}" rx="2" pointer-events="none" />`;
        }).join("");

        const hitX = pad.left + i * barGroupW;
        const hitW = barGroupW;

        return `
          <g class="week-group" data-week-index="${i}">
            ${rects}
            <rect class="chart-hit" data-week-index="${i}" x="${hitX}" y="${pad.top}" width="${hitW}" height="${plotH}" />
            <text x="${xCenter(i)}" y="${height - 28}" text-anchor="middle" fill="#c8f04d" font-size="11" font-family="IBM Plex Mono, monospace" pointer-events="none">${bucketAxisLabel(week)}</text>
            <text x="${xCenter(i)}" y="${height - 14}" text-anchor="middle" fill="#9a947f" font-size="10" font-family="IBM Plex Sans, sans-serif" pointer-events="none">${bucketSubLabel(week)}</text>
            ${
              week.total > 0
                ? `<text x="${xCenter(i)}" y="${y(week.total) - 8}" text-anchor="middle" fill="#ebe6d6" font-size="11" font-family="IBM Plex Mono, monospace" pointer-events="none">${week.total.toFixed(1)}</text>`
                : ""
            }
            <circle cx="${xCenter(i)}" cy="${y(week.total)}" r="3.5" fill="#c8f04d" pointer-events="none" />
          </g>
        `;
      })
      .join("");

    const linePoints = weeks
      .map((week, i) => `${i === 0 ? "M" : "L"} ${xCenter(i)} ${y(week.total)}`)
      .join(" ");

    const grainTitle = grain === "day" ? "Load units / day" : "Load units / week";

    els.chart.innerHTML = `
      <rect width="${width}" height="${height}" fill="transparent" />
      ${gridLines}
      <path d="${linePoints}" fill="none" stroke="#c8f04d" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round" pointer-events="none" />
      ${stacks}
      <text x="${pad.left}" y="16" fill="#9a947f" font-size="11" font-family="IBM Plex Sans, sans-serif" pointer-events="none">${grainTitle} · ${periodLabel}</text>
    `;

    bindChartBalloon(weeks);
  }

  function hideChartBalloon() {
    if (!els.balloon) return;
    els.balloon.hidden = true;
    els.balloon.innerHTML = "";
    delete els.balloon.dataset.activeWeekIndex;
  }

  function firstContentLine(section) {
    if (!section) return "";
    return String(section.content || "")
      .split("\n")
      .map((l) => l.trim())
      .find((l) => l) || "";
  }

  function clip(text, max = 42) {
    const t = String(text || "").replace(/\s+/g, " ").trim();
    if (!t) return "";
    return t.length > max ? `${t.slice(0, max - 1)}…` : t;
  }

  function sectionByName(workout, matcher) {
    return (workout.sections || []).find((s) => matcher.test(s.name || ""));
  }

  function shortSessionInfo(workout) {
    const type = workout.type;

    if (type === "RUN" || type === "WALK") {
      const a = workout.activity || {};
      const pace = paceText(a);
      return [
        a.distanceKm != null ? `${a.distanceKm} km` : null,
        a.duration || null,
        pace || null,
      ].filter(Boolean);
    }

    if (type === "HYBRID") {
      const hybrid =
        sectionByName(workout, /HYBRID|DOUBLES/) || (workout.sections || [])[0];
      return [
        clip(hybrid?.format || "Hybrid", 36),
        clip(firstContentLine(hybrid), 36),
      ].filter(Boolean);
    }

    if (type === "FBB") {
      const strength = sectionByName(workout, /^STRENGTH$/);
      const accessory = sectionByName(workout, /ACCESSORY/);
      const endurance = sectionByName(workout, /ENDURANCE/);
      return [
        strength ? clip(firstContentLine(strength) || strength.format, 36) : null,
        accessory ? clip(firstContentLine(accessory) || accessory.format, 36) : null,
        endurance ? clip(endurance.format || firstContentLine(endurance), 36) : null,
      ].filter(Boolean);
    }

    // WOD: strength lift + conditioning format
    const strength = sectionByName(workout, /STRENGTH/);
    const conditioning = sectionByName(
      workout,
      /CONDITIONING|TEAM|PARTNER|FRAN|NANCY/
    );
    return [
      strength ? clip(firstContentLine(strength) || strength.format, 36) : null,
      conditioning
        ? clip(conditioning.format || firstContentLine(conditioning), 36)
        : null,
    ].filter(Boolean);
  }

  function sessionDetailText(workout) {
    return shortSessionInfo(workout).join("\n");
  }

  function renderBalloonContent(week) {
    const emptyLabel = week.grain === "day" ? "No sessions this day" : "No sessions this week";
    if (!week.items.length) {
      return `
        <div class="chart-balloon-head">
          <div>
            <strong>${bucketHeadLabel(week)}</strong>
            <span>${emptyLabel}</span>
          </div>
        </div>`;
    }

    const list = week.items
      .map((item) => {
        const isRunWalk = item.type === "RUN" || item.type === "WALK";
        const title = isRunWalk
          ? [item.activity?.distanceKm != null ? `${item.activity.distanceKm} km` : null, item.activity?.duration || null]
              .filter(Boolean)
              .join(" · ")
          : item.title;
        const details = shortSessionInfo(item).join("\n");

        return `
          <li class="chart-balloon-item" data-session-id="${escapeAttr(item.id)}">
            <div class="chart-balloon-row">
              ${typeBadgeHtml(item.type)}
              <span class="title">${escapeHtml(title || item.title)}</span>
              <button type="button" class="balloon-plus" data-expand="${escapeAttr(item.id)}" aria-expanded="false" aria-label="Show session details">+</button>
            </div>
            <div class="balloon-details" data-details-for="${escapeAttr(item.id)}" hidden>${escapeHtml(details || item.title)}</div>
            <button type="button" class="balloon-open" data-open="${escapeAttr(item.id)}" hidden>Open session</button>
          </li>`;
      })
      .join("");

    return `
      <div class="chart-balloon-head">
        <div>
          <strong>${bucketHeadLabel(week)}</strong>
          <span>${week.sessions} session${week.sessions === 1 ? "" : "s"} · load ${week.total.toFixed(2)}</span>
        </div>
      </div>
      <ul class="chart-balloon-list">${list}</ul>`;
  }

  function positionBalloon(hitEl) {
    if (!els.balloon || !hitEl) return;
    const hitRect = hitEl.getBoundingClientRect();
    const balloonRect = els.balloon.getBoundingClientRect();
    let left = hitRect.left + hitRect.width / 2 - balloonRect.width / 2;
    let top = hitRect.top - balloonRect.height - 10;
    left = Math.max(8, Math.min(left, window.innerWidth - balloonRect.width - 8));
    if (top < 8) top = hitRect.bottom + 10;
    if (top + balloonRect.height > window.innerHeight - 8) {
      top = Math.max(8, hitRect.top - balloonRect.height - 10);
    }
    els.balloon.style.left = `${left}px`;
    els.balloon.style.top = `${top}px`;
  }

  let chartBalloonOutsideBound = false;

  function bindChartBalloon(weeks) {
    if (!els.chart || !els.balloon) return;
    hideChartBalloon();

    let hideTimer = null;
    const clearHide = () => {
      if (hideTimer) {
        clearTimeout(hideTimer);
        hideTimer = null;
      }
    };

    const showWeek = (index, hitEl) => {
      const week = weeks[index];
      if (!week) return;
      clearHide();
      els.balloon.hidden = false;
      els.balloon.dataset.activeWeekIndex = String(index);
      els.balloon.innerHTML = renderBalloonContent(week);
      positionBalloon(hitEl);
    };

    if (!chartBalloonOutsideBound) {
      chartBalloonOutsideBound = true;
      document.addEventListener("click", (e) => {
        if (!els.balloon || els.balloon.hidden) return;
        if (e.target.closest(".chart-hit") || e.target.closest("#chart-balloon")) return;
        hideChartBalloon();
      });
    }

    els.chart.querySelectorAll(".chart-hit").forEach((hit) => {
      hit.addEventListener("mouseenter", () => {
        showWeek(Number(hit.dataset.weekIndex), hit);
      });
      hit.addEventListener("mousemove", () => {
        if (!els.balloon.hidden) positionBalloon(hit);
      });
      hit.addEventListener("mouseleave", () => {
        clearHide();
        hideTimer = setTimeout(() => {
          if (!els.balloon.matches(":hover")) hideChartBalloon();
        }, 160);
      });
      hit.addEventListener("click", (e) => {
        e.stopPropagation();
        const index = Number(hit.dataset.weekIndex);
        if (
          !els.balloon.hidden &&
          els.balloon.dataset.activeWeekIndex === String(index)
        ) {
          hideChartBalloon();
          return;
        }
        showWeek(index, hit);
      });
    });

    els.balloon.onmouseenter = () => clearHide();
    els.balloon.onmouseleave = () => {
      clearHide();
      hideTimer = setTimeout(hideChartBalloon, 120);
    };

    els.balloon.onclick = (e) => {
      const expandBtn = e.target.closest("[data-expand]");
      if (expandBtn) {
        const id = expandBtn.dataset.expand;
        const details = els.balloon.querySelector(`[data-details-for="${CSS.escape(id)}"]`);
        const openBtn = els.balloon.querySelector(`[data-open="${CSS.escape(id)}"]`);
        if (!details) return;
        const open = details.hidden;
        details.hidden = !open;
        if (openBtn) openBtn.hidden = !open;
        expandBtn.setAttribute("aria-expanded", open ? "true" : "false");
        expandBtn.textContent = open ? "−" : "+";
        return;
      }

      const openBtn = e.target.closest("[data-open]");
      if (openBtn) {
        const id = openBtn.dataset.open;
        hideChartBalloon();
        selectWorkout(id, { open: true });
        document.getElementById("detail")?.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    };
  }

  function isPastDue(workout) {
    return Boolean(workout?.date && workout.date < todayIso());
  }

  function getLog(id) {
    return state.logs[id] || null;
  }

  function isCompleted(workoutOrId) {
    const workout =
      typeof workoutOrId === "string"
        ? allWorkouts().find((w) => w.id === workoutOrId)
        : workoutOrId;
    if (!workout) return false;
    const entry = getLog(workout.id);
    if (entry && typeof entry.completed === "boolean") return entry.completed;
    // Default: past-due sessions count as complete
    if (isPastDue(workout)) return true;
    if (workout.activity?.duration || workout.activity?.distanceKm != null) return true;
    return false;
  }

  function setCompleted(workout, completed) {
    const prev = getLog(workout.id) || {};
    state.logs[workout.id] = {
      ...prev,
      completed: Boolean(completed),
      completedManual: true,
      updatedAt: new Date().toISOString(),
    };
    // Persist immediately; cloud push merges by updatedAt so this won't be clobbered.
    saveLogs({ skipCloudPush: true });
    syncCloudAfterLocalChange().then(() => renderSyncStatus());
  }

  function deleteWorkoutById(id) {
    const workout = allWorkouts().find((w) => w.id === id);
    if (!workout) return false;
    const prev = getLog(id) || {};
    const deletedLog = {
      ...prev,
      deleted: true,
      completed: true,
      completedManual: true,
      updatedAt: new Date().toISOString(),
    };
    if (workout.custom) {
      state.custom = state.custom.filter((w) => w.id !== id);
      state.logs[id] = deletedLog;
      saveCustom({ skipCloudPush: true });
      saveLogs({ skipCloudPush: true });
      return true;
    }
    // Seeded sessions can't be removed from data file; mark deleted in logs
    state.logs[id] = deletedLog;
    delete state.overrides[id];
    saveOverrides({ skipCloudPush: true });
    saveLogs({ skipCloudPush: true });
    return true;
  }

  async function afterWorkoutDeleted(deletedId) {
    if (state.selectedId === deletedId) {
      state.selectedId =
        allWorkouts().sort((a, b) => b.date.localeCompare(a.date))[0]?.id || null;
      state.detailExpanded = false;
    }
    hideOpenBalloon();
    renderPrs();
    renderStats();
    renderWorkload();
    renderList();
    renderDetail();
    syncDetailPanel();
    const synced = await syncCloudAfterLocalChange();
    renderSyncStatus();
    if (!loadSyncSettings().token) {
      showBanner(
        "Session deleted on this device. Add a GitHub token in Sync devices to sync the delete.",
        true
      );
    } else if (synced?.ok) {
      showBanner("Session deleted and synced to cloud.");
    } else {
      showBanner("Session deleted locally. Cloud upload failed — try Upload now.", true);
    }
  }

  function confirmDeleteWorkout(id) {
    const workout = allWorkouts().find((w) => w.id === id);
    if (!workout) return;
    const label = `${formatDate(workout.date)} · ${workout.title}`;
    if (!window.confirm(`Delete this session?\n\n${label}`)) return;
    if (deleteWorkoutById(id)) afterWorkoutDeleted(id);
  }

  function hideOpenBalloon() {
    if (!els.openBalloon) return;
    els.openBalloon.hidden = true;
    els.openBalloon.innerHTML = "";
  }

  function showOpenBalloon(workoutId, anchorEl) {
    const workout = allWorkouts().find((w) => w.id === workoutId);
    if (!workout || !els.openBalloon || !anchorEl) return;

    hideOpenBalloon();
    els.openBalloon.hidden = false;
    els.openBalloon.innerHTML = `
      <p class="open-balloon-title">${escapeHtml(clip(workout.title, 36))}</p>
      <button type="button" class="open-balloon-action" data-action="${isCompleted(workout) ? "reopen" : "complete"}">${isCompleted(workout) ? "Mark open" : "Mark complete"}</button>
      <button type="button" class="open-balloon-action is-danger" data-action="delete">Delete</button>
    `;

    const rect = anchorEl.getBoundingClientRect();
    const balloonRect = els.openBalloon.getBoundingClientRect();
    let left = rect.left + rect.width / 2 - balloonRect.width / 2;
    let top = rect.bottom + 8;
    left = Math.max(8, Math.min(left, window.innerWidth - balloonRect.width - 8));
    if (top + balloonRect.height > window.innerHeight - 8) {
      top = rect.top - balloonRect.height - 8;
    }
    els.openBalloon.style.left = `${left}px`;
    els.openBalloon.style.top = `${top}px`;

    els.openBalloon.onclick = (e) => {
      e.preventDefault();
      e.stopPropagation();
      const actionBtn = e.target.closest("[data-action]");
      if (!actionBtn) return;
      const action = actionBtn.dataset.action;
      if (action === "complete") {
        setCompleted(workout, true);
        hideOpenBalloon();
        showBanner("Marked complete.");
        renderStats();
        renderWorkload();
        renderList();
        if (state.selectedId === workout.id) renderDetail();
        return;
      }
      if (action === "reopen") {
        setCompleted(workout, false);
        hideOpenBalloon();
        showBanner("Marked open.");
        renderStats();
        renderWorkload();
        renderList();
        if (state.selectedId === workout.id) renderDetail();
        return;
      }
      if (action === "delete") {
        if (deleteWorkoutById(workout.id)) afterWorkoutDeleted(workout.id);
      }
    };
  }

  function ensurePastDueComplete() {
    let changed = false;
    for (const w of allWorkouts()) {
      if (!isPastDue(w)) continue;
      const entry = getLog(w.id);
      if (entry && typeof entry.completed === "boolean") continue;
      state.logs[w.id] = {
        ...(entry || {}),
        completed: true,
        completedAuto: true,
        updatedAt: new Date().toISOString(),
      };
      changed = true;
    }
    if (changed) saveLogs();
  }

  function isLogged(id) {
    const entry = getLog(id);
    if (!entry || entry.deleted) return false;
    return Boolean(
      entry.score ||
        entry.strengthLoad ||
        entry.rpe ||
        entry.notes ||
        entry.avgPace ||
        entry.elevation
    );
  }

  function parseDate(text) {
    const monthsPt = {
      janeiro: "01",
      fevereiro: "02",
      março: "03",
      marco: "03",
      abril: "04",
      maio: "05",
      junho: "06",
      julho: "07",
      agosto: "08",
      setembro: "09",
      outubro: "10",
      novembro: "11",
      dezembro: "12",
    };
    const monthsEn = {
      january: "01",
      february: "02",
      march: "03",
      april: "04",
      may: "05",
      june: "06",
      july: "07",
      august: "08",
      september: "09",
      october: "10",
      november: "11",
      december: "12",
    };

    const dmy = text.match(/(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/);
    if (dmy) {
      const [, dd, mm, yyyy] = dmy;
      return `${yyyy}-${mm.padStart(2, "0")}-${dd.padStart(2, "0")}`;
    }
    const ymd = text.match(/(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})/);
    if (ymd) {
      const [, yyyy, mm, dd] = ymd;
      return `${yyyy}-${mm.padStart(2, "0")}-${dd.padStart(2, "0")}`;
    }
    const pt = text.match(
      /(\d{1,2})\s+de\s+(janeiro|fevereiro|março|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)\s+de\s+(\d{4})/i
    );
    if (pt) {
      const mm = monthsPt[pt[2].toLowerCase()];
      if (mm) return `${pt[3]}-${mm}-${pt[1].padStart(2, "0")}`;
    }
    const en = text.match(
      /(\d{1,2})\s+(january|february|march|april|may|june|july|august|september|october|november|december)\s+(\d{4})/i
    );
    if (en) {
      const mm = monthsEn[en[2].toLowerCase()];
      if (mm) return `${en[3]}-${mm}-${en[1].padStart(2, "0")}`;
    }
    const monthsShortPt = {
      jan: "01",
      fev: "02",
      mar: "03",
      abr: "04",
      mai: "05",
      jun: "06",
      jul: "07",
      ago: "08",
      set: "09",
      out: "10",
      nov: "11",
      dez: "12",
    };
    const shortPt = text.match(/\b(\d{1,2})\s+(jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)\s+(\d{4})\b/i);
    if (shortPt) {
      const mm = monthsShortPt[shortPt[2].toLowerCase()];
      if (mm) return `${shortPt[3]}-${mm}-${shortPt[1].padStart(2, "0")}`;
    }
    return null;
  }

  function isoToDmy(iso) {
    if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return "";
    const [yyyy, mm, dd] = iso.split("-");
    return `${dd}-${mm}-${yyyy}`;
  }

  function formatDmyParts(dd, mm, yyyy) {
    const day = String(dd).padStart(2, "0");
    const month = String(mm).padStart(2, "0");
    const year = String(yyyy);
    if (!/^\d{4}$/.test(year)) return null;
    const d = Number(day);
    const m = Number(month);
    if (!Number.isFinite(d) || !Number.isFinite(m) || d < 1 || d > 31 || m < 1 || m > 12) {
      return null;
    }
    return `${day}-${month}-${year}`;
  }

  function normalizeDatesInWorkoutText(text, anchorIso) {
    const monthsPtLong = {
      janeiro: "01",
      fevereiro: "02",
      março: "03",
      marco: "03",
      abril: "04",
      maio: "05",
      junho: "06",
      julho: "07",
      agosto: "08",
      setembro: "09",
      outubro: "10",
      novembro: "11",
      dezembro: "12",
    };

    const monthsShortPt = {
      jan: "01",
      fev: "02",
      mar: "03",
      abr: "04",
      mai: "05",
      jun: "06",
      jul: "07",
      ago: "08",
      set: "09",
      out: "10",
      nov: "11",
      dez: "12",
    };

    const monthsEn = {
      january: "01",
      february: "02",
      march: "03",
      april: "04",
      may: "05",
      june: "06",
      july: "07",
      august: "08",
      september: "09",
      october: "10",
      november: "11",
      december: "12",
    };

    let out = normalizeContent(text);
    if (!out) return out;

    out = out.replace(
      /\b(\d{1,2})\s+de\s+(janeiro|fevereiro|março|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)\s+de\s+(\d{4})\b/gi,
      (full, dd, mon, yyyy) => {
        const mm = monthsPtLong[mon.toLowerCase()];
        return mm ? formatDmyParts(dd, mm, yyyy) || full : full;
      }
    );

    out = out.replace(
      /\b(\d{1,2})\s+(?:de\s+)?(jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)[a-z]*\s+(\d{4})\b/gi,
      (full, dd, mon, yyyy) => {
        const mm = monthsShortPt[mon.toLowerCase().slice(0, 3)];
        return mm ? formatDmyParts(dd, mm, yyyy) || full : full;
      }
    );

    out = out.replace(
      /\b(\d{1,2})\s+(january|february|march|april|may|june|july|august|september|october|november|december)\s+(\d{4})\b/gi,
      (full, dd, mon, yyyy) => {
        const mm = monthsEn[mon.toLowerCase()];
        return mm ? formatDmyParts(dd, mm, yyyy) || full : full;
      }
    );

    out = out.replace(/\b(Run|Walk)\s+(\d{4})-(\d{2})-(\d{2})\b/gi, (full, kind, yyyy, mm, dd) => {
      const dmy = formatDmyParts(dd, mm, yyyy);
      return dmy ? `${kind} ${dmy}` : full;
    });

    out = out.replace(/\b(\d{4})-(\d{2})-(\d{2})\b/g, (full, yyyy, mm, dd) => {
      const dmy = formatDmyParts(dd, mm, yyyy);
      return dmy || full;
    });

    out = out.replace(/\b(\d{1,2})\/(\d{1,2})\/(\d{4})\b/g, (full, dd, mm, yyyy) => {
      const dmy = formatDmyParts(dd, mm, yyyy);
      return dmy || full;
    });

    out = out.replace(/\b(\d{1,2})-(\d{1,2})-(\d{4})\b/g, (full, dd, mm, yyyy) => {
      const dmy = formatDmyParts(dd, mm, yyyy);
      return dmy || full;
    });

    if (anchorIso && /^\d{4}-\d{2}-\d{2}$/.test(anchorIso)) {
      const anchorDmy = isoToDmy(anchorIso);
      const lines = out.split("\n");
      for (let i = 0; i < Math.min(lines.length, 12); i++) {
        const trimmed = lines[i].trim();
        if (!trimmed || /^\d{1,2}:\d{2}\s*[-–]/.test(trimmed)) continue;
        if (
          /^\d{1,2}[\/\-]\d{1,2}[\/\-]\d{4}/.test(trimmed) ||
          /^\d{4}-\d{2}-\d{2}/.test(trimmed) ||
          /\bde\s+(janeiro|fevereiro|março|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)\s+de\s+\d{4}/i.test(
            trimmed
          )
        ) {
          const iso = parseDate(trimmed);
          if (iso === anchorIso) {
            lines[i] = lines[i].replace(
              /\d{1,2}[\/\-]\d{1,2}[\/\-]\d{4}|\d{4}-\d{2}-\d{2}|\d{1,2}\s+de\s+[\wçãáéíóú]+\s+de\s+\d{4}/i,
              anchorDmy
            );
          } else if (parseDate(trimmed)) {
            lines[i] = lines[i].replace(
              /\d{1,2}[\/\-]\d{1,2}[\/\-]\d{4}|\d{4}-\d{2}-\d{2}/,
              isoToDmy(parseDate(trimmed))
            );
          }
          break;
        }
      }
      out = lines.join("\n");
    }

    return out;
  }

  function parseType(text) {
    const header = String(text || "")
      .replace(/\r\n/g, "\n")
      .split("\n")
      .slice(0, 6)
      .join(" ")
      .toUpperCase();

    if (/\bWOD\b/.test(header)) return "WOD";
    if (/\bHYBRID\b/.test(header)) return "HYBRID";
    if (/\bFBB\b/.test(header)) return "FBB";
    if (/\bHIT\b/.test(header)) return "HIT";
    if (/\bOTHER\b/.test(header)) return "OTHER";

    const upper = text.toUpperCase();
    if (/\bWALK\b/.test(upper)) return "WALK";
    if (/\bRUN\b/.test(upper) && !/\d+\s*M\s+RUN\b/.test(upper)) return "RUN";
    if (/\bWOD\b/.test(upper)) return "WOD";
    return "WOD";
  }

  const SESSION_TYPE_LINE = /^(WOD|HYBRID(?:\s+DOUBLES)?|FBB|RUN|WALK|HIT|OTHER)$/i;

  function normalizeSessionLine(line) {
    return String(line || "")
      .trim()
      .replace(/^[•\-–—*]+(\s+)?/, "");
  }

  function isDateHeaderLine(line) {
    const t = normalizeSessionLine(line);
    if (/^\d{1,2}[\/\-]\d{1,2}[\/\-]\d{4}/.test(t)) return true;
    if (/^\d{4}[\/\-]\d{1,2}[\/\-]\d{1,2}/.test(t)) return true;
    if (/^\d{1,2}\s+de\s+[a-zçãáéíóú]+\s+de\s+\d{4}/i.test(t)) return true;
    if (/^\d{1,2}\s+(jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)[a-z]*\s+\d{4}/i.test(t)) {
      return true;
    }
    if (/^\d{1,2}\s+(january|february|march|april|may|june|july|august|september|october|november|december)\s+\d{4}/i.test(t)) {
      return true;
    }
    return false;
  }

  function isSessionTypeLine(line) {
    return SESSION_TYPE_LINE.test(normalizeSessionLine(line));
  }

  function extractClassTime(text) {
    for (const line of String(text || "").split("\n")) {
      if (isClassTimeLine(line)) return line.trim();
    }
    return "";
  }

  function isTypeOnlyLine(line) {
    return isSessionTypeLine(line) && !parseDate(normalizeSessionLine(line));
  }

  function isSectionHeaderLine(line) {
    const t = String(line || "")
      .trim()
      .replace(/^[•\-–—*]+(\s+)?/, "");
    return new RegExp(`^(${SECTION_HEADERS.join("|")})\\b`, "i").test(t);
  }

  function isClassTimeLine(line) {
    return /^\d{1,2}:\d{2}\s*[-–]\s*\d{1,2}:\d{2}\s*$/.test(String(line || "").trim());
  }

  function blockLines(text) {
    return String(text || "")
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);
  }

  function isHeaderOnlyBlock(text) {
    const lines = blockLines(text);
    if (!lines.length) return false;
    return lines.every(
      (line) =>
        isDateHeaderLine(line) || isClassTimeLine(line) || isSessionTypeLine(line)
    );
  }

  function consolidateEntryBlocks(blocks) {
    if (blocks.length <= 1) return blocks;

    const out = [];
    let i = 0;
    while (i < blocks.length) {
      let block = blocks[i];
      while (i + 1 < blocks.length && isHeaderOnlyBlock(block)) {
        block = `${block}\n${blocks[i + 1]}`;
        i++;
      }
      out.push(block);
      i++;
    }
    return out;
  }

  function blockHasDate(lines) {
    return lines.some((line) => parseDate(line));
  }

  function blockHasType(lines) {
    return /\b(WOD|HYBRID(?:\s+DOUBLES)?|FBB|HIT|OTHER)\b/i.test(
      lines
        .map((line) => line.trim())
        .filter(Boolean)
        .join(" ")
    );
  }

  function buildActivitySections(type, title, activity) {
    const pace = paceText(activity);
    return [
      {
        name: type,
        format: /outdoor|watch|huawei|garmin|coros|apple/i.test(title) ? "Outdoor" : undefined,
        content: [
          activity.duration ? `Duration: ${activity.duration}` : null,
          activity.distanceKm != null ? `Distance: ${Number(activity.distanceKm).toFixed(2)} km` : null,
          pace ? `Avg pace: ${pace}` : null,
          activity.elevationM != null ? `Elevation: ${activity.elevationM} m` : null,
        ]
          .filter(Boolean)
          .join("\n"),
        scoreType: "time",
        scoreLabel: "Duration",
      },
    ];
  }

  function parseActivityLine(line) {
    // Run  Sun, 09/08/2026  Outdoor run  29:36  5.02 km  11 m
    const cleaned = line.replace(/\t+/g, " ").replace(/\s{2,}/g, " ").trim();
    const match = cleaned.match(
      /^(Run|Walk)\s+(?:[A-Za-z]{3},\s*)?(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{4})\s+(Outdoor (?:run|walk)|.+?)\s+(\d+:\d{2}(?::\d{2})?)\s+(\d+(?:\.\d+)?)\s*km(?:\s+(\d+(?:\.\d+)?)\s*m)?/i
    );
    if (!match) return null;

    const type = match[1].toUpperCase();
    const date = parseDate(match[2]) || todayIso();
    const title = match[3].trim();
    const duration = match[4];
    const distanceKm = Number(match[5]);
    const elevationM = match[6] != null ? Number(match[6]) : 0;
    const activity = { duration, distanceKm, elevationM };

    return {
      type,
      date,
      title,
      activity,
      sections: buildActivitySections(type, title, activity),
    };
  }

  function fieldAfterLabel(raw, label) {
    const re = new RegExp(
      `(?:^|\\n)\\s*${label}\\s*(?:\\n|:\\s*)\\s*([^\\n]+)`,
      "i"
    );
    return String(raw || "").match(re)?.[1]?.trim() || "";
  }

  function formatClockDuration(totalSeconds) {
    const total = Math.round(Number(totalSeconds) || 0);
    if (total <= 0) return "";
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    if (h > 0) {
      return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
    }
    return `${m}:${String(s).padStart(2, "0")}`;
  }

  /** Accepts 36:35, 1:05:30, 36m 35s, 1h 2m, etc. Returns clock string or "". */
  function normalizeDurationToken(text) {
    const s = String(text || "")
      .trim()
      .replace(/,/g, ".");
    if (!s) return "";
    if (/^\d+:\d{2}(?::\d{2})?$/.test(s)) return s;
    const hms = s.match(
      /^(?:(\d+)\s*h(?:ours?)?)?\s*(?:(\d+)\s*m(?:in(?:utes?)?)?)?\s*(?:(\d+)\s*s(?:ec(?:onds?)?)?)?$/i
    );
    if (hms && (hms[1] || hms[2] || hms[3])) {
      const sec =
        Number(hms[1] || 0) * 3600 + Number(hms[2] || 0) * 60 + Number(hms[3] || 0);
      return formatClockDuration(sec);
    }
    return "";
  }

  function parseWatchActivityBlock(text) {
    const raw = String(text || "").trim();
    if (!raw) return null;

    let typeMatch = raw.match(/\b(Run|Walk)\b/i);
    if (!typeMatch && /^Run\s+\d{4}-\d{2}-\d{2}/im.test(raw)) {
      typeMatch = ["Run", "Run"];
    }
    if (!typeMatch) return null;

    const labeledDistance = fieldAfterLabel(raw, "Distance");
    const distanceMatch =
      labeledDistance.match(/(\d+(?:[.,]\d+)?)\s*km\b/i) ||
      raw.match(/(\d+(?:[.,]\d+)?)\s*km\b/i);

    const labeledTime =
      fieldAfterLabel(raw, "Elapsed\\s*Time") || fieldAfterLabel(raw, "Time");
    const duration =
      normalizeDurationToken(labeledTime) ||
      normalizeDurationToken(
        raw.match(/Elapsed\s*Time\s+(\d+:\d{2}(?::\d{2})?)/i)?.[1]
      ) ||
      normalizeDurationToken(raw.match(/(?:^|\n)\s*(\d+:\d{2}:\d{2})\s*(?:\n|$)/)?.[1]) ||
      normalizeDurationToken(
        raw.match(/(\d+\s*h\s*)?\d+\s*m(?:in)?(?:utes?)?\s*\d+\s*s(?:ec(?:onds?)?)?/i)?.[0]
      ) ||
      // Prefer a bare clock line that is not a pace (/km).
      normalizeDurationToken(
        raw.match(/(?:^|\n)\s*(\d+:\d{2}(?::\d{2})?)\s*(?!\s*\/\s*km)(?:\n|$)/i)?.[1]
      );

    if (!distanceMatch || !duration) return null;

    // Avoid treating gym blocks with an incidental "run" as watch exports.
    const looksLikeWatch =
      /HUAWEI|GARMIN|COROS|APPLE\s*WATCH|WATCH\s*GT|HUAWEI\s*HEALTH|Elapsed\s*Time|Calories|\d+:\d{2}\s*\/\s*km|\d+\s*m\s+\d+\s*s/i.test(
        raw
      ) ||
      (/^\d{1,2}:\d{2}\s+on\s+/im.test(raw) && distanceMatch) ||
      (/^Run\s+\d{4}-\d{2}-\d{2}/im.test(raw) && distanceMatch && duration);
    if (!looksLikeWatch && !/^(Run|Walk)\b/im.test(raw.split("\n").find((l) => l.trim()) || "")) {
      return null;
    }

    const type = typeMatch[1].toUpperCase();
    const date =
      parseDate(raw.match(/\b(Run|Walk)\s+(\d{4}-\d{1,2}-\d{1,2})/i)?.[2] || "") ||
      parseDate(raw) ||
      todayIso();
    const distanceKm = Number(String(distanceMatch[1]).replace(",", "."));
    const elevMatch =
      fieldAfterLabel(raw, "Elevation").match(/(\d+(?:[.,]\d+)?)\s*m/i) ||
      raw.match(/Elevation\s*:?\s*(\d+(?:[.,]\d+)?)\s*m/i);
    const elevationM = elevMatch ? Number(String(elevMatch[1]).replace(",", ".")) : 0;
    const placeMatch = raw.match(
      /^\d{1,2}:\d{2}\s+on\s+[A-Za-z]+,\s+\d{1,2}\s+[A-Za-z]+\s+\d{4}\s+(.+)$/im
    );
    const place = placeMatch?.[1]?.trim();
    const deviceMatch = raw.match(/\b(HUAWEI[^\n]*|GARMIN[^\n]*|COROS[^\n]*|APPLE WATCH[^\n]*)/i);
    const titleBits = [
      `${date.slice(8, 10)}-${date.slice(5, 7)}-${date.slice(0, 4)} ${type}`,
      distanceKm ? `${distanceKm} km` : null,
    ].filter(Boolean);
    const title = titleBits.join(" · ");
    const activity = {
      duration,
      distanceKm,
      elevationM: Number.isFinite(elevationM) ? elevationM : 0,
    };
    const pace = paceText(activity) || raw.match(/(\d+:\d{2})\s*\/\s*km/i)?.[0] || null;

    return {
      type,
      date,
      title,
      box: place || undefined,
      activity,
      pace,
      device: deviceMatch?.[1]?.trim(),
      sections: buildActivitySections(type, `${title} ${deviceMatch?.[1] || ""}`, activity),
    };
  }

  function clearDeletedTombstone(id) {
    if (!id || !state.logs[id]?.deleted) return;
    const prev = { ...state.logs[id] };
    delete prev.deleted;
    // Keep an alive log with a fresh timestamp so cloud delete tombstones lose the merge.
    state.logs[id] = { ...prev, updatedAt: new Date().toISOString() };
  }

  function adoptCustomWorkouts(entries) {
    for (const entry of entries || []) {
      if (!entry?.id) continue;
      clearDeletedTombstone(entry.id);
      const prev = state.logs[entry.id] || {};
      state.logs[entry.id] = { ...prev, updatedAt: new Date().toISOString() };
      delete state.logs[entry.id].deleted;
      const idx = state.custom.findIndex((w) => w.id === entry.id);
      if (idx >= 0) state.custom[idx] = entry;
      else state.custom.push(entry);
      seedActivityLog(entry);
    }
  }

  function uniqueId(date, type, extra = []) {
    const idBase = `${date}-${type.toLowerCase()}`;
    let id = idBase;
    let n = 2;
    const exists = (candidate) =>
      allWorkouts().some((w) => w.id === candidate) ||
      extra.some((w) => w.id === candidate);
    while (exists(id)) {
      id = `${idBase}-${n++}`;
    }
    return id;
  }

  function activityPreview(w) {
    if (!w.activity) return "";
    const parts = [];
    if (w.activity.duration) parts.push(w.activity.duration);
    if (w.activity.distanceKm != null) parts.push(`${w.activity.distanceKm} km`);
    const pace = paceText(w.activity);
    if (pace) parts.push(pace);
    else if (w.activity.elevationM != null) parts.push(`${w.activity.elevationM} m`);
    return parts.join(" · ");
  }

  function durationToSeconds(duration) {
    if (!duration) return 0;
    const raw = String(duration).trim();
    const normalized = normalizeDurationToken(raw);
    const clock = normalized || raw;
    if (/^\d+\s*[hms]/i.test(raw) && normalized) {
      const parts = normalized.split(":").map((p) => Number(p));
      if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
      if (parts.length === 2) return parts[0] * 60 + parts[1];
    }
    const parts = clock.split(":").map((p) => Number(p));
    if (parts.some((n) => Number.isNaN(n))) return 0;
    if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
    if (parts.length === 2) return parts[0] * 60 + parts[1];
    if (parts.length === 1) return parts[0];
    return 0;
  }

  function formatPace(secondsPerKm) {
    if (!Number.isFinite(secondsPerKm) || secondsPerKm <= 0) return null;
    let total = Math.round(secondsPerKm);
    const mm = Math.floor(total / 60);
    const ss = total % 60;
    return `${mm}:${String(ss).padStart(2, "0")} /km`;
  }

  function paceText(activity) {
    const seconds = durationToSeconds(activity?.duration);
    const km = Number(activity?.distanceKm);
    if (!seconds || !km) return null;
    return formatPace(seconds / km);
  }

  function averagePaceForType(type) {
    const items = allWorkouts().filter(
      (w) => w.type === type && w.activity?.duration && Number(w.activity.distanceKm) > 0
    );
    if (!items.length) return null;
    const totalSeconds = items.reduce(
      (sum, w) => sum + durationToSeconds(w.activity.duration),
      0
    );
    const totalKm = items.reduce((sum, w) => sum + Number(w.activity.distanceKm), 0);
    if (!totalKm) return null;
    return formatPace(totalSeconds / totalKm);
  }

  function detectScoreType(block) {
    const u = block.toUpperCase();
    if (/FOR TIME|TIME CAP|CAP\s*:/.test(u)) return "time";
    if (/AMRAP|ROUNDS/.test(u)) return "rounds";
    if (/1RM|BUILD 1RM/.test(u)) return "weight";
    if (/MAX |REPS|WORST SET/.test(u)) return "reps";
    return "notes";
  }

  function parseSections(raw) {
    const lines = raw.replace(/\r\n/g, "\n").split("\n");
    const headerRe = new RegExp(
      `^\\s*(?:[•\\-\\*]\\s*)?(${SECTION_HEADERS.join("|")})\\b`,
      "i"
    );

    const sections = [];
    const preambleLines = [];
    let current = null;

    for (const line of lines) {
      const match = line.match(headerRe);
      if (match) {
        if (current) sections.push(current);
        current = { name: match[1].toUpperCase(), contentLines: [] };
        const rest = line.slice(match[0].length).trim();
        if (rest) current.contentLines.push(rest);
        continue;
      }
      if (!current) {
        preambleLines.push(line);
        continue;
      }
      current.contentLines.push(line);
    }
    if (current) sections.push(current);
    const preamble = preambleLines.join("\n").trim();

    if (!sections.length) {
      return [
        {
          name: "WORKOUT",
          content: raw.trim(),
          scoreType: detectScoreType(raw),
        },
      ];
    }

    const mapped = sections.map((s) => {
      const content = s.contentLines.join("\n").trim();
      const formatLine = s.contentLines.map((l) => l.trim()).find(Boolean) || "";
      const looksLikeFormat =
        /every|emom|amrap|for time|rounds|window|sets|cap|on\s*[-–]\s*off/i.test(
          formatLine
        ) && formatLine.length < 80;
      return {
        name: s.name,
        format: looksLikeFormat ? formatLine : undefined,
        content: looksLikeFormat
          ? s.contentLines.slice(1).join("\n").trim() || content
          : content,
        scoreType: detectScoreType(content),
      };
    });
    if (preamble && mapped.length) {
      mapped[0] = {
        ...mapped[0],
        preamble,
      };
    }
    return mapped;
  }

  function isGenericDateTypeTitle(line) {
    const t = String(line || "").trim();
    if (/^\d{1,2}[\/\-]\d{1,2}[\/\-]\d{4}(\s*[-–]\s*(WOD|HYBRID|FBB|HIT))?\s*$/i.test(t)) {
      return true;
    }
    if (/^\d{1,2}-\d{1,2}-\d{4}\s*[-–]?\s*(WOD|HYBRID|FBB|HIT)\s*$/i.test(t)) return true;
    return false;
  }

  function isPoorTitleLine(line) {
    const t = String(line || "").trim();
    if (!t || t.length < 2) return true;
    if (isGenericDateTypeTitle(t)) return true;
    if (
      /^(for time|every|emom|amrap|buy in|rest|rx|scaled|foundations|accessory|os kg|kg|qualidade|rds\+reps)$/i.test(
        t
      )
    ) {
      return true;
    }
    if (/^\d{1,2}:\d{2}\s*[-–]\s*\d{1,2}:\d{2}$/.test(t)) return true;
    if (/^(wod|hybrid|fbb|hit|other|run|walk|conditioning|strength|skill|strength endurance)$/i.test(t)) {
      return true;
    }
    if (/^[A-F]$/i.test(t)) return true;
    if (/^[A-F]\s+\d/.test(t) && t.length < 14) return true;
    if (/^\d{1,3}$/.test(t)) return true;
    if (/^\d{1,2}\s*o[vVpP]$/i.test(t)) return true;
    if (/^\d{1,2}\s*o[pv]\b/i.test(t)) return true;
    if (/^treino$/i.test(t)) return true;
    return false;
  }

  function isWorkoutFormatLine(line) {
    const t = String(line || "").trim();
    if (!t || isPoorTitleLine(t)) return true;
    if (/^(for time|every|emom|amrap|buy in|into\.\.\.|rest|rounds|cap|score\s*=)/i.test(t)) return true;
    if (/^AMRAP\s+\d+/i.test(t)) return true;
    if (/^Every\s+[\d'′]/i.test(t)) return true;
    if (/^\d+\s*Sets?\b/i.test(t)) return true;
    if (/^\d+\s*x\s*\d+/i.test(t)) return true;
    if (/^[A-F]:\s*\d/i.test(t)) return true;
    if (/^min\s+\d+\s*[-–]/i.test(t)) return true;
    return false;
  }

  function normalizeTitleLabel(label) {
    let s = String(label || "").trim().replace(/\s+/g, " ");
    if (!s) return "";
    if (/^partner$/i.test(s)) return "WOD Partner";
    s = s.replace(/^wod\s*[-–]\s*/i, "").trim();
    if (/^\+/.test(s)) s = s.replace(/^\+\s*/, "").trim();
    return s;
  }

  function titleFromDatedHeaderLine(line) {
    const t = String(line || "").trim();
    if (!t) return null;

    const slash = t.match(
      /^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})\s*[-–]\s*(WOD|HYBRID|FBB|HIT)(?:\s*\+\s*(.+)|\s+(.+))?$/i
    );
    if (slash) {
      const tail = slash[5] || slash[6];
      if (tail?.trim()) return normalizeTitleLabel(tail).slice(0, 72);
    }

    const dmy = t.match(
      /^(\d{1,2})-(\d{1,2})-(\d{4})\s*[-–]\s*(WOD|HYBRID|FBB|HIT)(?:\s*\+\s*(.+)|\s+(.+))?$/i
    );
    if (dmy) {
      const tail = dmy[5] || dmy[6];
      if (tail?.trim()) return normalizeTitleLabel(tail).slice(0, 72);
    }

    const compact = t.match(
      /^(\d{1,2})-(\d{1,2})-(\d{4})\s+(WOD|HYBRID|FBB|HIT)\s*[-–]?\s*(Partner|.+)$/i
    );
    if (compact?.[5]?.trim()) {
      const tail = compact[5].trim();
      if (/^partner$/i.test(tail)) return "WOD Partner";
      return normalizeTitleLabel(tail).slice(0, 72);
    }

    const glued = t.match(/^(\d{1,2})-(\d{1,2})-(\d{4})\s+(WOD)\s*[-–]?\s*(Partner|.+)$/i);
    if (glued?.[5]) {
      const tail = glued[5].trim();
      if (/^partner$/i.test(tail)) return "WOD Partner";
      return normalizeTitleLabel(tail).slice(0, 72);
    }

    if (/partner/i.test(t) && /wod/i.test(t)) {
      const stripped = t.replace(/^\d{1,2}[-\/]\d{1,2}[-\/]\d{4}\s*[-–]?\s*/i, "").trim();
      if (stripped.length >= 4) return normalizeTitleLabel(stripped).slice(0, 72);
    }

    return null;
  }

  function lineTitleScore(line) {
    const t = String(line || "").trim();
    if (!t || isWorkoutFormatLine(t)) return -1;
    let score = 0;
    if (/\bMGB\b/i.test(t)) score += 55;
    if (/\bbenchmark\b/i.test(t)) score += 50;
    if (/\bwod\s+partner\b/i.test(t) || /\bpartner\b/i.test(t)) score += 42;
    if (/\b(clean|snatch|deadlift|jerk|squat|press|thruster|lunge|burpee|benchmark)\b/i.test(t)) {
      score += 22;
    }
    if (/\d+\s+[A-Za-zÀ-ÿ].*[A-Za-zÀ-ÿ]/.test(t)) score += 18;
    if (t.length >= 10 && t.length <= 64) score += 6;
    if (/\bopen\s+workout\b/i.test(t)) score += 35;
    if (isGenericDateTypeTitle(t)) score = -1;
    return score;
  }

  function bestTitleFromLines(lines) {
    let best = null;
    let bestScore = 0;
    for (const raw of lines || []) {
      const dated = titleFromDatedHeaderLine(raw);
      if (dated && !isPoorTitleLine(dated)) {
        const sc = lineTitleScore(dated) + 28;
        if (sc > bestScore) {
          bestScore = sc;
          best = dated;
        }
      }
      const t = String(raw || "").trim();
      if (!t) continue;
      const sc = lineTitleScore(t);
      if (sc > bestScore) {
        bestScore = sc;
        best = t;
      }
    }
    return bestScore > 0 ? best.slice(0, 72) : null;
  }

  function polishStoredTitle(title) {
    const t = String(title || "").trim();
    if (!t) return t;
    const fromHeader = titleFromDatedHeaderLine(t);
    if (fromHeader && !isPoorTitleLine(fromHeader)) return fromHeader;
    if (isGenericDateTypeTitle(t)) return "";
    return t;
  }

  function titleFromRawHeader(raw, type) {
    const lines = String(raw || "")
      .replace(/\r\n/g, "\n")
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);

    for (const line of lines.slice(0, 18)) {
      const fromInline = titleFromInlineSectionHeaderLine(line);
      if (fromInline && !isPoorTitleLine(fromInline)) return fromInline;
    }

    const fromHeaders = bestTitleFromLines(lines.slice(0, 14));
    if (fromHeaders && !isPoorTitleLine(fromHeaders)) return fromHeaders;

    const bench = lines.find(
      (l) => (/\bMGB\b/i.test(l) || /\bbenchmark\b/i.test(l)) && l.length >= 8
    );
    if (bench) return bench.slice(0, 72);

    return null;
  }

  function defaultSessionTitle(raw, type) {
    const iso = parseDate(String(raw || ""));
    if (iso) {
      const [yyyy, mm, dd] = iso.split("-");
      return `${dd}-${mm}-${yyyy} ${type}`;
    }
    return type;
  }

  function sectionLinesForTitle(section) {
    const lines = [];
    if (section?.preamble) lines.push(...String(section.preamble).split("\n"));
    if (section?.format) lines.push(section.format);
    if (section?.content) lines.push(...String(section.content).split("\n"));
    return lines;
  }

  function titleFromSectionName(name) {
    const n = String(name || "").trim();
    const upper = n.toUpperCase();
    if (upper === "PARTNER CONDITIONING" || /^PARTNER\s+CONDITIONING\b/i.test(n)) {
      return "WOD Partner";
    }
    if (upper === "HYBRID DOUBLES" || /^HYBRID\s+DOUBLES\b/i.test(n)) {
      return "Hybrid Doubles";
    }
    const mgb = n.match(/\bMGB\s+BENCHMARK\s*(\d+)?\b/i);
    if (mgb) {
      const num = mgb[1] ? ` ${mgb[1]}` : "";
      return `MGB BENCHMARK${num}`.slice(0, 72);
    }
    if (/partner/i.test(n) && !/conditioning/i.test(n)) {
      const tail = n.replace(/^.*\bpartner\b\s*/i, "").trim();
      if (tail.length >= 2 && !isPoorTitleLine(tail)) {
        return `WOD Partner · ${tail}`.slice(0, 72);
      }
      return "WOD Partner";
    }
    if (/team/i.test(n) && n.length > 4) return n.slice(0, 72);
    return null;
  }

  function sectionHasSubstantiveContent(section) {
    const content = String(section?.content || "").trim();
    if (content) {
      const lines = content.split("\n").map((l) => l.trim()).filter(Boolean);
      if (lines.some((l) => lineTitleScore(l) > 0 || (!isWorkoutFormatLine(l) && !isPoorTitleLine(l) && l.length >= 8))) {
        return true;
      }
    }
    if (section?.format && !isWorkoutFormatLine(section.format)) return true;
    const preamble = String(section?.preamble || "").trim();
    if (preamble && titleFromDatedHeaderLine(preamble)) return false;
    if (preamble && lineTitleScore(preamble) > 0) return true;
    return false;
  }

  function titleFromInlineSectionHeaderLine(line) {
    const t = String(line || "").trim();
    if (!t) return null;
    const headers = [
      "PARTNER CONDITIONING",
      "HYBRID DOUBLES",
      "TEAM CONDITIONING",
      "TEAM WORKOUT",
      "STRENGTH ENDURANCE",
      "STRENGTH",
      "CONDITIONING",
      "SKILL",
      "HYBRID",
    ];
    for (const h of headers) {
      const re = new RegExp(`^${h}(?:\\s+(.+))?$`, "i");
      const m = t.match(re);
      if (!m) continue;
      const fromName = titleFromSectionName(h);
      if (fromName) return fromName;
      const tail = (m[1] || "").trim();
      if (tail && !isPoorTitleLine(tail) && !isWorkoutFormatLine(tail)) {
        return normalizeTitleLabel(tail).slice(0, 72);
      }
    }
  }

  function titleFromText(raw, type, sections) {
    const fromHeader = titleFromRawHeader(raw, type);
    if (fromHeader && !isPoorTitleLine(fromHeader)) return fromHeader;

    const sectionOrder = [
      "STRENGTH",
      "STRENGTH ENDURANCE",
      "SKILL",
      "PARTNER CONDITIONING",
      "HYBRID DOUBLES",
      "TEAM WORKOUT",
      "TEAM CONDITIONING",
      "CONDITIONING",
      "HYBRID",
      "WORKOUT",
    ];

    const list = sections || [];
    const byName = (re) => list.find((s) => re.test(String(s.name || "")));

    for (const name of sectionOrder) {
      const block =
        list.find((s) => String(s.name || "").toUpperCase() === name) ||
        (name === "PARTNER CONDITIONING" ? byName(/partner/i) : null);
      if (!block) continue;
      const fromName = titleFromSectionName(block.name);
      if (fromName && !isPoorTitleLine(fromName)) return fromName;
      if (!sectionHasSubstantiveContent(block) && !fromName) continue;
      const best = bestTitleFromLines(sectionLinesForTitle(block));
      if (best && !isPoorTitleLine(best)) return best;
    }

    for (const block of list) {
      const best = bestTitleFromLines(sectionLinesForTitle(block));
      if (best && !isPoorTitleLine(best)) return best;
    }

    if (fromHeader) return fromHeader;
    return defaultSessionTitle(raw, type).slice(0, 72);
  }

  function resolveSessionTitle(manualTitle, raw, type, sections) {
    const derived = titleFromText(raw, type, sections);
    const trimmed = String(manualTitle || "").trim();
    if (!trimmed) return derived;
    if (isPoorTitleLine(trimmed) && derived && !isPoorTitleLine(derived)) return derived;
    return trimmed;
  }

  /** Open form: keep a good saved title; only auto-fix empty/placeholder titles. */
  function displaySessionTitle(storedTitle, raw, type, sections) {
    const trimmed = String(storedTitle || "").trim();
    if (trimmed && !isPoorTitleLine(trimmed)) return trimmed;
    return resolveSessionTitle(storedTitle, raw, type, sections);
  }

  function sessionTitleForUi(workout) {
    const w = workout || {};
    const stored = String(w.title || "").trim();
    if (w.titleManual && stored) return stored;
    const storedPolished = polishStoredTitle(stored);
    if (storedPolished && !isPoorTitleLine(storedPolished)) return storedPolished;
    const content = workoutEditText(w);
    const sections =
      w.sections?.length && w.sections.some((s) => s.content)
        ? w.sections
        : parseSections(content);
    return displaySessionTitle(stored, content, w.type, sections);
  }

  function normalizeContent(text) {
    return String(text || "")
      .replace(/\r\n/g, "\n")
      .replace(/\t+/g, " ")
      .split("\n")
      .map((line) => line.replace(/[ \t]+$/g, "").trimEnd())
      .join("\n")
      .trim();
  }

  function workoutContentKey(workout) {
    if (workout.activity) {
      const a = workout.activity;
      return normalizeContent(
        [
          workout.type,
          workout.date,
          workout.title,
          a.duration || "",
          a.distanceKm != null ? String(a.distanceKm) : "",
          a.elevationM != null ? String(a.elevationM) : "",
        ].join("|")
      );
    }

    const sections = (workout.sections || [])
      .map((s) =>
        normalizeContent([s.name || "", s.format || "", s.content || ""].join("\n"))
      )
      .join("\n---\n");
    return normalizeContent(`${workout.date}\n${workout.type}\n${sections}`);
  }

  function contentKeys(workout) {
    const keys = new Set();
    keys.add(workoutContentKey(workout));
    if (workout.rawText) keys.add(normalizeContent(workout.rawText));
    return keys;
  }

  function findExactDuplicate(candidate, extras = []) {
    const candidateKeys = contentKeys(candidate);
    return [...allWorkouts(), ...extras].find((existing) => {
      if (existing.id === candidate.id) return false;
      const existingKeys = contentKeys(existing);
      for (const key of candidateKeys) {
        if (existingKeys.has(key)) return true;
      }
      return false;
    });
  }

  function isSessionStartLine(line, { prevBlank = true } = {}) {
    const t = normalizeSessionLine(line);
    if (!t) return false;
    if (parseActivityLine(t)) return true;
    if (isDateHeaderLine(t)) return true;
    if (isSessionTypeLine(t)) return prevBlank;
    return false;
  }

  function splitIntoEntryBlocks(text) {
    const lines = String(text || "").replace(/\r\n/g, "\n").split("\n");
    const blocks = [];
    let current = [];

    const flush = () => {
      const block = current.join("\n").trim();
      if (block) blocks.push(block);
      current = [];
    };

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const prev = i > 0 ? lines[i - 1].trim() : "";
      const prevBlank = i === 0 || !prev || /^[_—\-]+$/.test(prev);
      if (
        isSessionStartLine(line, { prevBlank }) &&
        !isSectionHeaderLine(line) &&
        !isClassTimeLine(line) &&
        current.some((l) => l.trim())
      ) {
        const mergePendingType =
          isTypeOnlyLine(line) && blockHasDate(current) && !blockHasType(current);
        if (!mergePendingType) flush();
      }
      current.push(line);
    }
    flush();
    const merged = consolidateEntryBlocks(blocks.length ? blocks : []);
    return merged.length ? merged : [];
  }

  function activityEntryFromParsed(parsed, rawText, pending = []) {
    const id = uniqueId(parsed.date, parsed.type, [...pending]);
    const entry = {
      id,
      date: parsed.date,
      type: parsed.type,
      title: parsed.title,
      activity: parsed.activity,
      rawText,
      custom: true,
      sections: parsed.sections,
    };
    if (parsed.box) entry.box = parsed.box;
    pending.push(entry);
    return entry;
  }

  function seedActivityLog(workout) {
    if (!workout?.id || !workout.activity) return;
    const duration = workout.activity.duration || "";
    const distanceKm = workout.activity.distanceKm;
    const pace = paceText(workout.activity);
    const prev = getLog(workout.id) || {};
    state.logs[workout.id] = {
      ...prev,
      completed: prev.completed ?? true,
      completedAuto: prev.completedManual ? prev.completedAuto : true,
      score: prev.score || duration,
      strengthLoad:
        prev.strengthLoad ||
        (distanceKm != null ? String(distanceKm) : ""),
      avgPace: prev.avgPace || pace || "",
      elevation:
        prev.elevation ||
        (workout.activity.elevationM != null ? String(workout.activity.elevationM) : ""),
      updatedAt: new Date().toISOString(),
    };
  }

  /** Re-parse Huawei/watch raw text into activity when distance/time were never saved. */
  function repairActivityFromRaw(workout) {
    if (!workout || !isActivityType(workout.type)) return false;
    const hasDistance = Number(workout.activity?.distanceKm) > 0;
    const hasDuration = Boolean(workout.activity?.duration);
    const log = state.logs[workout.id] || {};
    const logHasDistance = Boolean(String(log.strengthLoad || "").match(/\d/));
    const logHasDuration = Boolean(String(log.score || "").match(/\d/));
    if (hasDistance && hasDuration && logHasDistance && logHasDuration) return false;

    const blob = [workout.rawText, ...(workout.sections || []).map((s) => s.content)]
      .filter(Boolean)
      .join("\n");
    if (!blob.trim()) return false;
    const parsed = parseWatchActivityBlock(blob);
    if (!parsed?.activity?.distanceKm || !parsed.activity.duration) return false;

    workout.activity = {
      ...(workout.activity || {}),
      duration: workout.activity?.duration || parsed.activity.duration,
      distanceKm:
        Number(workout.activity?.distanceKm) > 0
          ? Number(workout.activity.distanceKm)
          : parsed.activity.distanceKm,
      elevationM:
        workout.activity?.elevationM != null
          ? workout.activity.elevationM
          : parsed.activity.elevationM,
    };
    if (parsed.title && (!workout.title || /^Outdoor run$/i.test(workout.title))) {
      workout.title = parsed.title;
    }
    seedActivityLog(workout);
    return true;
  }

  function repairSessionTitles(opts = {}) {
    let changed = false;
    for (const workout of state.custom) {
      if (isActivityType(workout.type)) continue;
      if (workout.titleManual) continue;
      const polished = polishStoredTitle(workout.title);
      if (polished && polished !== workout.title && !isPoorTitleLine(polished)) {
        workout.title = polished;
        changed = true;
        continue;
      }
      if (!isPoorTitleLine(workout.title)) continue;
      const blob = workoutEditText(workout);
      const sections =
        workout.sections?.length && workout.sections.some((s) => s.content)
          ? workout.sections
          : parseSections(blob);
      const next = resolveSessionTitle(workout.title, blob, workout.type, sections);
      if (next && next !== workout.title && !isPoorTitleLine(next)) {
        workout.title = next;
        changed = true;
      }
    }
    if (changed) saveCustom({ skipCloudPush: opts.skipCloudPush });
    return changed;
  }

  function repairCustomActivities(opts = {}) {
    let changed = false;
    for (const workout of state.custom) {
      if (repairActivityFromRaw(workout)) changed = true;
    }
    if (repairSessionTitles({ skipCloudPush: true })) changed = true;
    if (changed) {
      saveCustom({ skipCloudPush: opts.skipCloudPush });
      saveLogs({ skipCloudPush: true });
    }
    return changed;
  }

  function parseSingleWorkoutBlock(block, pending = []) {
    const text = block.trim();
    if (!text) return [];

    const watchParsed = parseWatchActivityBlock(text);
    if (watchParsed) {
      return [activityEntryFromParsed(watchParsed, text, pending)];
    }

    const lines = text
      .split(/\n+/)
      .map((l) => l.trim())
      .filter(Boolean);
    const activityParsed = lines.map((line) => ({ line, parsed: parseActivityLine(line) }));
    const activityHits = activityParsed.filter((x) => x.parsed);

    // Block is only run/walk lines → one entry per line
    if (activityHits.length && activityHits.length === lines.length) {
      return activityHits.map(({ line, parsed }) =>
        activityEntryFromParsed(parsed, line, pending)
      );
    }

    // Mixed: keep activity lines as their own entries, rest as one gym block
    if (activityHits.length) {
      const entries = [];
      const gymLines = [];
      for (const { line, parsed } of activityParsed) {
        if (parsed) {
          const id = uniqueId(parsed.date, parsed.type, [...pending, ...entries]);
          const entry = {
            id,
            date: parsed.date,
            type: parsed.type,
            title: parsed.title,
            activity: parsed.activity,
            rawText: line,
            custom: true,
            sections: parsed.sections,
          };
          entries.push(entry);
          pending.push(entry);
        } else {
          gymLines.push(line);
        }
      }
      if (gymLines.length) {
        const gymText = gymLines.join("\n");
        const date = parseDate(gymText) || todayIso();
        const type = parseType(gymText);
        const sections = parseSections(gymText);
        const id = uniqueId(date, type, [...pending, ...entries]);
        const entry = {
          id,
          date,
          type,
          title: titleFromText(gymText, type, sections),
          rawText: gymText,
          custom: true,
          sections,
        };
        entries.push(entry);
        pending.push(entry);
      }
      return entries;
    }

    const date = parseDate(text) || todayIso();
    const type = parseType(text);
    const sections = parseSections(text);
    const id = uniqueId(date, type, pending);
    const entry = {
      id,
      date,
      type,
      title: titleFromText(text, type, sections),
      rawText: text,
      custom: true,
      sections,
    };
    pending.push(entry);
    return [entry];
  }

  function gymSessionKey(entry) {
    return `${entry.date}|${extractClassTime(entry.rawText || "")}`;
  }

  function mergeGymEntriesByDateAndTime(entries) {
    const out = [];
    const groups = new Map();
    const groupOrder = [];

    for (const entry of entries) {
      if (entry.activity) {
        out.push(entry);
        continue;
      }
      const key = gymSessionKey(entry);
      if (!groups.has(key)) {
        groups.set(key, []);
        groupOrder.push(key);
      }
      groups.get(key).push(entry);
    }

    for (const key of groupOrder) {
      const group = groups.get(key);
      if (group.length === 1) {
        out.push(group[0]);
        continue;
      }
      const combined = group
        .map((entry) => entry.rawText || "")
        .filter(Boolean)
        .join("\n\n");
      const merged = parseSingleWorkoutBlock(combined, [...out]);
      if (merged.length) out.push(...merged);
      else out.push(group[0]);
    }

    return out;
  }

  function parseWorkoutText(raw) {
    const text = raw.trim();
    if (!text) return null;

    const blocks = splitIntoEntryBlocks(text);
    if (!blocks.length) return null;

    const results = [];
    for (const block of blocks) {
      results.push(...parseSingleWorkoutBlock(block, results));
    }
    const merged = mergeGymEntriesByDateAndTime(results);
    return merged.length ? merged : null;
  }

  function detectEntryCount(raw) {
    const parsed = parseWorkoutText(raw);
    return parsed ? parsed.length : 0;
  }

  function filteredWorkouts() {
    const q = state.query.trim().toLowerCase();
    return allWorkouts()
      .filter((w) => {
        const completed = isCompleted(w);
        if (WORKOUT_TYPES.includes(state.filter) && w.type !== state.filter) return false;
        if (state.filter === "LOGGED" && !completed) return false;
        if (!q) return true;
        const hay = [
          w.title,
          w.type,
          w.date,
          w.rawText,
          activityPreview(w),
          ...(w.sections || []).flatMap((s) => [s.name, s.content, s.format]),
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        return hay.includes(q);
      })
      .slice()
      .sort((a, b) => b.date.localeCompare(a.date));
  }

  function initCalendarMonth() {
    return getDefaultCalendarMonth(state.custom);
  }

  function renderCalendar() {
    if (!els.calendarGrid || !window.ForgeCalendar) return;
    const cal = window.ForgeCalendar;
    const byDate = cal.groupByDate(allWorkouts());
    const cells = cal.getMonthCells(state.calendarMonth);
    const today = todayIso();
    const monthLabel = cal.monthLabel(state.calendarMonth);

    if (els.calendarTitle) {
      els.calendarTitle.textContent = monthLabel;
    }
    if (els.calendarPanelMeta) {
      els.calendarPanelMeta.textContent = monthLabel;
    }

    if (!isPanelOpen("calendar")) return;

    els.calendarGrid.innerHTML = cells
      .map((iso) => {
        if (!iso) return `<div class="calendar-cell is-empty"></div>`;
        const sessions = byDate.get(iso) || [];
        const counts = cal.countsByType(sessions);
        const gradient = cal.donutGradient(counts);
        const dayNum = Number(iso.slice(-2));
        const letters = cal.dayLetters(sessions);
        const isToday = iso === today;
        const hasSessions = sessions.length > 0;
        const donutStyle = gradient
          ? `style="background:${gradient}"`
          : `style="background:color-mix(in srgb, var(--line) 55%, transparent)"`;

        return `
          <button type="button" class="calendar-cell${isToday ? " is-today" : ""}${hasSessions ? " has-sessions" : ""}" data-date="${escapeAttr(iso)}" title="${hasSessions ? escapeAttr(sessions.map((w) => w.title).join(" · ")) : "Rest day"}">
            <div class="calendar-donut" ${donutStyle}>
              <span class="calendar-donut-hole">${dayNum}</span>
            </div>
            <span class="calendar-letters">${escapeHtml(letters)}</span>
          </button>`;
      })
      .join("");

    if (els.calendarLegend) {
      els.calendarLegend.innerHTML = cal.TYPE_ORDER.map(
        (type) =>
          `<span class="calendar-key"><span class="calendar-key-swatch" style="background:${cal.TYPE_COLORS[type]}"></span>${cal.TYPE_LETTERS[type]} ${type}</span>`
      ).join("");
    }

    els.calendarGrid.querySelectorAll("[data-date]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const iso = btn.dataset.date;
        const sessions = (byDate.get(iso) || []).slice().sort((a, b) => a.title.localeCompare(b.title));
        if (!sessions.length) return;
        highlightSession(sessions[0].id);
      });
    });
  }

  function renderCoach() {
    if (!els.coachInsights || !window.ForgeCoach) return;
    const insights = window.ForgeCoach.buildInsights({
      workouts: allWorkouts(),
      isCompleted,
      prBoard: getPrBoard(),
      today: todayIso(),
      feedback: state.coachFeedback,
    });

    if (!insights.length) {
      els.coachInsights.innerHTML =
        `<p class="coach-empty">No recommendations right now. Complete sessions to unlock new tips.</p>`;
      if (els.coachPanelMeta) els.coachPanelMeta.textContent = "No tips";
      return;
    }

    if (els.coachPanelMeta) {
      els.coachPanelMeta.textContent = `${insights.length} tip${insights.length === 1 ? "" : "s"}`;
    }

    els.coachInsights.innerHTML = insights
      .map((item) => {
        const warn = item.severity === "warn" ? " is-warn" : "";
        const action =
          item.kind === "suggestion" && item.workoutId
            ? `<button type="button" class="coach-action" data-coach-workout="${escapeAttr(item.workoutId)}">Open suggested session</button>`
            : "";
        const sub =
          item.kind === "suggestion" && item.reason
            ? `<p class="coach-reason">${escapeHtml(item.reason)}</p>`
            : "";
        return `
          <article class="coach-card${warn}" data-kind="${escapeAttr(item.kind)}" data-insight-id="${escapeAttr(item.id)}">
            <span class="coach-icon" aria-hidden="true">${item.icon}</span>
            <div class="coach-body">
              <p class="coach-text">${escapeHtml(item.text).replace(/\n/g, "<br>")}</p>
              ${sub}
              ${action}
            </div>
            <div class="coach-feedback" aria-label="Rate this tip">
              <button type="button" class="coach-vote" data-vote="up" data-insight-id="${escapeAttr(item.id)}" title="Helpful" aria-label="Helpful">↑</button>
              <button type="button" class="coach-vote" data-vote="down" data-insight-id="${escapeAttr(item.id)}" title="Not helpful" aria-label="Not helpful">↓</button>
            </div>
          </article>`;
      })
      .join("");

    els.coachInsights.querySelectorAll("[data-coach-workout]").forEach((btn) => {
      btn.addEventListener("click", () => {
        selectWorkout(btn.dataset.coachWorkout, { open: true });
      });
    });

    els.coachInsights.querySelectorAll("[data-vote]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const insight = insights.find((item) => item.id === btn.dataset.insightId);
        if (!insight) return;
        recordCoachVote(insight, btn.dataset.vote);
      });
    });
  }

  function renderStats() {
    const workouts = allWorkouts();
    const total = workouts.length;
    const completedCount = workouts.filter((w) => isCompleted(w)).length;
    const openCount = total - completedCount;
    const runKm = workouts
      .filter((w) => w.type === "RUN" && w.activity?.distanceKm != null)
      .reduce((sum, w) => sum + Number(w.activity.distanceKm), 0);
    const avgRunPace = averagePaceForType("RUN");
    const avgWalkPace = averagePaceForType("WALK");
    const byType = WORKOUT_TYPES.map((t) => ({
      t,
      n: workouts.filter((w) => w.type === t).length,
    }));

    const statCard = (value, label, tone = "") =>
      `<div class="stat${tone ? ` is-${tone}` : ""}"><strong>${value}</strong><span>${label}</span></div>`;

    const statGroup = (title, cards) =>
      `<div class="stat-group${title ? "" : " stat-group-plain"}">
        ${title ? `<p class="stat-group-label">${title}</p>` : ""}
        <div class="stat-group-cards">${cards}</div>
      </div>`;

    els.stats.innerHTML = `
      ${statGroup(
        "Overview",
        [
          statCard(total, "Sessions", "accent"),
          statCard(completedCount, "Complete", "ok"),
          statCard(openCount, "Open", "open"),
        ].join("")
      )}
      ${statGroup(
        "Running",
        [
          statCard(runKm.toFixed(1), "Run km", "run"),
          avgRunPace ? statCard(avgRunPace.replace(" /km", ""), "Run pace", "run") : "",
          avgWalkPace ? statCard(avgWalkPace.replace(" /km", ""), "Walk pace", "walk") : "",
        ]
          .filter(Boolean)
          .join("")
      )}
      ${statGroup(
        "",
        byType
          .filter((x) => x.n > 0)
          .map((x) => statCard(x.n, x.t, badgeClass(x.t)))
          .join("")
      )}
    `;
    renderWorkload();
    renderCoach();
    renderCalendar();
  }

  function renderList() {
    const items = filteredWorkouts();
    if (els.sessionsPanelMeta) {
      const n = items.length;
      const latest = items[0]?.date
        ? new Date(`${items[0].date}T12:00:00`).toLocaleDateString("en-GB", {
            day: "numeric",
            month: "short",
          })
        : "";
      els.sessionsPanelMeta.textContent = latest
        ? `${n} session${n === 1 ? "" : "s"} · latest ${latest}`
        : `${n} session${n === 1 ? "" : "s"}`;
    }
    if (!items.length) {
      els.list.innerHTML = `<li style="padding:1rem;color:var(--muted)">No sessions match.</li>`;
      return;
    }

    els.list.innerHTML = items
      .map((w) => {
        const entry = state.logs[w.id] || {};
        const selected =
          state.mode === "detail" && w.id === state.selectedId ? "is-selected" : "";
        const completed = isCompleted(w);
        const logged = isLogged(w.id) ? "is-logged" : "";
        const previewText = (() => {
          if (w.activity) {
            const fields = getEffectiveLogFields(w, entry);
            const parts = [];
            if (fields.score) parts.push(fields.score);
            if (fields.strengthLoad) parts.push(`${fields.strengthLoad} km`);
            if (fields.avgPace) parts.push(fields.avgPace);
            return parts.join(" · ");
          }
          return entry.score || "";
        })();
        const preview = previewText
          ? `<div class="score-preview">${escapeHtml(previewText)}</div>`
          : "";
        const competitionTag = entry.competition
          ? `<span class="competition-tag" title="Competition / event (+${COMPETITION_LOAD_BONUS} load when complete)">COMP</span>`
          : "";
        const status = completed
          ? ""
          : `<button type="button" class="status-pill is-open" data-open-menu="${escapeAttr(w.id)}" aria-haspopup="true">Open</button>`;
        return `
          <li>
            <div class="workout-item-wrap">
              <button class="workout-item ${selected} ${logged}" data-id="${w.id}" type="button" title="Double-click to open details">
                <div class="meta-row">
                  <span class="date">${formatDate(w.date)}</span>
                  ${typeBadgeHtml(w.type)}
                  ${competitionTag}
                </div>
                <div class="title">${escapeHtml(sessionTitleForUi(w))}</div>
                ${preview}
              </button>
              ${status}
            </div>
          </li>
        `;
      })
      .join("");

    els.list.querySelectorAll("[data-open-menu]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        showOpenBalloon(btn.dataset.openMenu, btn);
      });
    });
  }

  function primaryScoreMeta(workout) {
    const withScore = [...(workout.sections || [])]
      .reverse()
      .find((s) => s.scoreType);
    if (!withScore) {
      return { scoreType: "notes", scoreLabel: "Score / result" };
    }
    const labels = {
      time: "Time (mm:ss)",
      weight: withScore.scoreLabel || "Load (kg)",
      reps: withScore.scoreLabel || "Reps",
      rounds: withScore.scoreLabel || "Rounds + reps",
      notes: withScore.scoreLabel || "Result",
    };
    return {
      scoreType: withScore.scoreType,
      scoreLabel: labels[withScore.scoreType] || "Score",
      timeCap: withScore.timeCap,
    };
  }

  function entryLabel(workout) {
    if (!workout) return "Unknown";
    if (workout.activity) {
      const bits = [
        workout.type,
        workout.activity.distanceKm != null ? `${workout.activity.distanceKm} km` : null,
        workout.activity.duration || null,
      ].filter(Boolean);
      return `${workout.date} · ${bits.join(" · ")}`;
    }
    return `${workout.date} · ${workout.type} · ${clip(workout.title, 40)}`;
  }

  function importWorkoutsFromText(raw) {
    const text = String(raw || "").trim();
    const result = { accepted: [], failed: [] };
    if (!text) {
      result.failed.push({ label: "Paste", reason: "Nothing to import — paste is empty." });
      return result;
    }

    const blocks = splitIntoEntryBlocks(text);
    if (!blocks.length) {
      result.failed.push({
        label: "Paste",
        reason: "Could not detect any workout entries.",
      });
      return result;
    }

    const pending = [];
    for (const block of blocks) {
      const firstLine = block.split("\n").map((l) => l.trim()).find(Boolean) || "Entry";
      const entries = parseSingleWorkoutBlock(block, pending);
      if (!entries.length) {
        result.failed.push({
          label: clip(firstLine, 52),
          reason: "Could not parse this block.",
        });
        continue;
      }

      for (const entry of entries) {
        // parseSingleWorkoutBlock already pushed into pending; remove and re-check dups
        const idx = pending.findIndex((p) => p.id === entry.id);
        if (idx >= 0) pending.splice(idx, 1);

        const duplicate = findExactDuplicate(entry, [...result.accepted, ...pending]);
        if (duplicate) {
          result.failed.push({
            label: entryLabel(entry),
            reason: `Duplicate — same content as ${entryLabel(duplicate)}`,
          });
          continue;
        }
        result.accepted.push(entry);
        pending.push(entry);
      }
    }

    return result;
  }

  function openAddWorkoutModal() {
    if (!els.addWorkoutModal) return;
    els.addWorkoutModal.hidden = false;
    document.body.classList.add("add-workout-open");
  }

  function closeAddWorkoutModal() {
    if (!els.addWorkoutModal) return;
    els.addWorkoutModal.hidden = true;
    document.body.classList.remove("add-workout-open");
    if (els.addWorkoutHost) els.addWorkoutHost.innerHTML = "";
  }

  function finishAddWorkout() {
    closeAddWorkoutModal();
    state.mode = "detail";
    renderList();
    renderDetail();
  }

  function renderImportFeedback(report) {
    const added = report.accepted || [];
    const failed = report.failed || [];
    state.mode = "import-result";
    if (!els.addWorkoutHost) return;
    openAddWorkoutModal();

    els.addWorkoutHost.innerHTML = `
      <div class="import-report">
        <h1>Import result</h1>
        <p class="hint">${added.length} added · ${failed.length} failed</p>

        <section class="report-block report-ok">
          <h2>Added (${added.length})</h2>
          ${
            added.length
              ? `<ul class="report-list">${added
                  .map(
                    (w) =>
                      `<li>${typeBadgeHtml(w.type)}<span>${escapeHtml(entryLabel(w))}</span></li>`
                  )
                  .join("")}</ul>`
              : `<p class="report-empty">No workouts were added.</p>`
          }
        </section>

        <section class="report-block report-fail">
          <h2>Failed (${failed.length})</h2>
          ${
            failed.length
              ? `<ul class="report-list">${failed
                  .map(
                    (f) =>
                      `<li><strong>${escapeHtml(f.label)}</strong><span>${escapeHtml(f.reason)}</span></li>`
                  )
                  .join("")}</ul>`
              : `<p class="report-empty">No failures.</p>`
          }
        </section>

        <div class="actions">
          <button class="btn btn-primary" type="button" id="import-done">Done</button>
          <button class="btn btn-ghost" type="button" id="import-again">Add more</button>
        </div>
      </div>
    `;

    document.getElementById("import-done").addEventListener("click", () => {
      if (added.length) state.selectedId = added[added.length - 1].id;
      finishAddWorkout();
    });

    document.getElementById("import-again").addEventListener("click", () => {
      renderAddForm();
    });
  }

  function renderAddForm() {
    if (!els.addWorkoutHost) return;
    state.mode = "add";
    openAddWorkoutModal();
    els.addWorkoutHost.innerHTML = `
      <form class="add-form" id="add-form">
        <div>
          <h1 id="add-workout-title">Add workout</h1>
          <p class="hint">Paste text or add a screenshot (gym WOD app, Huawei Health run details). OCR fills the box below — review, then save.</p>
        </div>
        <div class="image-import-zone" id="image-import-zone" tabindex="0">
          <div class="image-import-zone-inner">
            <div class="image-import-icon" aria-hidden="true">
              <svg viewBox="0 0 48 48" width="40" height="40" focusable="false">
                <rect x="6" y="10" width="36" height="28" rx="4" fill="none" stroke="currentColor" stroke-width="2"/>
                <circle cx="17" cy="21" r="4" fill="none" stroke="currentColor" stroke-width="2"/>
                <path d="M6 32l10-8 8 7 6-5 12 11" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>
              </svg>
            </div>
            <div class="image-import-copy">
              <p class="image-import-title">From screenshot</p>
              <p class="image-import-hint">Drop, paste <kbd>Ctrl+V</kbd>, or choose a photo — gym WOD or Huawei run details.</p>
              <div class="image-import-tags" aria-hidden="true">
                <span class="image-import-tag">Gym WOD</span>
                <span class="image-import-tag">Huawei / watch</span>
              </div>
              <div class="image-import-actions">
                <button class="btn btn-primary btn-small" type="button" id="image-import-pick">Choose photo</button>
                <span class="image-import-or">or drag here</span>
              </div>
            </div>
          </div>
          <input type="file" id="image-import-file" accept="image/*" hidden />
          <div class="image-import-preview" id="image-import-preview" hidden>
            <div class="image-import-thumb-wrap">
              <img id="image-import-thumb" alt="" hidden decoding="async" />
              <div class="image-import-thumb-fallback" id="image-import-thumb-fallback" hidden aria-hidden="true">IMG</div>
            </div>
            <div class="image-import-preview-body">
              <span class="image-import-status" id="image-import-status" hidden></span>
              <div class="image-import-progress" id="image-import-progress" hidden>
                <div class="image-import-progress-bar" id="image-import-progress-bar" style="width: 0%"></div>
              </div>
            </div>
          </div>
        </div>
        <label class="field full">
          <span class="sr-only">Workout text</span>
          <textarea
            class="full-text"
            id="workout-text"
            placeholder="22/06/2026 - WOD&#10;STRENGTH&#10;...&#10;&#10;24/06/2026 - HYBRID&#10;...&#10;&#10;Run&#9;Sun, 09/08/2026&#9;Outdoor run&#9;29:36&#9;5.02 km&#9;11 m"
            autofocus
          ></textarea>
        </label>
        <p class="add-detect" id="add-detect">Detected 0 entries</p>
        <p class="add-error" id="add-error"></p>
        <div class="actions">
          <button class="btn btn-primary" type="submit" id="add-submit">Save workout</button>
          <button class="btn btn-ghost" type="button" id="cancel-add">Cancel</button>
        </div>
      </form>
    `;

    const form = document.getElementById("add-form");
    const textarea = document.getElementById("workout-text");
    const errorEl = document.getElementById("add-error");
    const detectEl = document.getElementById("add-detect");
    const submitBtn = document.getElementById("add-submit");

    function refreshDetect() {
      const count = detectEntryCount(textarea.value);
      detectEl.textContent =
        count === 0
          ? "Detected 0 entries"
          : count === 1
            ? "Detected 1 entry"
            : `Detected ${count} entries`;
      submitBtn.textContent = count > 1 ? `Save ${count} workouts` : "Save workout";
    }

    textarea.addEventListener("input", refreshDetect);
    refreshDetect();

    const imageZone = document.getElementById("image-import-zone");
    const imagePick = document.getElementById("image-import-pick");
    const imageInput = document.getElementById("image-import-file");
    const imagePreview = document.getElementById("image-import-preview");
    const imageThumb = document.getElementById("image-import-thumb");
    const imageThumbFallback = document.getElementById("image-import-thumb-fallback");
    const imageStatus = document.getElementById("image-import-status");
    const imageProgress = document.getElementById("image-import-progress");
    const imageProgressBar = document.getElementById("image-import-progress-bar");
    let imageObjectUrl = null;

    function clearImagePreviewUrl() {
      if (imageObjectUrl) {
        URL.revokeObjectURL(imageObjectUrl);
        imageObjectUrl = null;
      }
    }

    function hideImagePreview() {
      clearImagePreviewUrl();
      if (imagePreview) imagePreview.hidden = true;
      if (imageThumb) {
        imageThumb.hidden = true;
        imageThumb.removeAttribute("src");
      }
      if (imageThumbFallback) imageThumbFallback.hidden = true;
      if (imageStatus) {
        imageStatus.textContent = "";
        imageStatus.hidden = true;
      }
      if (imageProgress) imageProgress.hidden = true;
      if (imageProgressBar) imageProgressBar.style.width = "0%";
      imageZone?.classList.remove("has-preview", "is-processing", "is-done", "is-error");
    }

    hideImagePreview();

    function showImagePreview(file) {
      clearImagePreviewUrl();
      if (!imagePreview || !imageThumb) return;
      imageZone?.classList.add("has-preview");
      imageThumb.hidden = true;
      if (imageThumbFallback) imageThumbFallback.hidden = true;
      imageObjectUrl = URL.createObjectURL(file);
      imageThumb.onload = () => {
        imageThumb.hidden = false;
        if (imageThumbFallback) imageThumbFallback.hidden = true;
        imagePreview.hidden = false;
      };
      imageThumb.onerror = () => {
        hideImagePreview();
      };
      imageThumb.src = imageObjectUrl;
    }

    async function applyImageFile(file) {
      if (!file || !window.ForgeImageImport) {
        errorEl.textContent = "Image import is not available.";
        return;
      }
      errorEl.textContent = "";
      showImagePreview(file);
      imageZone?.classList.add("is-processing");
      imageZone?.classList.remove("is-done", "is-error");

      const setStatus = (msg) => {
        if (!imageStatus) return;
        if (!msg) {
          imageStatus.textContent = "";
          imageStatus.hidden = true;
          return;
        }
        imageStatus.textContent = msg;
        imageStatus.hidden = imagePreview?.hidden ?? true;
      };
      const setProgress = (pct) => {
        if (!imageProgress || !imageProgressBar) return;
        if (pct == null) {
          imageProgress.hidden = true;
          imageProgressBar.style.width = "0%";
          return;
        }
        imageProgress.hidden = false;
        imageProgressBar.style.width = `${Math.max(0, Math.min(100, pct))}%`;
      };

      try {
        setStatus("Preparing OCR…");
        setProgress(8);
        const ocrText = await window.ForgeImageImport.recognizeImage(file, {
          onProgress: (status, pct) => {
            if (pct != null) {
              setProgress(pct);
              setStatus(`Reading text… ${pct}%`);
            } else {
              setStatus(status.replace(/_/g, " ") + "…");
            }
          },
        });
        const converted = window.ForgeImageImport.ocrToWorkoutPaste(ocrText);
        const next = converted.paste || ocrText;
        textarea.value = textarea.value.trim() ? `${textarea.value.trim()}\n\n${next}` : next;
        refreshDetect();
        setProgress(100);
        setTimeout(() => setProgress(null), 400);
        setStatus(`Done — ${converted.label}. Review below.`);
        imageZone?.classList.remove("is-processing");
        imageZone?.classList.add("is-done");
        showBanner(`Screenshot read (${converted.label}).`);
      } catch (err) {
        setProgress(null);
        setStatus("");
        imageZone?.classList.remove("is-processing", "has-preview");
        imageZone?.classList.add("is-error");
        errorEl.textContent =
          err?.message || "Could not read the screenshot. Try a clearer crop or paste text manually.";
      }
    }

    imagePick?.addEventListener("click", () => imageInput?.click());
    imageInput?.addEventListener("change", () => {
      const file = imageInput.files?.[0];
      imageInput.value = "";
      if (file) applyImageFile(file);
    });

    imageZone?.addEventListener("dragover", (e) => {
      e.preventDefault();
      imageZone.classList.add("is-dragover");
    });
    imageZone?.addEventListener("dragleave", () => {
      imageZone.classList.remove("is-dragover");
    });
    imageZone?.addEventListener("drop", (e) => {
      e.preventDefault();
      imageZone.classList.remove("is-dragover");
      const file = [...(e.dataTransfer?.files || [])].find((f) =>
        String(f.type).startsWith("image/")
      );
      if (file) applyImageFile(file);
    });
    imageZone?.addEventListener("paste", (e) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type?.startsWith("image/")) {
          e.preventDefault();
          const file = item.getAsFile();
          if (file) applyImageFile(file);
          break;
        }
      }
    });

    textarea.addEventListener("paste", (e) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type?.startsWith("image/")) {
          e.preventDefault();
          const file = item.getAsFile();
          if (file) applyImageFile(file);
          break;
        }
      }
    });

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      errorEl.textContent = "";
      const report = importWorkoutsFromText(textarea.value);

      if (!report.accepted.length && !report.failed.length) {
        errorEl.textContent = "Paste one or more workouts / run-walk lines first.";
        return;
      }

      if (report.accepted.length) {
        adoptCustomWorkouts(report.accepted);
        saveCustom({ skipCloudPush: true });
        saveLogs({ skipCloudPush: true });
        state.selectedId = report.accepted[report.accepted.length - 1].id;
        renderStats();
        renderList();
        const synced = await syncCloudAfterLocalChange();
        renderSyncStatus();
        if (!loadSyncSettings().token) {
          showBanner(
            `${report.accepted.length} added · add a GitHub token in Sync devices to share with other devices.`,
            true
          );
        } else if (synced?.ok) {
          showBanner(`${report.accepted.length} added and synced to cloud.`);
        } else {
          showBanner(`${report.accepted.length} added · cloud upload failed, try Upload now.`, true);
        }
      } else {
        showBanner(`${report.accepted.length} added · ${report.failed.length} failed`);
      }

      renderImportFeedback(report);
    });

    document.getElementById("cancel-add").addEventListener("click", () => {
      finishAddWorkout();
    });

    textarea.focus();
  }

  function slugifyExercise(name) {
    return String(name || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "custom";
  }

  function catalogExercises() {
    if (!window.ForgePR) return [];
    return [
      ...window.ForgePR.LIFTS.map((l) => ({ id: l.id, name: l.name, kind: "lift" })),
      ...window.ForgePR.RUNS.map((r) => ({ id: r.id, name: r.name, kind: "run" })),
    ];
  }

  function resolveExerciseMeta(exerciseId, customName, kindHint) {
    const known = catalogExercises().find((e) => e.id === exerciseId);
    if (known) return known;
    const name = (customName || "").trim() || "Custom";
    return {
      id: exerciseId && exerciseId !== "custom" ? exerciseId : slugifyExercise(name),
      name,
      kind: kindHint === "run" ? "run" : "lift",
    };
  }

  function getPrBoard() {
    if (!window.ForgePR) return [];
    const performances = [
      ...window.ForgePR.collectPerformances(allWorkouts(), state.logs),
      ...state.manualPrs,
    ];
    return window.ForgePR.buildPrBoard(performances);
  }

  function openPrForm(presetExerciseId = null) {
    state.mode = "pr-form";
    state.prFormPreset = presetExerciseId;
    state.selectedExerciseId = null;
    expandDetail();
    renderPrs();
    renderPrForm();
  }

  function renderPrs() {
    if (!els.prsGrid || !window.ForgePR) return;
    const board = getPrBoard();
    state.lastPrBoard = board;

    if (els.prsPanelMeta) {
      els.prsPanelMeta.textContent = `${board.length} PR${board.length === 1 ? "" : "s"}`;
    }

    const cards = board
      .map((item) => {
        const selected =
          state.mode === "exercise" && state.selectedExerciseId === item.exerciseId
            ? "is-selected"
            : "";
        const manualBest = item.best?.source === "manual";
        return `
          <button type="button" class="pr-card ${selected}" data-exercise="${escapeAttr(item.exerciseId)}">
            <div class="pr-card-name">
              <span>${escapeHtml(item.name)}</span>
              <span>${item.kind === "run" ? "🏃" : "🏆"}</span>
            </div>
            <div class="pr-card-value">${escapeHtml(window.ForgePR.formatPerf(item.best))}</div>
            <div class="pr-card-date">${formatPeriodDate(item.best.date)}${manualBest ? " · manual" : ""}</div>
          </button>`;
      })
      .join("");

    const empty = !board.length
      ? `<p class="pr-empty">No PRs yet. Click a card after logging loads, or add one manually.</p>`
      : "";

    els.prsGrid.innerHTML =
      empty +
      cards +
      `<button type="button" class="pr-card pr-card-add" id="prs-add-card">
        <div class="pr-card-name"><span>Add PR</span><span>+</span></div>
        <div class="pr-card-value">Manual entry</div>
        <div class="pr-card-date">Lift or run mark</div>
      </button>`;

    els.prsGrid.querySelectorAll("[data-exercise]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.mode = "exercise";
        state.selectedExerciseId = btn.dataset.exercise;
        expandDetail();
        renderPrs();
        renderProgression(btn.dataset.exercise);
        syncDetailPanel();
      });
    });

    document.getElementById("prs-add-card")?.addEventListener("click", () => openPrForm());
  }

  function renderPrForm() {
    const catalog = catalogExercises();
    const preset = state.prFormPreset;
    const options = catalog
      .map(
        (e) =>
          `<option value="${escapeAttr(e.id)}" data-kind="${e.kind}" ${
            preset === e.id ? "selected" : ""
          }>${escapeHtml(e.name)}</option>`
      )
      .join("");

    els.detail.innerHTML = `
      <div class="progression-panel">
        <div class="meta-row">
          <span class="badge hybrid">MANUAL PR</span>
        </div>
        <h1>Add personal record</h1>
        <p class="progression-best">Save a lift or run mark without tying it to a session.</p>
        <form class="log-form" id="manual-pr-form">
          <div class="form-grid">
            <div class="field">
              <label for="pr-exercise">Exercise</label>
              <select id="pr-exercise" name="exercise" required>
                ${options}
                <option value="custom" data-kind="lift">Other (custom)…</option>
              </select>
            </div>
            <div class="field" id="pr-custom-wrap" hidden>
              <label for="pr-custom-name">Custom name</label>
              <input id="pr-custom-name" name="customName" placeholder="e.g. Strict Press" />
            </div>
            <div class="field">
              <label for="pr-date">Date</label>
              <input id="pr-date" name="date" type="date" value="${escapeAttr(todayIso())}" required />
            </div>
            <div class="field" id="pr-weight-wrap">
              <label for="pr-weight">Weight (kg)</label>
              <input id="pr-weight" name="weight" inputmode="decimal" placeholder="95" />
            </div>
            <div class="field" id="pr-time-wrap" hidden>
              <label for="pr-time">Time (mm:ss)</label>
              <input id="pr-time" name="time" placeholder="27:30" />
            </div>
            <div class="field full">
              <label for="pr-notes">Notes (optional)</label>
              <input id="pr-notes" name="notes" placeholder="Gym, conditions…" />
            </div>
          </div>
          <div class="actions">
            <button class="btn btn-primary" type="submit">Save PR</button>
            <button class="btn btn-ghost" type="button" id="pr-form-cancel">Cancel</button>
          </div>
        </form>
      </div>
    `;

    const exerciseEl = document.getElementById("pr-exercise");
    const customWrap = document.getElementById("pr-custom-wrap");
    const weightWrap = document.getElementById("pr-weight-wrap");
    const timeWrap = document.getElementById("pr-time-wrap");

    function syncKindFields() {
      const opt = exerciseEl.selectedOptions[0];
      const kind = opt?.dataset.kind || "lift";
      const isCustom = exerciseEl.value === "custom";
      customWrap.hidden = !isCustom;
      const isRun = kind === "run" && !isCustom;
      weightWrap.hidden = isRun;
      timeWrap.hidden = !isRun;
    }

    exerciseEl.addEventListener("change", syncKindFields);
    syncKindFields();

    document.getElementById("pr-form-cancel").addEventListener("click", () => {
      state.mode = state.prFormPreset ? "exercise" : "detail";
      state.selectedExerciseId = state.prFormPreset;
      state.prFormPreset = null;
      renderPrs();
      if (state.mode === "exercise" && state.selectedExerciseId) {
        renderProgression(state.selectedExerciseId);
      } else {
        renderDetail();
      }
    });

    document.getElementById("manual-pr-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const exerciseValue = exerciseEl.value;
      const opt = exerciseEl.selectedOptions[0];
      const kindHint = opt?.dataset.kind || "lift";
      const customName = document.getElementById("pr-custom-name").value.trim();
      const meta = resolveExerciseMeta(
        exerciseValue === "custom" ? slugifyExercise(customName) : exerciseValue,
        customName,
        kindHint
      );
      if (exerciseValue === "custom" && !customName) {
        showBanner("Enter a custom exercise name.", true);
        return;
      }

      const date = document.getElementById("pr-date").value;
      const notes = document.getElementById("pr-notes").value.trim();
      let entry;

      if (meta.kind === "run") {
        const time = document.getElementById("pr-time").value.trim();
        const seconds = window.ForgePR.durationToSeconds(time);
        if (!date || !seconds) {
          showBanner("Enter a valid date and time (mm:ss).", true);
          return;
        }
        entry = {
          id: `manual-${Date.now()}`,
          exerciseId: meta.id,
          name: meta.name,
          kind: "run",
          date,
          seconds,
          notes: notes || undefined,
          source: "manual",
        };
      } else {
        const weightRaw = document.getElementById("pr-weight").value.trim().replace(",", ".");
        const weightKg = Number(weightRaw);
        if (!date || !weightKg || Number.isNaN(weightKg)) {
          showBanner("Enter a valid date and weight (kg).", true);
          return;
        }
        entry = {
          id: `manual-${Date.now()}`,
          exerciseId: meta.id,
          name: meta.name,
          kind: "lift",
          date,
          weightKg,
          notes: notes || undefined,
          source: "manual",
        };
      }

      const before = state.lastPrBoard || [];
      state.manualPrs.push(entry);
      saveManualPrs();
      const after = getPrBoard();
      const news = window.ForgePR.detectNewPrs(before, after);
      state.lastPrBoard = after;
      state.mode = "exercise";
      state.selectedExerciseId = entry.exerciseId;
      state.prFormPreset = null;
      renderPrs();
      renderProgression(entry.exerciseId);
      if (news.length) showNewPrToasts(news);
      else showBanner(`Saved ${entry.name} mark.`);
    });
  }

  function renderProgression(exerciseId) {
    const board = getPrBoard();
    const item = board.find((b) => b.exerciseId === exerciseId);
    if (!item) {
      state.mode = "detail";
      state.selectedExerciseId = null;
      renderDetail();
      return;
    }

    state.mode = "exercise";
    state.selectedExerciseId = exerciseId;

    els.detail.innerHTML = `
      <div class="progression-panel">
        <div class="meta-row">
          <span class="badge wod">PROGRESSION</span>
        </div>
        <h1>${escapeHtml(item.name.toUpperCase())}</h1>
        <p class="progression-best">Best: <strong>${escapeHtml(window.ForgePR.formatPerf(item.best))}</strong> · ${formatPeriodDate(item.best.date)}</p>
        <ul class="progression-list">
          ${item.timeline
            .map((row) => {
              const manualId = row.source === "manual" ? row.id : "";
              return `
            <li class="${row.isPr ? "is-pr" : ""}">
              <span class="date">${formatShortDate(row.date)}</span>
              <span>${escapeHtml(window.ForgePR.formatPerf(row))}${
                row.source === "manual" ? ` <em class="pr-manual-tag">manual</em>` : ""
              }</span>
              <span class="trophy-actions">
                <span class="trophy">${row.isPr ? "🏆" : ""}</span>
                ${
                  manualId
                    ? `<button type="button" class="btn btn-ghost btn-tiny" data-delete-manual="${escapeAttr(manualId)}" title="Delete manual mark">✕</button>`
                    : ""
                }
              </span>
            </li>`;
            })
            .join("")}
        </ul>
        <div class="actions" style="margin-top:1rem">
          <button type="button" class="btn btn-primary" id="progression-add">Add mark</button>
          <button type="button" class="btn btn-ghost" id="progression-back">Back to session</button>
        </div>
      </div>
    `;

    document.getElementById("progression-back").addEventListener("click", () => {
      state.mode = "detail";
      state.selectedExerciseId = null;
      renderPrs();
      renderDetail();
    });

    document.getElementById("progression-add").addEventListener("click", () => {
      openPrForm(exerciseId);
    });

    els.detail.querySelectorAll("[data-delete-manual]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.deleteManual;
        state.manualPrs = state.manualPrs.filter((p) => p.id !== id);
        saveManualPrs();
        renderPrs();
        const still = getPrBoard().find((b) => b.exerciseId === exerciseId);
        if (still) renderProgression(exerciseId);
        else {
          state.mode = "detail";
          state.selectedExerciseId = null;
          renderDetail();
        }
        showBanner("Manual mark deleted.");
      });
    });
  }

  function showNewPrToasts(news) {
    if (!news?.length || !window.ForgePR) return;
    const first = news[0];
    const more = news.length > 1 ? ` (+${news.length - 1} more)` : "";
    const body = `
      <div class="pr-toast" id="pr-toast">
        <strong>🔥 Novo PR — ${escapeHtml(first.name)}${more}</strong>
        <div class="pr-line">${escapeHtml(window.ForgePR.formatPerf(first.best))}</div>
        ${
          first.delta
            ? `<div class="pr-delta">${escapeHtml(first.delta)}</div>`
            : `<div class="pr-delta">First recorded mark</div>`
        }
      </div>`;
    const existing = document.getElementById("pr-toast");
    if (existing) existing.remove();
    const host = document.querySelector(".prs-panel") || document.querySelector(".app");
    if (host) host.insertAdjacentHTML("beforeend", body);
    showBanner(`Novo PR — ${first.name}${more}`);
    setTimeout(() => document.getElementById("pr-toast")?.remove(), 6000);
  }

  function evaluatePrsAfterLog() {
    if (!window.ForgePR) return [];
    const before = state.lastPrBoard || [];
    const after = getPrBoard();
    const news = window.ForgePR.detectNewPrs(before, after);
    state.lastPrBoard = after;
    renderPrs();
    return news;
  }

  function getEffectiveLogFields(workout, entry = {}) {
    if (!workout.activity) {
      return {
        score: entry.score || "",
        strengthLoad: entry.strengthLoad || "",
        avgPace: entry.avgPace || "",
        elevation: entry.elevation != null ? String(entry.elevation) : "",
      };
    }

    const duration = entry.score || workout.activity.duration || "";
    const distanceRaw =
      entry.strengthLoad ||
      (workout.activity.distanceKm != null ? String(workout.activity.distanceKm) : "");
    const distanceMatch = String(distanceRaw).replace(/,/g, ".").match(/(\d+(?:\.\d+)?)/);
    const distanceKm = distanceMatch ? Number(distanceMatch[1]) : workout.activity.distanceKm;
    const elevation =
      entry.elevation != null
        ? String(entry.elevation)
        : workout.activity.elevationM != null
          ? String(workout.activity.elevationM)
          : "";

    return {
      score: duration,
      strengthLoad: distanceRaw,
      avgPace: entry.avgPace || paceText({ duration, distanceKm }) || "",
      elevation,
    };
  }

  function renderDetail() {
    syncDetailPanel();

    if (state.mode === "add") {
      renderAddForm();
      return;
    }
    if (state.mode === "import-result") {
      return;
    }
    if (state.mode === "pr-form") {
      renderPrForm();
      return;
    }
    if (state.mode === "exercise" && state.selectedExerciseId) {
      renderProgression(state.selectedExerciseId);
      return;
    }

    const workout = allWorkouts().find((w) => w.id === state.selectedId);
    if (!workout) {
      els.detail.innerHTML = `
        <div class="empty-detail">
          <p class="empty-kicker">Select a session</p>
          <p>Pick a workout to log strength loads, conditioning scores, and notes.</p>
        </div>`;
      return;
    }

    const entry = state.logs[workout.id] || {
      completed: false,
      competition: false,
      score: "",
      strengthLoad: "",
      rpe: "",
      notes: "",
      avgPace: "",
      elevation: "",
    };
    const completed = isCompleted(workout);
    const loadPreview = completed ? sessionLoad(workout).toFixed(2) : null;
    const pastDue = isPastDue(workout);
    const meta = primaryScoreMeta(workout);
    const fields = getEffectiveLogFields(workout, entry);

    const metrics = workout.activity
      ? `
      <div class="activity-metrics">
        <div class="metric"><strong>${escapeHtml(fields.score || "—")}</strong><span>Duration</span></div>
        <div class="metric"><strong>${fields.strengthLoad ? `${escapeHtml(fields.strengthLoad)} km` : "—"}</strong><span>Distance</span></div>
        <div class="metric"><strong>${escapeHtml(fields.avgPace || "—")}</strong><span>Avg pace</span></div>
        <div class="metric"><strong>${fields.elevation ? `${escapeHtml(fields.elevation)} m` : "—"}</strong><span>Elevation</span></div>
      </div>`
      : "";

    const openPill = completed
      ? ""
      : `<button type="button" class="status-pill is-open" id="detail-open-menu" aria-haspopup="true">Open</button>`;

    const activityFields = workout.activity || isActivityType(workout.type);
    const activityDuration = workout.activity?.duration || "";
    const activityDistance =
      workout.activity?.distanceKm != null ? String(workout.activity.distanceKm) : "";
    const activityElevation =
      workout.activity?.elevationM != null ? String(workout.activity.elevationM) : "";
    const sessionContent = workoutEditText(workout);
    const sessionTitleDisplay = sessionTitleForUi(workout);

    els.detail.innerHTML = `
      <form class="session-log-form" id="session-log-form">
        <div class="detail-header">
          <div class="meta-row">
            <span class="badge ${badgeClass(workout.type)}" id="session-type-badge">${typeIconSvg(workout.type)}${escapeHtml(workout.type)}</span>
            ${openPill}
          </div>
        </div>

        <div class="session-form">
          <h2>Session</h2>
          <div class="form-grid">
            <div class="field">
              <label for="session-date">Date</label>
              <input type="date" id="session-date" name="sessionDate" value="${escapeAttr(workout.date)}" />
            </div>
            <div class="field">
              <label for="session-type">Type</label>
              <select id="session-type" name="sessionType">
                ${WORKOUT_TYPES.map(
                  (t) =>
                    `<option value="${t}" ${workout.type === t ? "selected" : ""}>${t}</option>`
                ).join("")}
              </select>
            </div>
            <div class="field full">
              <label for="session-title">Title</label>
              <input id="session-title" name="sessionTitle" value="${escapeAttr(sessionTitleDisplay)}" />
            </div>
            <div class="field">
              <label for="session-class-time">Class time</label>
              <input id="session-class-time" name="sessionClassTime" value="${escapeAttr(workout.classTime || "")}" placeholder="17:40–18:35" />
            </div>
            <div class="field">
              <label for="session-box">Box / location</label>
              <input id="session-box" name="sessionBox" value="${escapeAttr(workout.box || "")}" placeholder="Box 1" />
            </div>
          </div>
          <div class="form-grid session-activity-grid" id="session-activity-fields" ${activityFields ? "" : "hidden"}>
            <div class="field">
              <label for="session-activity-duration">Duration</label>
              <input id="session-activity-duration" value="${escapeAttr(activityDuration)}" placeholder="29:36" />
            </div>
            <div class="field">
              <label for="session-activity-distance">Distance (km)</label>
              <input id="session-activity-distance" value="${escapeAttr(activityDistance)}" placeholder="5.02" inputmode="decimal" />
            </div>
            <div class="field">
              <label for="session-activity-elevation">Elevation (m)</label>
              <input id="session-activity-elevation" value="${escapeAttr(activityElevation)}" placeholder="11" inputmode="numeric" />
            </div>
          </div>
          <div class="field full">
            <label for="session-content">Workout content</label>
            <textarea id="session-content" class="full-text session-content" placeholder="STRENGTH&#10;Every 2:30 x 3 Sets&#10;...">${escapeHtml(sessionContent)}</textarea>
          </div>
        </div>

        ${metrics}

        <div class="log-form">
          <h2>Your log</h2>
        <div class="log-status-row">
          <div class="check-row">
            <input type="checkbox" id="log-completed" name="completed" ${completed ? "checked" : ""} />
            <label for="log-completed">Session complete</label>
          </div>
          <div class="check-row">
            <input type="checkbox" id="log-competition" name="competition" ${entry.competition ? "checked" : ""} />
            <label for="log-competition">Competition / event</label>
          </div>
          <p class="field-hint log-load-hint">${
            loadPreview
              ? `Workload load for charts: <strong>${loadPreview}</strong>${entry.competition ? ` (includes +${COMPETITION_LOAD_BONUS} competition)` : ` · mark competition for +${COMPETITION_LOAD_BONUS}`}`
              : `Completed sessions count toward workload. Competition adds +${COMPETITION_LOAD_BONUS} load.`
          }</p>
        </div>
        <div class="form-grid">
          <div class="field">
            <label for="score">${escapeHtml(workout.activity ? "Duration" : meta.scoreLabel)}</label>
            <input id="score" name="score" value="${escapeAttr(fields.score)}" placeholder="${meta.scoreType === "time" || workout.activity ? "12:34" : ""}" />
          </div>
          <div class="field">
            <label for="strengthLoad">${workout.activity ? "Distance (km)" : "Strength load / 1RM"}</label>
            <input id="strengthLoad" name="strengthLoad" value="${escapeAttr(fields.strengthLoad)}" placeholder="${workout.activity ? "5.02" : "e.g. 120kg / 4x5 @80%"}" />
          </div>
          ${
            workout.activity
              ? `<div class="field">
            <label for="avg-pace">Avg pace</label>
            <input id="avg-pace" name="avgPace" value="${escapeAttr(fields.avgPace)}" placeholder="5:54 /km" />
            <span class="field-hint">Auto-calculated from duration and distance; you can edit.</span>
          </div>
          <div class="field">
            <label for="elevation">Elevation (m)</label>
            <input id="elevation" name="elevation" value="${escapeAttr(fields.elevation)}" placeholder="11" />
          </div>`
              : ""
          }
          <div class="field">
            <label for="rpe">Session RPE</label>
            <input id="rpe" name="rpe" value="${escapeAttr(entry.rpe || "")}" placeholder="1–10" inputmode="decimal" />
          </div>
          <div class="field full">
            <label for="notes">Notes</label>
            <textarea id="notes" name="notes" placeholder="Scaling, feels, partner, Rx/Scaled…">${escapeHtml(entry.notes || "")}</textarea>
          </div>
        </div>
        <div class="actions">
          <button class="btn btn-primary" type="submit">Save session</button>
          <button class="btn btn-ghost" type="button" id="clear-log">Clear log</button>
          <button class="btn btn-danger" type="button" id="delete-workout">Delete workout</button>
          <span class="save-flash" id="save-flash" role="status" aria-live="polite" hidden>
            Session updated successfully
          </span>
        </div>
        </div>
      </form>
    `;

    const openMenuBtn = document.getElementById("detail-open-menu");
    if (openMenuBtn) {
      openMenuBtn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        showOpenBalloon(workout.id, openMenuBtn);
      });
    }

    const form = document.getElementById("session-log-form");
    const sessionTypeEl = document.getElementById("session-type");
    const sessionActivityFields = document.getElementById("session-activity-fields");
    const sessionTypeBadge = document.getElementById("session-type-badge");

    function syncActivityFieldsVisibility() {
      const isActivity = isActivityType(sessionTypeEl.value);
      sessionActivityFields.hidden = !isActivity;
      if (sessionTypeBadge) {
        sessionTypeBadge.className = `badge ${badgeClass(sessionTypeEl.value)}`;
        sessionTypeBadge.innerHTML = `${typeIconSvg(sessionTypeEl.value)}${escapeHtml(sessionTypeEl.value)}`;
      }
    }

    sessionTypeEl.addEventListener("change", syncActivityFieldsVisibility);

    const scoreInput = document.getElementById("score");
    const distanceInput = document.getElementById("strengthLoad");
    const paceInput = document.getElementById("avg-pace");
    const elevationInput = document.getElementById("elevation");
    const activityDurationInput = document.getElementById("session-activity-duration");
    const activityDistanceInput = document.getElementById("session-activity-distance");
    const activityElevationInput = document.getElementById("session-activity-elevation");
    const sessionContentInput = document.getElementById("session-content");
    const sessionDateInput = document.getElementById("session-date");
    const sessionTitleInput = document.getElementById("session-title");
    const sessionBoxInput = document.getElementById("session-box");
    let paceEdited = Boolean(entry.avgPace);
    let syncingActivityFields = false;

    function refreshLogPace() {
      if (!paceInput || paceEdited) return;
      if (!workout.activity && !isActivityType(sessionTypeEl.value)) return;
      const duration = (activityDurationInput?.value || scoreInput.value).trim();
      const distanceRaw = (activityDistanceInput?.value || distanceInput.value)
        .trim()
        .replace(/,/g, ".");
      const distanceMatch = distanceRaw.match(/(\d+(?:\.\d+)?)/);
      const distanceKm = distanceMatch ? Number(distanceMatch[1]) : 0;
      const nextPace = paceText({ duration, distanceKm });
      paceInput.value = nextPace || "";
    }

    function syncActivityToLogFields() {
      if (syncingActivityFields) return;
      if (!isActivityType(sessionTypeEl.value)) return;
      syncingActivityFields = true;
      const duration = activityDurationInput?.value.trim() || "";
      const distance = activityDistanceInput?.value.trim() || "";
      const elevation = activityElevationInput?.value.trim() || "";
      if (scoreInput && duration) scoreInput.value = duration;
      if (distanceInput && distance) distanceInput.value = distance;
      if (elevationInput && elevation) elevationInput.value = elevation;
      refreshLogPace();
      syncingActivityFields = false;
    }

    function applyWatchPasteToForm(raw) {
      const parsed = parseWatchActivityBlock(raw);
      if (!parsed) return false;
      if (sessionTypeEl) sessionTypeEl.value = parsed.type;
      syncActivityFieldsVisibility();
      if (sessionDateInput) sessionDateInput.value = parsed.date;
      if (sessionTitleInput) sessionTitleInput.value = parsed.title;
      if (sessionBoxInput && parsed.box) sessionBoxInput.value = parsed.box;
      if (activityDurationInput) activityDurationInput.value = parsed.activity.duration || "";
      if (activityDistanceInput) {
        activityDistanceInput.value =
          parsed.activity.distanceKm != null ? String(parsed.activity.distanceKm) : "";
      }
      if (activityElevationInput) {
        activityElevationInput.value =
          parsed.activity.elevationM != null ? String(parsed.activity.elevationM) : "";
      }
      paceEdited = false;
      syncActivityToLogFields();
      return true;
    }

    if (workout.activity || isActivityType(sessionTypeEl?.value || workout.type)) {
      scoreInput.addEventListener("input", refreshLogPace);
      distanceInput.addEventListener("input", refreshLogPace);
      paceInput?.addEventListener("input", () => {
        paceEdited = true;
      });
      activityDurationInput?.addEventListener("input", syncActivityToLogFields);
      activityDistanceInput?.addEventListener("input", syncActivityToLogFields);
      activityElevationInput?.addEventListener("input", syncActivityToLogFields);
      refreshLogPace();
    }

    sessionContentInput?.addEventListener("paste", () => {
      window.setTimeout(() => {
        applyWatchPasteToForm(sessionContentInput.value);
      }, 0);
    });

    form.addEventListener("submit", (e) => {
      e.preventDefault();

      const sessionType = sessionTypeEl.value;
      const sessionDateRaw = document.getElementById("session-date").value;
      const resolvedDate =
        /^\d{4}-\d{2}-\d{2}$/.test(sessionDateRaw) ? sessionDateRaw : workout.date;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(resolvedDate)) {
        showBanner("Enter a valid session date.", true);
        return;
      }

      const sessionTitleRaw = document.getElementById("session-title").value.trim();
      const sessionClassTime = document.getElementById("session-class-time").value.trim();
      const sessionBox = document.getElementById("session-box").value.trim();
      const sessionContentRaw = document.getElementById("session-content").value.trim();
      const sessionContentText = normalizeDatesInWorkoutText(sessionContentRaw, resolvedDate);
      const sessionTitle = sessionTitleRaw
        ? normalizeDatesInWorkoutText(sessionTitleRaw, resolvedDate)
        : "";
      if (sessionContentInput && sessionContentText !== sessionContentRaw) {
        sessionContentInput.value = sessionContentText;
      }
      if (sessionTitleInput && sessionTitle && sessionTitle !== sessionTitleRaw) {
        sessionTitleInput.value = sessionTitle;
      }

      const sections = sessionContentText ? parseSections(sessionContentText) : [];
      const finalTitle = sessionTitle
        ? sessionTitle
        : titleFromText(sessionContentText, sessionType, sections);

      const sessionPatch = {
        date: resolvedDate,
        type: sessionType,
        title: finalTitle,
        titleManual: Boolean(sessionTitleRaw),
        classTime: sessionClassTime || undefined,
        box: sessionBox || undefined,
        sections,
        rawText: sessionContentText,
      };

      if (isActivityType(sessionType)) {
        const duration = document.getElementById("session-activity-duration").value.trim();
        const distanceRaw = document
          .getElementById("session-activity-distance")
          .value.trim()
          .replace(/,/g, ".");
        const elevationRaw = document.getElementById("session-activity-elevation").value.trim();
        const distanceKm = distanceRaw ? Number(distanceRaw) : undefined;
        sessionPatch.activity = {
          duration,
          distanceKm: Number.isFinite(distanceKm) ? distanceKm : undefined,
          elevationM: elevationRaw ? Number(elevationRaw) : 0,
        };
      } else {
        sessionPatch.activity = null;
      }

      const savedAt = new Date().toISOString();
      persistWorkoutUpdate(workout.id, sessionPatch);

      const completedChecked = document.getElementById("log-completed").checked;
      const payload = {
        completed: completedChecked,
        completedManual: true,
        competition: document.getElementById("log-competition").checked,
        score: document.getElementById("score").value.trim(),
        strengthLoad: document.getElementById("strengthLoad").value.trim(),
        rpe: document.getElementById("rpe").value.trim(),
        notes: document.getElementById("notes").value.trim(),
        updatedAt: savedAt,
      };
      const updatedWorkout = allWorkouts().find((w) => w.id === workout.id);
      if (updatedWorkout?.activity) {
        payload.avgPace = document.getElementById("avg-pace")?.value.trim() || "";
        payload.elevation = document.getElementById("elevation")?.value.trim() || "";
      }
      state.logs[workout.id] = {
        ...(getLog(workout.id) || {}),
        ...payload,
      };
      saveLogs();
      const newPrs = evaluatePrsAfterLog();
      renderStats();
      renderWorkload();
      renderCalendar();
      renderList();
      renderDetail();
      syncDetailPanel();
      pulseSessionSaveFlash();
      showBanner("Session updated successfully.");
      if (newPrs.length) showNewPrToasts(newPrs);
    });

    document.getElementById("clear-log").addEventListener("click", () => {
      const prev = getLog(workout.id) || {};
      if (prev.deleted) return;
      delete state.logs[workout.id];
      saveLogs();
      renderPrs();
      renderStats();
      renderList();
      renderDetail();
    });

    document.getElementById("delete-workout").addEventListener("click", () => {
      confirmDeleteWorkout(workout.id);
    });
  }

  function escapeHtml(str) {
    return String(str)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
  }

  function escapeAttr(str) {
    return escapeHtml(str).replaceAll("'", "&#39;");
  }

  function selectWorkout(id, { open = false } = {}) {
    state.mode = "detail";
    state.selectedExerciseId = null;
    state.selectedId = id;
    state.detailExpanded = Boolean(open);
    if (open) state.panelsOpen.detail = true;
    renderPrs();
    renderList();
    renderDetail();
    syncDetailPanel();
    if (open && els.detailPanel) {
      els.detailPanel.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }

  function highlightSession(id) {
    state.mode = "detail";
    state.selectedExerciseId = null;
    state.selectedId = id;
    if (!els.list) return;
    els.list.querySelectorAll(".workout-item[data-id]").forEach((el) => {
      el.classList.toggle("is-selected", el.dataset.id === id);
    });
  }

  function csvEscape(value) {
    const text = value == null ? "" : String(value);
    if (/[",\n\r]/.test(text)) {
      return `"${text.replaceAll('"', '""')}"`;
    }
    return text;
  }

  function workoutDetail(workout) {
    const entry = getLog(workout.id) || {};
    const parts = [];

    if (workout.type === "RUN" || workout.type === "WALK") {
      const fields = getEffectiveLogFields(workout, entry);
      parts.push(workout.title || workout.type);
      if (fields.score) parts.push(`Duration: ${fields.score}`);
      if (fields.strengthLoad) parts.push(`Distance: ${fields.strengthLoad} km`);
      if (fields.avgPace) parts.push(`Avg pace: ${fields.avgPace}`);
      if (fields.elevation) parts.push(`Elevation: ${fields.elevation} m`);
    } else {
      if (workout.title) parts.push(workout.title);
      for (const section of workout.sections || []) {
        const block = [
          section.name || null,
          section.format || null,
          section.content || null,
        ]
          .filter(Boolean)
          .join(" | ");
        if (block) parts.push(block);
      }
    }

    const logBits = [
      entry.score ? `Score: ${entry.score}` : null,
      entry.strengthLoad ? `Strength load: ${entry.strengthLoad}` : null,
      entry.rpe ? `RPE: ${entry.rpe}` : null,
      entry.avgPace && !(workout.type === "RUN" || workout.type === "WALK")
        ? `Avg pace: ${entry.avgPace}`
        : null,
      entry.elevation ? `Elevation: ${entry.elevation} m` : null,
      entry.notes ? `Notes: ${entry.notes}` : null,
      typeof entry.completed === "boolean"
        ? `Completed: ${entry.completed ? "yes" : "no"}`
        : null,
      entry.competition ? "Competition: yes" : null,
    ].filter(Boolean);

    if (logBits.length) parts.push(logBits.join(" | "));

    return parts.join(" | ");
  }

  function buildCsvRows(workouts) {
    const headers = ["Date", "type", "detail"];
    const byDate = new Map();

    for (const w of workouts) {
      if (!byDate.has(w.date)) byDate.set(w.date, []);
      byDate.get(w.date).push(w);
    }

    const dates = [...byDate.keys()].sort((a, b) => a.localeCompare(b));
    const rows = dates.map((date) => {
      const daySessions = byDate.get(date);
      const types = [...new Set(daySessions.map((w) => w.type))].join(" + ");
      const detail = daySessions
        .map((w) => `[${w.type}] ${workoutDetail(w)}`)
        .join(" || ");
      return [date, types, detail].map(csvEscape);
    });

    return [headers.map(csvEscape).join(","), ...rows.map((r) => r.join(","))].join(
      "\r\n"
    );
  }

  function parseCsvRecords(text) {
    const rows = [];
    let row = [];
    let field = "";
    let inQuotes = false;
    const src = String(text || "").replace(/^\uFEFF/, "");

    const pushField = () => {
      row.push(field);
      field = "";
    };
    const pushRow = () => {
      if (row.length) rows.push(row);
      row = [];
    };

    for (let i = 0; i < src.length; i++) {
      const c = src[i];
      const next = src[i + 1];
      if (inQuotes) {
        if (c === '"' && next === '"') {
          field += '"';
          i++;
        } else if (c === '"') {
          inQuotes = false;
        } else {
          field += c;
        }
      } else if (c === '"') {
        inQuotes = true;
      } else if (c === ",") {
        pushField();
      } else if (c === "\n") {
        pushField();
        pushRow();
      } else if (c !== "\r") {
        field += c;
      }
    }

    pushField();
    if (row.some((cell) => cell)) pushRow();
    return rows;
  }

  function csvSegmentCompleted(segment) {
    const match = segment.match(/\|\s*Completed:\s*(yes|no)\s*$/i);
    return match ? match[1].toLowerCase() === "yes" : null;
  }

  function csvSegmentBody(segment) {
    return segment
      .replace(/^\[[A-Z]+\]\s*/i, "")
      .replace(/\s\|\s*Completed:\s*(yes|no)\s*$/i, "")
      .trim();
  }

  function csvSegmentType(segment) {
    return segment.match(/^\[([A-Z]+)\]/i)?.[1]?.toUpperCase() || null;
  }

  function csvDateHeader(isoDate, type) {
    const [year, month, day] = isoDate.split("-");
    return `${day}/${month}/${year} - ${type}`;
  }

  function csvSegmentToPaste(date, segment) {
    const type = csvSegmentType(segment);
    if (!type) return null;
    const body = csvSegmentBody(segment);
    if (!body) return null;

    if (type === "RUN" || type === "WALK") {
      const duration = body.match(/Duration:\s*([^|]+)/i)?.[1]?.trim();
      const distance = body.match(/Distance:\s*([\d.]+)\s*km/i)?.[1];
      const elevation = body.match(/Elevation:\s*(\d+(?:\.\d+)?)\s*m/i)?.[1] || "0";
      const title = body.split("|")[0].trim() || (type === "RUN" ? "Outdoor run" : "Outdoor walk");
      if (duration && distance) {
        const [year, month, day] = date.split("-");
        const stamp = `${day.padStart(2, "0")}/${month.padStart(2, "0")}/${year}`;
        const label = type === "WALK" ? "Walk" : "Run";
        return `${label} ${stamp} ${title} ${duration} ${distance} km ${elevation} m`;
      }
      return `${csvDateHeader(date, type)}\n${title}`;
    }

    const parts = body.split(/\s\|\s/);
    const title = parts[0] || type;
    const rest = parts.slice(1).join("\n");
    return `${csvDateHeader(date, type)}\n${title}${rest ? `\n${rest}` : ""}`;
  }

  function findWorkoutForCsvSegment(date, segment) {
    const type = csvSegmentType(segment);
    const body = csvSegmentBody(segment);
    if (!type || !body) return null;
    const title = body.split(/\s\|\s/)[0].trim();
    const candidates = allWorkouts().filter((w) => w.date === date && w.type === type);
    if (!candidates.length) return null;
    const exact = candidates.find((w) => w.title === title);
    if (exact) return exact;
    return (
      candidates.find((w) => title.includes(w.title) || w.title.includes(title)) ||
      candidates[0]
    );
  }

  function importCsv(text) {
    const rows = parseCsvRecords(text);
    if (!rows.length) throw new Error("Empty CSV.");

    const header = rows[0].map((cell) => cell.trim().toLowerCase());
    const dateIdx = header.indexOf("date");
    const detailIdx = header.indexOf("detail");
    if (dateIdx < 0 || detailIdx < 0) throw new Error("Invalid Forge Log CSV.");

    let added = 0;
    let updated = 0;
    let failed = 0;

    for (let i = 1; i < rows.length; i++) {
      const date = rows[i][dateIdx]?.trim();
      const detail = rows[i][detailIdx] || "";
      if (!date || !detail) continue;

      const segments = detail.split(/\s\|\|\s/);
      for (const segment of segments) {
        const completed = csvSegmentCompleted(segment);
        const existing = findWorkoutForCsvSegment(date, segment);
        if (existing) {
          if (completed != null) {
            state.logs[existing.id] = { ...getLog(existing.id), completed };
            updated += 1;
          }
          continue;
        }

        const paste = csvSegmentToPaste(date, segment);
        if (!paste) {
          failed += 1;
          continue;
        }

        const report = importWorkoutsFromText(paste);
        if (!report.accepted.length) {
          failed += 1;
          continue;
        }

        for (const workout of report.accepted) {
          adoptCustomWorkouts([workout]);
          if (completed != null) {
            state.logs[workout.id] = { ...getLog(workout.id), completed };
          }
          added += 1;
        }
      }
    }

    saveLogs({ skipCloudPush: true });
    saveCustom({ skipCloudPush: true });
    ensurePastDueComplete();
    ensureSeedPrs();
    renderPrs();
    renderStats();
    renderWorkload();
    renderList();
    renderDetail();
    renderCoach();
    renderCalendar();

    const count = allWorkouts().length;
    syncCloudAfterLocalChange().then(() => renderSyncStatus());
    showBanner(
      `CSV imported: ${added} added, ${updated} updated${failed ? `, ${failed} skipped` : ""}. ${count} sessions available.`
    );
  }

  function buildBackupPayload() {
    const logs = { ...state.logs };
    for (const workout of state.custom) {
      if (logs[workout.id]?.deleted) delete logs[workout.id];
    }
    return {
      version: 1,
      exportedAt: new Date().toISOString(),
      logs,
      custom: state.custom,
      overrides: state.overrides,
      manualPrs: state.manualPrs,
      coachFeedback: state.coachFeedback,
    };
  }

  function loadSyncSettings() {
    try {
      const data = JSON.parse(localStorage.getItem(SYNC_SETTINGS_KEY) || "{}");
      return data && typeof data === "object" ? data : {};
    } catch {
      return {};
    }
  }

  function saveSyncSettings(settings) {
    localStorage.setItem(SYNC_SETTINGS_KEY, JSON.stringify(settings));
    renderSyncStatus();
  }

  function syncRepoParts(settings = loadSyncSettings()) {
    const [owner, repo] = String(settings.repo || SYNC_REPO).split("/");
    return {
      owner,
      repo,
      branch: settings.branch || SYNC_BRANCH,
    };
  }

  function utf8ToBase64(str) {
    const bytes = new TextEncoder().encode(str);
    let binary = "";
    for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
    return btoa(binary);
  }

  function formatSyncTime(iso) {
    if (!iso) return "never";
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return "never";
    return date.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
  }

  function localCustomCount() {
    return state.custom.length;
  }

  /** Session body/title revision only — never use log.updatedAt (scores, complete, etc.). */
  function workoutContentRevisionTime(workout) {
    return new Date(workout?.updatedAt || 0).getTime();
  }

  function pickNewerCustomWorkout(local, remote) {
    if (!local) return remote;
    if (!remote) return local;
    if (cloudPullMuted()) {
      return {
        ...remote,
        ...local,
        custom: true,
        title: local.title ?? remote.title,
        rawText: local.rawText || remote.rawText,
        sections: local.sections?.length ? local.sections : remote.sections,
        titleManual: local.titleManual ?? remote.titleManual,
      };
    }
    const localAt = workoutContentRevisionTime(local);
    const remoteAt = workoutContentRevisionTime(remote);
    let merged;
    if (remoteAt > localAt) merged = { ...local, ...remote, custom: true };
    else if (localAt > remoteAt) merged = { ...remote, ...local, custom: true };
    else merged = { ...remote, ...local, custom: true };

    const localRaw = String(local.rawText || "").trim();
    const remoteRaw = String(remote.rawText || "").trim();
    if (localAt >= remoteAt && localRaw) merged.rawText = local.rawText;
    else if (remoteRaw) merged.rawText = remote.rawText;
    else merged.rawText = local.rawText || remote.rawText;

    if (localAt >= remoteAt && local.sections?.length) merged.sections = local.sections;
    else if (remote.sections?.length) merged.sections = remote.sections;

    if (local.titleManual && String(local.title || "").trim()) {
      merged.title = local.title;
      merged.titleManual = true;
    } else if (localAt >= remoteAt && local.title) {
      merged.title = local.title;
    }
    if (remote.titleManual && remoteAt > localAt) {
      merged.titleManual = true;
    }
    return merged;
  }

  function ensureWorkoutContentRevisionMarkers(opts = {}) {
    let changed = false;
    for (const workout of state.custom) {
      if (workout.updatedAt) continue;
      const logAt = state.logs[workout.id]?.updatedAt;
      if (!logAt) continue;
      workout.updatedAt = logAt;
      changed = true;
    }
    if (changed) saveCustom({ skipCloudPush: opts.skipCloudPush });
    return changed;
  }

  let cloudPullMutedUntil = 0;

  function markLocalWorkoutEditGrace(ms = 120000) {
    cloudPullMutedUntil = Date.now() + ms;
  }

  function cloudPullMuted() {
    return Date.now() < cloudPullMutedUntil;
  }

  function mergeOverrides(local, remote) {
    const merged = { ...(local || {}) };
    for (const [id, remoteEntry] of Object.entries(remote || {})) {
      const localEntry = local?.[id];
      if (!localEntry) {
        merged[id] = remoteEntry;
        continue;
      }
      const localAt = new Date(localEntry.updatedAt || 0).getTime();
      const remoteAt = new Date(remoteEntry.updatedAt || 0).getTime();
      if (remoteAt > localAt) merged[id] = remoteEntry;
      else if (localAt > remoteAt) merged[id] = localEntry;
      else merged[id] = { ...remoteEntry, ...localEntry };
    }
    return merged;
  }

  function mergeLogs(local, remote) {
    const merged = { ...(local || {}) };
    for (const [id, remoteEntry] of Object.entries(remote || {})) {
      const localEntry = local?.[id];
      if (!localEntry) {
        merged[id] = remoteEntry;
        continue;
      }
      const localAt = new Date(localEntry.updatedAt || 0).getTime();
      const remoteAt = new Date(remoteEntry.updatedAt || 0).getTime();

      if (localEntry.deleted || remoteEntry.deleted) {
        // Newer side wins for delete vs re-add. Never force deleted when the newer entry is alive.
        if (remoteAt > localAt) {
          merged[id] = { ...localEntry, ...remoteEntry };
          if (remoteEntry.deleted) merged[id].deleted = true;
          else delete merged[id].deleted;
        } else if (localAt > remoteAt) {
          merged[id] = { ...remoteEntry, ...localEntry };
          if (localEntry.deleted) merged[id].deleted = true;
          else delete merged[id].deleted;
        } else if (localEntry.deleted && remoteEntry.deleted) {
          merged[id] = { ...localEntry, ...remoteEntry, deleted: true };
        } else {
          merged[id] = { ...localEntry, ...remoteEntry };
          delete merged[id].deleted;
        }
        continue;
      }

      // Newer updatedAt wins. Old cloud logs must not clobber a just-marked complete/open.
      if (remoteAt > localAt) {
        merged[id] = { ...localEntry, ...remoteEntry };
      } else if (localAt > remoteAt) {
        merged[id] = { ...remoteEntry, ...localEntry };
      } else {
        merged[id] = { ...localEntry, ...remoteEntry };
        if (localEntry.completedManual && typeof localEntry.completed === "boolean") {
          merged[id].completed = localEntry.completed;
          merged[id].completedManual = true;
        }
      }
    }
    return merged;
  }

  function pruneDeletedCustomWorkouts() {
    state.custom = state.custom.filter((w) => !state.logs[w.id]?.deleted);
  }

  function cloudFingerprint(data) {
    const payload = data || buildBackupPayload();
    return JSON.stringify({
      at: payload.exportedAt || "",
      custom: (payload.custom || []).map((w) => w.id).sort(),
      deleted: Object.entries(payload.logs || {})
        .filter(([, entry]) => entry?.deleted)
        .map(([id]) => id)
        .sort(),
    });
  }

  function rememberRemoteSnapshot(data, settings = loadSyncSettings()) {
    settings.lastRemoteAt = data.exportedAt || "";
    settings.lastFingerprint = cloudFingerprint(data);
    settings.lastRemoteCustomCount = Array.isArray(data.custom) ? data.custom.length : 0;
    saveSyncSettings(settings);
  }

  function noteRemoteCustomCount(data, settings = loadSyncSettings()) {
    settings.lastRemoteCustomCount = Array.isArray(data?.custom) ? data.custom.length : 0;
    saveSyncSettings(settings);
  }

  function localCustomIdsNotInRemote(remote) {
    const remoteIds = new Set((remote?.custom || []).map((w) => w.id));
    return state.custom.filter((w) => !remoteIds.has(w.id));
  }

  function remoteCustomIdsMissingLocally(remote) {
    const localIds = new Set(state.custom.map((w) => w.id));
    return (remote?.custom || []).filter(
      (w) => w?.id && !localIds.has(w.id) && !state.logs[w.id]?.deleted
    );
  }

  async function syncIfLocalAhead() {
    if (!loadSyncSettings().token) return;
    const remote = await fetchRemoteBackupData();
    if (!remote) return;
    const pending = localCustomIdsNotInRemote(remote);
    if (!pending.length) return;
    const result = await pushCloudSync({ silent: true });
    if (result?.ok) {
      showBanner(`Synced ${pending.length} session${pending.length === 1 ? "" : "s"} to cloud.`);
      renderSyncStatus();
    }
  }

  function remoteHasNewSessions(data, settings = loadSyncSettings()) {
    if (!data) return false;
    if (!settings.lastFingerprint) return true;
    if (cloudFingerprint(data) !== settings.lastFingerprint) return true;
    // Fingerprint can be stale if the Sync modal inspected cloud without importing.
    return remoteCustomIdsMissingLocally(data).length > 0;
  }

  function parseSyncPayload(raw) {
    if (!raw || typeof raw !== "object") return null;
    if (raw.version === 1) return raw;
    if (raw.encoding === "base64" && typeof raw.content === "string") {
      try {
        const binary = atob(raw.content.replace(/\n/g, ""));
        const bytes = Uint8Array.from(binary, (ch) => ch.charCodeAt(0));
        const parsed = JSON.parse(new TextDecoder().decode(bytes));
        return parsed?.version === 1 ? parsed : null;
      } catch {
        return null;
      }
    }
    return null;
  }

  async function fetchLatestSyncCommitSha(owner, repo, branch, headers = {}) {
    try {
      const res = await fetch(
        `https://api.github.com/repos/${owner}/${repo}/commits?path=${encodeURIComponent(SYNC_FILE_PATH)}&sha=${encodeURIComponent(branch)}&per_page=1`,
        { cache: "no-store", headers: { Accept: "application/json", ...headers } }
      );
      if (!res.ok) return null;
      const commits = await res.json();
      return commits?.[0]?.sha || null;
    } catch {
      return null;
    }
  }

  async function fetchFromRawMirrors(owner, repo, branch, commitSha = null) {
    const candidates = [];
    // Pin to commit SHA when known — branch URLs (/main/) are often CDN-stale.
    if (commitSha) {
      candidates.push(
        `https://raw.githubusercontent.com/${owner}/${repo}/${commitSha}/${SYNC_FILE_PATH}`
      );
      candidates.push(
        `https://cdn.jsdelivr.net/gh/${owner}/${repo}@${commitSha}/${SYNC_FILE_PATH}`
      );
    }
    candidates.push(
      `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${SYNC_FILE_PATH}?t=${Date.now()}`,
      `https://cdn.jsdelivr.net/gh/${owner}/${repo}@${branch}/${SYNC_FILE_PATH}?t=${Date.now()}`
    );
    for (const url of candidates) {
      try {
        const res = await fetch(url, { cache: "no-store" });
        if (!res.ok) continue;
        const parsed = parseSyncPayload(await res.json());
        if (parsed) return parsed;
      } catch {
        /* try next */
      }
    }
    return null;
  }

  async function fetchFromGitHubApi(owner, repo, branch, headers) {
    const apiRes = await fetch(
      `https://api.github.com/repos/${owner}/${repo}/contents/${SYNC_FILE_PATH}?ref=${encodeURIComponent(branch)}`,
      { cache: "no-store", headers }
    );
    if (!apiRes.ok) return null;
    const text = await apiRes.text();
    const meta = JSON.parse(text);
    const parsed = parseSyncPayload(meta);
    if (parsed) return parsed;
    if (meta?.download_url) {
      const dl = await fetch(
        `${meta.download_url}${meta.download_url.includes("?") ? "&" : "?"}t=${Date.now()}`,
        { cache: "no-store" }
      );
      if (dl.ok) {
        const fromDl = parseSyncPayload(await dl.json());
        if (fromDl) return fromDl;
      }
    }
    return null;
  }

  async function fetchRemoteBackupData() {
    const settings = loadSyncSettings();
    const { owner, repo, branch } = syncRepoParts(settings);
    // Keep headers CORS-simple. Custom Accept / X-GitHub-Api-Version can fail
    // preflight in mobile browsers and silently fall back to a stale CDN copy.
    const headers = { Accept: "application/json" };
    if (settings.token) headers.Authorization = `Bearer ${settings.token}`;

    // With a token: API first (freshest). Without: resolve latest commit, then
    // fetch raw by SHA so phones don't get a stale /main/ CDN copy.
    if (settings.token) {
      try {
        const fromApi = await fetchFromGitHubApi(owner, repo, branch, headers);
        if (fromApi) return fromApi;
      } catch {
        /* fall through */
      }
      const sha = await fetchLatestSyncCommitSha(owner, repo, branch, headers);
      return fetchFromRawMirrors(owner, repo, branch, sha);
    }

    const sha = await fetchLatestSyncCommitSha(owner, repo, branch, headers);
    const fromRaw = await fetchFromRawMirrors(owner, repo, branch, sha);
    if (fromRaw) return fromRaw;
    try {
      return await fetchFromGitHubApi(owner, repo, branch, headers);
    } catch {
      return null;
    }
  }

  function newestWorkout() {
    return allWorkouts().slice().sort((a, b) => b.date.localeCompare(a.date))[0] || null;
  }

  function revealLatestSessions() {
    setPanelOpen("sessions", true);
    if (els.list) els.list.scrollTop = 0;
    const newest = newestWorkout();
    if (newest) {
      state.selectedId = newest.id;
      state.mode = "detail";
      renderDetail();
      syncDetailPanel();
    }
    renderList();
    document.getElementById("sessions-panel")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function renderSyncStatus() {
    if (!els.syncStatus) return;
    const settings = loadSyncSettings();
    const count = allWorkouts().length;
    const custom = localCustomCount();
    const parts = [`${count} session${count === 1 ? "" : "s"} on this device`];
    const cloudCustom = settings.lastRemoteCustomCount;
    if (custom || cloudCustom != null) {
      if (cloudCustom != null && custom !== cloudCustom) {
        parts.push(`${custom} added · ${cloudCustom} in cloud`);
      } else if (custom) {
        parts.push(`${custom} added by you`);
      }
    }
    if (settings.lastPullAt) parts.push(`pulled ${formatSyncTime(settings.lastPullAt)}`);
    if (settings.token) {
      parts.push(settings.lastPushAt ? `uploaded ${formatSyncTime(settings.lastPushAt)}` : "not uploaded yet");
    } else {
      parts.push("add GitHub token to upload");
    }
    els.syncStatus.textContent = `Cloud sync: ${parts.join(" · ")}`;
  }

  let cloudPushTimer = null;
  let syncChain = Promise.resolve();

  function withSyncLock(fn) {
    const run = syncChain.then(fn, fn);
    syncChain = run.then(
      () => undefined,
      () => undefined
    );
    return run;
  }

  function scheduleCloudPush({ immediate = false } = {}) {
    if (!loadSyncSettings().token) return;
    clearTimeout(cloudPushTimer);
    cloudPushTimer = setTimeout(() => {
      pushCloudSync({ silent: true });
    }, immediate ? 0 : 500);
  }

  async function syncCloudAfterLocalChange() {
    if (!loadSyncSettings().token) return { ok: false, reason: "no-token" };
    return pushCloudSync({ silent: true });
  }

  function isAddWorkoutOpen() {
    return Boolean(els.addWorkoutModal && !els.addWorkoutModal.hidden);
  }

  async function pullCloudSync({ silent = true, force = false } = {}) {
    return withSyncLock(async () => {
      try {
        const settings = loadSyncSettings();
        let data = await fetchRemoteBackupData();
        if (!data) {
          if (!silent) showBanner("Could not download cloud backup.", true);
          return { ok: false, reason: "missing" };
        }

        // Force pull: refetch once and keep the newer/larger snapshot (CDN race).
        if (force) {
          await new Promise((r) => setTimeout(r, 800));
          const again = await fetchRemoteBackupData();
          if (again) {
            const againAt = new Date(again.exportedAt || 0).getTime();
            const dataAt = new Date(data.exportedAt || 0).getTime();
            const againN = again.custom?.length || 0;
            const dataN = data.custom?.length || 0;
            if (againAt > dataAt || againN > dataN) data = again;
          }
        }

        const remoteCustom = Array.isArray(data.custom) ? data.custom.length : 0;
        const missingBefore = remoteCustomIdsMissingLocally(data).length;
        const behind = localCustomCount() < remoteCustom;
        const shouldImport =
          force ||
          remoteHasNewSessions(data, settings) ||
          missingBefore > 0 ||
          behind;

        if (!force && cloudPullMuted()) {
          return { ok: true, changed: false, added: 0, skipped: "grace" };
        }

        if (!shouldImport) {
          settings.lastPullAt = new Date().toISOString();
          noteRemoteCustomCount(data, settings);
          if (!silent) {
            const latest = newestWorkout();
            showBanner(
              `Cloud sync is up to date · ${remoteCustom} in cloud` +
                (latest ? ` · latest ${latest.date}` : "")
            );
          }
          return { ok: true, changed: false, added: 0 };
        }

        // Force pull: revive cloud sessions that only this device had tombstoned.
        if (force) {
          for (const workout of data.custom || []) {
            if (!workout?.id) continue;
            if (state.logs[workout.id]?.deleted && !data.logs?.[workout.id]?.deleted) {
              clearDeletedTombstone(workout.id);
            }
          }
        }

        const before = allWorkouts().length;
        const beforeCustom = state.custom.length;
        importBackup(data, { silent: true, skipCloudPush: true });
        const after = allWorkouts().length;
        const afterCustom = state.custom.length;
        const added = Math.max(0, after - before, afterCustom - beforeCustom);
        const removed = Math.max(0, before - after);
        const stillMissing = remoteCustomIdsMissingLocally(data).length;
        settings.lastPullAt = new Date().toISOString();
        rememberRemoteSnapshot(data, settings);

        if (added > 0 || force) revealLatestSessions();

        const latest = newestWorkout();
        const latestBit = latest ? ` · latest ${latest.date}` : "";

        if (!silent) {
          if (added > 0) {
            showBanner(
              `Synced ${added} session${added === 1 ? "" : "s"} · ${afterCustom} added on this device · ${remoteCustom} in cloud${latestBit}`
            );
          } else if (stillMissing > 0 || afterCustom < remoteCustom) {
            showBanner(
              `Still behind cloud (${afterCustom} here · ${remoteCustom} in cloud). Tap Pull now again.`,
              true
            );
          } else if (removed > 0) {
            showBanner(`Removed ${removed} session${removed === 1 ? "" : "s"} from cloud sync.`);
          } else {
            showBanner(`Cloud sync is up to date · ${remoteCustom} in cloud${latestBit}`);
          }
        } else if (added > 0) {
          showBanner(`Synced ${added} session${added === 1 ? "" : "s"} from cloud${latestBit}`);
        } else if (removed > 0) {
          showBanner(`Removed ${removed} session${removed === 1 ? "" : "s"} from cloud sync.`);
        }
        return { ok: true, changed: added > 0 || removed > 0, added, removed };
      } catch {
        if (!silent) showBanner("Could not download cloud backup.", true);
        return { ok: false, reason: "error" };
      }
    });
  }

  async function pushCloudSync({ silent = false } = {}) {
    const settings = loadSyncSettings();
    if (!settings.token) {
      if (!silent) showBanner("Add a GitHub token in Sync devices to upload changes.", true);
      return { ok: false, reason: "no-token" };
    }

    return withSyncLock(async () => {
    try {
      const { owner, repo, branch } = syncRepoParts(settings);
      const headers = {
        Authorization: `Bearer ${settings.token}`,
        Accept: "application/json",
      };

      let sha;
      const metaRes = await fetch(
        `https://api.github.com/repos/${owner}/${repo}/contents/${SYNC_FILE_PATH}?ref=${encodeURIComponent(branch)}`,
        { headers }
      );
      if (metaRes.ok) {
        const meta = await metaRes.json();
        sha = meta.sha;
      } else if (metaRes.status !== 404) {
        throw new Error("github-read");
      }

      const remote = await fetchRemoteBackupData();
      // never overwrite an existing cloud file if we couldn't read it (avoids wiping other devices)
      if (sha && !remote) {
        if (!silent) {
          showBanner("Could not read cloud backup before upload — skipped to avoid data loss.", true);
        }
        return { ok: false, reason: "merge-failed" };
      }
      if (remote) importBackup(remote, { silent: true, skipCloudPush: true });

      const payload = buildBackupPayload();
      const body = JSON.stringify(payload, null, 2);

      const putRes = await fetch(
        `https://api.github.com/repos/${owner}/${repo}/contents/${SYNC_FILE_PATH}`,
        {
          method: "PUT",
          headers: { ...headers, "Content-Type": "application/json" },
          body: JSON.stringify({
            message: "Update Forge Log sync backup",
            content: utf8ToBase64(body),
            branch,
            ...(sha ? { sha } : {}),
          }),
        }
      );
      if (!putRes.ok) {
        let detail = "";
        try {
          const err = await putRes.json();
          detail = err?.message ? `: ${err.message}` : "";
        } catch {
          /* ignore */
        }
        throw new Error(`github-write${detail}`);
      }

      settings.lastPushAt = new Date().toISOString();
      rememberRemoteSnapshot(payload, settings);
      if (!silent) showBanner("Cloud backup uploaded.");
      return { ok: true };
    } catch (err) {
      const detail = String(err?.message || "").replace(/^github-write:?/, "").trim();
      if (!silent) {
        showBanner(
          detail
            ? `Upload failed${detail.startsWith(":") ? "" : ": "}${detail}`
            : "Could not upload cloud backup. Check the GitHub token has Contents read/write for this repo.",
          true
        );
      }
      return { ok: false, reason: "error" };
    }
    });
  }

  async function initCloudSync() {
    const first = await pullCloudSync({ silent: true, force: true });
    await syncIfLocalAhead();
    renderSyncStatus();
    if (first?.added > 0) {
      showBanner(`Synced ${first.added} session${first.added === 1 ? "" : "s"} from cloud.`);
    }
    const syncIfVisible = async () => {
      if (document.visibilityState !== "visible") return;
      // Avoid mid-compose races that made the add form / list look wiped.
      if (isAddWorkoutOpen()) return;
      await pullCloudSync({ silent: true });
      await syncIfLocalAhead();
    };
    document.addEventListener("visibilitychange", syncIfVisible);
    window.addEventListener("focus", syncIfVisible);
    window.addEventListener("pageshow", syncIfVisible);
    // Tokenless devices: pull less often to avoid GitHub API rate limits.
    const intervalMs = loadSyncSettings().token ? 30 * 1000 : 60 * 1000;
    window.setInterval(syncIfVisible, intervalMs);
  }

  function openSyncDevicesModal() {
    if (!els.syncDevicesModal || !els.syncDevicesHost) return;
    const settings = loadSyncSettings();
    const localCustom = localCustomCount();
    els.syncDevicesHost.innerHTML = `
      <form class="add-form sync-form" id="sync-form">
        <div>
          <h1 id="sync-devices-title">Sync devices</h1>
          <p class="hint">Add a GitHub token on each device where you add or delete workouts. Deletes and new sessions upload automatically; other devices pull every 30 seconds.</p>
        </div>
        <p class="sync-meta" id="sync-counts">This device: ${allWorkouts().length} sessions (${localCustom} added by you) · Cloud: loading…</p>
        <label class="field full">
          <span>GitHub token</span>
          <input
            type="password"
            id="sync-token"
            autocomplete="off"
            placeholder="ghp_… or github_pat_…"
            value="${escapeHtml(settings.token || "")}"
          />
        </label>
        <p class="hint sync-help">Create a fine-grained token with <strong>Contents: Read and write</strong> for this repo, or a classic token with <strong>repo</strong> scope. Stored only on this device.</p>
        <p class="sync-meta" id="sync-meta"></p>
        <p class="sync-warning" id="sync-warning" hidden></p>
        <div class="actions">
          <button class="btn btn-primary" type="button" id="sync-push-btn">Upload now</button>
          <button class="btn btn-ghost" type="button" id="sync-pull-btn">Pull now</button>
          <button class="btn btn-ghost" type="submit">Save token</button>
        </div>
      </form>
    `;

    const metaEl = document.getElementById("sync-meta");
    if (metaEl) {
      metaEl.textContent = `Last pull: ${formatSyncTime(settings.lastPullAt)} · Last upload: ${formatSyncTime(settings.lastPushAt)}`;
    }

    const countsEl = document.getElementById("sync-counts");
    const warningEl = document.getElementById("sync-warning");
    fetchRemoteBackupData().then((remote) => {
      const remoteCustom = Array.isArray(remote?.custom) ? remote.custom.length : 0;
      // Count only — do not stamp fingerprint here or auto-pull will skip importing.
      if (remote) noteRemoteCustomCount(remote);
      const remoteEmpty =
        !remote ||
        remote.exportedAt === "1970-01-01T00:00:00.000Z" ||
        (remoteCustom === 0 && localCustomCount() === 0);
      if (countsEl) {
        countsEl.textContent = `This device: ${allWorkouts().length} sessions (${localCustomCount()} added by you) · Cloud: ${remoteCustom} added session${remoteCustom === 1 ? "" : "s"}`;
      }
      if (warningEl && localCustomCount() < remoteCustom) {
        warningEl.hidden = false;
        warningEl.textContent = `This device is behind the cloud (${localCustomCount()} here · ${remoteCustom} in cloud). Tap Pull now.`;
      } else if (warningEl && localCustomCount() > remoteCustom) {
        warningEl.hidden = false;
        warningEl.textContent =
          localCustomCount() > remoteCustom && !settings.lastPushAt
            ? "You have sessions on this device that are not in the cloud yet. Tap Upload now on this device first."
            : "This device has more added sessions than the cloud. Tap Upload now to share them.";
      } else if (warningEl && remoteEmpty && localCustomCount() > 0) {
        warningEl.hidden = false;
        warningEl.textContent = "Cloud backup is still empty. Upload from this device before pulling on others.";
      }
    });

    document.getElementById("sync-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const token = document.getElementById("sync-token")?.value.trim() || "";
      const next = { ...loadSyncSettings(), token };
      saveSyncSettings(next);
      showBanner(token ? "GitHub token saved on this device." : "GitHub token removed.");
      if (token) {
        await pullCloudSync({ silent: false, force: true });
        await syncIfLocalAhead();
      }
      openSyncDevicesModal();
    });

    document.getElementById("sync-pull-btn")?.addEventListener("click", async () => {
      const btn = document.getElementById("sync-pull-btn");
      if (btn) {
        btn.disabled = true;
        btn.textContent = "Pulling…";
      }
      const result = await pullCloudSync({ silent: false, force: true });
      if (btn) {
        btn.disabled = false;
        btn.textContent = "Pull now";
      }
      if (result?.ok === false && result.reason === "missing") {
        showBanner("Pull failed — could not reach cloud backup.", true);
      }
      openSyncDevicesModal();
    });

    document.getElementById("sync-push-btn")?.addEventListener("click", async () => {
      const token = document.getElementById("sync-token")?.value.trim() || "";
      if (token) saveSyncSettings({ ...loadSyncSettings(), token });
      await pushCloudSync({ silent: false });
      openSyncDevicesModal();
    });

    els.syncDevicesModal.hidden = false;
    document.body.classList.add("add-workout-open");
  }

  function closeSyncDevicesModal() {
    if (!els.syncDevicesModal) return;
    els.syncDevicesModal.hidden = true;
    document.body.classList.remove("add-workout-open");
    if (els.syncDevicesHost) els.syncDevicesHost.innerHTML = "";
  }

  function exportBackup() {
    const payload = buildBackupPayload();
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `forge-log-backup-${todayIso()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showBanner("Backup exported.");
  }

  function mergeCustomWorkouts(items) {
    const byId = new Map(state.custom.map((w) => [w.id, w]));
    for (const workout of items || []) {
      if (!workout?.id) continue;
      if (state.logs[workout.id]?.deleted) continue;
      const prev = byId.get(workout.id);
      byId.set(workout.id, pickNewerCustomWorkout(prev, workout));
    }
    for (const id of Object.keys(state.logs)) {
      if (state.logs[id]?.deleted) byId.delete(id);
    }
    state.custom = [...byId.values()];
    pruneDeletedCustomWorkouts();
    repairCustomActivities({ skipCloudPush: true });
  }

  function mergeManualPrs(items) {
    const byId = new Map(state.manualPrs.map((pr) => [pr.id, pr]));
    for (const pr of items || []) {
      if (pr?.id) byId.set(pr.id, pr);
    }
    state.manualPrs = [...byId.values()];
  }

  function importBackup(data, { silent = false, skipCloudPush = false } = {}) {
    if (!data || typeof data !== "object" || data.version !== 1) {
      throw new Error("Invalid backup file.");
    }
    const saveOpts = { skipCloudPush };
    if (data.logs && typeof data.logs === "object") {
      state.logs = mergeLogs(state.logs, data.logs);
    }
    if (Array.isArray(data.custom)) mergeCustomWorkouts(data.custom);
    else pruneDeletedCustomWorkouts();
    if (data.overrides && typeof data.overrides === "object") {
      state.overrides = mergeOverrides(state.overrides, data.overrides);
    }
    if (Array.isArray(data.manualPrs)) mergeManualPrs(data.manualPrs);
    if (data.coachFeedback && typeof data.coachFeedback === "object") {
      state.coachFeedback = {
        kinds: { ...state.coachFeedback.kinds, ...data.coachFeedback.kinds },
        suggestionTypes: {
          ...state.coachFeedback.suggestionTypes,
          ...data.coachFeedback.suggestionTypes,
        },
      };
    }
    saveLogs(saveOpts);
    saveCustom(saveOpts);
    saveOverrides(saveOpts);
    saveManualPrs(saveOpts);
    saveCoachFeedback(saveOpts);
    ensurePastDueComplete();
    ensureSeedPrs();
    renderPrs();
    renderStats();
    renderWorkload();
    renderList();
    renderDetail();
    renderCoach();
    renderCalendar();
    const count = allWorkouts().length;
    renderSyncStatus();
    if (!silent) {
      showBanner(`Backup imported. ${count} session${count === 1 ? "" : "s"} available.`);
    }
  }

  function exportCsv() {
    const workouts = filteredWorkouts().slice().sort((a, b) => a.date.localeCompare(b.date));
    if (!workouts.length) {
      showBanner("Nothing to export for the current filter.", true);
      return;
    }

    const csv = buildCsvRows(workouts);
    const dayCount = new Set(workouts.map((w) => w.date)).size;
    const blob = new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const stamp = todayIso();
    const filterPart = state.filter === "ALL" ? "all" : state.filter.toLowerCase();
    const a = document.createElement("a");
    a.href = url;
    a.download = `forge-log-${filterPart}-${stamp}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showBanner(`Exported ${dayCount} day${dayCount === 1 ? "" : "s"} to CSV.`);
  }

  function formatAccessTime(iso) {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return "";
    return date.toLocaleString(undefined, {
      dateStyle: "medium",
      timeStyle: "short",
    });
  }

  function initLastAccess() {
    if (!els.lastAccess) return;
    const previous = localStorage.getItem(LAST_ACCESS_KEY);
    els.lastAccess.textContent = previous
      ? `Last access: ${formatAccessTime(previous)}`
      : "First visit — welcome!";
    localStorage.setItem(LAST_ACCESS_KEY, new Date().toISOString());
  }

  function readBuildVersionMeta() {
    const code = document.querySelector('meta[name="forge-code-version"]')?.getAttribute("content");
    const scriptV = document
      .querySelector('script[src*="app.js"]')
      ?.getAttribute("src")
      ?.match(/[?&]v=([^"&]+)/)?.[1];
    return {
      code: code && code !== "local" ? code.trim() : "",
      scriptV: scriptV && /^[0-9a-f]{7,40}$/i.test(scriptV) ? scriptV.trim() : "",
    };
  }

  function renderCodeUpdateFooter(commit, updatedAtIso) {
    if (!els.lastCodeUpdate || !commit) return;
    const when = updatedAtIso ? formatAccessTime(updatedAtIso) : "";
    const [owner, repo] = SYNC_REPO.split("/");
    const href = `https://github.com/${owner}/${repo}/commit/${encodeURIComponent(commit)}`;
    const whenBit = when ? `${escapeHtml(when)} · ` : "";
    els.lastCodeUpdate.innerHTML = `Last code update: ${whenBit}<a class="footer-commit" href="${escapeAttr(href)}" target="_blank" rel="noopener noreferrer">${escapeHtml(commit)}</a>`;
  }

  async function initCodeUpdate() {
    if (!els.lastCodeUpdate) return;
    const baked = readBuildVersionMeta();
    let commit = "";
    let updatedAt = "";
    try {
      const res = await fetch(`data/version.json?_=${Date.now()}`, { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        commit = String(data.commit || "").trim();
        updatedAt = data.updatedAt || "";
      }
    } catch {
      /* fallback to baked meta below */
    }
    if (baked.code) commit = baked.code;
    else if (!commit && baked.scriptV) commit = baked.scriptV;
    if (!commit) return;
    renderCodeUpdateFooter(commit, updatedAt);
  }

  function startAddWorkout() {
    renderAddForm();
  }

  els.addFooterBtn?.addEventListener("click", startAddWorkout);
  els.addWorkoutClose?.addEventListener("click", finishAddWorkout);
  els.addWorkoutBackdrop?.addEventListener("click", finishAddWorkout);
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    if (!els.addWorkoutModal?.hidden) finishAddWorkout();
    else if (!els.syncDevicesModal?.hidden) closeSyncDevicesModal();
  });

  if (els.exportBtn) {
    els.exportBtn.addEventListener("click", exportCsv);
  }

  if (els.exportBackupBtn) {
    els.exportBackupBtn.addEventListener("click", exportBackup);
  }

  if (els.importBackupBtn && els.importBackupInput) {
    els.importBackupBtn.addEventListener("click", () => els.importBackupInput.click());
    els.importBackupInput.addEventListener("change", async () => {
      const file = els.importBackupInput.files?.[0];
      els.importBackupInput.value = "";
      if (!file) return;
      try {
        const text = await file.text();
        const data = JSON.parse(text);
        importBackup(data);
      } catch {
        showBanner("Could not import backup. Check the file and try again.", true);
      }
    });
  }

  if (els.importCsvBtn && els.importCsvInput) {
    els.importCsvBtn.addEventListener("click", () => els.importCsvInput.click());
    els.importCsvInput.addEventListener("change", async () => {
      const file = els.importCsvInput.files?.[0];
      els.importCsvInput.value = "";
      if (!file) return;
      try {
        const text = await file.text();
        importCsv(text);
      } catch {
        showBanner("Could not import CSV. Check the file and try again.", true);
      }
    });
  }

  els.syncDevicesBtn?.addEventListener("click", openSyncDevicesModal);
  els.syncDevicesClose?.addEventListener("click", closeSyncDevicesModal);
  els.syncDevicesBackdrop?.addEventListener("click", closeSyncDevicesModal);

  if (els.prsRefresh) {
    els.prsRefresh.addEventListener("click", () => {
      repairCustomActivities({ skipCloudPush: true });
      const news = evaluatePrsAfterLog();
      if (state.mode === "exercise" && state.selectedExerciseId) {
        renderProgression(state.selectedExerciseId);
      }
      const count = (state.lastPrBoard || []).length;
      if (news?.length) {
        showNewPrToasts(news);
      } else {
        showBanner(`PRs refreshed · ${count} on the board.`);
      }
    });
  }

  if (els.prsAdd) {
    els.prsAdd.addEventListener("click", () => openPrForm());
  }

  function syncDetailPanel() {
    if (!els.detailPanel) return;

    const workout = state.selectedId
      ? allWorkouts().find((w) => w.id === state.selectedId)
      : null;
    let title = "Session details";
    let meta = "";
    if (state.mode === "add") title = "Add workout";
    else if (state.mode === "pr-form") title = "Add PR";
    else if (state.mode === "exercise") title = "Progression";
    else if (workout) {
      title = sessionTitleForUi(workout);
      meta = `${formatDate(workout.date)} · ${workout.type}`;
    }

    if (els.detailPanelTitle) els.detailPanelTitle.textContent = title;
    if (els.detailPanelMeta) els.detailPanelMeta.textContent = meta;
    if (els.detailPanelClose) els.detailPanelClose.hidden = !state.detailExpanded;
    els.detailPanel.setAttribute("aria-expanded", state.detailExpanded ? "true" : "false");
    syncPanel("detail");
  }

  function expandDetail() {
    state.detailExpanded = true;
    state.panelsOpen.detail = true;
    syncDetailPanel();
  }

  document.querySelectorAll("[data-panel-toggle]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.dataset.panelToggle;
      if (!id) return;
      if (id === "detail" && !state.detailExpanded) return;
      togglePanel(id);
    });
  });

  if (els.detailPanelClose) {
    els.detailPanelClose.addEventListener("click", (e) => {
      e.stopPropagation();
      state.detailExpanded = false;
      syncDetailPanel();
    });
  }

  let listClickTimer = null;
  let listClickId = null;

  els.list.addEventListener("click", (e) => {
    if (e.target.closest("[data-open-menu]")) return;
    const btn = e.target.closest("[data-id]");
    if (!btn) return;
    const id = btn.dataset.id;

    // Detect double-click without rebuilding the list on the first click
    // (a full re-render was killing the native dblclick event).
    if (listClickTimer && listClickId === id) {
      clearTimeout(listClickTimer);
      listClickTimer = null;
      listClickId = null;
      selectWorkout(id, { open: true });
      return;
    }

    highlightSession(id);
    listClickId = id;
    listClickTimer = setTimeout(() => {
      listClickTimer = null;
      listClickId = null;
    }, 320);
  });

  if (els.chartFormulaToggle) {
    els.chartFormulaToggle.addEventListener("click", () => {
      state.formulaVisible = true;
      syncFormulaVisibility();
    });
  }

  if (els.chartFormula) {
    els.chartFormula.addEventListener("dblclick", () => {
      state.formulaVisible = false;
      syncFormulaVisibility();
    });
  }

  if (els.calendarPrev) {
    els.calendarPrev.addEventListener("click", () => {
      if (!window.ForgeCalendar) return;
      state.calendarMonth = window.ForgeCalendar.shiftMonth(state.calendarMonth, -1);
      saveCalendarMonth();
      renderCalendar();
    });
  }

  if (els.calendarNext) {
    els.calendarNext.addEventListener("click", () => {
      if (!window.ForgeCalendar) return;
      state.calendarMonth = window.ForgeCalendar.shiftMonth(state.calendarMonth, 1);
      saveCalendarMonth();
      renderCalendar();
    });
  }

  els.filters.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-filter]");
    if (!btn) return;
    setTypeFilter(btn.dataset.filter);
  });

  if (els.intervalPresets) {
    els.intervalPresets.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-interval]");
      if (!btn) return;
      state.interval = btn.dataset.interval;
      if (state.interval === "custom") {
        const range = getIntervalRange();
        state.customFrom = state.customFrom || range.from;
        state.customTo = state.customTo || range.to;
        if (els.intervalFrom) els.intervalFrom.value = state.customFrom;
        if (els.intervalTo) els.intervalTo.value = state.customTo;
      }
      renderWorkload();
    });
  }

  if (els.intervalApply) {
    els.intervalApply.addEventListener("click", () => {
      state.interval = "custom";
      state.customFrom = els.intervalFrom?.value || addDaysIso(todayIso(), -29);
      state.customTo = els.intervalTo?.value || todayIso();
      if (state.customFrom > state.customTo) {
        const swap = state.customFrom;
        state.customFrom = state.customTo;
        state.customTo = swap;
        if (els.intervalFrom) els.intervalFrom.value = state.customFrom;
        if (els.intervalTo) els.intervalTo.value = state.customTo;
      }
      renderWorkload();
    });
  }

  els.search.addEventListener("input", () => {
    state.query = els.search.value;
    renderList();
  });

  document.addEventListener("click", (e) => {
    if (!els.openBalloon || els.openBalloon.hidden) return;
    if (e.target.closest("#open-balloon") || e.target.closest("[data-open-menu], #detail-open-menu")) {
      return;
    }
    hideOpenBalloon();
  });

  const newest = allWorkouts().sort((a, b) => b.date.localeCompare(a.date))[0];
  if (newest) state.selectedId = newest.id;

  ensurePastDueComplete();
  ensureSeedPrs();
  ensureWorkoutContentRevisionMarkers({ skipCloudPush: true });
  repairCustomActivities({ skipCloudPush: true });
  initLastAccess();
  initCodeUpdate();
  state.panelsOpen = { ...DEFAULT_PANELS_OPEN };
  if (window.matchMedia("(max-width: 700px)").matches) {
    state.panelsOpen.sessions = true;
  }
  syncFormulaVisibility();
  syncAllPanels();
  syncDetailPanel();
  await initCloudSync();
  repairCustomActivities();
  renderPrs();
  renderStats();
  renderWorkload();
  renderList();
  renderDetail();
})();
