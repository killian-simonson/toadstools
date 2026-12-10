import {
  normalizeTyped,
  validateRack,
  search,
} from "./bingo-logic.js";
import {
  normalizeStem,
  normalizeCheckWord,
  resolveDefinition,
  STEM_MAX,
  CHECK_MAX,
  findHooks,
} from "./hook-logic.js";

const els = {
  tabBingor: document.getElementById("tabBingor"),
  tabHooker: document.getElementById("tabHooker"),
  tabCheck: document.getElementById("tabCheck"),
  panelBingor: document.getElementById("panelBingor"),
  panelHooker: document.getElementById("panelHooker"),
  panelCheck: document.getElementById("panelCheck"),
  rackInput: document.getElementById("rackInput"),
  rackCount: document.getElementById("rackCount"),
  results: document.getElementById("results"),
  sevensBody: document.getElementById("sevensBody"),
  eightsBody: document.getElementById("eightsBody"),
  ninesBody: document.getElementById("ninesBody"),
  sevensCount: document.getElementById("sevensCount"),
  eightsCount: document.getElementById("eightsCount"),
  ninesCount: document.getElementById("ninesCount"),
  stemInput: document.getElementById("stemInput"),
  stemStatus: document.getElementById("stemStatus"),
  hookCapNote: document.getElementById("hookCapNote"),
  hookResults: document.getElementById("hookResults"),
  frontBody: document.getElementById("frontBody"),
  backBody: document.getElementById("backBody"),
  bothBody: document.getElementById("bothBody"),
  frontCount: document.getElementById("frontCount"),
  backCount: document.getElementById("backCount"),
  bothCount: document.getElementById("bothCount"),
  frontToggle: document.getElementById("frontToggle"),
  backToggle: document.getElementById("backToggle"),
  bothToggle: document.getElementById("bothToggle"),
  checkInput: document.getElementById("checkInput"),
  checkStatus: document.getElementById("checkStatus"),
  checkDef: document.getElementById("checkDef"),
  checkDefText: document.getElementById("checkDefText"),
  defModal: document.getElementById("defModal"),
  defModalClose: document.getElementById("defModalClose"),
  defModalTitle: document.getElementById("defModalTitle"),
  defModalGloss: document.getElementById("defModalGloss"),
};

const MOBILE_MQ = window.matchMedia("(max-width: 768px)");

function isMobileLayout() {
  return MOBILE_MQ.matches;
}

/** Collapse the soft keyboard on narrow viewports. */
function dismissMobileKeyboard(input) {
  if (!isMobileLayout() || !input) return;
  input.blur();
}

/** @type {Record<string, Record<string, string[]>> | null} */
let bingoIndex = null;
/** @type {string[] | null} */
let nwlWords = null;
/** @type {Set<string> | null} */
let nwlWordSet = null;
/** @type {Record<string, string> | null} */
let nwlDefs = null;

let activeTab = "check";
/** Last stem submitted with Enter (null = never checked this session). */
let lastCheckedStem = null;
/** Last Check-tab word submitted with Enter. */
let lastCheckedWord = null;
/** Bingor currently showing results for a complete rack. */
let bingoResultsActive = false;

function setResultsIdle(el, idle) {
  el.classList.toggle("is-idle", idle);
  el.hidden = false;
}

function hasNonEmptySelection(input) {
  return input.selectionStart !== input.selectionEnd;
}

function wordList(items) {
  const ul = document.createElement("ul");
  ul.className = "word-list";
  for (const item of items) {
    const li = document.createElement("li");
    const word = typeof item === "string" ? item : item.word;
    const display = typeof item === "string" ? item : item.display;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "word-link";
    btn.textContent = display;
    btn.dataset.word = word;
    btn.addEventListener("click", () => openDefModal(word));
    li.appendChild(btn);
    ul.appendChild(li);
  }
  return ul;
}

function renderWordBlock(container, items, emptyMessage) {
  container.replaceChildren();
  if (!items.length) {
    const p = document.createElement("p");
    p.className = "muted-line";
    p.textContent = emptyMessage;
    container.appendChild(p);
    return;
  }
  container.appendChild(wordList(items));
}

