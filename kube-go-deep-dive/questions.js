"use strict";

function createStudyQuestions(main, getLesson, escapeHtml) {
  const panel = document.querySelector("#question-panel");
  const form = panel.querySelector("#question-form");
  const text = panel.querySelector("#question-text");
  const threadList = panel.querySelector("#question-threads");
  const formStatus = panel.querySelector("#question-form-status");
  const syncStatus = panel.querySelector("#question-sync-status");
  const syncHelp = panel.querySelector("#question-sync-help");
  const importInput = panel.querySelector("#question-import");
  const actionButton = action => panel.querySelector('[data-action="' + action + '"]');
  const storageKey = "kube-go-deep-dive.review.v1";
  const pickerAvailable = typeof window.showDirectoryPicker === "function";
  const pageAnchor = { key: "lesson", label: "세션 전체" };
  const drafts = new Map();
  const dates = new Intl.DateTimeFormat("ko-KR", { dateStyle: "short", timeStyle: "short" });
  let selected = pageAnchor;
  let replyTo = "";
  let directory = null;
  let permission = "prompt";
  let queue = Promise.resolve();
  let cache = { threads: [], replies: [] };
  let localSaved = true;

  const validMessage = value => value && typeof value.id === "string" && value.id &&
    typeof value.text === "string" && value.text.trim() && Number.isFinite(Date.parse(value.createdAt));
  const validThread = value => value && typeof value.id === "string" && value.id &&
    typeof value.lessonId === "string" && typeof value.anchor?.label === "string" &&
    /^(lesson|(?:source|example):[1-9][0-9]*)$/.test(value.anchor.key) &&
    (value.anchor.quote === undefined || typeof value.anchor.quote === "string") &&
    Array.isArray(value.messages) && value.messages.length > 0 && value.messages.every(validMessage);
  const validReply = value => validMessage(value) && typeof value.threadId === "string" && value.threadId;

  function parsePacket(raw, key) {
    const data = JSON.parse(raw);
    if (data?.version !== 1 || !Array.isArray(data[key]) ||
        !data[key].every(key === "threads" ? validThread : validReply)) {
      throw new Error("Invalid review file");
    }
    return data[key];
  }

  function mergeMessages(first, second) {
    return [...new Map([...first, ...second].map(message => [message.id, message])).values()]
      .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
  }

  function mergeThreads(first, second) {
    const result = new Map(first.map(thread => [thread.id, thread]));
    for (const thread of second) {
      const prior = result.get(thread.id);
      result.set(thread.id, prior
        ? { ...prior, messages: mergeMessages(prior.messages, thread.messages) }
        : thread);
    }
    return [...result.values()];
  }

  function loadLocal() {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) || "{}");
      return {
        threads: Array.isArray(saved.threads) ? saved.threads.filter(validThread) : [],
        replies: Array.isArray(saved.replies) ? saved.replies.filter(validReply) : [],
      };
    } catch {
      return { threads: [], replies: [] };
    }
  }

  function updateCache(data) {
    const saved = loadLocal();
    cache = {
      threads: mergeThreads(mergeThreads(saved.threads, cache.threads), data.threads || []),
      replies: mergeMessages(mergeMessages(saved.replies, cache.replies), data.replies || []),
    };
    try {
      const raw = JSON.stringify(cache);
      if (localStorage.getItem(storageKey) !== raw) localStorage.setItem(storageKey, raw);
      localSaved = true;
    } catch {
      localSaved = false;
    }
    updateMarkers();
    if (panel.open) renderThreads();
  }

  function threadsForLesson() {
    return cache.threads.filter(thread => thread.lessonId === getLesson()?.id);
  }

  function updateMarkers() {
    const threads = threadsForLesson();
    const counts = new Map();
    for (const thread of threads) counts.set(thread.anchor.key, (counts.get(thread.anchor.key) || 0) + 1);
    main.querySelectorAll("[data-question-anchor]").forEach(button => {
      const key = button.dataset.questionAnchor;
      if (key === "lesson") {
        button.textContent = threads.length ? "질문 메모 " + threads.length : "질문 메모";
        return;
      }
      const count = counts.get(key) || 0;
      const label = button.textContent + "줄 질문" + (count ? " " + count + "개" : "");
      button.setAttribute("aria-label", label);
      button.title = label;
      button.toggleAttribute("data-has-questions", count > 0);
    });
  }

  function lineButton(key) {
    return main.querySelector('[data-question-anchor="' + CSS.escape(key) + '"]');
  }

  function describeAnchor(button) {
    const key = button.dataset.questionAnchor;
    if (key === "lesson") return pageAnchor;
    const [kind, line] = key.split(":");
    const sourceFile = getLesson().guide.path?.split("#")[0].split("/").pop();
    const label = kind === "source" ? sourceFile + " · " + line + "줄" : "예제 · " + line + "줄";
    return { key, label, quote: button.nextElementSibling.textContent.trim() };
  }

  function renderThreads() {
    const all = threadsForLesson();
    const list = selected.key === "lesson" ? all : all.filter(thread => thread.anchor.key === selected.key);
    panel.querySelector("#question-scope-label").textContent =
      (selected.key === "lesson" ? "세션 질문" : selected.label) + " · " + list.length;
    actionButton("all").hidden = selected.key === "lesson";
    const quote = panel.querySelector("#question-quote");
    quote.textContent = selected.quote || "";
    quote.hidden = !selected.quote;
    threadList.innerHTML = list.map(thread => {
      const answers = cache.replies.filter(reply => reply.threadId === thread.id);
      const messages = [
        ...thread.messages.map(message => ({ ...message, answer: false })),
        ...answers.map(message => ({ ...message, answer: true })),
      ].sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
      const waiting = !messages.at(-1).answer;
      const anchorLabel = escapeHtml(thread.anchor.label);
      const anchor = thread.anchor.key !== "lesson" && lineButton(thread.anchor.key)
        ? '<button type="button" class="question-anchor-link" data-action="jump" data-anchor="' +
          escapeHtml(thread.anchor.key) + '">' + anchorLabel + '</button>'
        : '<strong>' + anchorLabel + '</strong>';
      return `<article class="question-thread">
        <header class="question-thread-header">${anchor}<span>${waiting ? "답변 대기" : "답변 있음"}</span></header>
        ${messages.map(message => `<div class="question-message${message.answer ? " answer" : ""}">
          <p class="question-message-meta"><strong>${message.answer ? "Codex" : "나"}</strong> ·
            <time datetime="${escapeHtml(message.createdAt)}">${dates.format(new Date(message.createdAt))}</time></p>
          <p>${escapeHtml(message.text)}</p>
        </div>`).join("")}
        <footer class="question-thread-footer"><button type="button" class="question-button" data-action="reply" data-thread="${escapeHtml(thread.id)}">추가 질문</button></footer>
      </article>`;
    }).join("") || '<p class="question-empty">아직 질문이 없습니다.</p>';
  }

  function draftKey() {
    return [getLesson()?.id, selected.key, replyTo].join("|");
  }

  function updateComposer() {
    const thread = threadsForLesson().find(candidate => candidate.id === replyTo);
    panel.querySelector("#question-compose-label").textContent =
      thread ? thread.anchor.label + "에 추가 질문" : "새 질문";
    actionButton("cancel-reply").hidden = !thread;
    text.value = drafts.get(draftKey()) || "";
    formStatus.textContent = "";
  }

  function setScope(anchor) {
    selected = anchor;
    replyTo = "";
    renderThreads();
    updateComposer();
    panel.querySelector(".question-content").scrollTop = 0;
  }

  main.addEventListener("click", event => {
    const button = event.target.closest("[data-question-anchor]");
    const lesson = getLesson();
    if (!button || !lesson) return;
    panel.querySelector("#question-lesson").textContent = lesson.number + " · " + lesson.title;
    setScope(describeAnchor(button));
    if (!panel.open) panel.showModal();
    if (permission === "granted") sync(false);
  });

  text.addEventListener("input", () => drafts.set(draftKey(), text.value));
  form.addEventListener("submit", event => {
    event.preventDefault();
    const value = text.value.trim();
    const lesson = getLesson();
    if (!lesson) return;
    if (!value) {
      formStatus.textContent = "질문 내용을 입력해 주세요.";
      text.focus();
      return;
    }
    const message = { id: crypto.randomUUID(), text: value, createdAt: new Date().toISOString() };
    const existing = threadsForLesson().find(thread => thread.id === replyTo);
    const thread = existing ? { ...existing, messages: [message] } : {
      id: crypto.randomUUID(), lessonId: lesson.id, anchor: selected, messages: [message],
    };
    updateCache({ threads: [thread] });
    drafts.delete(draftKey());
    replyTo = "";
    updateComposer();
    formStatus.textContent = localSaved ? "질문을 저장했습니다." : "현재 탭에 저장했습니다. 파일로 내보낼 수 있습니다.";
    if (permission === "granted") sync(true);
  });

  function serialized(key, records) {
    return JSON.stringify({ version: 1, [key]: records }, null, 2) + "\n";
  }

  function setSyncStatus(message) {
    actionButton("connect").hidden = !pickerAvailable || permission === "granted";
    actionButton("connect").textContent = directory ? "폴더 접근 다시 허용" : "리뷰 폴더 연결";
    actionButton("refresh").hidden = permission !== "granted";
    actionButton("choose-folder").hidden = !pickerAvailable || !directory;
    syncHelp.hidden = permission === "granted";
    syncStatus.textContent = message || (permission === "granted"
      ? "연결됨 · " + directory.name
      : "이 브라우저에 저장");
  }

  function rememberFolder(mode, handle) {
    return new Promise((resolve, reject) => {
      const open = indexedDB.open("kube-go-study-review", 1);
      open.onupgradeneeded = () => open.result.createObjectStore("settings");
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const db = open.result;
        const tx = db.transaction("settings", mode);
        const store = tx.objectStore("settings");
        const request = mode === "readwrite" ? store.put(handle, "folder") : store.get("folder");
        tx.oncomplete = () => { db.close(); resolve(request.result); };
        tx.onabort = () => { db.close(); reject(tx.error); };
      };
    });
  }

  async function readPacket(folder, filename, key) {
    let handle;
    try {
      handle = await folder.getFileHandle(filename);
    } catch (error) {
      if (error.name === "NotFoundError") return [];
      throw error;
    }
    let raw;
    try {
      raw = await (await handle.getFile()).text();
    } catch (error) {
      // A file replaced during the read can invalidate its previous snapshot.
      if (error.name !== "NotReadableError") throw error;
      const current = await folder.getFileHandle(filename);
      raw = await (await current.getFile()).text();
    }
    return parsePacket(raw, key);
  }

  function sync(write) {
    const folder = directory;
    if (!folder) return queue;
    const work = async () => {
      if (folder !== directory) return;
      permission = await folder.queryPermission({ mode: "readwrite" });
      if (permission !== "granted") {
        setSyncStatus("리뷰 폴더 접근을 다시 허용해 주세요.");
        return;
      }
      const threads = await readPacket(folder, "questions.json", "threads");
      updateCache({ threads });
      const next = serialized("threads", cache.threads);
      if (write && next !== serialized("threads", threads)) {
        const file = await folder.getFileHandle("questions.json", { create: true });
        const writable = await file.createWritable();
        await writable.write(next);
        await writable.close();
      }
      const replies = await readPacket(folder, "replies.json", "replies");
      updateCache({ replies });
      setSyncStatus();
    };
    queue = queue.then(() => navigator.locks
      ? navigator.locks.request("kube-go-study-review-files", work)
      : work()).catch(() => {
      setSyncStatus("리뷰 파일을 읽거나 쓰지 못했습니다. 브라우저에 저장된 질문은 내보낼 수 있습니다.");
    });
    return queue;
  }

  async function chooseFolder() {
    try {
      const folder = await window.showDirectoryPicker({ id: "kube-go-review", mode: "readwrite" });
      directory = folder;
      permission = "prompt";
      setSyncStatus();
      await rememberFolder("readwrite", folder).catch(() => {});
      await sync(true);
    } catch (error) {
      if (error.name !== "AbortError") setSyncStatus("리뷰 폴더를 연결하지 못했습니다.");
    }
  }

  async function connect() {
    if (!directory) return chooseFolder();
    try {
      await directory.requestPermission({ mode: "readwrite" });
      await sync(true);
    } catch {
      setSyncStatus("리뷰 폴더 접근을 다시 허용해 주세요.");
    }
  }

  function exportQuestions() {
    const url = URL.createObjectURL(new Blob([serialized("threads", cache.threads)], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "questions.json";
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  importInput.addEventListener("change", async () => {
    const file = importInput.files[0];
    importInput.value = "";
    if (!file) return;
    try {
      const raw = await file.text();
      const key = Array.isArray(JSON.parse(raw)?.threads) ? "threads" : "replies";
      updateCache({ [key]: parsePacket(raw, key) });
      setSyncStatus(key === "threads" ? "질문 파일을 불러왔습니다." : "답변 파일을 불러왔습니다.");
      if (key === "threads" && permission === "granted") sync(true);
    } catch {
      setSyncStatus("질문 또는 답변 JSON 파일을 확인해 주세요.");
    }
  });

  const actions = {
    close: () => panel.close(),
    connect,
    "choose-folder": chooseFolder,
    refresh: () => sync(true),
    export: exportQuestions,
    import: () => importInput.click(),
    all: () => setScope(pageAnchor),
    reply: button => {
      replyTo = button.dataset.thread;
      updateComposer();
      text.focus();
    },
    "cancel-reply": () => {
      replyTo = "";
      updateComposer();
      text.focus();
    },
    jump: button => {
      const line = lineButton(button.dataset.anchor);
      panel.close();
      line?.scrollIntoView({ block: "center", inline: "nearest" });
      line?.focus({ preventScroll: true });
    },
  };
  panel.addEventListener("click", event => {
    const button = event.target.closest("[data-action]");
    if (button) actions[button.dataset.action]?.(button);
  });
  window.addEventListener("storage", event => {
    if (event.key !== storageKey) return;
    cache = loadLocal();
    updateMarkers();
    if (panel.open) renderThreads();
  });
  window.addEventListener("focus", () => { if (directory) sync(false); });

  cache = loadLocal();
  setSyncStatus();
  if (!pickerAvailable) {
    syncHelp.textContent = "파일 메뉴에서 질문을 내보내고 Codex의 답변 JSON을 가져올 수 있습니다.";
  } else {
    rememberFolder("readonly").then(folder => {
      if (!folder || directory) return;
      directory = folder;
      return sync(true);
    }).catch(() => {});
  }
  return { updateMarkers, close: () => { if (panel.open) panel.close(); } };
}
