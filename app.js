(function () {
  "use strict";

  const data = window.REPORT_DATA;
  const scoreKeys = ["fit", "accessibility", "qualificationBurden", "applicationGap", "feasibility"];
  const accessSessionKey = "jiuzhou-report-access-granted";
  const accessCodeHash = "481f6cc0511143ccdd7e2d1b1b94faf0a700a8b49cd13922a70b5ae28acaa8c5";

  if (!data) {
    return;
  }

  const els = {
    thesisPanel: document.getElementById("thesisPanel"),
    capabilityGrid: document.getElementById("capabilityGrid"),
    categoryFilters: document.getElementById("categoryFilters"),
    summaryStrip: document.getElementById("summaryStrip"),
    matrix: document.getElementById("matrix"),
    compoundCards: document.getElementById("compoundCards"),
    detailContent: document.getElementById("detailContent"),
    mobileDetailMount: document.getElementById("mobileDetailMount"),
    roadmap: document.getElementById("roadmap"),
    sources: document.getElementById("sources"),
    fitFilter: document.getElementById("fitFilter"),
    fitFilterValue: document.getElementById("fitFilterValue"),
    burdenFilter: document.getElementById("burdenFilter"),
    burdenFilterValue: document.getElementById("burdenFilterValue"),
    accessGate: document.getElementById("accessGate"),
    accessForm: document.getElementById("accessForm"),
    accessCode: document.getElementById("accessCode"),
    accessError: document.getElementById("accessError")
  };

  const missingElements = Object.entries(els)
    .filter(([, element]) => !element)
    .map(([key]) => key);

  if (missingElements.length) {
    console.error(`Jiuzhou report could not initialize; missing markup for: ${missingElements.join(", ")}`);
    return;
  }

  const sourcesById = new Map(data.sources.map((source) => [source.id, source]));
  const categoriesById = new Map(data.categories.map((category) => [category.id, category]));
  const capabilitiesById = new Map(data.jiuzhouCapabilities.map((capability) => [capability.id, capability]));
  const compoundsById = new Map(data.compoundClasses.map((compound) => [compound.id, compound]));
  const selectedCategories = new Set(data.categories.map((category) => category.id));
  const englishStaticText = new Map();
  const englishAriaText = new Map();

  let activeCompoundId = data.compoundClasses[0]?.id || "";
  const currentLanguage = "zh";

  function readAccessState() {
    try {
      return window.sessionStorage?.getItem(accessSessionKey) === "true";
    } catch {
      return false;
    }
  }

  function saveAccessState() {
    try {
      window.sessionStorage?.setItem(accessSessionKey, "true");
    } catch {
      // Access still works for the current page even if sessionStorage is unavailable.
    }
  }

  function setAccessGranted() {
    document.body.classList.remove("access-locked");
    document.body.classList.add("access-granted");
    els.accessError.textContent = "";
    els.accessCode.value = "";
  }

  function showAccessError(message) {
    els.accessError.textContent = message;
    els.accessCode.select();
  }

  async function hashText(value) {
    if (!window.crypto?.subtle) {
      throw new Error("crypto-unavailable");
    }
    const bytes = new TextEncoder().encode(value);
    const digest = await window.crypto.subtle.digest("SHA-256", bytes);
    return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
  }

  async function handleAccessSubmit(event) {
    event.preventDefault();
    els.accessError.textContent = "";

    try {
      const candidateHash = await hashText(els.accessCode.value.trim());
      if (candidateHash !== accessCodeHash) {
        showAccessError("访问码不正确，请重新输入。");
        return;
      }
      saveAccessState();
      setAccessGranted();
    } catch {
      showAccessError("当前浏览器无法校验访问码，请使用 HTTPS 或 localhost 打开。");
    }
  }

  function initAccessGate() {
    if (readAccessState()) {
      setAccessGranted();
      return;
    }
    window.requestAnimationFrame(() => els.accessCode.focus({ preventScroll: true }));
  }

  function escapeHtml(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function slugLabel(value) {
    return String(value ?? "")
      .replace(/-/g, " ")
      .replace(/\b\w/g, (letter) => letter.toUpperCase());
  }

  function formatScoreKey(key) {
    return key.replace(/([A-Z])/g, " $1").replace(/^./, (letter) => letter.toUpperCase());
  }

  function currentTranslation() {
    return data.translations?.zh || {};
  }

  function getPathValue(root, path) {
    return String(path || "")
      .split(".")
      .reduce((value, key) => value?.[key], root);
  }

  function translatedPath(path, fallback) {
    const value = getPathValue(currentTranslation(), path);
    return value ?? fallback;
  }

  function translatedRecord(collectionName, id) {
    return currentTranslation()?.[collectionName]?.[id] || {};
  }

  function translatedField(collectionName, id, field, fallback) {
    const value = translatedRecord(collectionName, id)?.[field];
    return value ?? fallback;
  }

  function translatedList(collectionName, id, field, fallback = []) {
    const value = translatedField(collectionName, id, field, fallback);
    return Array.isArray(value) ? value : fallback;
  }

  function translatedNestedField(collectionName, id, group, field, fallback) {
    const value = translatedRecord(collectionName, id)?.[group]?.[field];
    return value ?? fallback;
  }

  function currentMeta() {
    const translatedMeta = currentTranslation()?.meta || {};
    return {
      ...data.meta,
      ...translatedMeta,
      scoreDefinitions: {
        ...data.meta.scoreDefinitions,
        ...(translatedMeta.scoreDefinitions || {})
      }
    };
  }

  function categoryName(category) {
    if (!category) return uiText("uncategorized", "Uncategorized");
    return translatedField("categories", category.id, "name", category.name);
  }

  function categoryField(category, field) {
    if (!category) return "";
    return translatedField("categories", category.id, field, category?.[field] || "");
  }

  function capabilityLabel(capability) {
    return currentTranslation()?.capabilityLabels?.[capability.id] || slugLabel(capability.id);
  }

  function capabilityField(capability, field) {
    return translatedField("capabilities", capability.id, field, capability?.[field] || "");
  }

  function capabilityImplications(capability) {
    return translatedList("capabilities", capability.id, "implications", capability.implications);
  }

  function compoundName(compound) {
    return translatedField("compoundClasses", compound.id, "name", compound.name);
  }

  function compoundField(compound, field) {
    return translatedField("compoundClasses", compound.id, field, compound?.[field] || "");
  }

  function compoundNestedField(compound, group, field) {
    return translatedNestedField("compoundClasses", compound.id, group, field, compound?.[group]?.[field] || "");
  }

  function compoundList(compound, field) {
    return translatedList("compoundClasses", compound.id, field, compound?.[field] || []);
  }

  function scoreLabel(key) {
    return currentTranslation()?.ui?.scoreLabels?.[key] || formatScoreKey(key);
  }

  function shortScoreLabel(key, fallback) {
    return currentTranslation()?.ui?.scoreShortLabels?.[key] || fallback;
  }

  function opportunityTypeLabel(value) {
    return currentTranslation()?.ui?.opportunityTypes?.[value] || value;
  }

  function sourceTypeLabel(value) {
    return currentTranslation()?.ui?.sourceTypes?.[value] || value;
  }

  function sourceTitle(source) {
    return translatedField("sources", source.id, "title", source.title);
  }

  function sourceNote(source) {
    return translatedField("sources", source.id, "note", source.note);
  }

  function sourcePublisher(source) {
    return translatedField("sources", source.id, "publisher", source.publisher);
  }

  function uiText(key, fallback) {
    return translatedPath(`ui.${key}`, fallback);
  }

  function safeUrl(value) {
    try {
      const url = new URL(String(value ?? ""), window.location.href);
      return ["http:", "https:"].includes(url.protocol) ? url.href : "#";
    } catch {
      return "#";
    }
  }

  function isInteractiveTarget(target) {
    if (!(target instanceof Element)) return false;
    return Boolean(target.closest("a, button, input, select, textarea, summary, [role='button']"));
  }

  function list(items, className = "") {
    if (!items?.length) return "";
    const classAttr = className ? ` class="${escapeHtml(className)}"` : "";
    return `<ul${classAttr}>${items.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>`;
  }

  function sourceLinks(sourceIds) {
    if (!sourceIds?.length) return "";
    return sourceIds
      .map((sourceId) => sourcesById.get(sourceId))
      .filter(Boolean)
      .map((source) => {
        const title = sourceTitle(source);
        return `<a class="source-chip" data-source-type="${escapeHtml(source.type)}" href="${escapeHtml(safeUrl(source.url))}" target="_blank" rel="noreferrer" title="${escapeHtml(title)}" aria-label="${escapeHtml(title)}">${escapeHtml(sourcePublisher(source))}</a>`;
      })
      .join("");
  }

  function sourceTitles(sourceIds) {
    return (sourceIds || [])
      .map((sourceId) => sourcesById.get(sourceId))
      .filter(Boolean)
      .map((source) => escapeHtml(sourceTitle(source)))
      .join("; ");
  }

  function scorePill(label, value) {
    return `<span class="score-pill">${escapeHtml(label)} ${escapeHtml(value)}/5</span>`;
  }

  function scoreBar(key, value, rationale) {
    const label = scoreLabel(key);
    const width = Math.max(20, Math.min(100, Number(value) * 20));
    return `
      <div class="score-detail">
        <div class="score-detail-header">
          <strong>${escapeHtml(label)}</strong>
          <span>${escapeHtml(value)}/5</span>
        </div>
        <div class="score-meter" aria-hidden="true"><span style="width: ${width}%"></span></div>
        <p>${escapeHtml(rationale)}</p>
      </div>
    `;
  }

  function getFilterValues() {
    return {
      minFit: Number(els.fitFilter?.value || 1),
      maxBurden: Number(els.burdenFilter?.value || 5)
    };
  }

  function filteredCompounds() {
    const { minFit, maxBurden } = getFilterValues();
    return data.compoundClasses.filter((compound) => {
      return selectedCategories.has(compound.categoryId)
        && compound.scores.fit >= minFit
        && compound.scores.qualificationBurden <= maxBurden;
    });
  }

  function ensureActiveCompound(visibleCompounds) {
    if (!visibleCompounds.length) {
      activeCompoundId = "";
      return;
    }
    if (!visibleCompounds.some((compound) => compound.id === activeCompoundId)) {
      activeCompoundId = visibleCompounds[0].id;
    }
  }

  function captureStaticText() {
    document.querySelectorAll("[data-i18n]").forEach((element) => {
      englishStaticText.set(element.dataset.i18n, element.textContent);
    });
    document.querySelectorAll("[data-i18n-aria-label]").forEach((element) => {
      englishAriaText.set(element.dataset.i18nAriaLabel, element.getAttribute("aria-label") || "");
    });
  }

  function renderStaticText() {
    const meta = currentMeta();
    document.documentElement.lang = "zh-CN";
    document.body.dataset.lang = currentLanguage;
    document.title = meta.title;

    document.querySelectorAll("[data-i18n]").forEach((element) => {
      const key = element.dataset.i18n;
      const fallback = key === "meta.title" ? data.meta.title : englishStaticText.get(key) || element.textContent;
      element.textContent = translatedPath(key, fallback);
    });

    document.querySelectorAll("[data-i18n-aria-label]").forEach((element) => {
      const key = element.dataset.i18nAriaLabel;
      const fallback = englishAriaText.get(key) || element.getAttribute("aria-label") || "";
      element.setAttribute("aria-label", translatedPath(key, fallback));
    });
  }

  function renderThesis() {
    const meta = currentMeta();
    const strongestCategories = data.categories
      .map((category) => {
        const compounds = data.compoundClasses.filter((compound) => compound.categoryId === category.id);
        const averageFit = compounds.reduce((sum, compound) => sum + compound.scores.fit, 0) / compounds.length;
        return { category, averageFit };
      })
      .sort((left, right) => right.averageFit - left.averageFit)
      .slice(0, 3);

    els.thesisPanel.innerHTML = `
      <div class="thesis-copy">
        <p><strong>${escapeHtml(meta.subtitle)}</strong></p>
        <p>${escapeHtml(meta.sourcePolicy)}</p>
        <p>${escapeHtml(uiText("thesisBody", "The strongest initial screen is ingredient and intermediate work: high-purity organic synthesis, fluorinated building blocks, analytical gap closure, and partner-defined qualification rather than claims of finished device or formulation ownership."))}</p>
      </div>
      <div class="tag-row" aria-label="${escapeHtml(uiText("highestFitLabel", "Highest-fit platform categories"))}">
        ${strongestCategories.map(({ category, averageFit }) => `<span class="tag">${escapeHtml(categoryName(category))} ${averageFit.toFixed(1)}/5 ${escapeHtml(uiText("avgFit", "avg fit"))}</span>`).join("")}
      </div>
      <div class="score-definition-grid">
        ${scoreKeys.map((key) => `
          <div class="score-definition">
            <strong>${escapeHtml(scoreLabel(key))}</strong>
            <span>${escapeHtml(meta.scoreDefinitions[key])}</span>
          </div>
        `).join("")}
      </div>
    `;
  }

  function renderCapabilities() {
    els.capabilityGrid.innerHTML = data.jiuzhouCapabilities.map((capability) => `
      <article class="capability-card">
        <header>
          <h3>${escapeHtml(capabilityLabel(capability))}</h3>
          <div class="source-list">${sourceLinks(capability.sourceIds)}</div>
        </header>
        <p>${escapeHtml(capabilityField(capability, "publicFact"))}</p>
        <div>
          <h4>${escapeHtml(uiText("rdImplication", "R&D implication"))}</h4>
          ${list(capabilityImplications(capability))}
        </div>
        <p class="caution">${escapeHtml(capabilityField(capability, "caution"))}</p>
      </article>
    `).join("");
  }

  function renderCategoryFilters() {
    const counts = new Map();
    for (const compound of data.compoundClasses) {
      counts.set(compound.categoryId, (counts.get(compound.categoryId) || 0) + 1);
    }

    els.categoryFilters.innerHTML = data.categories.map((category) => `
      <div class="category-filter-row">
        <label class="category-filter">
          <input type="checkbox" value="${escapeHtml(category.id)}" ${selectedCategories.has(category.id) ? "checked" : ""}>
          <span class="category-filter-copy">
            <strong>${escapeHtml(categoryName(category))}</strong>
            <small>${escapeHtml(categoryField(category, "strategicRole"))}</small>
          </span>
          <span class="category-count">${escapeHtml(counts.get(category.id) || 0)}</span>
        </label>
        <div class="source-list category-source-line">${sourceLinks(category.sourceIds)}</div>
      </div>
    `).join("");
  }

  function renderSummary(visibleCompounds) {
    const activeCategoryCount = data.categories.filter((category) => selectedCategories.has(category.id)).length;
    const highFitCount = visibleCompounds.filter((compound) => compound.scores.fit >= 4).length;
    const lowBurdenCount = visibleCompounds.filter((compound) => compound.scores.qualificationBurden <= 3).length;

    els.summaryStrip.innerHTML = `
      <div class="metric-card">
        <strong>${escapeHtml(visibleCompounds.length)}</strong>
        <span>${escapeHtml(uiText("visibleCompoundClasses", "visible compound classes"))}</span>
      </div>
      <div class="metric-card">
        <strong>${escapeHtml(highFitCount)}</strong>
        <span>${escapeHtml(uiText("highFitClasses", "fit score 4+"))}</span>
      </div>
      <div class="metric-card">
        <strong>${escapeHtml(lowBurdenCount)}</strong>
        <span>${escapeHtml(uiText("lowBurdenClasses", `burden score 1-3 across ${activeCategoryCount} platforms`).replace("{count}", activeCategoryCount))}</span>
      </div>
    `;
  }

  function renderMatrix(visibleCompounds) {
    if (!visibleCompounds.length) {
      els.matrix.innerHTML = `<div class="no-match matrix-empty">${escapeHtml(uiText("noMatrixMatches", "No compounds match the current filters."))}</div>`;
      return;
    }

    const groupedPositions = new Map();
    for (const compound of visibleCompounds) {
      const key = `${compound.scores.fit}-${compound.scores.qualificationBurden}`;
      groupedPositions.set(key, (groupedPositions.get(key) || 0) + 1);
    }

    const seenPositions = new Map();
    els.matrix.innerHTML = visibleCompounds.map((compound) => {
      const positionKey = `${compound.scores.fit}-${compound.scores.qualificationBurden}`;
      const totalAtPosition = groupedPositions.get(positionKey);
      const seenAtPosition = seenPositions.get(positionKey) || 0;
      seenPositions.set(positionKey, seenAtPosition + 1);

      const offsetIndex = seenAtPosition - (totalAtPosition - 1) / 2;
      const clusterOffset = getClusterOffset(seenAtPosition, totalAtPosition, offsetIndex);
      const baseLeft = 7 + ((compound.scores.fit - 1) / 4) * 86;
      const baseBottom = 7 + ((compound.scores.qualificationBurden - 1) / 4) * 86;
      const selectedClass = compound.id === activeCompoundId ? " is-selected" : "";
      const category = categoriesById.get(compound.categoryId);
      const label = `${compoundName(compound)}: ${scoreLabel("fit")} ${compound.scores.fit}, ${scoreLabel("qualificationBurden")} ${compound.scores.qualificationBurden}. ${uiText("matrixPointSuffix", "Click to view compound detail")}`;

      return `
        <button
          class="matrix-point${selectedClass}"
          type="button"
          data-compound-id="${escapeHtml(compound.id)}"
          data-burden="${escapeHtml(compound.scores.qualificationBurden)}"
          style="--matrix-base-left: ${baseLeft}%; --matrix-base-bottom: ${baseBottom}%; --matrix-linear-x-offset: ${cssOffset(clusterOffset.linearX, "x")}; --matrix-grid-x-offset: ${cssOffset(clusterOffset.gridX, "x")}; --matrix-grid-y-offset: ${cssOffset(clusterOffset.gridY, "y")}"
          aria-label="${escapeHtml(label)}"
          title="${escapeHtml(label)}"
        >${escapeHtml(categoryName(category)?.slice(0, 1) || "?")}</button>
      `;
    }).join("");

    function getClusterOffset(index, total, horizontalIndex) {
      const patterns = {
        2: [
          { x: -1, y: 0 },
          { x: 1, y: 0 }
        ],
        3: [
          { x: -1, y: -1 },
          { x: 0, y: 1 },
          { x: 1, y: -1 }
        ],
        4: [
          { x: -1, y: -1 },
          { x: 1, y: -1 },
          { x: -1, y: 1 },
          { x: 1, y: 1 }
        ]
      };
      const gridOffset = patterns[total]?.[index] || { x: horizontalIndex, y: 0 };
      return { linearX: horizontalIndex, gridX: gridOffset.x, gridY: gridOffset.y };
    }

    function cssOffset(units, axis) {
      if (!units) return "0%";
      const full = axis === "y" ? "var(--matrix-cluster-row-offset-pct)" : "var(--matrix-group-offset-pct)";
      const half = axis === "y" ? null : "var(--matrix-group-offset-half-pct)";
      const magnitude = Math.abs(units);
      const parts = [];

      if (magnitude >= 1) parts.push(full);
      if (magnitude % 1 && half) parts.push(half);
      if (!parts.length) return "0%";
      if (units < 0) return `calc(0% - ${parts.join(" - ")})`;
      return parts.length > 1 ? `calc(${parts.join(" + ")})` : parts[0];
    }
  }

  function renderCompoundCards(visibleCompounds) {
    if (!visibleCompounds.length) {
      els.compoundCards.innerHTML = `<div class="no-match">${escapeHtml(uiText("noCardMatches", "No compound classes match the selected platforms and score thresholds."))}</div>`;
      return;
    }

    els.compoundCards.innerHTML = visibleCompounds.map((compound) => {
      const category = categoriesById.get(compound.categoryId);
      const selectedClass = compound.id === activeCompoundId ? " is-selected" : "";
      return `
        <article
          class="compound-card${selectedClass}"
          data-compound-id="${escapeHtml(compound.id)}"
        >
          <header>
            <div class="tag-row">
              <span class="type-pill">${escapeHtml(opportunityTypeLabel(compound.opportunityType))}</span>
              <span class="tag">${escapeHtml(categoryName(category))}</span>
            </div>
            <h3>${escapeHtml(compoundName(compound))}</h3>
            <p class="representatives">${escapeHtml(compoundList(compound, "representativeCompounds").join(" | "))}</p>
          </header>
          <p>${escapeHtml(compoundField(compound, "whyItMatters"))}</p>
          <div class="score-row" aria-label="${escapeHtml(uiText("compoundScores", "Compound scores"))}">
            ${scorePill(shortScoreLabel("fit", "Fit"), compound.scores.fit)}
            ${scorePill(shortScoreLabel("accessibility", "Access"), compound.scores.accessibility)}
            ${scorePill(shortScoreLabel("qualificationBurden", "Burden"), compound.scores.qualificationBurden)}
            ${scorePill(shortScoreLabel("feasibility", "Feasible"), compound.scores.feasibility)}
          </div>
          <p class="risk">${escapeHtml(compoundList(compound, "risks")[0] || compound.risks[0])}</p>
          <button
            class="select-compound-button"
            type="button"
            data-compound-id="${escapeHtml(compound.id)}"
            aria-pressed="${compound.id === activeCompoundId ? "true" : "false"}"
          >${escapeHtml(uiText("viewDetails", "View details"))}</button>
          <div class="source-list">${sourceLinks(compound.sourceIds)}</div>
        </article>
      `;
    }).join("");
  }

  function detailMarkup(visibleCompounds) {
    if (!visibleCompounds.length || !activeCompoundId) {
      return `
        <div class="no-match">
          <h4>${escapeHtml(uiText("noDetailTitle", "No matching compound class"))}</h4>
          <p>${escapeHtml(uiText("noDetailBody", "Adjust platform, fit, or qualification-burden filters to restore detail content."))}</p>
        </div>
      `;
    }

    const compound = compoundsById.get(activeCompoundId);
    const category = categoriesById.get(compound.categoryId);
    const capabilityCards = compound.jiuzhouFit.capabilityIds
      .map((capabilityId) => capabilitiesById.get(capabilityId))
      .filter(Boolean)
      .map((capability) => `
        <article class="detail-capability">
          <strong>${escapeHtml(capabilityLabel(capability))}</strong>
          <p>${escapeHtml(capabilityField(capability, "publicFact"))}</p>
          <div class="source-list">${sourceLinks(capability.sourceIds)}</div>
        </article>
      `)
      .join("");

    return `
      <article class="detail-report">
        <header class="detail-header">
          <div class="tag-row">
            <span class="type-pill">${escapeHtml(opportunityTypeLabel(compound.opportunityType))}</span>
            <span class="tag">${escapeHtml(categoryName(category))}</span>
          </div>
          <h3>${escapeHtml(compoundName(compound))}</h3>
          <p class="representatives">${escapeHtml(compoundList(compound, "representativeCompounds").join(" | "))}</p>
        </header>

        <section>
          <h4>${escapeHtml(uiText("whyItMatters", "Why it matters"))}</h4>
          <p>${escapeHtml(compoundField(compound, "whyItMatters"))}</p>
        </section>

        <section>
          <h4>${escapeHtml(uiText("jiuzhouFit", "Jiuzhou fit"))}</h4>
          <p>${escapeHtml(compoundNestedField(compound, "jiuzhouFit", "implication"))}</p>
          <p class="risk">${escapeHtml(compoundNestedField(compound, "jiuzhouFit", "caution"))}</p>
          <div class="detail-capability-grid">${capabilityCards}</div>
        </section>

        <section>
          <h4>${escapeHtml(uiText("scoreRationale", "Score rationale"))}</h4>
          <div class="score-detail-grid">
            ${scoreKeys.map((key) => scoreBar(key, compound.scores[key], translatedNestedField("compoundClasses", compound.id, "scoreRationale", key, compound.scoreRationale[key]))).join("")}
          </div>
        </section>

        <section>
          <h4>${escapeHtml(uiText("requiredTests", "Required tests"))}</h4>
          ${list(compoundList(compound, "requiredTests"))}
        </section>

        <section>
          <h4>${escapeHtml(uiText("risks", "Risks"))}</h4>
          ${list(compoundList(compound, "risks"))}
        </section>

        <section>
          <h4>${escapeHtml(uiText("firstExperiment", "First experiment"))}</h4>
          <p>${escapeHtml(compoundField(compound, "firstExperiment"))}</p>
        </section>

        <section>
          <h4>${escapeHtml(uiText("categoryContext", "Category context"))}</h4>
          <p><strong>${escapeHtml(uiText("strategicRole", "Strategic role"))}:</strong> ${escapeHtml(categoryField(category, "strategicRole"))}</p>
          <p><strong>${escapeHtml(uiText("recommendation", "Recommendation"))}:</strong> ${escapeHtml(categoryField(category, "recommendation"))}</p>
          <p class="risk">${escapeHtml(categoryField(category, "risk"))}</p>
        </section>

        <section>
          <h4>${escapeHtml(uiText("sources", "Sources"))}</h4>
          <div class="source-list">${sourceLinks(compound.sourceIds)}</div>
          <p class="source-line">${sourceTitles(compound.sourceIds)}</p>
        </section>
      </article>
    `;
  }

  function renderDetails(visibleCompounds) {
    els.detailContent.innerHTML = detailMarkup(visibleCompounds);
  }

  function renderMobileDetail(visibleCompounds) {
    els.mobileDetailMount.innerHTML = detailMarkup(visibleCompounds);
  }

  function revealMobileDetail() {
    if (!window.matchMedia?.("(max-width: 680px)").matches) return;
    els.mobileDetailMount.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }

  function renderRoadmap() {
    els.roadmap.innerHTML = data.roadmapPhases.map((phase) => `
      <article class="roadmap-phase">
        <span class="timeframe">${escapeHtml(phase.timeframe)}</span>
        <h3>${escapeHtml(translatedField("roadmapPhases", phase.id, "title", phase.title))}</h3>
        <div>
          <h4>${escapeHtml(uiText("milestones", "Milestones"))}</h4>
          ${list(translatedList("roadmapPhases", phase.id, "milestones", phase.milestones))}
        </div>
        <div>
          <h4>${escapeHtml(uiText("gates", "Gates"))}</h4>
          ${list(translatedList("roadmapPhases", phase.id, "gates", phase.gates))}
        </div>
        ${phase.sourceIds?.length ? `<div class="source-list">${sourceLinks(phase.sourceIds)}</div>` : ""}
      </article>
    `).join("");
  }

  function renderSources() {
    const types = ["Jiuzhou public source", "Market source", "Technical source"];
    els.sources.innerHTML = types.map((type) => {
      const sources = data.sources.filter((source) => source.type === type);
      return `
        <section class="source-group">
          <h3>${escapeHtml(sourceTypeLabel(type))}</h3>
          <div class="source-group-grid">
            ${sources.map((source) => `
              <article class="source-card">
                <span class="source-chip" data-source-type="${escapeHtml(source.type)}">${escapeHtml(sourcePublisher(source))}</span>
                <h4>${escapeHtml(sourceTitle(source))}</h4>
                <p>${escapeHtml(sourceNote(source))}</p>
                <a href="${escapeHtml(safeUrl(source.url))}" target="_blank" rel="noreferrer" title="${escapeHtml(source.url)}" aria-label="${escapeHtml(`${uiText("sourceCardLinkLabel", "Open source")}: ${sourceTitle(source)}`)}">${escapeHtml(uiText("sourceCardLinkLabel", "Open source"))}</a>
              </article>
            `).join("")}
          </div>
        </section>
      `;
    }).join("");
  }

  function setActiveCompound(compoundId, options = {}) {
    if (!compoundsById.has(compoundId)) return;
    activeCompoundId = compoundId;
    const visibleCompounds = filteredCompounds();
    ensureActiveCompound(visibleCompounds);
    renderMatrix(visibleCompounds);
    renderCompoundCards(visibleCompounds);
    renderDetails(visibleCompounds);
    renderMobileDetail(visibleCompounds);
    if (options.revealMobileDetail) revealMobileDetail();
  }

  function updateInteractiveViews() {
    els.fitFilterValue.textContent = `${els.fitFilter.value}+`;
    els.burdenFilterValue.textContent = els.burdenFilter.value;

    const visibleCompounds = filteredCompounds();
    ensureActiveCompound(visibleCompounds);
    renderSummary(visibleCompounds);
    renderMatrix(visibleCompounds);
    renderCompoundCards(visibleCompounds);
    renderDetails(visibleCompounds);
    renderMobileDetail(visibleCompounds);
  }

  function renderPage() {
    renderStaticText();
    renderThesis();
    renderCapabilities();
    renderCategoryFilters();
    renderRoadmap();
    renderSources();
    updateInteractiveViews();
  }

  function bindEvents() {
    els.accessForm.addEventListener("submit", handleAccessSubmit);

    els.categoryFilters.addEventListener("change", (event) => {
      if (!(event.target instanceof HTMLInputElement)) return;
      if (event.target.checked) {
        selectedCategories.add(event.target.value);
      } else {
        selectedCategories.delete(event.target.value);
      }
      updateInteractiveViews();
    });

    els.fitFilter.addEventListener("input", updateInteractiveViews);
    els.burdenFilter.addEventListener("input", updateInteractiveViews);

    els.compoundCards.addEventListener("click", (event) => {
      const selectButton = event.target.closest(".select-compound-button");
      if (selectButton) {
        setActiveCompound(selectButton.dataset.compoundId);
        return;
      }

      if (isInteractiveTarget(event.target)) return;

      const card = event.target.closest("[data-compound-id]");
      if (!card) return;
      setActiveCompound(card.dataset.compoundId);
    });

    els.compoundCards.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      const selectButton = event.target.closest(".select-compound-button");
      if (!selectButton) return;
      event.preventDefault();
      setActiveCompound(selectButton.dataset.compoundId);
    });

    els.matrix.addEventListener("click", (event) => {
      const point = event.target.closest("[data-compound-id]");
      if (!point) return;
      setActiveCompound(point.dataset.compoundId, { revealMobileDetail: true });
    });
  }

  function init() {
    captureStaticText();
    bindEvents();
    renderPage();
    initAccessGate();
  }

  init();
})();