function renderGroups(container, groups, keyFn, itemsFn, emptyMessage, wideKey = false) {
  container.replaceChildren();
  if (!groups.length) {
    const p = document.createElement("p");
    p.className = "muted-line";
    p.textContent = emptyMessage;
    container.appendChild(p);
    return;
  }

  for (const group of groups) {
    const items = itemsFn(group);
    const details = document.createElement("details");
    details.className = "group";
    details.open = groups.length <= 8;

    const summary = document.createElement("summary");
    const key = document.createElement("span");
    key.className = wideKey ? "group-key wide" : "group-key";
    key.textContent = keyFn(group);

    const count = document.createElement("span");
    count.className = "group-count";
    count.textContent = String(items.length);

    summary.append(key, count);
    details.append(summary, wordList(items));
    container.appendChild(details);
  }
}

function setCountClass(el, n, readyAt) {
  el.classList.toggle("is-ready", n === readyAt);
  el.classList.toggle("is-warn", n > 0 && n !== readyAt);
}

function clearBingoResults() {
  bingoResultsActive = false;
  setResultsIdle(els.results, true);
  els.sevensCount.textContent = "0";
  els.eightsCount.textContent = "0";
  els.ninesCount.textContent = "0";
  els.sevensBody.replaceChildren();
  els.eightsBody.replaceChildren();
  els.ninesBody.replaceChildren();
}

function recomputeBingo() {
  if (!bingoIndex) return;

  const v = validateRack(els.rackInput.value);
  els.rackCount.textContent = `${v.rack.length}/7`;
  setCountClass(els.rackCount, v.rack.length, 7);

  if (!v.ok) {
    clearBingoResults();
    return;
  }

  const result = search(bingoIndex, v.rack);
  const eightTotal = result.eightsByLetter.reduce((n, g) => n + g.items.length, 0);
  const nineTotal = result.ninesByBoard.reduce((n, g) => n + g.items.length, 0);

  els.sevensCount.textContent = String(result.sevens.length);
  els.eightsCount.textContent = String(eightTotal);
  els.ninesCount.textContent = String(nineTotal);

  renderWordBlock(els.sevensBody, result.sevens, "No 7-letter bingoes");
  renderGroups(
    els.eightsBody,
    result.eightsByLetter,
    (g) => g.letter,
    (g) => g.items,
    "No 8-letter bingoes"
  );
  renderGroups(
    els.ninesBody,
    result.ninesByBoard,
    (g) => g.label,
    (g) => g.items,
    "No 9-letter bingoes",
    true
  );

  bingoResultsActive = true;
  setResultsIdle(els.results, false);
}

/** Wipe prior Bingor results on edit, then live-search if rack is ready. */
function onRackEdit() {
  if (bingoResultsActive) clearBingoResults();
  recomputeBingo();
  const v = validateRack(els.rackInput.value);
  if (v.rack.length === 7) dismissMobileKeyboard(els.rackInput);
}

function setStatusEl(el, kind, pendingLabel) {
  el.classList.remove("is-pending", "is-valid", "is-invalid");
  if (kind === "valid") {
    el.textContent = "VALID";
    el.classList.add("is-valid");
  } else if (kind === "invalid") {
    el.textContent = "INVALID";
    el.classList.add("is-invalid");
  } else {
    el.textContent = pendingLabel;
    el.classList.add("is-pending");
  }
}

function setStemStatus(kind) {
  setStatusEl(els.stemStatus, kind, "ENTER TO SEARCH");
}

function clearCheckResultStyle() {
  document.body.classList.remove("check-valid", "check-invalid");
  els.panelCheck.classList.remove("check-valid", "check-invalid");
}

function applyCheckResultStyle(valid) {
  clearCheckResultStyle();
  // Input text/border colors only — page background stays flat.
  document.body.classList.add(valid ? "check-valid" : "check-invalid");
}

function setCheckStatus(kind) {
  setStatusEl(els.checkStatus, kind, "ENTER TO CHECK");
  if (kind === "valid") applyCheckResultStyle(true);
  else if (kind === "invalid") applyCheckResultStyle(false);
  else clearCheckResultStyle();
}

