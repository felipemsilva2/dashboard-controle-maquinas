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
  const USER_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>`;

  const state = {
    data: null,
    activeTab: "sessoes",
    selectedFloor: "all",
    statusFilter: "all",
    search: "",
    modalTarget: null,
    addModalOpen: false,
    addWin11: false,
    isEditingText: false,
    syncTimer: null,
    saveDebounce: null
  };

  const els = {
    syncDot: document.getElementById("syncDot"),
    btnExportCsv: document.getElementById("btnExportCsv"),
    summaryMain: document.getElementById("summaryMain"),
    summarySub: document.getElementById("summarySub"),
    summaryPct: document.getElementById("summaryPct"),
    summaryBar: document.getElementById("summaryBar"),
    ruleBanner: document.getElementById("ruleBanner"),
    searchInput: document.getElementById("searchInput"),
    btnAddMachine: document.getElementById("btnAddMachine"),
    floorChips: document.getElementById("floorChips"),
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
    modalBtnAction: document.getElementById("modalBtnAction"),
    modalActionLabel: document.getElementById("modalActionLabel"),
    modalAnalista: document.getElementById("modalAnalista"),
    modalAgendamento: document.getElementById("modalAgendamento"),
    modalClearSchedule: document.getElementById("modalClearSchedule"),
    modalObs: document.getElementById("modalObs"),
    modalMeta: document.getElementById("modalMeta"),
    modalClose: document.getElementById("modalClose"),
    modalDoneBtn: document.getElementById("modalDoneBtn"),
    addModal: document.getElementById("addModal"),
    addMachineForm: document.getElementById("addMachineForm"),
    addModalClose: document.getElementById("addModalClose"),
    addCancelBtn: document.getElementById("addCancelBtn"),
    addCompName: document.getElementById("addCompName"),
    addAndar: document.getElementById("addAndar"),
    addTipo: document.getElementById("addTipo"),
    addBtnWin11: document.getElementById("addBtnWin11"),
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

  function normalizeDataset(data) {
    data.computadoresAntigos = (data.computadoresAntigos || []).map((s) => ({
      ...s,
      andar: normalizeFloor(s.andar)
    }));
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

  async function savePatch(type, id, patch, immediate = true) {
    if (!state.data) return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state.data));
    if (!location.protocol.startsWith("http")) return;

    const doPatch = async () => {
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
    };

    if (immediate) {
      await doPatch();
    } else {
      clearTimeout(state.saveDebounce);
      state.saveDebounce = setTimeout(doPatch, 400);
    }
  }

  function startPolling() {
    if (!location.protocol.startsWith("http")) return;
    clearInterval(state.syncTimer);
    state.syncTimer = setInterval(async () => {
      if (state.modalTarget || state.addModalOpen || state.isEditingText) return;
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

  function hasPendingNoteOrSchedule(item, done) {
    if (done) return false;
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
    if (s.dell7010) pills.push(`<span class="model-pill dell">${s.dell7010}× DELL 7010 · Trocar</span>`);
    if (s.dell7040) pills.push(`<span class="model-pill dell">${s.dell7040}× DELL 7040 · Trocar</span>`);
    if (s.dell7050) pills.push(`<span class="model-pill dell">${s.dell7050}× DELL 7050 · Trocar</span>`);
    if (s.hp) pills.push(`<span class="model-pill">${s.hp}× HP</span>`);
    return pills.join("");
  }

  function renderSummary() {
    if (state.activeTab === "sessoes") {
      const list = state.data.computadoresAntigos;
      const done = list.filter(isTrocaDone).length;
      const totalDell = list.reduce((a, s) => a + countDell(s), 0);
      const doneDell = list.reduce((a, s) => a + (isTrocaDone(s) ? countDell(s) : 0), 0);
      const pct = list.length ? Math.round((done / list.length) * 100) : 0;

      els.summaryMain.textContent = `${done} de ${list.length} sessões com troca concluída`;
      els.summarySub.textContent = `${doneDell} de ${totalDell} máquinas Dell trocadas`;
      els.summaryPct.textContent = `${pct}%`;
      els.summaryBar.style.width = `${pct}%`;
    } else {
      const list = state.data.inventario;
      const done = list.filter(isWin11Done).length;
      const pct = list.length ? Math.round((done / list.length) * 100) : 0;

      els.summaryMain.textContent = `${done} de ${list.length} atualizados para Windows 11`;
      els.summarySub.textContent = `${list.length - done} máquinas pendentes de atualização`;
      els.summaryPct.textContent = `${pct}%`;
      els.summaryBar.style.width = `${pct}%`;
    }
  }

  function renderFloorChips() {
    const source =
      state.activeTab === "sessoes" ? state.data.computadoresAntigos : state.data.inventario;
    const floors = sortFloors(new Set(source.map((x) => x.andar)));

    els.floorChips.innerHTML = [
      `<button class="floor-chip ${state.selectedFloor === "all" ? "active" : ""}" data-floor="all" type="button">Todos os andares</button>`,
      ...floors.map(
        (f) =>
          `<button class="floor-chip ${state.selectedFloor === f ? "active" : ""}" data-floor="${escapeHtml(f)}" type="button">${escapeHtml(f)}</button>`
      )
    ].join("");
  }

  function renderSessoes() {
    const q = state.search.trim().toLowerCase();
    const list = state.data.computadoresAntigos.filter((s) => {
      if (state.selectedFloor !== "all" && s.andar !== state.selectedFloor) return false;
      const done = isTrocaDone(s);
      if (state.statusFilter === "done" && !done) return false;
      if (state.statusFilter === "pending" && done) return false;
      if (q) {
        const hay = `${s.andar} ${s.setor} ${formatModelsText(s)} ${s.responsavel || ""} ${s.observacao || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    els.sessoesEmpty.classList.toggle("hidden", list.length > 0);
    els.sessoesList.innerHTML = list
      .map((s) => {
        const done = isTrocaDone(s);
        const scheduled = hasPendingNoteOrSchedule(s, done);
        const dellCount = countDell(s);
        const cardClass = done ? "done" : scheduled ? "scheduled" : "";
        const badge = done
          ? `<span class="status-dot">${CHECK_ICON} Trocado</span>`
          : scheduled
          ? `<span class="status-dot warn">${CLOCK_ICON} ${s.agendadoPara ? escapeHtml(formatSchedule(s.agendadoPara)) : "Agendado"}</span>`
          : "";

        return `
          <article class="item-card ${cardClass}">
            <div class="card-head">
              <div>
                <div class="eyebrow">${escapeHtml(s.andar)}</div>
                <h2 class="card-title">${escapeHtml(s.setor)}</h2>
              </div>
              ${badge}
            </div>

            <div class="model-pills">${renderModelPills(s)}</div>

            <div class="analyst-field">
              ${USER_ICON}
              <input
                class="analyst-input"
                type="text"
                placeholder="Analista responsável..."
                value="${escapeHtml(s.responsavel || "")}"
                data-sess-analyst="${s.id}"
                aria-label="Analista responsável por ${escapeHtml(s.setor)}"
              />
            </div>

            <div class="check-actions">
              <button class="check-btn ${done ? "checked" : ""}" data-sess-toggle="${s.id}" type="button">
                ${CHECK_ICON} ${done ? "Troca concluída" : `Marcar troca (${dellCount || s.total} máq.)`}
              </button>
            </div>

            <div class="card-footer">
              <span class="obs-preview">${s.observacao ? escapeHtml(s.observacao) : ""}</span>
              <button class="details-link" data-open-modal="sessoes" data-id="${s.id}" type="button">Detalhes</button>
            </div>
          </article>
        `;
      })
      .join("");
  }

  function renderInventario() {
    const q = state.search.trim().toLowerCase();
    const list = state.data.inventario.filter((item) => {
      if (state.selectedFloor !== "all" && item.andar !== state.selectedFloor) return false;
      const done = isWin11Done(item);
      if (state.statusFilter === "done" && !done) return false;
      if (state.statusFilter === "pending" && done) return false;
      if (q) {
        const hay = `${item.andar} ${item.computador} ${item.tipo} ${item.responsavel || ""} ${item.observacao || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    els.inventarioEmpty.classList.toggle("hidden", list.length > 0);
    els.inventarioList.innerHTML = list
      .map((item) => {
        const done = isWin11Done(item);
        const scheduled = hasPendingNoteOrSchedule(item, done);
        const cardClass = done ? "done" : scheduled ? "scheduled" : "";
        const badge = done
          ? `<span class="status-dot">${CHECK_ICON} Win 11</span>`
          : scheduled
          ? `<span class="status-dot warn">${CLOCK_ICON} ${item.agendadoPara ? escapeHtml(formatSchedule(item.agendadoPara)) : "Agendado"}</span>`
          : "";

        return `
          <article class="item-card ${cardClass}">
            <div class="card-head">
              <div>
                <div class="eyebrow">${escapeHtml(item.andar)}</div>
                <h2 class="card-title">${escapeHtml(item.computador)}</h2>
              </div>
              ${badge}
            </div>

            <div class="card-info">${escapeHtml(item.tipo)} · Windows 10 · ${item.diasSemAtualizar}d sem atualizar</div>

            <div class="analyst-field">
              ${USER_ICON}
              <input
                class="analyst-input"
                type="text"
                placeholder="Analista responsável..."
                value="${escapeHtml(item.responsavel || "")}"
                data-inv-analyst="${item.id}"
                aria-label="Analista responsável por ${escapeHtml(item.computador)}"
              />
            </div>

            <div class="check-actions">
              <button class="check-btn ${done ? "checked" : ""}" data-inv-toggle="${item.id}" type="button">
                ${CHECK_ICON} ${done ? "Atualizado p/ Win 11" : "Marcar Windows 11"}
              </button>
            </div>

            <div class="card-footer">
              <span class="obs-preview">${item.observacao ? escapeHtml(item.observacao) : ""}</span>
              <button class="details-link" data-open-modal="inventario" data-id="${item.id}" type="button">Detalhes</button>
            </div>
          </article>
        `;
      })
      .join("");
  }

  function renderModal() {
    if (!state.modalTarget) {
      els.detailModal.classList.add("hidden");
      return;
    }

    const { type, id } = state.modalTarget;
    if (type === "sessoes") {
      const s = state.data.computadoresAntigos.find((x) => x.id === id);
      if (!s) return closeModal();

      const done = isTrocaDone(s);
      els.modalFloor.textContent = s.andar;
      els.modalTitle.textContent = s.setor;
      els.modalSubtitle.textContent = `${formatModelsText(s)} · Trocar Dell por Lenovo se não tiver 3 monitores`;
      els.modalActionLabel.textContent = "Troca de máquinas concluída";
      els.modalBtnAction.classList.toggle("active", done);
      els.modalAnalista.value = s.responsavel || "";
      els.modalAgendamento.value = s.agendadoPara || "";
      els.modalClearSchedule.classList.toggle("hidden", !s.agendadoPara);
      els.modalObs.value = s.observacao || "";
      els.modalMeta.textContent = s.atualizadoEm ? `Atualizado em ${s.atualizadoEm}` : "Pendente";
    } else {
      const item = state.data.inventario.find((x) => x.id === id);
      if (!item) return closeModal();

      const done = isWin11Done(item);
      els.modalFloor.textContent = item.andar;
      els.modalTitle.textContent = item.computador;
      els.modalSubtitle.textContent = `${item.tipo} · Último inventário: ${item.ultimoInventario} (${item.diasSemAtualizar}d)`;
      els.modalActionLabel.textContent = "Atualizado para Windows 11";
      els.modalBtnAction.classList.toggle("active", done);
      els.modalAnalista.value = item.responsavel || "";
      els.modalAgendamento.value = item.agendadoPara || "";
      els.modalClearSchedule.classList.toggle("hidden", !item.agendadoPara);
      els.modalObs.value = item.observacao || "";
      els.modalMeta.textContent = item.atualizadoEm ? `Atualizado em ${item.atualizadoEm}` : "Pendente";
    }

    els.detailModal.classList.remove("hidden");
  }

  function openModal(type, id) {
    state.modalTarget = { type, id };
    renderModal();
  }

  function closeModal() {
    state.modalTarget = null;
    els.detailModal.classList.add("hidden");
  }

  function renderAll() {
    if (!state.data) return;
    els.ruleBanner.classList.toggle("hidden", state.activeTab !== "sessoes");
    els.btnAddMachine.classList.toggle("hidden", state.activeTab !== "inventario");
    renderSummary();
    renderFloorChips();
    renderSessoes();
    renderInventario();
    if (state.modalTarget) renderModal();
  }

  function openAddModal() {
    state.addModalOpen = true;
    state.addWin11 = false;
    els.addCompName.value = "";
    els.addAndar.value = state.selectedFloor !== "all" ? state.selectedFloor : "";
    els.addTipo.value = "Desktop";
    els.addObs.value = "";
    els.addBtnWin11.classList.remove("active");

    const floors = sortFloors(new Set(state.data.inventario.map((x) => x.andar)));
    els.andaresDatalist.innerHTML = floors.map((f) => `<option value="${escapeHtml(f)}"></option>`).join("");

    els.addModal.classList.remove("hidden");
    setTimeout(() => els.addCompName.focus(), 50);
  }

  function closeAddModal() {
    state.addModalOpen = false;
    els.addModal.classList.add("hidden");
  }

  async function addMachine(newItem) {
    state.data.inventario.unshift(newItem);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state.data));
    renderAll();

    if (location.protocol.startsWith("http")) {
      try {
        const res = await fetch("/api/data", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "add", type: "inventario", item: newItem })
        });
        setOnline(res.ok);
      } catch (_) {
        setOnline(false);
      }
    }
    showToast("Máquina adicionada");
  }

  function toggleSessao(id) {
    const s = state.data.computadoresAntigos.find((x) => x.id === id);
    if (!s) return;
    const next = !isTrocaDone(s);
    s.sessaoConcluida = next;
    s.trocasConcluidas = next ? s.total : 0;
    s.atualizadoEm = nowFormatted();
    renderAll();
    savePatch("sessoes", s.id, {
      sessaoConcluida: s.sessaoConcluida,
      trocasConcluidas: s.trocasConcluidas,
      atualizadoEm: s.atualizadoEm
    }, true);
  }

  function toggleInventario(id) {
    const item = state.data.inventario.find((x) => x.id === id);
    if (!item) return;
    item.atualizacaoFeita = !isWin11Done(item);
    item.atualizadoEm = nowFormatted();
    renderAll();
    savePatch("inventario", item.id, {
      atualizacaoFeita: item.atualizacaoFeita,
      atualizadoEm: item.atualizadoEm
    }, true);
  }

  function exportCsv() {
    const sep = ";";
    const q = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const lines = [
      ["FRENTE", "ANDAR", "SETOR_OU_PC", "DETALHES", "CONCLUIDO", "ANALISTA", "AGENDAMENTO", "OBSERVACAO", "DATA"].join(sep)
    ];

    for (const s of state.data.computadoresAntigos) {
      lines.push([
        q("TROCA_MAQUINAS_DELL"),
        q(s.andar),
        q(s.setor),
        q(formatModelsText(s)),
        q(isTrocaDone(s) ? "SIM" : "NAO"),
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
        q(isWin11Done(i) ? "SIM" : "NAO"),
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
      });
    });

    els.searchInput.addEventListener("input", () => {
      state.search = els.searchInput.value;
      renderSessoes();
      renderInventario();
    });

    els.floorChips.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-floor]");
      if (!btn) return;
      state.selectedFloor = btn.dataset.floor;
      renderAll();
    });

    document.addEventListener("click", (e) => {
      const sessBtn = e.target.closest("[data-sess-toggle]");
      if (sessBtn) {
        toggleSessao(sessBtn.dataset.sessToggle);
        return;
      }

      const invBtn = e.target.closest("[data-inv-toggle]");
      if (invBtn) {
        toggleInventario(invBtn.dataset.invToggle);
        return;
      }

      const modalBtn = e.target.closest("[data-open-modal]");
      if (modalBtn) {
        openModal(modalBtn.dataset.openModal, modalBtn.dataset.id);
      }
    });

    els.modalBtnAction.addEventListener("click", () => {
      if (!state.modalTarget) return;
      if (state.modalTarget.type === "sessoes") toggleSessao(state.modalTarget.id);
      else toggleInventario(state.modalTarget.id);
    });

    document.addEventListener("focusin", (e) => {
      if (e.target.matches("[data-sess-analyst], [data-inv-analyst]")) state.isEditingText = true;
    });
    document.addEventListener("focusout", (e) => {
      if (e.target.matches("[data-sess-analyst], [data-inv-analyst]")) state.isEditingText = false;
    });
    document.addEventListener("input", (e) => {
      const target = e.target;
      if (target.matches("[data-sess-analyst]")) {
        const s = state.data.computadoresAntigos.find((x) => x.id === target.dataset.sessAnalyst);
        if (!s) return;
        s.responsavel = target.value;
        s.atualizadoEm = nowFormatted();
        savePatch("sessoes", s.id, {
          responsavel: s.responsavel,
          atualizadoEm: s.atualizadoEm
        }, false);
      } else if (target.matches("[data-inv-analyst]")) {
        const item = state.data.inventario.find((x) => x.id === target.dataset.invAnalyst);
        if (!item) return;
        item.responsavel = target.value;
        item.atualizadoEm = nowFormatted();
        savePatch("inventario", item.id, {
          responsavel: item.responsavel,
          atualizadoEm: item.atualizadoEm
        }, false);
      }
    });

    const updateSchedule = (val) => {
      if (!state.modalTarget) return;
      const { type, id } = state.modalTarget;
      if (type === "sessoes") {
        const s = state.data.computadoresAntigos.find((x) => x.id === id);
        if (!s) return;
        s.agendadoPara = val;
        s.atualizadoEm = nowFormatted();
        savePatch("sessoes", s.id, { agendadoPara: s.agendadoPara, atualizadoEm: s.atualizadoEm }, true);
      } else {
        const item = state.data.inventario.find((x) => x.id === id);
        if (!item) return;
        item.agendadoPara = val;
        item.atualizadoEm = nowFormatted();
        savePatch("inventario", item.id, { agendadoPara: item.agendadoPara, atualizadoEm: item.atualizadoEm }, true);
      }
      els.modalClearSchedule.classList.toggle("hidden", !val);
      renderSessoes();
      renderInventario();
    };

    els.modalAgendamento.addEventListener("change", () => updateSchedule(els.modalAgendamento.value));
    els.modalClearSchedule.addEventListener("click", () => {
      els.modalAgendamento.value = "";
      updateSchedule("");
    });

    els.modalAnalista.addEventListener("input", () => {
      if (!state.modalTarget) return;
      const { type, id } = state.modalTarget;
      if (type === "sessoes") {
        const s = state.data.computadoresAntigos.find((x) => x.id === id);
        if (!s) return;
        s.responsavel = els.modalAnalista.value;
        s.atualizadoEm = nowFormatted();
        savePatch("sessoes", s.id, { responsavel: s.responsavel, atualizadoEm: s.atualizadoEm }, false);
      } else {
        const item = state.data.inventario.find((x) => x.id === id);
        if (!item) return;
        item.responsavel = els.modalAnalista.value;
        item.atualizadoEm = nowFormatted();
        savePatch("inventario", item.id, { responsavel: item.responsavel, atualizadoEm: item.atualizadoEm }, false);
      }
      renderSessoes();
      renderInventario();
    });

    els.modalObs.addEventListener("input", () => {
      if (!state.modalTarget) return;
      const { type, id } = state.modalTarget;
      if (type === "sessoes") {
        const s = state.data.computadoresAntigos.find((x) => x.id === id);
        if (!s) return;
        s.observacao = els.modalObs.value;
        s.atualizadoEm = nowFormatted();
        savePatch("sessoes", s.id, { observacao: s.observacao, atualizadoEm: s.atualizadoEm }, false);
      } else {
        const item = state.data.inventario.find((x) => x.id === id);
        if (!item) return;
        item.observacao = els.modalObs.value;
        item.atualizadoEm = nowFormatted();
        savePatch("inventario", item.id, { observacao: item.observacao, atualizadoEm: item.atualizadoEm }, false);
      }
      renderSessoes();
      renderInventario();
    });

    els.modalClose.addEventListener("click", closeModal);
    els.modalDoneBtn.addEventListener("click", closeModal);
    els.detailModal.addEventListener("click", (e) => {
      if (e.target === els.detailModal) closeModal();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && state.modalTarget) closeModal();
    });

    els.btnExportCsv.addEventListener("click", exportCsv);

    els.btnAddMachine.addEventListener("click", openAddModal);
    els.addModalClose.addEventListener("click", closeAddModal);
    els.addCancelBtn.addEventListener("click", closeAddModal);
    els.addModal.addEventListener("click", (e) => {
      if (e.target === els.addModal) closeAddModal();
    });
    els.addBtnWin11.addEventListener("click", () => {
      state.addWin11 = !state.addWin11;
      els.addBtnWin11.classList.toggle("active", state.addWin11);
    });
    els.addMachineForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const comp = els.addCompName.value.trim();
      const andar = normalizeFloor(els.addAndar.value);
      if (!comp) return;
      const now = nowFormatted();
      const item = {
        id: `inv-${Date.now()}`,
        andar,
        computador: comp,
        setorInferido: comp.split(/[-_]/)[0].toUpperCase(),
        tipo: els.addTipo.value,
        so: "Microsoft Windows 10 Professional Edition, 64-bit",
        ultimoInventario: now,
        diasSemAtualizar: 0,
        trocaFeita: false,
        atualizacaoFeita: state.addWin11,
        observacao: els.addObs.value.trim(),
        atualizadoEm: state.addWin11 ? now : "",
        responsavel: ""
      };
      closeAddModal();
      await addMachine(item);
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
