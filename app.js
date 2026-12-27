(function () {
  "use strict";

  const state = {
    meta: null,
    tools: [],
    models: [],
    updates: [],
    toolBySlug: {},
    selectedBrand: "All",
    selectedUpdateTool: "all",
    selectedTier: "All",
    toolQuery: "",
  };

  const $ = (id) => document.getElementById(id);

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function timeAgo(isoStr) {
    if (!isoStr) return "-";
    const diffMs = Date.now() - new Date(isoStr).getTime();
    if (isNaN(diffMs) || diffMs < 0) return "just now";
    const mins = Math.floor(diffMs / 60000);
    if (mins < 60) return mins + "m ago";
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return hrs + "h ago";
    const days = Math.floor(hrs / 24);
    return days + "d ago";
  }

  function statusBadge(status) {
    if (status === "Working") return `<span class="badge badge-green">● Working</span>`;
    if (status === "Stale") return `<span class="badge badge-amber">● Stale</span>`;
    return `<span class="badge badge-red">● Error</span>`;
  }

  async function loadData() {
    // Prefer bundled data for zero-CORS file:// usage, fall back to fetch when hosted
    let data = window.__FRP_DATA__ || null;
    if (!data) {
      const [meta, tools, models, updates] = await Promise.all([
        fetch("data/meta.json").then((r) => r.json()),
        fetch("data/tools.json").then((r) => r.json()),
        fetch("data/models.json").then((r) => r.json()),
        fetch("data/updates.json").then((r) => r.json()),
      ]);
      data = { meta, tools, models, updates };
    }
    state.meta = data.meta;
    state.tools = data.tools;
    state.models = data.models;
    state.updates = data.updates;
    state.toolBySlug = Object.fromEntries(data.tools.map((t) => [t.slug, t]));
  }

  function renderStats() {
    const brands = new Set(state.models.map((m) => m.brand));
    $("statModels").textContent = state.models.length.toLocaleString();
    $("statTools").textContent = state.tools.length.toLocaleString();
    $("statBrands").textContent = brands.size.toLocaleString();
    $("statUpdated").textContent = timeAgo(state.meta.lastUpdated);
    $("disclaimerText").textContent = state.meta.disclaimer || "";
  }

  function renderQuickHints() {
    const hints = ["A15 5G", "S24 Ultra", "Redmi Note 13 Pro", "Y28 5G", "A3x 5G", "Spark 20"];
    $("quickHints").innerHTML = hints
      .map((h) => `<button class="hint-chip" data-hint="${escapeHtml(h)}">${escapeHtml(h)}</button>`)
      .join("");
    $("quickHints").querySelectorAll(".hint-chip").forEach((btn) => {
      btn.addEventListener("click", () => {
        $("modelSearch").value = btn.dataset.hint;
        showSuggestions(btn.dataset.hint);
      });
    });
  }

  function findModels(query) {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return state.models.filter((m) => {
      const hay = [
        m.brand,
        m.model,
        m.cpu,
        m.chipsetFamily,
        ...(m.codes || []),
      ]
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }

  function showSuggestions(query) {
    const box = $("suggestions");
    const results = findModels(query);
    if (!query.trim()) {
      box.hidden = true;
      return;
    }
    if (!results.length) {
      box.innerHTML = `<div class="sug-item"><span class="muted">No model found for "${escapeHtml(query)}". Try model code like SM-A156B or V2315.</span></div>`;
      box.hidden = false;
      return;
    }
    box.innerHTML = results
      .slice(0, 10)
      .map(
        (m) => `
      <button class="sug-item" data-model-id="${escapeHtml(m.id)}">
        <div>
          <strong>${escapeHtml(m.brand)} ${escapeHtml(m.model)}</strong>
          <div class="sug-sub">${escapeHtml((m.codes || []).slice(0, 3).join(", "))} • ${escapeHtml(m.cpu)}</div>
        </div>
        <span class="badge badge-blue">${m.support.length} tools</span>
      </button>`
      )
      .join("");
    box.hidden = false;
    box.querySelectorAll("[data-model-id]").forEach((el) => {
      el.addEventListener("click", () => {
        box.hidden = true;
        openModelModal(el.dataset.modelId);
      });
    });
  }

  function renderUpdates() {
    const toolSlugsInUpdates = Array.from(new Set(state.updates.map((u) => u.tool)));
    const pills = [
      { slug: "all", label: "All tools" },
      ...toolSlugsInUpdates.map((s) => ({
        slug: s,
        label: (state.toolBySlug[s] && state.toolBySlug[s].name) || s,
      })),
    ];

    $("updateFilterPills").innerHTML = pills
      .map(
        (p) =>
          `<button class="pill ${state.selectedUpdateTool === p.slug ? "active" : ""}" data-utool="${escapeHtml(p.slug)}">${escapeHtml(p.label)}</button>`
      )
      .join("");

    $("updateFilterPills").querySelectorAll("[data-utool]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.selectedUpdateTool = btn.dataset.utool;
        renderUpdates();
      });
    });

    const filtered = state.updates.filter(
      (u) => state.selectedUpdateTool === "all" || u.tool === state.selectedUpdateTool
    );

    $("updatesGrid").innerHTML = filtered
      .slice(0, 6)
      .map((u) => {
        const tool = state.toolBySlug[u.tool];
        const tagClass = u.tag === "NEW" ? "badge-green" : "badge-blue";
        return `
        <article class="card clickable" data-open-model="${escapeHtml(u.modelId)}">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;">
            <span class="badge ${tagClass}">${escapeHtml(u.tag)}</span>
            <span class="muted small">${escapeHtml(u.date)}</span>
          </div>
          <h3 class="card-title">${escapeHtml(u.title)}</h3>
          <div class="muted small">${escapeHtml(u.note)}</div>
          <div class="tag-row">
            <span class="badge badge-blue">${escapeHtml(tool ? tool.name : u.tool)}</span>
          </div>
        </article>`;
      })
      .join("");

    $("updatesGrid").querySelectorAll("[data-open-model]").forEach((el) => {
      el.addEventListener("click", () => openModelModal(el.dataset.openModel));
    });
  }

  function renderTrending() {
    const trending = state.models.filter((m) => m.trending);
    $("trendingGrid").innerHTML = trending
      .map(
        (m) => `
      <article class="card clickable" data-open-model="${escapeHtml(m.id)}">
        <div class="muted small">${escapeHtml(m.brand)}</div>
        <h3 class="card-title">${escapeHtml(m.model)}</h3>
        <div class="muted small">${escapeHtml(m.cpu)}</div>
        <div class="tag-row">
          <span class="badge badge-blue">${m.support.length} tools</span>
          <span class="badge badge-green">FRP</span>
        </div>
      </article>`
      )
      .join("");

    $("trendingGrid").querySelectorAll("[data-open-model]").forEach((el) => {
      el.addEventListener("click", () => openModelModal(el.dataset.openModel));
    });
  }

  function renderBrandsAndModels() {
    const counts = {};
    state.models.forEach((m) => {
      counts[m.brand] = (counts[m.brand] || 0) + 1;
    });
    const brands = ["All", ...Object.keys(counts).sort()];

    $("brandsPills").innerHTML = brands
      .map((b) => {
        const label = b === "All" ? `All (${state.models.length})` : `${b} (${counts[b]})`;
        return `<button class="pill ${state.selectedBrand === b ? "active" : ""}" data-brand="${escapeHtml(b)}">${escapeHtml(label)}</button>`;
      })
      .join("");

    $("clearBrandBtn").hidden = state.selectedBrand === "All";

    $("brandsPills").querySelectorAll("[data-brand]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.selectedBrand = btn.dataset.brand;
        renderBrandsAndModels();
      });
    });

    const filtered = state.models.filter(
      (m) => state.selectedBrand === "All" || m.brand === state.selectedBrand
    );

    $("modelsGrid").innerHTML = filtered
      .map(
        (m) => `
      <article class="card clickable" data-open-model="${escapeHtml(m.id)}">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
          <span class="muted small">${escapeHtml(m.brand)} • ${escapeHtml(m.chipsetFamily)}</span>
          <span class="badge badge-blue">${m.support.length} tools</span>
        </div>
        <h3 class="card-title" style="margin-top:4px;">${escapeHtml(m.model)}</h3>
        <div class="muted small">${escapeHtml((m.codes || []).join(", "))}</div>
        <div class="tag-row">
          ${m.support
            .slice(0, 3)
            .map((s) => `<span class="badge badge-green">${escapeHtml(state.toolBySlug[s.tool]?.short || s.tool)}</span>`)
            .join("")}
          ${m.support.length > 3 ? `<span class="badge badge-blue">+${m.support.length - 3}</span>` : ""}
        </div>
      </article>`
      )
      .join("");

    $("modelsGrid").querySelectorAll("[data-open-model]").forEach((el) => {
      el.addEventListener("click", () => openModelModal(el.dataset.openModel));
    });
  }

  function renderTools() {
    const tiers = ["All", ...Array.from(new Set(state.tools.map((t) => t.tier)))];
    $("tierPills").innerHTML = tiers
      .map(
        (t) =>
          `<button class="pill ${state.selectedTier === t ? "active" : ""}" data-tier="${escapeHtml(t)}">${escapeHtml(t)}</button>`
      )
      .join("");

    $("tierPills").querySelectorAll("[data-tier]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.selectedTier = btn.dataset.tier;
        renderTools();
      });
    });

    const modelCountByTool = {};
    state.models.forEach((m) => {
      m.support.forEach((s) => {
        modelCountByTool[s.tool] = (modelCountByTool[s.tool] || 0) + 1;
      });
    });

    const q = state.toolQuery.trim().toLowerCase();
    const filtered = state.tools.filter((t) => {
      if (state.selectedTier !== "All" && t.tier !== state.selectedTier) return false;
      if (!q) return true;
      const hay = [t.name, t.slug, t.tier, ...t.capabilities, ...t.chipsets].join(" ").toLowerCase();
      return hay.includes(q);
    });

    $("toolsGrid").innerHTML = filtered
      .map(
        (t) => `
      <article class="card clickable" data-open-tool="${escapeHtml(t.slug)}">
        <div class="tool-head">
          <div class="tool-logo" style="background:${escapeHtml(t.color)}">${escapeHtml(t.short)}</div>
          <div style="min-width:0;flex:1;">
            <div class="card-title" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(t.name)}</div>
            <div class="muted small">${escapeHtml(t.tier)} • ${modelCountByTool[t.slug] || 0} tracked</div>
          </div>
          ${statusBadge(t.status)}
        </div>
        <div class="muted small">Chipsets: ${escapeHtml(t.chipsets.join(", "))}</div>
        <div class="tag-row">
          ${t.capabilities.slice(0, 5).map((c) => `<span class="badge badge-blue">${escapeHtml(c)}</span>`).join("")}
        </div>
      </article>`
      )
      .join("");

    $("toolsGrid").querySelectorAll("[data-open-tool]").forEach((el) => {
      el.addEventListener("click", () => openToolModal(el.dataset.openTool));
    });
  }

  function openModal(title, subtitle, bodyHtml) {
    $("modalTitle").textContent = title;
    $("modalSubtitle").textContent = subtitle || "";
    $("modalBody").innerHTML = bodyHtml;
    $("modalBackdrop").classList.remove("hidden");
  }

  function closeModal() {
    $("modalBackdrop").classList.add("hidden");
  }

  function openModelModal(modelId) {
    const model = state.models.find((m) => m.id === modelId);
    if (!model) return;

    const supportedSlugs = new Set(model.support.map((s) => s.tool));
    const missing = state.tools.filter((t) => !supportedSlugs.has(t.slug));

    const rows = model.support
      .map((s) => {
        const tool = state.toolBySlug[s.tool];
        return `
        <tr>
          <td>
            <strong>${escapeHtml(tool ? tool.name : s.tool)}</strong>
            <div class="muted small">${escapeHtml(s.source)}</div>
          </td>
          <td>${s.ops.map((op) => `<span class="badge badge-green" style="margin:2px 2px 0 0;">${escapeHtml(op)}</span>`).join("")}</td>
          <td>${escapeHtml(s.bit || "-")}</td>
          <td>${escapeHtml(s.method)}</td>
          <td style="white-space:nowrap;">${escapeHtml(s.updated)}</td>
        </tr>`;
      })
      .join("");

    const waText = encodeURIComponent(
      `UNLOCKING HUB — ${model.brand} ${model.model} (${(model.codes || []).join("/")}) FRP supported tools: ${model.support
        .map((s) => state.toolBySlug[s.tool]?.name || s.tool)
        .join(", ")}`
    );

    const body = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:14px;">
        <div class="tag-row" style="margin-top:0;">
          <span class="badge badge-blue">${escapeHtml(model.cpu)}</span>
          <span class="badge badge-blue">${escapeHtml(model.android)}</span>
          <span class="badge badge-green">${model.support.length} tools supported</span>
        </div>
        <div style="display:flex;gap:8px;">
          <a class="btn-ghost" href="https://wa.me/?text=${waText}" target="_blank" rel="noopener">Share on WhatsApp</a>
        </div>
      </div>

      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Tool &amp; Source</th>
              <th>Supports</th>
              <th>BIT</th>
              <th>Method</th>
              <th>Updated</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      </div>

      <div style="margin-top:18px;">
        <h4 style="margin:0 0 8px;">Not listed yet by (${missing.length} tools)</h4>
        <div class="tag-row">
          ${missing.map((t) => `<span class="badge" style="background:rgba(148,163,184,0.12);color:var(--muted);">${escapeHtml(t.name)}</span>`).join("")}
        </div>
      </div>
    `;

    openModal(
      `${model.brand} ${model.model}`,
      `Variants: ${(model.codes || []).join(", ")}`,
      body
    );
  }

  function openToolModal(slug) {
    const tool = state.toolBySlug[slug];
    if (!tool) return;

    const matching = state.models
      .map((m) => {
        const entry = m.support.find((s) => s.tool === slug);
        return entry ? { model: m, entry } : null;
      })
      .filter(Boolean);

    const body = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:16px;">
        <div class="tag-row" style="margin-top:0;">
          ${statusBadge(tool.status)}
          <span class="badge badge-blue">${escapeHtml(tool.tier)}</span>
          <span class="badge badge-blue">Source: ${escapeHtml(tool.sourceType)}</span>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <a class="btn-ghost" href="${escapeHtml(tool.website)}" target="_blank" rel="noopener">Official Site ↗</a>
          <a class="btn-ghost" href="${escapeHtml(tool.changelogUrl)}" target="_blank" rel="noopener">Changelog Feed ↗</a>
        </div>
      </div>

      <p class="muted small" style="margin:0 0 10px;">
        Last checked: <strong>${escapeHtml(timeAgo(tool.lastChecked))}</strong> •
        Last new data: <strong>${escapeHtml(timeAgo(tool.lastNewData))}</strong> •
        Chipsets: <strong>${escapeHtml(tool.chipsets.join(", "))}</strong>
      </p>

      <div class="tag-row" style="margin-bottom:16px;">
        ${tool.capabilities.map((c) => `<span class="badge badge-green">${escapeHtml(c)}</span>`).join("")}
      </div>

      <h4 style="margin:0 0 8px;">Tracked models (${matching.length})</h4>
      ${
        matching.length
          ? `<div class="table-wrap"><table><thead><tr><th>Model</th><th>Codes</th><th>Ops</th><th>BIT</th><th>Method</th><th>Updated</th></tr></thead><tbody>
              ${matching
                .map(
                  ({ model, entry }) => `
                <tr>
                  <td><strong>${escapeHtml(model.brand)} ${escapeHtml(model.model)}</strong></td>
                  <td class="muted small">${escapeHtml((model.codes || []).slice(0, 2).join(", "))}</td>
                  <td>${entry.ops.map((op) => `<span class="badge badge-blue" style="margin:2px 2px 0 0;">${escapeHtml(op)}</span>`).join("")}</td>
                  <td>${escapeHtml(entry.bit || "-")}</td>
                  <td>${escapeHtml(entry.method)}</td>
                  <td style="white-space:nowrap;">${escapeHtml(entry.updated)}</td>
                </tr>`
                )
                .join("")}
            </tbody></table></div>`
          : `<p class="muted">No sample models mapped yet — run <code>python scripts/updater.py</code> (or wait for the GitHub Actions 6h cron) to populate automatically from its live changelog.</p>`
      }
    `;

    openModal(tool.name, `${tool.tier} • ${tool.website}`, body);
  }

  function openStatusModal() {
    const modelCounts = {};
    state.models.forEach((m) => {
      m.support.forEach((s) => {
        modelCounts[s.tool] = (modelCounts[s.tool] || 0) + 1;
      });
    });

    const rows = state.tools
      .map(
        (t) => `
      <tr>
        <td><strong>${escapeHtml(t.name)}</strong><div class="muted small">${escapeHtml(t.tier)}</div></td>
        <td>${statusBadge(t.status)}</td>
        <td>${escapeHtml(t.sourceType)}</td>
        <td>${modelCounts[t.slug] || 0}</td>
        <td>${escapeHtml(timeAgo(t.lastChecked))}</td>
        <td>${escapeHtml(timeAgo(t.lastNewData))}</td>
        <td><a href="${escapeHtml(t.changelogUrl)}" target="_blank" rel="noopener" style="color:var(--accent);">Open ↗</a></td>
      </tr>`
      )
      .join("");

    openModal(
      `Sources & Auto-Sync Status (${state.tools.length} tools)`,
      `Last global sync: ${timeAgo(state.meta.lastUpdated)} • Auto-runs every ${state.meta.autoUpdateIntervalHours} hours via GitHub Actions`,
      `<div class="table-wrap"><table><thead><tr><th>Tool</th><th>Status</th><th>Type</th><th>Models</th><th>Checked</th><th>New Data</th><th>Feed</th></tr></thead><tbody>${rows}</tbody></table></div>`
    );
  }

  function openAllUpdatesModal() {
    const rows = state.updates
      .map((u) => {
        const tool = state.toolBySlug[u.tool];
        return `
        <tr>
          <td style="white-space:nowrap;">${escapeHtml(u.date)}</td>
          <td><span class="badge ${u.tag === "NEW" ? "badge-green" : "badge-blue"}">${escapeHtml(u.tag)}</span></td>
          <td><strong>${escapeHtml(tool ? tool.name : u.tool)}</strong></td>
          <td><strong>${escapeHtml(u.title)}</strong><div class="muted small">${escapeHtml(u.note)}</div></td>
        </tr>`;
      })
      .join("");

    openModal(
      "What's New — All Tool Updates",
      `${state.updates.length} recent model & security patch entries`,
      `<div class="table-wrap"><table><thead><tr><th>Date</th><th>Tag</th><th>Tool</th><th>Update</th></tr></thead><tbody>${rows}</tbody></table></div>`
    );
  }

  function bindEvents() {
    $("modelSearch").addEventListener("input", (e) => showSuggestions(e.target.value));
    $("modelSearch").addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        const results = findModels(e.target.value);
        if (results.length) {
          $("suggestions").hidden = true;
          openModelModal(results[0].id);
        }
      }
    });
    $("searchBtn").addEventListener("click", () => {
      const results = findModels($("modelSearch").value);
      if (results.length) {
        $("suggestions").hidden = true;
        openModelModal(results[0].id);
      } else {
        showSuggestions($("modelSearch").value);
      }
    });

    document.addEventListener("click", (e) => {
      if (!e.target.closest(".search-wrap")) $("suggestions").hidden = true;
    });

    $("toolSearch").addEventListener("input", (e) => {
      state.toolQuery = e.target.value;
      renderTools();
    });

    $("clearBrandBtn").addEventListener("click", () => {
      state.selectedBrand = "All";
      renderBrandsAndModels();
    });

    $("openStatusBtn").addEventListener("click", openStatusModal);
    $("viewAllUpdatesBtn").addEventListener("click", openAllUpdatesModal);
    $("closeModalBtn").addEventListener("click", closeModal);
    $("modalBackdrop").addEventListener("click", (e) => {
      if (e.target === $("modalBackdrop")) closeModal();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeModal();
    });

    $("themeToggle").addEventListener("click", () => {
      const root = document.documentElement;
      const next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
      root.setAttribute("data-theme", next);
      $("themeToggle").textContent = next === "dark" ? "☀" : "☾";
    });

    $("menuToggle").addEventListener("click", () => {
      $("mainNav").classList.toggle("open");
    });

    document.querySelectorAll("[data-scroll]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const target = $(btn.dataset.scroll);
        if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
        $("mainNav").classList.remove("open");
      });
    });
  }

  async function init() {
    await loadData();
    renderStats();
    renderQuickHints();
    renderUpdates();
    renderTrending();
    renderBrandsAndModels();
    renderTools();
    bindEvents();
  }

  init().catch((err) => {
    console.error("Failed to initialize FRPMatrix:", err);
  });
})();