function clearCheckDefinition() {
  els.checkDef.hidden = true;
  els.checkDef.open = false;
  els.checkDefText.textContent = "";
}

function showCheckDefinition(word) {
  const gloss = resolveDefinition(word, nwlDefs || {});
  if (!gloss) {
    clearCheckDefinition();
    return;
  }
  els.checkDefText.textContent = gloss;
  els.checkDef.open = false;
  els.checkDef.hidden = false;
}

/** @type {Element | null} */
let defModalReturnFocus = null;
let defModalClosing = false;
let defModalCloseTimer = 0;

function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function isDefModalOpen() {
  return Boolean(
    els.defModal &&
      !els.defModal.hidden &&
      els.defModal.classList.contains("is-open") &&
      !defModalClosing
  );
}

function finishCloseDefModal() {
  if (!els.defModal) return;
  if (defModalCloseTimer) {
    clearTimeout(defModalCloseTimer);
    defModalCloseTimer = 0;
  }
  defModalClosing = false;
  els.defModal.classList.remove("is-open", "is-closing");
  els.defModal.hidden = true;
  document.body.classList.remove("is-modal-open");
  const prev = defModalReturnFocus;
  defModalReturnFocus = null;
  if (prev && typeof prev.focus === "function" && document.contains(prev)) {
    prev.focus({ preventScroll: true });
  }
}

function openDefModal(rawWord) {
  const word = String(rawWord || "").toUpperCase();
  if (!word || !els.defModal) return;

  if (defModalCloseTimer) {
    clearTimeout(defModalCloseTimer);
    defModalCloseTimer = 0;
  }
  defModalClosing = false;

  defModalReturnFocus = document.activeElement instanceof Element ? document.activeElement : null;
  els.defModalTitle.textContent = word;
  const gloss = resolveDefinition(word, nwlDefs || {});
  if (gloss) {
    els.defModalGloss.textContent = gloss;
    els.defModalGloss.classList.remove("is-missing");
  } else {
    els.defModalGloss.textContent = "No definition available.";
    els.defModalGloss.classList.add("is-missing");
  }

  els.defModal.classList.remove("is-closing");
  els.defModal.hidden = false;
  document.body.classList.add("is-modal-open");

  // Double rAF so the browser applies the pre-open scale before popping in.
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      if (!els.defModal || els.defModal.hidden) return;
      els.defModal.classList.add("is-open");
      els.defModalClose.focus();
    });
  });
}

function closeDefModal() {
  if (!els.defModal || els.defModal.hidden || defModalClosing) return;

  if (prefersReducedMotion() || !els.defModal.classList.contains("is-open")) {
    finishCloseDefModal();
    return;
  }

  defModalClosing = true;
  els.defModal.classList.remove("is-open");
  els.defModal.classList.add("is-closing");

  const dialog = els.defModal.querySelector(".def-modal-dialog");
  const onEnd = (event) => {
    if (event.target !== dialog) return;
    dialog.removeEventListener("animationend", onEnd);
    finishCloseDefModal();
  };
  dialog?.addEventListener("animationend", onEnd);
  defModalCloseTimer = window.setTimeout(() => finishCloseDefModal(), 240);
}

function bindDefModal() {
  if (!els.defModal) return;
  els.defModalClose.addEventListener("click", () => closeDefModal());
  els.defModal.querySelector("[data-def-close]")?.addEventListener("click", () => closeDefModal());
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && (isDefModalOpen() || (els.defModal && !els.defModal.hidden && !defModalClosing))) {
      event.preventDefault();
      closeDefModal();
    }
  });
}

/** On mobile, put the caret at the end of the field’s text. */
function placeCaretAtEnd(input) {
  const len = String(input.value || "").length;
  try {
    input.setSelectionRange(len, len);
  } catch (_) {
    /* some input types reject selection */
  }
}

function placeCaretAtEndSoon(input) {
  if (!isMobileLayout()) return;
  const go = () => placeCaretAtEnd(input);
  requestAnimationFrame(() => {
    go();
    setTimeout(go, 0);
  });
}

