import {
  normalizeTyped,
  parseRack,
  validateRack,
  search,
  searchAnagramLadder,
  signature,
  RACK_MAX,
  BINGO_RACK_LEN,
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
  rackEnterBtn: document.getElementById("rackEnterBtn"),
  lastRackDisplay: document.getElementById("lastRackDisplay"),
  results: document.getElementById("results"),
  stemInput: document.getElementById("stemInput"),
  stemEnterBtn: document.getElementById("stemEnterBtn"),
  lastStemDisplay: document.getElementById("lastStemDisplay"),
  checkEnterBtn: document.getElementById("checkEnterBtn"),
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
  defModal: document.getElementById("defModal"),
  defModalClose: document.getElementById("defModalClose"),
  defModalTitle: document.getElementById("defModalTitle"),
  defModalGloss: document.getElementById("defModalGloss"),
  defModalHook: document.getElementById("defModalHook"),
  defModalAnagram: document.getElementById("defModalAnagram"),
};

const MOBILE_MQ = window.matchMedia("(max-width: 768px)");

function isMobileLayout() {
  return MOBILE_MQ.matches;
}

/** Drop focus after Enter so tab/window return cannot restore+clear the field. */
function dismissInputFocus(input) {
  if (!input) return;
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
/** Anagram tab currently showing results for a submitted rack. */
let bingoResultsActive = false;
/** Last Anagram rack submitted with Enter (null = never this session). */
let lastSubmittedRack = null;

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

function clearBingoResults() {
  bingoResultsActive = false;
  setResultsIdle(els.results, true);
  els.results.replaceChildren();
}

function setCollapseSectionOpen(section, open) {
  section.classList.toggle("is-open", open);
  const toggle = section.querySelector(".anagram-toggle, .hook-toggle");
  if (toggle) toggle.setAttribute("aria-expanded", open ? "true" : "false");
}

/**
 * Build a results section. On mobile, collapsible (startOpen). On desktop,
 * always expanded and not a toggle control.
 */
function createResultSection({ title, count, startOpen = true }) {
  const section = document.createElement("section");
  section.className = "section anagram-section";
  const open = !!startOpen;
  section.classList.toggle("is-open", open);

  const titleId = `anagramHeading-${Math.random().toString(36).slice(2, 9)}`;
  const bodyId = `anagramBody-${Math.random().toString(36).slice(2, 9)}`;

  const head = document.createElement("button");
  head.type = "button";
  head.className = "section-head hook-toggle anagram-toggle";
  head.setAttribute("aria-expanded", open ? "true" : "false");
  head.setAttribute("aria-controls", bodyId);
  const label = document.createElement("span");
  label.className = "hook-toggle-label";
  const chevron = document.createElement("span");
  chevron.className = "hook-chevron";
  chevron.setAttribute("aria-hidden", "true");
  chevron.textContent = "›";
  const h2 = document.createElement("h2");
  h2.id = titleId;
  h2.textContent = title;
  label.append(chevron, h2);
  const countEl = document.createElement("span");
  countEl.className = "count";
  countEl.textContent = String(count);
  head.append(label, countEl);

  const body = document.createElement("div");
  body.id = bodyId;
  body.className = "section-body";
  section.setAttribute("aria-labelledby", titleId);
  section.append(head, body);
  return { section, body };
}

/** Append nonempty length sections (mobile collapsed; desktop open). */
function appendLadderSections(parent, sections) {
  const nonempty = sections.filter((block) => block.words.length > 0);
  const open = !isMobileLayout();
  for (const block of nonempty) {
    const { section, body } = createResultSection({
      title: `${block.length}-letter`,
      count: block.words.length,
      startOpen: open,
    });
    renderWordBlock(body, block.words, `No ${block.length}-letter words`);
    parent.appendChild(section);
  }
  return nonempty.length;
}

function renderClassicBingo(result, subLadder) {
  const frag = document.createDocumentFragment();
  const open = !isMobileLayout();

  const eightTotal = result.eightsByLetter.reduce((n, g) => n + g.items.length, 0);
  const nineTotal = result.ninesByBoard.reduce((n, g) => n + g.items.length, 0);
  const hasBingoes =
    result.sevens.length > 0 || eightTotal > 0 || nineTotal > 0;

  if (!hasBingoes) {
    const note = document.createElement("p");
    note.className = "muted-line anagram-empty";
    note.textContent = "No 7-, 8-, or 9-letter bingoes exist.";
    frag.appendChild(note);
  } else {
    const seven = createResultSection({
      title: "7-letter bingoes",
      count: result.sevens.length,
      startOpen: open,
    });
    renderWordBlock(seven.body, result.sevens, "No 7-letter bingoes");
    frag.appendChild(seven.section);

    const columns = document.createElement("div");
    columns.className = "columns";

    // Desktop: 8/9 start collapsed; mobile already collapses all via `open`.
    const eight = createResultSection({
      title: "8-letter bingoes",
      count: eightTotal,
      startOpen: false,
    });
    renderGroups(
      eight.body,
      result.eightsByLetter,
      (g) => g.letter,
      (g) => g.items,
      "No 8-letter bingoes"
    );
    columns.appendChild(eight.section);

    const nine = createResultSection({
      title: "9-letter bingoes",
      count: nineTotal,
      startOpen: false,
    });
    renderGroups(
      nine.body,
      result.ninesByBoard,
      (g) => g.label,
      (g) => g.items,
      "No 9-letter bingoes",
      true
    );
    columns.appendChild(nine.section);
    frag.appendChild(columns);
  }

  // Below 7/8/9: subanagrams of size 6…2 (skip empties).
  appendLadderSections(
    frag,
    (subLadder || []).filter((block) => block.length <= 6)
  );

  els.results.replaceChildren(frag);
}

function renderAnagramLadder(sections) {
  const frag = document.createDocumentFragment();
  const added = appendLadderSections(frag, sections);
  if (!added) {
    const p = document.createElement("p");
    p.className = "muted-line anagram-empty";
    p.textContent = "No valid anagrams.";
    els.results.replaceChildren(p);
    return;
  }
  els.results.replaceChildren(frag);
}

function submitAnagram() {
  if (!bingoIndex || !nwlWords) return;

  const rack = parseRack(normalizeTyped(els.rackInput.value));
  els.rackInput.value = rack.text;

  if (rack.length < 2) {
    lastSubmittedRack = null;
    updateLastRackDisplay("");
    clearBingoResults();
    dismissInputFocus(els.rackInput);
    return;
  }

  lastSubmittedRack = rack.text;
  updateLastRackDisplay(rack.text);

  if (rack.length === BINGO_RACK_LEN) {
    const v = validateRack(rack.text);
    const result = search(bingoIndex, v.rack, nwlWordSet);
    const subLadder = searchAnagramLadder(nwlWords, rack);
    renderClassicBingo(result, subLadder);
  } else {
    renderAnagramLadder(searchAnagramLadder(nwlWords, rack));
  }

  bingoResultsActive = true;
  setResultsIdle(els.results, false);
  dismissInputFocus(els.rackInput);
}

/** Normalize only; results refresh on Enter. */
function onRackEdit() {
  normalizeTypedField();
}

function normalizeTypedField() {
  const next = normalizeTyped(els.rackInput.value);
  if (next !== els.rackInput.value) els.rackInput.value = next;
  return next;
}

function setCheckStatusLine(kind, word = "") {
  const el = els.checkStatus;
  el.classList.remove("is-pending", "is-valid", "is-invalid");
  el.replaceChildren();
  if (kind === "valid") {
    const wordBtn = document.createElement("button");
    wordBtn.type = "button";
    wordBtn.className = "check-status-word word-link";
    wordBtn.textContent = word;
    wordBtn.setAttribute("aria-label", `Show definition for ${word}`);
    wordBtn.addEventListener("click", () => openDefModal(word));

    const mid = document.createElement("span");
    mid.className = "check-status-prefix";
    mid.textContent = " IS ";

    const verdict = document.createElement("span");
    verdict.className = "check-status-verdict is-valid";
    verdict.textContent = "VALID";

    el.append(wordBtn, mid, verdict);
    el.classList.add("is-valid");
  } else if (kind === "invalid") {
    const prefix = document.createElement("span");
    prefix.className = "check-status-prefix";
    prefix.textContent = `${word} IS `;

    const verdict = document.createElement("span");
    verdict.className = "check-status-verdict is-invalid";
    verdict.textContent = "INVALID";

    el.append(prefix, verdict);
    el.classList.add("is-invalid");
  } else {
    el.classList.add("is-pending");
  }
}

function hideHookCapNote() {
  if (els.hookCapNote) els.hookCapNote.hidden = true;
}

/** Show short-stem disclaimer only after a 1–2 letter Enter submit. */
function showHookCapNoteForSubmitted(stem) {
  if (!els.hookCapNote) return;
  const len = String(stem || "").length;
  els.hookCapNote.hidden = !(len === 1 || len === 2);
}

function clearLastSubmitDisplay(el) {
  if (!el) return;
  el.hidden = true;
  el.replaceChildren();
  el.classList.remove("is-valid", "is-invalid", "is-clickable");
  el.removeAttribute("role");
  el.removeAttribute("tabindex");
  el.removeAttribute("aria-label");
}

function updateLastRackDisplay(text) {
  const el = els.lastRackDisplay;
  if (!el) return;
  if (!text) {
    clearLastSubmitDisplay(el);
    return;
  }
  el.hidden = false;
  el.replaceChildren();
  el.classList.remove("is-valid", "is-invalid", "is-clickable");
  el.removeAttribute("role");
  el.removeAttribute("tabindex");
  el.removeAttribute("aria-label");

  const label = document.createElement("span");
  label.className = "last-submit-label";
  label.textContent = "ANAGRAMS OF ";

  const alphagram = document.createElement("span");
  alphagram.className = "last-submit-word";
  alphagram.textContent = signature(text);

  el.append(label, alphagram);
}

function updateLastStemDisplay(stem) {
  const el = els.lastStemDisplay;
  if (!el) return;
  if (!stem) {
    clearLastSubmitDisplay(el);
    return;
  }
  const valid = Boolean(nwlWordSet && nwlWordSet.has(stem));
  el.hidden = false;
  el.replaceChildren();
  el.classList.toggle("is-valid", valid);
  el.classList.toggle("is-invalid", !valid);
  el.classList.toggle("is-clickable", valid);

  const label = document.createElement("span");
  label.className = "last-submit-label";
  label.textContent = "HOOKS TO ";

  const word = document.createElement(valid ? "button" : "span");
  if (valid) {
    word.type = "button";
    word.className = "last-submit-word word-link";
  } else {
    word.className = "last-submit-word";
  }
  word.textContent = stem;

  const mark = document.createElement("span");
  mark.className = valid ? "last-submit-mark is-valid" : "last-submit-mark is-invalid";
  mark.textContent = valid ? " (Valid)" : " (Invalid)";

  el.append(label, word, mark);
  if (valid) {
    el.setAttribute("aria-label", "Show definition for stem");
  } else {
    el.removeAttribute("aria-label");
  }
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

function setCheckStatus(kind, word = "") {
  setCheckStatusLine(kind, word);
  if (kind === "valid") applyCheckResultStyle(true);
  else if (kind === "invalid") applyCheckResultStyle(false);
  else clearCheckResultStyle();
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

function defModalWord() {
  return String(els.defModalTitle?.textContent || "")
    .trim()
    .toUpperCase();
}

/** Close modal and open Hook/Anagram with the defined word submitted. */
function jumpDefModalTo(tab) {
  const word = defModalWord();
  if (!word) return;
  defModalReturnFocus = null;
  finishCloseDefModal();

  if (tab === "hooker") {
    setTab("hooker");
    els.stemInput.value = normalizeStem(word);
    submitStem();
    return;
  }

  if (tab === "bingor") {
    setTab("bingor");
    els.rackInput.value = normalizeTyped(word);
    submitAnagram();
  }
}

function bindDefModal() {
  if (!els.defModal) return;
  els.defModalClose.addEventListener("click", () => closeDefModal());
  els.defModal.querySelector("[data-def-close]")?.addEventListener("click", () => closeDefModal());
  els.defModalHook?.addEventListener("click", () => jumpDefModalTo("hooker"));
  els.defModalAnagram?.addEventListener("click", () => jumpDefModalTo("bingor"));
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

/**
 * Clear field only when the user pointer-activates it (click/tap).
 * Browser restore-focus after tab/window return must not wipe the value.
 */
function bindClearValueOnFocus(input, onChange) {
  let armedByPointer = false;

  input.addEventListener("pointerdown", () => {
    armedByPointer = true;
  });

  input.addEventListener("focus", () => {
    if (armedByPointer && String(input.value || "").length > 0) {
      input.value = "";
      onChange();
    }
    armedByPointer = false;
    placeCaretAtEndSoon(input);
  });

  input.addEventListener("blur", () => {
    armedByPointer = false;
  });
}

function bindLastStemDefinition() {
  els.lastStemDisplay?.addEventListener("click", (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    if (!target.closest(".last-submit-word.word-link")) return;
    const stem = lastCheckedStem;
    if (!stem || !nwlWordSet?.has(stem)) return;
    openDefModal(stem);
  });
}

function clearHookResults() {
  setResultsIdle(els.hookResults, true);
  els.frontCount.textContent = "0";
  els.backCount.textContent = "0";
  els.bothCount.textContent = "0";
  els.frontBody.replaceChildren();
  els.backBody.replaceChildren();
  els.bothBody.replaceChildren();
  for (const toggle of [els.frontToggle, els.backToggle, els.bothToggle]) {
    const section = toggle?.closest(".hook-section");
    if (section) setHookSectionOpen(section, false);
  }
}


function showCheckStatusForSubmitted(word) {
  if (!word.length) {
    setCheckStatus("pending");
    return;
  }
  const valid = nwlWordSet ? nwlWordSet.has(word) : false;
  setCheckStatus(valid ? "valid" : "invalid", word);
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

function onStemEdit() {
  normalizeStemField();
  hideHookCapNote();
}

function onCheckEdit() {
  normalizeCheckField();
  if (lastCheckedWord !== null) lastCheckedWord = null;
  setCheckStatus("pending");
}

function submitStem() {
  if (!nwlWords || !nwlWordSet) return;

  const stem = normalizeStemField();

  if (!stem.length) {
    lastCheckedStem = null;
    updateLastStemDisplay("");
    hideHookCapNote();
    clearHookResults();
    dismissInputFocus(els.stemInput);
    return;
  }

  lastCheckedStem = stem;
  updateLastStemDisplay(stem);
  showHookCapNoteForSubmitted(stem);

  const { front, back, frontBack } = findHooks(stem, nwlWords);
  els.frontCount.textContent = String(front.length);
  els.backCount.textContent = String(back.length);
  els.bothCount.textContent = String(frontBack.length);

  renderHookColumn(els.frontBody, front, "No front hooks");
  renderHookColumn(els.backBody, back, "No back hooks");
  renderHookColumn(els.bothBody, frontBack, "No dual hooks");

  setResultsIdle(els.hookResults, false);
  {
    const open = !isMobileLayout();
    for (const toggle of [els.frontToggle, els.backToggle, els.bothToggle]) {
      const section = toggle?.closest(".hook-section");
      if (section) setHookSectionOpen(section, open);
    }
  }
  dismissInputFocus(els.stemInput);
}

function submitCheck() {
  if (!nwlWordSet) return;

  const word = normalizeCheckField();
  lastCheckedWord = word.length ? word : null;
  showCheckStatusForSubmitted(word);
  dismissInputFocus(els.checkInput);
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
      const section = toggle.closest(".hook-section");
      if (!section) return;
      setHookSectionOpen(section, !section.classList.contains("is-open"));
    });
  }
}

function bindAnagramToggles() {
  els.results.addEventListener("click", (event) => {
    const toggle = event.target.closest(".anagram-toggle");
    if (!toggle || !els.results.contains(toggle)) return;
    const section = toggle.closest(".anagram-section");
    if (!section) return;
    setCollapseSectionOpen(section, !section.classList.contains("is-open"));
  });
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

  if (tab !== "check") clearCheckResultStyle();

  if (tab === "check") {
    if (lastCheckedWord !== null && normalizeCheckWord(els.checkInput.value) === lastCheckedWord) {
      showCheckStatusForSubmitted(lastCheckedWord);
    } else {
      setCheckStatus("pending");
    }
  } else if (tab === "hooker") {
    if (lastCheckedStem) {
      updateLastStemDisplay(lastCheckedStem);
      showHookCapNoteForSubmitted(lastCheckedStem);
    } else {
      updateLastStemDisplay("");
      hideHookCapNote();
    }
  } else if (tab === "bingor") {
    if (lastSubmittedRack) updateLastRackDisplay(lastSubmittedRack);
    else updateLastRackDisplay("");
  }

  window.scrollTo(0, 0);
}

async function boot() {
  els.tabBingor.addEventListener("click", () => setTab("bingor"));
  els.tabHooker.addEventListener("click", () => setTab("hooker"));
  els.tabCheck.addEventListener("click", () => setTab("check"));
  bindHookToggles();
  bindAnagramToggles();
  bindDefModal();
  bindLastStemDefinition();
  setResultsIdle(els.results, true);
  setResultsIdle(els.hookResults, true);

  bindLockInput(els.rackInput, {
    normalize: normalizeTyped,
    maxLen: RACK_MAX,
    onChange: onRackEdit,
    onEnter: submitAnagram,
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
  bindClearValueOnFocus(els.checkInput, onCheckEdit);
  bindClearValueOnFocus(els.stemInput, onStemEdit);
  bindClearValueOnFocus(els.rackInput, onRackEdit);

  els.checkEnterBtn?.addEventListener("click", () => submitCheck());
  els.stemEnterBtn?.addEventListener("click", () => submitStem());
  els.rackEnterBtn?.addEventListener("click", () => submitAnagram());

  hideHookCapNote();
  updateLastStemDisplay("");
  updateLastRackDisplay("");
  setCheckStatus("pending");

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
  } catch (err) {
    console.error(err);
  }
}

boot();
