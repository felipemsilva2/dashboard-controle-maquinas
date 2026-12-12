(() => {
  "use strict";

  const STORAGE_KEY = "tredf_maquinas_dashboard_v1";
  const FLOOR_ORDER = [
    "2 Subsolo",
    "1 Subsolo",
    "Térreo",
    "1 andar",
    "1 andar anexo",
    "2 andar",
    "2 andar anexo",
    "3 andar",
    "3 andar anexo",
    "4 andar",
    "4 andar anexo",
    "CAE Portaria",
    "Sobradinho",
    "Sem andar definido"
  ];

  const CHECK_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>`;
  const CLOCK_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15 14"/></svg>`;
  const PROGRESS_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>`;
  const USER_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>`;

  const state = {
    data: null,
    activeTab: "sessoes",
    selectedFloor: "all",
    statusFilter: "all",
    search: "",
    drafts: {},
    modalTarget: null,
    modalDraft: null,
    addModalOpen: false,
    addStatus: "pending",
    addSectionMode: "existing",
    expandedSections: {},
    filteredSessoesCount: 0,
    filteredInventarioCount: 0,
    isEditingText: false,
    syncTimer: null
  };

  const els = {
    syncDot: document.getElementById("syncDot"),
    btnExportCsv: document.getElementById("btnExportCsv"),
    heroSubtitle: document.getElementById("heroSubtitle"),
    kpiTotalLabel: document.getElementById("kpiTotalLabel"),
    kpiTotalValue: document.getElementById("kpiTotalValue"),
    kpiTotalSub: document.getElementById("kpiTotalSub"),
    kpiTotalDetail: document.getElementById("kpiTotalDetail"),
    summaryPct: document.getElementById("summaryPct"),
    kpiPendingCount: document.getElementById("kpiPendingCount"),
    kpiProgressCount: document.getElementById("kpiProgressCount"),
    kpiDoneCount: document.getElementById("kpiDoneCount"),
    kpiScheduledCount: document.getElementById("kpiScheduledCount"),
    summaryBar: document.getElementById("summaryBar"),
    kpiChartTitle: document.getElementById("kpiChartTitle"),
    kpiChartLegend: document.getElementById("kpiChartLegend"),
    pageTitle: document.getElementById("pageTitle"),
    summaryBarProgress: document.getElementById("summaryBarProgress"),
    donutCenter: document.getElementById("donutCenter"),
    listSectionTitle: document.getElementById("listSectionTitle"),
    listCountBadge: document.getElementById("listCountBadge"),
    ruleBanner: document.getElementById("ruleBanner"),
    searchInput: document.getElementById("searchInput"),
    floorSelect: document.getElementById("floorSelect"),
    btnAddMachine: document.getElementById("btnAddMachine"),
    btnAddLabel: document.getElementById("btnAddLabel"),
    tabSessoes: document.getElementById("tabSessoes"),
    tabInventario: document.getElementById("tabInventario"),
    sessoesList: document.getElementById("sessoesList"),
    sessoesEmpty: document.getElementById("sessoesEmpty"),
    inventarioList: document.getElementById("inventarioList"),
    inventarioEmpty: document.getElementById("inventarioEmpty"),
    detailModal: document.getElementById("detailModal"),
    modalFloor: document.getElementById("modalFloor"),
    modalTitle: document.getElementById("modalTitle"),
    modalSubtitle: document.getElementById("modalSubtitle"),
    modalStatusGroup: document.getElementById("modalStatusGroup"),
    modalAnalista: document.getElementById("modalAnalista"),
    modalAgendamento: document.getElementById("modalAgendamento"),
    modalClearSchedule: document.getElementById("modalClearSchedule"),
    modalObs: document.getElementById("modalObs"),
    modalMeta: document.getElementById("modalMeta"),
    modalClose: document.getElementById("modalClose"),
    modalCancelBtn: document.getElementById("modalCancelBtn"),
    modalSaveBtn: document.getElementById("modalSaveBtn"),
    addModal: document.getElementById("addModal"),
    addMachineForm: document.getElementById("addMachineForm"),
    addModalEyebrow: document.getElementById("addModalEyebrow"),
    addModalTitle: document.getElementById("addModalTitle"),
    addModalClose: document.getElementById("addModalClose"),
    addCancelBtn: document.getElementById("addCancelBtn"),
    addSessoesFields: document.getElementById("addSessoesFields"),
    addInventarioFields: document.getElementById("addInventarioFields"),
    addSectionModeGroup: document.getElementById("addSectionModeGroup"),
    addExistingSectionWrap: document.getElementById("addExistingSectionWrap"),
    addExistingSectionSelect: document.getElementById("addExistingSectionSelect"),
    addNewSectionFields: document.getElementById("addNewSectionFields"),
    addNewSectionName: document.getElementById("addNewSectionName"),
    addNewSectionFloor: document.getElementById("addNewSectionFloor"),
    addDell7010: document.getElementById("addDell7010"),
    addDell7040: document.getElementById("addDell7040"),
    addDell7050: document.getElementById("addDell7050"),
    addHp: document.getElementById("addHp"),
    addCompName: document.getElementById("addCompName"),
    addTipo: document.getElementById("addTipo"),
    addStatusGroup: document.getElementById("addStatusGroup"),
    addObs: document.getElementById("addObs"),
    andaresDatalist: document.getElementById("andaresDatalist"),
    toast: document.getElementById("toast")
  };

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function normalizeFloor(raw) {
    const val = String(raw || "").trim();
    if (!val) return "Sem andar definido";
    const lower = val.toLowerCase();
    if (lower === "terreo" || lower === "térreo") return "Térreo";
    if (lower === "1 subsolo") return "1 Subsolo";
    if (lower === "2 subsolo") return "2 Subsolo";
    return val;
  }

  function sortFloors(floors) {
    return [...floors].sort((a, b) => {
      const ia = FLOOR_ORDER.indexOf(a);
      const ib = FLOOR_ORDER.indexOf(b);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return a.localeCompare(b, "pt-BR");
    });
  }

  function nowFormatted() {
    const d = new Date();
    const p = (n) => String(n).padStart(2, "0");
    return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}`;
  }

  function showToast(msg) {
    els.toast.textContent = msg;
    els.toast.classList.add("show");
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => els.toast.classList.remove("show"), 2200);
  }

  function setOnline(online, label) {
    els.syncDot.classList.toggle("online", online);
    els.syncDot.textContent = label || (online ? "Sincronizado" : "Local");
  }

  function buildSectionMachines(s) {
    if (Array.isArray(s.maquinas) && s.maquinas.length > 0) {
      return s.maquinas;
    }
    const groups = [
      ["DELL 7010", s.dell7010 || 0],
      ["DELL 7040", s.dell7040 || 0],
      ["DELL 7050", s.dell7050 || 0],
      ["HP", s.hp || 0]
    ];
    const list = [];
    let idx = 0;
    const baseDone = Boolean(s.sessaoConcluida);
    const doneLimit = s.trocasConcluidas || 0;
    const baseStatus = s.status === "in_progress" ? "in_progress" : "pending";
    for (const [modelo, qty] of groups) {
      for (let i = 0; i < qty; i++) {
        idx += 1;
        const isDone = baseDone || idx <= doneLimit;
        list.push({
          id: `${s.id}-m${idx}`,
          numero: String(idx).padStart(2, "0"),
          modelo,
          status: isDone ? "done" : baseStatus,
          responsavel: s.responsavel || "",
          observacao: s.observacao || "",
          agendadoPara: s.agendadoPara || "",
          atualizadoEm: s.atualizadoEm || ""
        });
      }
    }
    return list;
  }

  function normalizeDataset(data) {
    data.computadoresAntigos = (data.computadoresAntigos || []).map((s) => {
      const normalized = {
        ...s,
        andar: normalizeFloor(s.andar)
      };
      normalized.maquinas = buildSectionMachines(normalized);
      return normalized;
    });
    data.inventario = (data.inventario || []).map((i) => ({
      ...i,
      andar: normalizeFloor(i.andar)
    }));
    return data;
  }

  async function loadData() {
    if (location.protocol.startsWith("http")) {
      try {
        const res = await fetch("/api/data", { cache: "no-store" });
        if (res.ok) {
          state.data = normalizeDataset(await res.json());
          localStorage.setItem(STORAGE_KEY, JSON.stringify(state.data));
          setOnline(true);
          return;
        }
        if (res.status === 503) {
          setOnline(false, "Sem banco (Local)");
        }
      } catch (_) {}
    }

    if (els.syncDot.textContent !== "Sem banco (Local)") setOnline(false);
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      try {
        state.data = normalizeDataset(JSON.parse(saved));
        return;
      } catch (_) {}
    }

    if (window.SEED_DATA) {
      state.data = normalizeDataset(structuredClone(window.SEED_DATA));
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state.data));
    }
  }

  async function savePatch(type, id, patch) {
    if (!state.data) return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state.data));
    if (!location.protocol.startsWith("http")) return;

    try {
      const res = await fetch("/api/data", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type, id, patch })
      });
      if (res.ok) {
        setOnline(true);
      } else if (res.status === 503) {
        setOnline(false, "Sem banco (Local)");
      } else {
        setOnline(false);
      }
    } catch (_) {
      setOnline(false);
    }
  }

  function startPolling() {
    if (!location.protocol.startsWith("http")) return;
    clearInterval(state.syncTimer);
    state.syncTimer = setInterval(async () => {
      if (
        state.modalTarget ||
        state.addModalOpen ||
        state.isEditingText ||
        Object.keys(state.drafts).length > 0
      ) {
        return;
      }
      try {
        const res = await fetch("/api/data", { cache: "no-store" });
        if (res.ok) {
          state.data = normalizeDataset(await res.json());
          localStorage.setItem(STORAGE_KEY, JSON.stringify(state.data));
          setOnline(true);
          renderAll();
        }
      } catch (_) {
        setOnline(false);
      }
    }, 5000);
  }

  function isTrocaDone(s) {
    return Boolean(s.sessaoConcluida) || (s.trocasConcluidas || 0) >= (s.total || 0);
  }

  function isWin11Done(item) {
    return Boolean(item.atualizacaoFeita);
  }

  function getStatus(type, item) {
    if (item.status === "done" || item.status === "in_progress" || item.status === "pending") {
      return item.status;
    }
    if (type === "sessoes") return isTrocaDone(item) ? "done" : "pending";
    return isWin11Done(item) ? "done" : "pending";
  }

  function statusLabel(status) {
    if (status === "done") return "Concluído";
    if (status === "in_progress") return "Em andamento";
    return "Pendente";
  }

  function draftKey(type, id) {
    return `${type}:${id}`;
  }

  function findParentSection(machineId) {
    return (
      state.data.computadoresAntigos.find((s) =>
        (s.maquinas || []).some((m) => m.id === machineId)
      ) || null
    );
  }

  function getItemByTypeAndId(type, id) {
    if (type === "sessoes") {
      for (const s of state.data.computadoresAntigos) {
        const m = (s.maquinas || []).find((x) => x.id === id);
        if (m) return m;
      }
      return null;
    }
    return state.data.inventario.find((x) => x.id === id) || null;
  }

  function getDraft(type, id) {
    return state.drafts[draftKey(type, id)] || null;
  }

  function setDraftField(type, id, field, value) {
    const item = getItemByTypeAndId(type, id);
    if (!item) return;

    const key = draftKey(type, id);
    const savedStatus = getStatus(type, item);
    const savedResp = item.responsavel || "";
    const current = state.drafts[key] || { status: savedStatus, responsavel: savedResp };
    const next = { ...current, [field]: value };

    if (next.status === savedStatus && next.responsavel === savedResp) {
      delete state.drafts[key];
    } else {
      state.drafts[key] = next;
    }
  }

  function hasPendingNoteOrSchedule(item, status) {
    if (status === "done") return false;
    return Boolean(item.agendadoPara) || Boolean((item.observacao || "").trim());
  }

  function formatSchedule(val) {
    if (!val) return "";
    const [datePart, timePart] = String(val).split("T");
    if (!datePart) return val;
    const [, m, d] = datePart.split("-");
    return timePart ? `${d}/${m} ${timePart.slice(0, 5)}` : `${d}/${m}`;
  }

  function countDell(s) {
    return (s.dell7010 || 0) + (s.dell7040 || 0) + (s.dell7050 || 0);
  }

  function formatModelsText(s) {
    return [
      s.dell7010 ? `${s.dell7010}× DELL 7010` : "",
      s.dell7040 ? `${s.dell7040}× DELL 7040` : "",
      s.dell7050 ? `${s.dell7050}× DELL 7050` : "",
      s.hp ? `${s.hp}× HP` : ""
    ]
      .filter(Boolean)
      .join(" · ");
  }

  function renderModelPills(s) {
    const pills = [];
    if (s.dell7010) pills.push(`<span class="model-pill dell7010">${s.dell7010}× DELL 7010 · Trocar</span>`);
    if (s.dell7040) pills.push(`<span class="model-pill dell7040">${s.dell7040}× DELL 7040 · Trocar</span>`);
    if (s.dell7050) pills.push(`<span class="model-pill dell7050">${s.dell7050}× DELL 7050 · Trocar</span>`);
    if (s.hp) pills.push(`<span class="model-pill hp">${s.hp}× HP</span>`);
    return pills.join("");
  }

  function getInitials(name) {
    const clean = String(name || "").trim();
    if (!clean) return "--";
    const parts = clean.split(/[\s\-_/]+/).filter(Boolean);
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return clean.slice(0, 2).toUpperCase();
  }

  function renderTypeBadge(tipo) {
    const t = String(tipo || "Desktop");
    const lower = t.toLowerCase();
    const cls = lower.includes("notebook")
      ? "notebook"
      : lower.includes("virtual")
      ? "virtual"
      : "desktop";
    return `<span class="type-pill ${cls}">${escapeHtml(t)}</span>`;
  }

  const CAT_COLORS = ["var(--cat-1)", "var(--cat-2)", "var(--cat-3)", "var(--cat-4)"];

  function renderComposition(segments, total) {
    els.donutCenter.textContent = total;
    const max = Math.max(1, ...segments.map((s) => s.value));
    if (!total) {
      els.kpiChartLegend.innerHTML = `<div class="comp-empty">Sem dados para exibir.</div>`;
      return;
    }
    els.kpiChartLegend.innerHTML = segments
      .map((s, i) => {
        const color = CAT_COLORS[i % CAT_COLORS.length];
        const pct = total ? Math.round((s.value / total) * 100) : 0;
        const width = Math.round((s.value / max) * 100);
        return `
          <div class="comp-row">
            <span class="comp-label"><i class="comp-swatch" style="background:${color}"></i>${escapeHtml(s.label)}</span>
            <span class="comp-value">${s.value}<small>${pct}%</small></span>
            <div class="comp-bar"><div class="comp-fill" style="width:${width}%;background:${color}"></div></div>
          </div>`;
      })
      .join("");
  }

  function computeStats(type, list) {
    let done = 0;
    let inProgress = 0;
    let scheduled = 0;
    for (const item of list) {
      const st = getStatus(type, item);
      if (st === "done") done += 1;
      else if (st === "in_progress") inProgress += 1;
      if (st !== "done" && item.agendadoPara) scheduled += 1;
    }
    return { done, inProgress, pending: list.length - done - inProgress, scheduled };
  }

  function applyStats(stats, total) {
    const pctDone = total ? (stats.done / total) * 100 : 0;
    const pctProgress = total ? (stats.inProgress / total) * 100 : 0;
    els.kpiPendingCount.textContent = stats.pending;
    els.kpiProgressCount.textContent = stats.inProgress;
    els.kpiDoneCount.textContent = stats.done;
    els.kpiScheduledCount.textContent = stats.scheduled;
    els.summaryPct.textContent = `${Math.round(pctDone)}% concluído`;
    els.summaryBar.style.width = `${pctDone}%`;
    els.summaryBarProgress.style.width = `${pctProgress}%`;
  }

  function renderSummary() {
    if (state.activeTab === "sessoes") {
      const sections = state.data.computadoresAntigos;
      const allMachines = sections.flatMap((s) => s.maquinas || []);
      const stats = computeStats("sessoes", allMachines);

      els.pageTitle.textContent = "Troca de estações Dell";
      els.heroSubtitle.textContent = "Substituição de equipamentos por seção e andar";
      els.kpiTotalLabel.textContent = "Máquinas";
      els.kpiTotalValue.textContent = allMachines.length;
      els.kpiTotalSub.textContent = `em ${sections.length} seções`;
      els.kpiTotalDetail.textContent = `${stats.done} de ${allMachines.length} máquinas trocadas`;
      applyStats(stats, allMachines.length);

      const d7010 = sections.reduce((a, s) => a + (s.dell7010 || 0), 0);
      const d7040 = sections.reduce((a, s) => a + (s.dell7040 || 0), 0);
      const d7050 = sections.reduce((a, s) => a + (s.dell7050 || 0), 0);
      const hp = sections.reduce((a, s) => a + (s.hp || 0), 0);
      els.kpiChartTitle.textContent = "Máquinas por modelo";
      renderComposition(
        [
          { label: "Dell 7010", value: d7010 },
          { label: "Dell 7040", value: d7040 },
          { label: "Dell 7050", value: d7050 },
          { label: "HP", value: hp }
        ],
        d7010 + d7040 + d7050 + hp
      );
    } else {
      const list = state.data.inventario;
      const stats = computeStats("inventario", list);

      els.pageTitle.textContent = "Atualização para Windows 11";
      els.heroSubtitle.textContent = "Estações do inventário pendentes de migração";
      els.kpiTotalLabel.textContent = "Estações";
      els.kpiTotalValue.textContent = list.length;
      els.kpiTotalSub.textContent = "no inventário";
      els.kpiTotalDetail.textContent = `${stats.done} de ${list.length} estações atualizadas`;
      applyStats(stats, list.length);

      let desktops = 0;
      let notebooks = 0;
      let virtuais = 0;
      let outros = 0;
      for (const item of list) {
        const t = String(item.tipo || "").toLowerCase();
        if (t.includes("virtual")) virtuais += 1;
        else if (t.includes("notebook")) notebooks += 1;
        else if (t.includes("desktop")) desktops += 1;
        else outros += 1;
      }
      els.kpiChartTitle.textContent = "Estações por tipo";
      const segs = [
        { label: "Desktop", value: desktops },
        { label: "Notebook", value: notebooks },
        { label: "Desktop virtual", value: virtuais }
      ];
      if (outros > 0) segs.push({ label: "Outros", value: outros });
      renderComposition(segs, list.length);
    }
  }

  function syncQuickStatus() {
    document.querySelectorAll("[data-quick-status]").forEach((el) => {
      el.classList.toggle("is-active", el.dataset.quickStatus === state.statusFilter);
    });
  }

  function renderFloorSelect() {
    const source =
      state.activeTab === "sessoes" ? state.data.computadoresAntigos : state.data.inventario;
    const floors = sortFloors(new Set(source.map((x) => x.andar)));

    if (state.selectedFloor !== "all" && !floors.includes(state.selectedFloor)) {
      state.selectedFloor = "all";
    }

    els.floorSelect.innerHTML = [
      `<option value="all">Todos os andares (${floors.length})</option>`,
      ...floors.map((f) => `<option value="${escapeHtml(f)}">${escapeHtml(f)}</option>`)
    ].join("");
    els.floorSelect.value = state.selectedFloor;
  }

  function matchesSearchAndFloor(type, item) {
    if (state.selectedFloor !== "all" && item.andar !== state.selectedFloor) return false;
    const q = state.search.trim().toLowerCase();
    if (!q) return true;
    const hay =
      type === "sessoes"
        ? `${item.andar} ${item.setor} ${formatModelsText(item)} ${item.responsavel || ""} ${item.observacao || ""}`
        : `${item.andar} ${item.computador} ${item.tipo} ${item.responsavel || ""} ${item.observacao || ""}`;
    return hay.toLowerCase().includes(q);
  }

  function matchesSessaoMachine(s, m) {
    if (state.selectedFloor !== "all" && s.andar !== state.selectedFloor) return false;
    const q = state.search.trim().toLowerCase();
    if (!q) return true;
    const hay = `${s.andar} ${s.setor} ${s.setor}-${m.numero} ${m.modelo} ${m.responsavel || ""} ${m.observacao || ""}`;
    return hay.toLowerCase().includes(q);
  }

  function renderStatusCounts() {
    const type = state.activeTab;
    const counts = {
      all: 0,
      pending: 0,
      in_progress: 0,
      done: 0
    };

    if (type === "sessoes") {
      for (const s of state.data.computadoresAntigos) {
        for (const m of s.maquinas || []) {
          if (!matchesSessaoMachine(s, m)) continue;
          counts.all += 1;
          counts[getStatus("sessoes", m)] += 1;
        }
      }
    } else {
      for (const item of state.data.inventario) {
        if (!matchesSearchAndFloor("inventario", item)) continue;
        counts.all += 1;
        counts[getStatus("inventario", item)] += 1;
      }
    }

    document.querySelectorAll("[data-count]").forEach((el) => {
      const key = el.dataset.count;
      if (Object.prototype.hasOwnProperty.call(counts, key)) {
        el.textContent = counts[key];
      }
    });
  }

  function renderCardStatusBadge(status, item, doneText) {
    if (status === "done") {
      return `<span class="status-dot">${CHECK_ICON} ${doneText}</span>`;
    }
    if (status === "in_progress") {
      return `<span class="status-dot progress">${PROGRESS_ICON} Em andamento</span>`;
    }
    if (hasPendingNoteOrSchedule(item, status)) {
      return `<span class="status-dot warn">${CLOCK_ICON} ${item.agendadoPara ? escapeHtml(formatSchedule(item.agendadoPara)) : "Agendado"}</span>`;
    }
    return "";
  }

  function renderCardControls(type, item, savedStatus) {
    const draft = getDraft(type, item.id);
    const displayStatus = draft ? draft.status : savedStatus;
    const displayResp = draft ? draft.responsavel : item.responsavel || "";
    const isDirty = Boolean(draft);
    const nameLabel = type === "sessoes" ? item.setor : item.computador;

    return `
      <div class="analyst-field">
        ${USER_ICON}
        <input
          class="analyst-input"
          type="text"
          placeholder="Analista responsável..."
          value="${escapeHtml(displayResp)}"
          data-card-analyst="${escapeHtml(item.id)}"
          data-card-type="${type}"
          aria-label="Analista responsável por ${escapeHtml(nameLabel)}"
        />
      </div>

      <div class="status-segmented" role="group" aria-label="Status de ${escapeHtml(nameLabel)}">
        <button type="button" class="status-seg-btn ${displayStatus === "pending" ? "active" : ""}" data-card-status="pending" data-card-type="${type}" data-card-id="${escapeHtml(item.id)}">Pendente</button>
        <button type="button" class="status-seg-btn ${displayStatus === "in_progress" ? "active" : ""}" data-card-status="in_progress" data-card-type="${type}" data-card-id="${escapeHtml(item.id)}">Em andamento</button>
        <button type="button" class="status-seg-btn ${displayStatus === "done" ? "active" : ""}" data-card-status="done" data-card-type="${type}" data-card-id="${escapeHtml(item.id)}">Concluído</button>
      </div>

      <div class="card-save-bar ${isDirty ? "" : "hidden"}" data-save-bar="${type}:${escapeHtml(item.id)}">
        <span class="dirty-label">Alteração não salva</span>
        <div class="card-save-actions">
          <button type="button" class="btn-card-cancel" data-card-cancel="${escapeHtml(item.id)}" data-card-type="${type}">Cancelar</button>
          <button type="button" class="btn-card-save" data-card-save="${escapeHtml(item.id)}" data-card-type="${type}">Salvar</button>
        </div>
      </div>
    `;
  }

  function modelPillClass(modelo) {
    const m = String(modelo || "").toUpperCase();
    if (m.includes("7010")) return "dell7010";
    if (m.includes("7040")) return "dell7040";
    if (m.includes("7050")) return "dell7050";
    if (m.includes("HP")) return "hp";
    return "dell7040";
  }

  function renderSessoesCard(s, m) {
    const savedStatus = getStatus("sessoes", m);
    const draft = getDraft("sessoes", m.id);
    const displayStatus = draft ? draft.status : savedStatus;
    const scheduled = hasPendingNoteOrSchedule(m, displayStatus);
    const cardClass = [
      displayStatus === "done"
        ? "done"
        : displayStatus === "in_progress"
        ? "in-progress"
        : scheduled
        ? "scheduled"
        : "",
      draft ? "is-dirty" : ""
    ]
      .filter(Boolean)
      .join(" ");

    const badge = renderCardStatusBadge(displayStatus, m, "Trocado");
    const avatarClass =
      displayStatus === "done"
        ? "done"
        : displayStatus === "in_progress"
        ? "in-progress"
        : scheduled
        ? "scheduled"
        : "";
    const isHp = String(m.modelo).toUpperCase() === "HP";

    return `
      <article class="item-card ${cardClass}" data-card-el="sessoes:${escapeHtml(m.id)}">
        <div class="card-head">
          <div class="card-head-left">
            <span class="card-avatar ${avatarClass}" aria-hidden="true">${escapeHtml(m.numero)}</span>
            <div>
              <div class="eyebrow">${escapeHtml(s.setor)}-${escapeHtml(m.numero)}</div>
              <h2 class="card-title">Máquina ${escapeHtml(m.numero)}</h2>
            </div>
          </div>
          ${badge}
        </div>

        <div class="model-pills">
          <span class="model-pill ${modelPillClass(m.modelo)}">${escapeHtml(m.modelo)} · ${isHp ? "Verificar" : "Trocar"}</span>
        </div>

        ${renderCardControls("sessoes", m, savedStatus)}

        <div class="card-footer">
          <span class="obs-preview">${m.observacao ? escapeHtml(m.observacao) : ""}</span>
          <button class="details-link" data-open-modal="sessoes" data-id="${escapeHtml(m.id)}" type="button">Detalhes</button>
        </div>
      </article>
    `;
  }

  function renderSessoes() {
    const sections = state.data.computadoresAntigos
      .map((s) => {
        const items = (s.maquinas || []).filter((m) => {
          if (!matchesSessaoMachine(s, m)) return false;
          const status = getStatus("sessoes", m);
          if (state.statusFilter !== "all" && status !== state.statusFilter) return false;
          return true;
        });
        return { s, items };
      })
      .filter((g) => g.items.length > 0)
      .sort((a, b) => {
        const fa = FLOOR_ORDER.indexOf(a.s.andar);
        const fb = FLOOR_ORDER.indexOf(b.s.andar);
        if (fa !== fb) {
          if (fa !== -1 && fb !== -1) return fa - fb;
          if (fa !== -1) return -1;
          if (fb !== -1) return 1;
          return a.s.andar.localeCompare(b.s.andar, "pt-BR");
        }
        return a.s.setor.localeCompare(b.s.setor, "pt-BR");
      });

    const totalVisible = sections.reduce((acc, g) => acc + g.items.length, 0);
    state.filteredSessoesCount = totalVisible;
    els.sessoesEmpty.classList.toggle("hidden", totalVisible > 0);

    els.sessoesList.innerHTML = sections
      .map(({ s, items }, idx) => {
        const key = `sess-${s.id}`;
        const isCollapsed = !state.expandedSections[key];
        const allMachines = s.maquinas || [];
        const doneCount = allMachines.filter((m) => getStatus("sessoes", m) === "done").length;
        const countLabel = allMachines.length === 1 ? "1 máquina" : `${allMachines.length} máquinas`;

        return `
          <section class="section-group" data-section-key="${escapeHtml(key)}">
            <div class="section-group-head">
              <div class="section-group-left">
                <span class="section-badge sec-c${idx % 4}">${escapeHtml(s.setor)}</span>
                <div class="section-meta">
                  <span class="section-floor">${escapeHtml(s.andar)}</span>
                  <span class="section-count">${countLabel}</span>
                </div>
              </div>
              <div class="section-group-right">
                <span class="section-progress">${doneCount}/${allMachines.length} concluídas</span>
                <button type="button" class="section-toggle" data-toggle-section="${escapeHtml(key)}">
                  ${isCollapsed ? "Expandir" : "Recolher"}
                </button>
              </div>
            </div>
            <div class="section-group-grid ${isCollapsed ? "hidden" : ""}">
              ${items.map((m) => renderSessoesCard(s, m)).join("")}
            </div>
          </section>
        `;
      })
      .join("");
  }

  function getSectionName(item) {
    const raw = item.setorInferido || String(item.computador || "").split(/[-_]/)[0] || "OUTROS";
    return raw.trim().toUpperCase();
  }

  function getMachineShortLabel(item, sectionName) {
    const comp = String(item.computador || "").trim();
    const match = comp.match(/^[^-_]+[-_](.+)$/);
    if (match && match[1]) {
      return { title: match[1], eyebrow: comp };
    }
    return { title: comp, eyebrow: sectionName };
  }

  function renderInventarioCard(item, sectionName) {
    const savedStatus = getStatus("inventario", item);
    const draft = getDraft("inventario", item.id);
    const displayStatus = draft ? draft.status : savedStatus;
    const scheduled = hasPendingNoteOrSchedule(item, displayStatus);
    const cardClass = [
      displayStatus === "done"
        ? "done"
        : displayStatus === "in_progress"
        ? "in-progress"
        : scheduled
        ? "scheduled"
        : "",
      draft ? "is-dirty" : ""
    ]
      .filter(Boolean)
      .join(" ");

    const badge = renderCardStatusBadge(displayStatus, item, "Win 11");
    const avatarClass =
      displayStatus === "done"
        ? "done"
        : displayStatus === "in_progress"
        ? "in-progress"
        : scheduled
        ? "scheduled"
        : "";
    const label = getMachineShortLabel(item, sectionName);

    return `
      <article class="item-card ${cardClass}" data-card-el="inventario:${escapeHtml(item.id)}">
        <div class="card-head">
          <div class="card-head-left">
            <span class="card-avatar ${avatarClass}" aria-hidden="true">${escapeHtml(label.title.slice(0, 3))}</span>
            <div>
              <div class="eyebrow">${escapeHtml(label.eyebrow)}</div>
              <h2 class="card-title">${escapeHtml(label.title)}</h2>
            </div>
          </div>
          ${badge}
        </div>

        <div class="model-pills">
          ${renderTypeBadge(item.tipo)}
          <span class="meta-pill">Windows 10 · ${item.diasSemAtualizar}d sem atualizar</span>
        </div>

        ${renderCardControls("inventario", item, savedStatus)}

        <div class="card-footer">
          <span class="obs-preview">${item.observacao ? escapeHtml(item.observacao) : ""}</span>
          <button class="details-link" data-open-modal="inventario" data-id="${escapeHtml(item.id)}" type="button">Detalhes</button>
        </div>
      </article>
    `;
  }

  function renderInventario() {
    const list = state.data.inventario.filter((item) => {
      if (!matchesSearchAndFloor("inventario", item)) return false;
      const status = getStatus("inventario", item);
      if (state.statusFilter !== "all" && status !== state.statusFilter) return false;
      return true;
    });

    state.filteredInventarioCount = list.length;
    els.inventarioEmpty.classList.toggle("hidden", list.length > 0);

    const groupsMap = new Map();
    for (const item of list) {
      const section = getSectionName(item);
      const key = `${item.andar}::${section}`;
      if (!groupsMap.has(key)) {
        groupsMap.set(key, { key, andar: item.andar, section, items: [] });
      }
      groupsMap.get(key).items.push(item);
    }

    const groups = [...groupsMap.values()].sort((a, b) => {
      const fa = FLOOR_ORDER.indexOf(a.andar);
      const fb = FLOOR_ORDER.indexOf(b.andar);
      if (fa !== fb) {
        if (fa !== -1 && fb !== -1) return fa - fb;
        if (fa !== -1) return -1;
        if (fb !== -1) return 1;
        return a.andar.localeCompare(b.andar, "pt-BR");
      }
      return a.section.localeCompare(b.section, "pt-BR");
    });

    els.inventarioList.innerHTML = groups
      .map((g, idx) => {
        const isCollapsed = !state.expandedSections[g.key];
        const doneCount = g.items.filter((i) => getStatus("inventario", i) === "done").length;
        const countLabel = g.items.length === 1 ? "1 máquina" : `${g.items.length} máquinas`;
        g.items.sort((a, b) => String(a.computador).localeCompare(String(b.computador), "pt-BR", { numeric: true }));

        return `
          <section class="section-group" data-section-key="${escapeHtml(g.key)}">
            <div class="section-group-head">
              <div class="section-group-left">
                <span class="section-badge sec-c${idx % 4}">${escapeHtml(g.section)}</span>
                <div class="section-meta">
                  <span class="section-floor">${escapeHtml(g.andar)}</span>
                  <span class="section-count">${countLabel}</span>
                </div>
              </div>
              <div class="section-group-right">
                <span class="section-progress">${doneCount}/${g.items.length} concluídas</span>
                <button type="button" class="section-toggle" data-toggle-section="${escapeHtml(g.key)}">
                  ${isCollapsed ? "Expandir" : "Recolher"}
                </button>
              </div>
            </div>
            <div class="section-group-grid ${isCollapsed ? "hidden" : ""}">
              ${g.items.map((item) => renderInventarioCard(item, g.section)).join("")}
            </div>
          </section>
        `;
      })
      .join("");
  }

  function renderModal() {
    if (!state.modalTarget || !state.modalDraft) {
      els.detailModal.classList.add("hidden");
      return;
    }

    const { type, id } = state.modalTarget;
    const item = getItemByTypeAndId(type, id);
    if (!item) return closeModal();

    if (type === "sessoes") {
      const parent = findParentSection(id);
      els.modalFloor.textContent = parent ? parent.andar : "";
      els.modalTitle.textContent = parent ? `${parent.setor}-${item.numero}` : `Máquina ${item.numero}`;
      els.modalSubtitle.textContent = `${item.modelo} · Trocar Dell por Lenovo se não tiver 3 monitores`;
    } else {
      els.modalFloor.textContent = item.andar;
      els.modalTitle.textContent = item.computador;
      els.modalSubtitle.textContent = `${item.tipo} · Último inventário: ${item.ultimoInventario || "-"} (${item.diasSemAtualizar}d)`;
    }

    els.modalStatusGroup.querySelectorAll("[data-modal-status]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.modalStatus === state.modalDraft.status);
    });
    els.modalAnalista.value = state.modalDraft.responsavel;
    els.modalAgendamento.value = state.modalDraft.agendadoPara;
    els.modalClearSchedule.classList.toggle("hidden", !state.modalDraft.agendadoPara);
    els.modalObs.value = state.modalDraft.observacao;
    els.modalMeta.textContent = item.atualizadoEm
      ? `Atualizado em ${item.atualizadoEm}`
      : statusLabel(getStatus(type, item));

    els.detailModal.classList.remove("hidden");
  }

  function openModal(type, id) {
    const item = getItemByTypeAndId(type, id);
    if (!item) return;
    const draft = getDraft(type, id);
    state.modalTarget = { type, id };
    state.modalDraft = {
      status: draft ? draft.status : getStatus(type, item),
      responsavel: draft ? draft.responsavel : item.responsavel || "",
      agendadoPara: item.agendadoPara || "",
      observacao: item.observacao || ""
    };
    renderModal();
  }

  function closeModal() {
    state.modalTarget = null;
    state.modalDraft = null;
    els.detailModal.classList.add("hidden");
  }

  async function saveModalChanges() {
    if (!state.modalTarget || !state.modalDraft) return;
    const { type, id } = state.modalTarget;
    const item = getItemByTypeAndId(type, id);
    if (!item) return closeModal();

    const now = nowFormatted();
    const { status, responsavel, agendadoPara, observacao } = state.modalDraft;

    item.status = status;
    item.responsavel = responsavel.trim();
    item.agendadoPara = agendadoPara;
    item.observacao = observacao.trim();
    item.atualizadoEm = now;

    const patch = {
      status: item.status,
      responsavel: item.responsavel,
      agendadoPara: item.agendadoPara,
      observacao: item.observacao,
      atualizadoEm: item.atualizadoEm
    };

    if (type === "sessoes") {
      const parent = findParentSection(id);
      if (!parent) return closeModal();
      const machines = parent.maquinas || [];
      parent.trocasConcluidas = machines.filter((m) => getStatus("sessoes", m) === "done").length;
      parent.sessaoConcluida = machines.length > 0 && parent.trocasConcluidas === machines.length;
      parent.status = parent.sessaoConcluida
        ? "done"
        : machines.some((m) => getStatus("sessoes", m) !== "pending")
        ? "in_progress"
        : "pending";
      parent.atualizadoEm = now;

      delete state.drafts[draftKey(type, id)];
      closeModal();
      renderAll();
      showToast("Alteração salva");
      await savePatch("sessoes", parent.id, {
        maquinas: parent.maquinas,
        trocasConcluidas: parent.trocasConcluidas,
        sessaoConcluida: parent.sessaoConcluida,
        status: parent.status,
        atualizadoEm: parent.atualizadoEm
      });
      return;
    }

    item.atualizacaoFeita = status === "done";
    patch.atualizacaoFeita = item.atualizacaoFeita;

    delete state.drafts[draftKey(type, id)];
    closeModal();
    renderAll();
    showToast("Alteração salva");
    await savePatch(type, id, patch);
  }

  async function saveCardDraft(type, id) {
    const key = draftKey(type, id);
    const draft = state.drafts[key];
    const item = getItemByTypeAndId(type, id);
    if (!draft || !item) return;

    const now = nowFormatted();
    item.status = draft.status;
    item.responsavel = draft.responsavel.trim();
    item.atualizadoEm = now;

    if (type === "sessoes") {
      const parent = findParentSection(id);
      if (!parent) return;
      const machines = parent.maquinas || [];
      parent.trocasConcluidas = machines.filter((m) => getStatus("sessoes", m) === "done").length;
      parent.sessaoConcluida = machines.length > 0 && parent.trocasConcluidas === machines.length;
      parent.status = parent.sessaoConcluida
        ? "done"
        : machines.some((m) => getStatus("sessoes", m) !== "pending")
        ? "in_progress"
        : "pending";
      parent.atualizadoEm = now;

      delete state.drafts[key];
      renderAll();
      showToast("Alteração salva");
      await savePatch("sessoes", parent.id, {
        maquinas: parent.maquinas,
        trocasConcluidas: parent.trocasConcluidas,
        sessaoConcluida: parent.sessaoConcluida,
        status: parent.status,
        atualizadoEm: parent.atualizadoEm
      });
      return;
    }

    const patch = {
      status: item.status,
      responsavel: item.responsavel,
      atualizadoEm: item.atualizadoEm,
      atualizacaoFeita: draft.status === "done"
    };
    item.atualizacaoFeita = patch.atualizacaoFeita;

    delete state.drafts[key];
    renderAll();
    showToast("Alteração salva");
    await savePatch(type, id, patch);
  }

  function discardCardDraft(type, id) {
    delete state.drafts[draftKey(type, id)];
    renderAll();
  }

  function updateListHeader() {
    syncQuickStatus();
    if (state.activeTab === "sessoes") {
      els.listSectionTitle.textContent = "Setores para troca";
      els.listCountBadge.textContent = state.filteredSessoesCount;
    } else {
      els.listSectionTitle.textContent = "Inventário Windows 11";
      els.listCountBadge.textContent = state.filteredInventarioCount;
    }
  }

  function renderAll() {
    if (!state.data) return;
    els.ruleBanner.classList.toggle("hidden", state.activeTab !== "sessoes");
    els.btnAddLabel.textContent = "Nova máquina";
    renderSummary();
    renderFloorSelect();
    renderStatusCounts();
    renderSessoes();
    renderInventario();
    updateListHeader();
    if (state.modalTarget) renderModal();
  }

  function setAddStatus(val) {
    state.addStatus = val;
    els.addStatusGroup.querySelectorAll("[data-add-status]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.addStatus === val);
    });
  }

  function updateAddCompPlaceholder() {
    if (state.activeTab !== "inventario") return;
    if (state.addSectionMode === "existing" && els.addExistingSectionSelect.value) {
      const [, sec] = els.addExistingSectionSelect.value.split("::");
      els.addCompName.placeholder = `Ex.: ${sec}-010`;
    } else {
      const typed = els.addNewSectionName.value.trim().toUpperCase();
      els.addCompName.placeholder = typed ? `Ex.: ${typed}-001` : "Ex.: SEINF-001";
    }
  }

  function setAddSectionMode(mode) {
    state.addSectionMode = mode;
    els.addSectionModeGroup.querySelectorAll("[data-section-mode]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.sectionMode === mode);
    });
    const isNew = mode === "new";
    els.addExistingSectionWrap.classList.toggle("hidden", isNew);
    els.addNewSectionFields.classList.toggle("hidden", !isNew);
    updateAddCompPlaceholder();
  }

  function openAddModal() {
    state.addModalOpen = true;
    const isSessoes = state.activeTab === "sessoes";
    els.addModalEyebrow.textContent = isSessoes ? "Troca Dell" : "Windows 11";
    els.addModalTitle.textContent = "Adicionar máquina";
    els.addSessoesFields.classList.toggle("hidden", !isSessoes);
    els.addInventarioFields.classList.toggle("hidden", isSessoes);

    const floorDefault = state.selectedFloor !== "all" ? state.selectedFloor : "";
    els.addNewSectionName.value = "";
    els.addNewSectionFloor.value = floorDefault;
    els.addDell7010.value = "1";
    els.addDell7040.value = "0";
    els.addDell7050.value = "0";
    els.addHp.value = "0";

    els.addCompName.value = "";
    els.addTipo.value = "Desktop";
    els.addObs.value = "";
    setAddStatus("pending");

    if (isSessoes) {
      const sorted = [...state.data.computadoresAntigos].sort((a, b) => {
        const fa = FLOOR_ORDER.indexOf(a.andar);
        const fb = FLOOR_ORDER.indexOf(b.andar);
        if (fa !== fb) return (fa === -1 ? 99 : fa) - (fb === -1 ? 99 : fb);
        return a.setor.localeCompare(b.setor, "pt-BR");
      });
      els.addExistingSectionSelect.innerHTML = sorted
        .map(
          (s) =>
            `<option value="${escapeHtml(s.id)}">${escapeHtml(s.setor)} — ${escapeHtml(s.andar)} (${(s.maquinas || []).length} máq.)</option>`
        )
        .join("");
      if (state.selectedFloor !== "all") {
        const match = sorted.find((s) => s.andar === state.selectedFloor);
        if (match) els.addExistingSectionSelect.value = match.id;
      }
      setAddSectionMode(sorted.length > 0 ? "existing" : "new");
    } else {
      const secMap = new Map();
      for (const item of state.data.inventario) {
        const sec = getSectionName(item);
        const key = `${item.andar}::${sec}`;
        if (!secMap.has(key)) secMap.set(key, { key, andar: item.andar, sec, count: 0 });
        secMap.get(key).count += 1;
      }
      const sorted = [...secMap.values()].sort((a, b) => {
        const fa = FLOOR_ORDER.indexOf(a.andar);
        const fb = FLOOR_ORDER.indexOf(b.andar);
        if (fa !== fb) return (fa === -1 ? 99 : fa) - (fb === -1 ? 99 : fb);
        return a.sec.localeCompare(b.sec, "pt-BR");
      });
      els.addExistingSectionSelect.innerHTML = sorted
        .map(
          (g) =>
            `<option value="${escapeHtml(g.key)}">${escapeHtml(g.sec)} — ${escapeHtml(g.andar)} (${g.count} máq.)</option>`
        )
        .join("");
      if (state.selectedFloor !== "all") {
        const match = sorted.find((g) => g.andar === state.selectedFloor);
        if (match) els.addExistingSectionSelect.value = match.key;
      }
      setAddSectionMode(sorted.length > 0 ? "existing" : "new");
    }

    const source = isSessoes ? state.data.computadoresAntigos : state.data.inventario;
    const floors = sortFloors(new Set(source.map((x) => x.andar)));
    els.andaresDatalist.innerHTML = floors.map((f) => `<option value="${escapeHtml(f)}"></option>`).join("");

    els.addModal.classList.remove("hidden");
    setTimeout(() => {
      if (state.addSectionMode === "new") els.addNewSectionName.focus();
      else if (isSessoes) els.addDell7010.focus();
      else els.addCompName.focus();
    }, 50);
  }

  function closeAddModal() {
    state.addModalOpen = false;
    els.addModal.classList.add("hidden");
  }

  async function addItem(type, newItem) {
    if (type === "sessoes") {
      newItem.maquinas = buildSectionMachines(newItem);
      state.data.computadoresAntigos.unshift(newItem);
    } else {
      state.data.inventario.unshift(newItem);
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state.data));
    renderAll();

    if (location.protocol.startsWith("http")) {
      try {
        const res = await fetch("/api/data", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "add", type, item: newItem })
        });
        setOnline(res.ok);
      } catch (_) {
        setOnline(false);
      }
    }
    showToast("Máquina adicionada");
  }

  function exportCsv() {
    const sep = ";";
    const q = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const lines = [
      ["FRENTE", "ANDAR", "SETOR_OU_PC", "DETALHES", "STATUS", "ANALISTA", "AGENDAMENTO", "OBSERVACAO", "DATA"].join(sep)
    ];

    for (const s of state.data.computadoresAntigos) {
      lines.push([
        q("TROCA_MAQUINAS_DELL"),
        q(s.andar),
        q(s.setor),
        q(formatModelsText(s)),
        q(statusLabel(getStatus("sessoes", s)).toUpperCase()),
        q(s.responsavel),
        q(formatSchedule(s.agendadoPara)),
        q(s.observacao),
        q(s.atualizadoEm)
      ].join(sep));
    }

    for (const i of state.data.inventario) {
      lines.push([
        q("ATUALIZACAO_WIN11"),
        q(i.andar),
        q(i.computador),
        q(i.tipo),
        q(statusLabel(getStatus("inventario", i)).toUpperCase()),
        q(i.responsavel),
        q(formatSchedule(i.agendadoPara)),
        q(i.observacao),
        q(i.atualizadoEm)
      ].join(sep));
    }

    const blob = new Blob(["\uFEFF" + lines.join("\r\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `tredf-controle-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("Planilha exportada");
  }

  function bindEvents() {
    document.querySelectorAll(".seg-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.activeTab = btn.dataset.tab;
        document.querySelectorAll(".seg-btn").forEach((b) => b.classList.toggle("active", b === btn));
        els.tabSessoes.classList.toggle("hidden", state.activeTab !== "sessoes");
        els.tabInventario.classList.toggle("hidden", state.activeTab !== "inventario");
        renderAll();
      });
    });

    document.querySelectorAll(".pill-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.statusFilter = btn.dataset.status;
        document.querySelectorAll(".pill-btn").forEach((b) => b.classList.toggle("active", b === btn));
        renderSessoes();
        renderInventario();
        updateListHeader();
      });
    });

    document.querySelectorAll("[data-quick-status]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const target = btn.dataset.quickStatus;
        state.statusFilter = state.statusFilter === target ? "all" : target;
        document.querySelectorAll(".pill-btn").forEach((b) => {
          b.classList.toggle("active", b.dataset.status === state.statusFilter);
        });
        renderSessoes();
        renderInventario();
        updateListHeader();
      });
    });

    els.searchInput.addEventListener("input", () => {
      state.search = els.searchInput.value;
      renderStatusCounts();
      renderSessoes();
      renderInventario();
      updateListHeader();
    });

    els.floorSelect.addEventListener("change", () => {
      state.selectedFloor = els.floorSelect.value;
      renderStatusCounts();
      renderSessoes();
      renderInventario();
      updateListHeader();
    });

    document.addEventListener("click", (e) => {
      const toggleSectionBtn = e.target.closest("[data-toggle-section]");
      if (toggleSectionBtn) {
        const key = toggleSectionBtn.dataset.toggleSection;
        state.expandedSections[key] = !state.expandedSections[key];
        renderSessoes();
        renderInventario();
        return;
      }

      const statusBtn = e.target.closest("[data-card-status]");
      if (statusBtn) {
        setDraftField(
          statusBtn.dataset.cardType,
          statusBtn.dataset.cardId,
          "status",
          statusBtn.dataset.cardStatus
        );
        renderSessoes();
        renderInventario();
        return;
      }

      const saveBtn = e.target.closest("[data-card-save]");
      if (saveBtn) {
        saveCardDraft(saveBtn.dataset.cardType, saveBtn.dataset.cardSave);
        return;
      }

      const cancelBtn = e.target.closest("[data-card-cancel]");
      if (cancelBtn) {
        discardCardDraft(cancelBtn.dataset.cardType, cancelBtn.dataset.cardCancel);
        return;
      }

      const modalBtn = e.target.closest("[data-open-modal]");
      if (modalBtn) {
        openModal(modalBtn.dataset.openModal, modalBtn.dataset.id);
      }
    });

    document.addEventListener("focusin", (e) => {
      if (e.target.matches("[data-card-analyst]")) state.isEditingText = true;
    });
    document.addEventListener("focusout", (e) => {
      if (e.target.matches("[data-card-analyst]")) state.isEditingText = false;
    });
    document.addEventListener("input", (e) => {
      const target = e.target;
      if (!target.matches("[data-card-analyst]")) return;

      const type = target.dataset.cardType;
      const id = target.dataset.cardAnalyst;
      setDraftField(type, id, "responsavel", target.value);

      const key = draftKey(type, id);
      const isDirty = Boolean(state.drafts[key]);
      const cardEl = target.closest(".item-card");
      const saveBar = cardEl ? cardEl.querySelector(`[data-save-bar="${key}"]`) : null;
      if (cardEl) cardEl.classList.toggle("is-dirty", isDirty);
      if (saveBar) saveBar.classList.toggle("hidden", !isDirty);
    });

    // Detail Modal events
    els.modalStatusGroup.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-modal-status]");
      if (!btn || !state.modalDraft) return;
      state.modalDraft.status = btn.dataset.modalStatus;
      els.modalStatusGroup.querySelectorAll("[data-modal-status]").forEach((b) => {
        b.classList.toggle("active", b === btn);
      });
    });

    els.modalAnalista.addEventListener("input", () => {
      if (state.modalDraft) state.modalDraft.responsavel = els.modalAnalista.value;
    });
    els.modalAgendamento.addEventListener("change", () => {
      if (!state.modalDraft) return;
      state.modalDraft.agendadoPara = els.modalAgendamento.value;
      els.modalClearSchedule.classList.toggle("hidden", !els.modalAgendamento.value);
    });
    els.modalClearSchedule.addEventListener("click", () => {
      if (!state.modalDraft) return;
      els.modalAgendamento.value = "";
      state.modalDraft.agendadoPara = "";
      els.modalClearSchedule.classList.add("hidden");
    });
    els.modalObs.addEventListener("input", () => {
      if (state.modalDraft) state.modalDraft.observacao = els.modalObs.value;
    });

    els.modalClose.addEventListener("click", closeModal);
    els.modalCancelBtn.addEventListener("click", closeModal);
    els.modalSaveBtn.addEventListener("click", saveModalChanges);
    els.detailModal.addEventListener("click", (e) => {
      if (e.target === els.detailModal) closeModal();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        if (state.modalTarget) closeModal();
        else if (state.addModalOpen) closeAddModal();
      }
    });

    els.btnExportCsv.addEventListener("click", exportCsv);

    // Add Modal events
    els.btnAddMachine.addEventListener("click", openAddModal);
    els.addModalClose.addEventListener("click", closeAddModal);
    els.addCancelBtn.addEventListener("click", closeAddModal);
    els.addModal.addEventListener("click", (e) => {
      if (e.target === els.addModal) closeAddModal();
    });
    els.addStatusGroup.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-add-status]");
      if (btn) setAddStatus(btn.dataset.addStatus);
    });
    els.addSectionModeGroup.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-section-mode]");
      if (btn) setAddSectionMode(btn.dataset.sectionMode);
    });
    els.addExistingSectionSelect.addEventListener("change", updateAddCompPlaceholder);
    els.addNewSectionName.addEventListener("input", updateAddCompPlaceholder);

    els.addMachineForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const now = nowFormatted();
      const status = state.addStatus;
      const obs = els.addObs.value.trim();

      if (state.activeTab === "sessoes") {
        const dell7010 = Math.max(0, parseInt(els.addDell7010.value, 10) || 0);
        const dell7040 = Math.max(0, parseInt(els.addDell7040.value, 10) || 0);
        const dell7050 = Math.max(0, parseInt(els.addDell7050.value, 10) || 0);
        const hp = Math.max(0, parseInt(els.addHp.value, 10) || 0);
        const total = dell7010 + dell7040 + dell7050 + hp;
        if (total < 1) {
          showToast("Informe ao menos 1 máquina");
          els.addDell7010.focus();
          return;
        }

        if (state.addSectionMode === "existing") {
          const sec = state.data.computadoresAntigos.find(
            (s) => s.id === els.addExistingSectionSelect.value
          );
          if (!sec) {
            showToast("Escolha uma seção");
            return;
          }
          sec.maquinas = sec.maquinas || [];
          let nextIdx = sec.maquinas.length;
          const groups = [
            ["DELL 7010", dell7010],
            ["DELL 7040", dell7040],
            ["DELL 7050", dell7050],
            ["HP", hp]
          ];
          for (const [modelo, qty] of groups) {
            for (let i = 0; i < qty; i++) {
              nextIdx += 1;
              sec.maquinas.push({
                id: `${sec.id}-m${Date.now()}-${nextIdx}`,
                numero: String(nextIdx).padStart(2, "0"),
                modelo,
                status,
                responsavel: "",
                observacao: obs,
                agendadoPara: "",
                atualizadoEm: status !== "pending" ? now : ""
              });
            }
          }
          sec.dell7010 = (sec.dell7010 || 0) + dell7010;
          sec.dell7040 = (sec.dell7040 || 0) + dell7040;
          sec.dell7050 = (sec.dell7050 || 0) + dell7050;
          sec.hp = (sec.hp || 0) + hp;
          sec.total = sec.maquinas.length;
          sec.trocasConcluidas = sec.maquinas.filter((m) => getStatus("sessoes", m) === "done").length;
          sec.sessaoConcluida = sec.trocasConcluidas === sec.maquinas.length;
          sec.status = sec.sessaoConcluida
            ? "done"
            : sec.maquinas.some((m) => getStatus("sessoes", m) !== "pending")
            ? "in_progress"
            : "pending";
          sec.atualizadoEm = now;

          closeAddModal();
          renderAll();
          showToast("Máquina(s) adicionada(s) à seção");
          await savePatch("sessoes", sec.id, {
            maquinas: sec.maquinas,
            trocasConcluidas: sec.trocasConcluidas,
            sessaoConcluida: sec.sessaoConcluida,
            status: sec.status,
            atualizadoEm: sec.atualizadoEm
          });
          return;
        }

        const setor = els.addNewSectionName.value.trim();
        if (!setor) {
          showToast("Informe o nome da nova seção");
          els.addNewSectionName.focus();
          return;
        }
        const andar = normalizeFloor(els.addNewSectionFloor.value);
        const item = {
          id: `sess-${Date.now()}`,
          andar,
          setor,
          dell7010,
          dell7040,
          dell7050,
          hp,
          total,
          status,
          sessaoConcluida: status === "done",
          trocasConcluidas: status === "done" ? total : 0,
          observacao: obs,
          agendadoPara: "",
          atualizadoEm: status !== "pending" ? now : "",
          responsavel: ""
        };
        closeAddModal();
        await addItem("sessoes", item);
      } else {
        let andar = "";
        let setorInferido = "";
        if (state.addSectionMode === "existing") {
          const val = els.addExistingSectionSelect.value;
          if (!val || !val.includes("::")) {
            showToast("Escolha uma seção");
            return;
          }
          const parts = val.split("::");
          andar = parts[0];
          setorInferido = parts[1];
        } else {
          setorInferido = els.addNewSectionName.value.trim().toUpperCase();
          if (!setorInferido) {
            showToast("Informe o nome da nova seção");
            els.addNewSectionName.focus();
            return;
          }
          andar = normalizeFloor(els.addNewSectionFloor.value);
        }

        const comp = els.addCompName.value.trim();
        if (!comp) {
          showToast("Informe o nome do computador");
          els.addCompName.focus();
          return;
        }

        const item = {
          id: `inv-${Date.now()}`,
          andar,
          computador: comp,
          setorInferido,
          tipo: els.addTipo.value,
          so: "Microsoft Windows 10 Professional Edition, 64-bit",
          ultimoInventario: now,
          diasSemAtualizar: 0,
          trocaFeita: false,
          status,
          atualizacaoFeita: status === "done",
          observacao: obs,
          agendadoPara: "",
          atualizadoEm: status !== "pending" ? now : "",
          responsavel: ""
        };
        closeAddModal();
        await addItem("inventario", item);
      }
    });
  }

  async function init() {
    bindEvents();
    await loadData();
    renderAll();
    startPolling();
  }

  init();
})();