/** Focus a tab input unless mobile and the field already has content. */
function maybeFocusTabInput(input) {
  if (isMobileLayout() && String(input.value || "").length > 0) return;
  input.focus();
  placeCaretAtEndSoon(input);
}

function bindMobileCaretOnFocus(input) {
  input.addEventListener("focus", () => placeCaretAtEndSoon(input));
}

/**
 * Keep mobile Check field glued to the layout viewport when the soft
 * keyboard opens. Chrome Android/iOS will otherwise scrollIntoView the
 * focused input and/or pan visualViewport; percentage layout also
 * reflows if the stage height changes. Strategy:
 * - fixed top under the header (pixel --check-core-top, not %)
 * - freeze html/body scroll while focused
 * - noop scrollIntoView during focus window
 * - counteract visualViewport.offsetTop/Left via CSS vars
 * Desktop (≥769px) keeps absolute 42% placement unchanged.
 */
function bindCheckKeyboardStable() {
  const input = els.checkInput;
  if (!input) return;

  const root = document.documentElement;
  let scrollIntoViewSaved = null;
  let focusLockTimer = 0;

  const pinPageScroll = () => {
    window.scrollTo(0, 0);
    root.scrollTop = 0;
    document.body.scrollTop = 0;
  };

  const setVvComp = (x, y) => {
    root.style.setProperty("--check-vv-x", `${x}px`);
    root.style.setProperty("--check-vv-y", `${y}px`);
  };

  const clearVvComp = () => setVvComp(0, 0);

  /** Measure only when the keyboard is not eating the viewport. */
  const measureCheckCoreTop = () => {
    if (!isMobileLayout()) {
      root.style.removeProperty("--check-core-top");
      clearVvComp();
      return;
    }
    const vv = window.visualViewport;
    // Skip while keyboard (or browser chrome) has shrunk the visual viewport.
    if (vv && vv.height < window.innerHeight * 0.75) return;

    pinPageScroll();
    const header = document.querySelector(".header");
    const headerBottom = header ? header.getBoundingClientRect().bottom : 72;
    // Match prior mobile placement: ~21% down the remaining viewport.
    const remain = Math.max(0, window.innerHeight - headerBottom);
    const top = Math.round(headerBottom + remain * 0.21);
    root.style.setProperty("--check-core-top", `${top}px`);
  };

  const syncVvCompensation = () => {
    if (!isMobileLayout() || activeTab !== "check") {
      clearVvComp();
      return;
    }
    const vv = window.visualViewport;
    if (!vv) return;
    // Fixed elements track the visual viewport on WebKit; offset so the
    // core stays at the same layout-viewport coordinates.
    setVvComp(-vv.offsetLeft, -vv.offsetTop);
  };

  const muteScrollIntoView = () => {
    if (scrollIntoViewSaved) return;
    scrollIntoViewSaved = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = function scrollIntoViewNoop() {};
  };

  const restoreScrollIntoView = () => {
    if (!scrollIntoViewSaved) return;
    Element.prototype.scrollIntoView = scrollIntoViewSaved;
    scrollIntoViewSaved = null;
  };

  const lockPageForKeyboard = () => {
    if (!isMobileLayout() || activeTab !== "check") return;
    root.classList.add("check-kb-lock");
    document.body.classList.add("check-kb-lock");
    muteScrollIntoView();
    pinPageScroll();
    syncVvCompensation();
  };

  const unlockPageForKeyboard = () => {
    root.classList.remove("check-kb-lock");
    document.body.classList.remove("check-kb-lock");
    restoreScrollIntoView();
    clearVvComp();
  };

  const onFocus = () => {
    placeCaretAtEndSoon(input);
    lockPageForKeyboard();
    requestAnimationFrame(() => {
      pinPageScroll();
      syncVvCompensation();
    });
    // Chrome often scrolls after focus asynchronously.
    clearTimeout(focusLockTimer);
    focusLockTimer = window.setTimeout(() => {
      pinPageScroll();
      syncVvCompensation();
    }, 50);
    window.setTimeout(() => {
      pinPageScroll();
      syncVvCompensation();
    }, 300);
  };

  const onBlur = () => {
    clearTimeout(focusLockTimer);
    // Delay unlock so tap-to-another-control does not flash-scroll.
    window.setTimeout(() => {
      if (document.activeElement === input) return;
      unlockPageForKeyboard();
    }, 0);
  };

  const onViewportChange = () => {
    if (!isMobileLayout() || activeTab !== "check") return;
    if (document.activeElement === input) {
      pinPageScroll();
      syncVvCompensation();
    } else {
      measureCheckCoreTop();
    }
  };

  input.addEventListener("focus", onFocus);
  input.addEventListener("blur", onBlur);

  const vv = window.visualViewport;
  if (vv) {
    vv.addEventListener("resize", onViewportChange);
    vv.addEventListener("scroll", onViewportChange);
  }
  window.addEventListener("resize", () => {
    if (document.activeElement === input) {
      pinPageScroll();
      syncVvCompensation();
    } else {
      measureCheckCoreTop();
    }
  });
  window.addEventListener("orientationchange", () => {
    window.setTimeout(measureCheckCoreTop, 250);
  });

  // Expose for setTab so leaving Check clears lock / remounts top.
  bindCheckKeyboardStable.measure = measureCheckCoreTop;
  bindCheckKeyboardStable.unlock = unlockPageForKeyboard;

  measureCheckCoreTop();
}

