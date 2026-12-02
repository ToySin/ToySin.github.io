"use strict";

function createStudyQuestions(main, getLesson) {
  const repository = "ToySin/ToySin.github.io";
  const discussionsUrl = "https://github.com/" + repository + "/discussions";
  const giscusOrigin = "https://giscus.app";
  const category = "Q&A";
  const returnKey = "kube-go-deep-dive.discussion-return";
  const panel = document.querySelector("#question-panel");
  const status = panel.querySelector("#question-status");
  const newOnGitHub = panel.querySelector("#question-new-on-github");
  const viewOnGitHub = panel.querySelector("#question-on-github");
  const pageAnchor = { key: "lesson", label: "세션 전체", quote: "" };
  let current = null;
  let frame = null;
  let frameLoaded = false;
  let client = null;
  let appliedTerm = "";

  function decodeContext(fragment) {
    const match = /^([a-z-]+)\/q\/(lesson|(?:source|example):[1-9][0-9]*)$/.exec(fragment);
    return match ? { lessonId: match[1], anchor: match[2] } : null;
  }

  function linkedContext() {
    const linked = decodeContext(location.hash.slice(1));
    if (linked || !new URLSearchParams(location.search).has("giscus")) return linked;
    try {
      return decodeContext(sessionStorage.getItem(returnKey) || "");
    } catch {
      return null;
    }
  }

  function setStatus(message, fallback = false) {
    status.textContent = message;
    status.hidden = !message;
    newOnGitHub.hidden = !fallback;
  }

  function describeAnchor(button) {
    const key = button.dataset.questionAnchor;
    if (key === "lesson") return pageAnchor;
    const [kind, number] = key.split(":");
    const source = getLesson().guide.path?.split("#")[0].split("/").pop();
    return {
      key,
      label: (kind === "source" ? source : "예제") + " · " + number + "줄",
      quote: button.nextElementSibling.textContent.trim(),
    };
  }

  async function prepareGitHubLinks(context) {
    viewOnGitHub.href = discussionsUrl;
    const create = new URL(discussionsUrl + "/new");
    create.searchParams.set("category", "q-a");
    create.searchParams.set("title", context.term);
    const body = [
      "[" + context.title + " · " + context.anchor.label + "](" + context.backLink + ")",
      context.anchor.quote ? "> " + context.anchor.quote : "",
    ].filter(Boolean).join("\n\n");
    create.searchParams.set("body", body + "\n\n");
    newOnGitHub.href = create.href;

    // giscus uses the title's SHA-1 marker for its strict discussion lookup.
    const bytes = await crypto.subtle.digest("SHA-1", new TextEncoder().encode(context.term));
    if (current !== context) return;
    const digest = Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, "0")).join("");
    const search = new URL(discussionsUrl);
    search.searchParams.set("discussions_q", 'category:"Q&A" in:body "' + digest + '"');
    viewOnGitHub.href = search.href;
    create.searchParams.set("body", body + "\n\n<!-- sha1: " + digest + " -->\n\n");
    newOnGitHub.href = create.href;
  }

  function applyContext() {
    if (!frameLoaded || appliedTerm === current.term) return;
    appliedTerm = current.term;
    frame.contentWindow.postMessage({ giscus: { setConfig: {
      term: current.term, backLink: current.backLink, description: current.title,
    } } }, giscusOrigin);
  }

  function mount(context) {
    const backlink = document.createElement("meta");
    backlink.name = "giscus:backlink";
    backlink.content = context.backLink;
    document.head.append(backlink);
    const returning = new URLSearchParams(location.search).has("giscus");
    client = document.createElement("script");
    client.src = giscusOrigin + "/client.js";
    client.crossOrigin = "anonymous";
    Object.assign(client.dataset, {
      repo: repository,
      repoId: "R_kgDOVI8eHw",
      category,
      categoryId: "DIC_kwDOVI8eH84DMcXV",
      mapping: "specific",
      term: context.term,
      strict: "1",
      reactionsEnabled: "0",
      emitMetadata: "0",
      inputPosition: "bottom",
      theme: "light",
      lang: "ko",
    });
    appliedTerm = context.term;
    client.addEventListener("load", () => {
      frame = panel.querySelector("iframe.giscus-frame");
      if (!frame) {
        setStatus("공개 질문을 불러오지 못했습니다.", true);
        return;
      }
      frame.title = "공개 질문과 답변";
      frame.addEventListener("load", () => {
        frameLoaded = true;
        if (status.textContent === "공개 질문을 불러오는 중입니다.") setStatus("");
        applyContext();
      }, { once: true });
      if (returning) {
        history.replaceState(history.state, "", "#" + current.fragment);
      }
    }, { once: true });
    client.addEventListener("error", () => {
      client.remove();
      client = null;
      backlink.remove();
      setStatus("공개 질문을 불러오지 못했습니다.", true);
    }, { once: true });
    panel.querySelector(".question-content").append(client);
  }

  window.addEventListener("message", event => {
    if (event.origin !== giscusOrigin || event.source !== frame?.contentWindow) return;
    const data = event.data?.giscus;
    if (data?.resizeHeight && status.textContent === "공개 질문을 불러오는 중입니다.") setStatus("");
    if (typeof data?.error !== "string") return;
    if (data.error.includes("Discussion not found")) setStatus("");
    else if (data.error.includes("not installed")) {
      setStatus("블로그 안에서 작성하려면 이 저장소에 giscus 연결이 필요합니다.", true);
    } else if (!/Bad credentials|Invalid state value|State has expired/.test(data.error)) {
      setStatus("공개 질문을 불러오지 못했습니다.", true);
    }
  });

  function open(anchor) {
    const lesson = getLesson();
    if (!lesson) return;
    const fragment = lesson.id + "/q/" + anchor.key;
    const link = new URL("https://toysin.github.io/kube-go-deep-dive/");
    link.hash = fragment;
    const context = {
      anchor, fragment, backLink: link.href,
      title: lesson.number + " · " + lesson.title,
      term: "Go × Kubernetes · " + lesson.id + " · " + anchor.key,
    };
    const scopeChanged = current?.term !== context.term;
    current = context;
    try {
      sessionStorage.setItem(returnKey, fragment);
    } catch {
      // The thread still works for a direct visit without session storage.
    }
    panel.querySelector("#question-lesson").textContent = context.title;
    panel.querySelector("#question-scope-label").textContent = anchor.label;
    panel.querySelector('[data-action="all"]').hidden = anchor.key === "lesson";
    const quote = panel.querySelector("#question-quote");
    quote.textContent = anchor.quote;
    quote.hidden = !anchor.quote;
    if (!panel.open) panel.showModal();
    if (scopeChanged || !client) {
      panel.querySelector(".question-content").scrollTop = 0;
      setStatus("공개 질문을 불러오는 중입니다.");
      prepareGitHubLinks(context).catch(() => {});
    }
    if (!client) mount(context);
    else applyContext();
  }

  function openLinked(key) {
    const button = Array.from(main.querySelectorAll("[data-question-anchor]"))
      .find(candidate => candidate.dataset.questionAnchor === key);
    open(button ? describeAnchor(button) : pageAnchor);
  }

  main.addEventListener("click", event => {
    const button = event.target.closest("[data-question-anchor]");
    if (button) open(describeAnchor(button));
  });
  panel.querySelector('[data-action="close"]').addEventListener("click", () => panel.close());
  panel.querySelector('[data-action="all"]').addEventListener("click", () => open(pageAnchor));

  return { linkedContext, openLinked, close: () => { if (panel.open) panel.close(); } };
}