function clearHookResults() {
  setResultsIdle(els.hookResults, true);
  els.frontCount.textContent = "0";
  els.backCount.textContent = "0";
  els.bothCount.textContent = "0";
  els.frontBody.replaceChildren();
  els.backBody.replaceChildren();
  els.bothBody.replaceChildren();
}

function showStemStatusForSubmitted(stem) {
  if (!stem.length) {
    setStemStatus("pending");
    return;
  }
  const valid = nwlWordSet ? nwlWordSet.has(stem) : false;
  setStemStatus(valid ? "valid" : "invalid");
}

function showCheckStatusForSubmitted(word) {
  if (!word.length) {
    setCheckStatus("pending");
    clearCheckDefinition();
    return;
  }
  const valid = nwlWordSet ? nwlWordSet.has(word) : false;
  setCheckStatus(valid ? "valid" : "invalid");
  if (valid) showCheckDefinition(word);
  else clearCheckDefinition();
}

function renderHookColumn(container, rows, emptyMessage) {
  container.replaceChildren();
  if (!rows.length) {
    const p = document.createElement("p");
    p.className = "muted-line";
    p.textContent = emptyMessage;
    container.appendChild(p);
    return;
  }
  const frag = document.createDocumentFragment();
  let prevHookLen = null;
  for (const row of rows) {
    const div = document.createElement("div");
    div.className = "hook-row";
    if (prevHookLen !== null && row.hookLen !== prevHookLen) {
      div.classList.add("is-len-break");
    }
    prevHookLen = row.hookLen;
    const label = document.createElement("span");
    label.className = "hook-label";
    label.textContent = row.label;
    const word = document.createElement("button");
    word.type = "button";
    word.className = "hook-word word-link";
    word.textContent = row.word;
    word.dataset.word = row.word;
    word.addEventListener("click", () => openDefModal(row.word));
    div.append(label, word);
    frag.appendChild(div);
  }
  container.appendChild(frag);
}

function normalizeStemField() {
  const stem = normalizeStem(els.stemInput.value);
  if (stem !== els.stemInput.value) {
    const pos = els.stemInput.selectionStart;
    els.stemInput.value = stem;
    if (typeof pos === "number") {
      els.stemInput.setSelectionRange(Math.min(pos, stem.length), Math.min(pos, stem.length));
    }
  }
  return stem;
}

function normalizeCheckField() {
  const word = normalizeCheckWord(els.checkInput.value);
  if (word !== els.checkInput.value) {
    const pos = els.checkInput.selectionStart;
    els.checkInput.value = word;
    if (typeof pos === "number") {
      els.checkInput.setSelectionRange(Math.min(pos, word.length), Math.min(pos, word.length));
    }
  }
  return word;
}

function updateHookCapNote(stem = normalizeStem(els.stemInput.value)) {
  if (!els.hookCapNote) return;
  const len = String(stem || "").length;
  els.hookCapNote.hidden = !(len === 1 || len === 2);
}

function onStemEdit() {
  normalizeStemField();
  // Any edit after Enter fully resets — even if the stem is typed back the same.
  if (lastCheckedStem !== null) {
    lastCheckedStem = null;
    clearHookResults();
  }
  setStemStatus("pending");
  updateHookCapNote();
}

function onCheckEdit() {
  normalizeCheckField();
  if (lastCheckedWord !== null) {
    lastCheckedWord = null;
    clearCheckDefinition();
  }
  setCheckStatus("pending");
}

function submitStem() {
  if (!nwlWords || !nwlWordSet) return;

  const stem = normalizeStemField();
  lastCheckedStem = stem;
  updateHookCapNote(stem);
  showStemStatusForSubmitted(stem);

  if (!stem.length) {
    clearHookResults();
    return;
  }

  const { front, back, frontBack } = findHooks(stem, nwlWords);
  els.frontCount.textContent = String(front.length);
  els.backCount.textContent = String(back.length);
  els.bothCount.textContent = String(frontBack.length);

  renderHookColumn(els.frontBody, front, "No front hooks");
  renderHookColumn(els.backBody, back, "No back hooks");
  renderHookColumn(els.bothBody, frontBack, "No front+back hooks");

  setResultsIdle(els.hookResults, false);
  dismissMobileKeyboard(els.stemInput);
}

function submitCheck() {
  if (!nwlWordSet) return;

  const word = normalizeCheckField();
  lastCheckedWord = word.length ? word : null;
  showCheckStatusForSubmitted(word);

  if (word.length && nwlWordSet.has(word)) {
    showCheckDefinition(word);
  } else {
    clearCheckDefinition();
  }
  dismissMobileKeyboard(els.checkInput);
}

function setHookSectionOpen(section, open) {
  section.classList.toggle("is-open", open);
  const toggle = section.querySelector(".hook-toggle");
  if (toggle) toggle.setAttribute("aria-expanded", open ? "true" : "false");
}

function bindHookToggles() {
  for (const toggle of [els.frontToggle, els.backToggle, els.bothToggle]) {
    if (!toggle) continue;
    toggle.addEventListener("click", () => {
      if (!isMobileLayout()) return;
      const section = toggle.closest(".hook-section");
      if (!section) return;
      setHookSectionOpen(section, !section.classList.contains("is-open"));
    });
  }
}

function bindLockInput(input, {
  normalize,
  maxLen,
  onChange,
  onEnter = null,
}) {
  const allowWhenFull = new Set([
    "Backspace",
    "Delete",
    "ArrowLeft",
    "ArrowRight",
    "ArrowUp",
    "ArrowDown",
    "Home",
    "End",
    "Tab",
    "Escape",
    "Enter",
  ]);

  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && onEnter) {
      event.preventDefault();
      onEnter();
      return;
    }

    const current = normalize(input.value);
    if (current.length < maxLen) return;
    if (hasNonEmptySelection(input)) return;
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (allowWhenFull.has(event.key)) return;
    if (event.key.length === 1) event.preventDefault();
  });

  input.addEventListener("beforeinput", (event) => {
    const current = normalize(input.value);
    if (current.length < maxLen) return;
    if (event.inputType && event.inputType.startsWith("delete")) return;
    if (hasNonEmptySelection(input)) return;
    if (
      event.inputType === "insertText" ||
      event.inputType === "insertFromPaste" ||
      event.inputType === "insertCompositionText"
    ) {
      event.preventDefault();
    }
  });

  input.addEventListener("input", () => {
    const cleaned = normalize(input.value);
    if (cleaned !== input.value) {
      const pos = input.selectionStart;
      input.value = cleaned;
      if (typeof pos === "number") {
        input.setSelectionRange(Math.min(pos, cleaned.length), Math.min(pos, cleaned.length));
      }
    }
    onChange();
  });

  input.addEventListener("paste", (event) => {
    event.preventDefault();
    const text = (event.clipboardData || window.clipboardData).getData("text");
    if (!hasNonEmptySelection(input) && normalize(input.value).length >= maxLen) return;
    const start = input.selectionStart ?? input.value.length;
    const end = input.selectionEnd ?? input.value.length;
    const next = normalize(input.value.slice(0, start) + text + input.value.slice(end));
    input.value = next;
    const inserted = normalize(text).length;
    const caret = Math.min(start + inserted, next.length);
    input.setSelectionRange(caret, caret);
    onChange();
  });
}

function setTab(tab) {
  closeDefModal();
  activeTab = tab;
  els.tabBingor.classList.toggle("is-active", tab === "bingor");
  els.tabHooker.classList.toggle("is-active", tab === "hooker");
  els.tabCheck.classList.toggle("is-active", tab === "check");
  els.panelBingor.hidden = tab !== "bingor";
  els.panelHooker.hidden = tab !== "hooker";
  els.panelCheck.hidden = tab !== "check";

  if (tab !== "check") {
    clearCheckResultStyle();
    if (typeof bindCheckKeyboardStable.unlock === "function") {
      bindCheckKeyboardStable.unlock();
    }
  }

  if (tab === "check") {
    if (typeof bindCheckKeyboardStable.measure === "function") {
      bindCheckKeyboardStable.measure();
    }
    maybeFocusTabInput(els.checkInput);
    if (lastCheckedWord !== null && normalizeCheckWord(els.checkInput.value) === lastCheckedWord) {
      showCheckStatusForSubmitted(lastCheckedWord);
    } else {
      setCheckStatus("pending");
      clearCheckDefinition();
    }
  } else if (tab === "bingor") {
    maybeFocusTabInput(els.rackInput);
  } else {
    maybeFocusTabInput(els.stemInput);
    updateHookCapNote();
    if (lastCheckedStem !== null && normalizeStem(els.stemInput.value) === lastCheckedStem) {
      showStemStatusForSubmitted(lastCheckedStem);
    } else {
      setStemStatus("pending");
    }
  }
}

async function boot() {
  els.tabBingor.addEventListener("click", () => setTab("bingor"));
  els.tabHooker.addEventListener("click", () => setTab("hooker"));
  els.tabCheck.addEventListener("click", () => setTab("check"));
  bindHookToggles();
  bindDefModal();
  bindMobileCaretOnFocus(els.rackInput);
  bindMobileCaretOnFocus(els.stemInput);
  bindMobileCaretOnFocus(els.checkInput);
  bindCheckKeyboardStable();
  setResultsIdle(els.results, true);
  setResultsIdle(els.hookResults, true);

  bindLockInput(els.rackInput, {
    normalize: normalizeTyped,
    maxLen: 7,
    onChange: onRackEdit,
  });
  bindLockInput(els.stemInput, {
    normalize: normalizeStem,
    maxLen: STEM_MAX,
    onChange: onStemEdit,
    onEnter: submitStem,
  });
  bindLockInput(els.checkInput, {
    normalize: normalizeCheckWord,
    maxLen: CHECK_MAX,
    onChange: onCheckEdit,
    onEnter: submitCheck,
  });

  setStemStatus("pending");
  setCheckStatus("pending");
  clearCheckDefinition();

  try {
    const [bingoRes, wordsRes, defsRes] = await Promise.all([
      fetch("bingo-index.json"),
      fetch("nwl-words.json"),
      fetch("nwl-defs.json"),
    ]);
    if (!bingoRes.ok) throw new Error(`bingo-index HTTP ${bingoRes.status}`);
    if (!wordsRes.ok) throw new Error(`nwl-words HTTP ${wordsRes.status}`);
    if (!defsRes.ok) throw new Error(`nwl-defs HTTP ${defsRes.status}`);
    bingoIndex = await bingoRes.json();
    nwlWords = await wordsRes.json();
    nwlWordSet = new Set(nwlWords);
    nwlDefs = await defsRes.json();
    els.checkInput.focus();
    placeCaretAtEndSoon(els.checkInput);
  } catch (err) {
    console.error(err);
  }
}

boot();
