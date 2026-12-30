"use strict";

const canvas = document.getElementById("unity-canvas");
const loading = document.getElementById("loading");
const progress = document.getElementById("launch-progress");
const errorPanel = document.getElementById("launch-error");
const retry = document.getElementById("retry");
const status = document.getElementById("loading-status");
const percent = document.getElementById("percentage");
const bar = document.getElementById("progressbar");
const fill = document.getElementById("progress-fill");
let failureDisplayed = false;
let lastPercent = 0;

retry.addEventListener("click", () => location.reload());
canvas.addEventListener("pointerdown", () => canvas.focus({ preventScroll: true }));
canvas.addEventListener("contextmenu", event => event.preventDefault());

function selectDefaultJourney() {
  const url = new URL(location.href);
  const entries = url.searchParams.getAll("journey");
  const valid = value => value === "1" || value === "2" || value === "3";
  const requested = entries[0];
  let last;
  try { last = localStorage.getItem("echo-valley.journey"); } catch { /* Use the first journey. */ }
  const slot = valid(requested) ? requested : valid(last) ? last : "1";
  if (entries.length === 1 && url.search.slice(1).split("&").includes("journey=" + slot)) return;
  const fields = url.search.slice(1).split("&").filter(field => field && !new URLSearchParams(field).has("journey"));
  fields.push("journey=" + slot);
  const search = "?" + fields.join("&");
  if (url.search === search) return;
  history.replaceState(history.state, "", url.pathname + search + url.hash);
}

function showError(heading, guidance, detail = "") {
  if (failureDisplayed) return;
  failureDisplayed = true;
  canvas.inert = true;
  progress.hidden = true;
  const details = document.getElementById("error-detail");
  document.getElementById("error-heading").textContent = heading;
  document.getElementById("error-message").textContent = guidance;
  details.textContent = detail;
  details.hidden = !detail;
  errorPanel.hidden = false;
  if (!loading.isConnected) canvas.after(loading);
  retry.focus({ preventScroll: true });
}

function setStatus(message) {
  if (status.textContent !== message) status.textContent = message;
}

function setProgress(value) {
  if (failureDisplayed || !Number.isFinite(value)) return;
  const next = Math.min(99, Math.max(0, Math.floor(value * 100)));
  if (next < lastPercent) return;
  lastPercent = next;
  setStatus(next >= 95 ? "正在初始化游戏" : "正在读取游戏资源");
  const label = next + "%";
  percent.textContent = label;
  bar.setAttribute("aria-valuenow", String(next));
  fill.style.width = label;
}

function errorText(error) {
  return String(error?.message || error || "").slice(0, 700);
}

function unityMessage(message, type) {
  if (type === "error") {
    showError("游戏运行出错", "可重新加载游戏。若再次出现，请保留下面的错误信息。", errorText(message));
  } else if (type === "warning") {
    console.warn(message);
  }
}

function loadScript(url) {
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = url;
    script.onload = resolve;
    script.onerror = () => reject(new Error("无法读取 " + new URL(url).pathname));
    document.head.append(script);
  });
}

async function start() {
  if (location.protocol === "file:") {
    showError("请通过启动脚本打开游戏", "返回游戏目录，双击「启动风起千屿.bat」。");
    return;
  }
  selectDefaultJourney();

  let build;
  try {
    const response = await fetch("Build/manifest.json", { cache: "no-store" });
    if (!response.ok) throw new Error("Build/manifest.json · HTTP " + response.status);
    build = await response.json();
    if (!/^[a-f0-9]{16}$/.test(build.revision) || build.format !== 1) {
      throw new Error("无法识别构建清单。");
    }
  } catch (error) {
    showError("电脑游戏文件未就绪", "请确认游戏文件已经完整装配或解压，再重新加载。", errorText(error));
    return;
  }

  try {
    const buildRoot = new URL("Build/" + build.revision + "/", location.href);
    const buildUrl = name => {
      if (typeof name !== "string" || !/^[A-Za-z0-9_-][A-Za-z0-9_.-]*$/.test(name)) {
        throw new Error("构建清单中的文件名无效。");
      }
      return new URL(name, buildRoot).href;
    };
    const config = {
      dataUrl: buildUrl(build.data),
      frameworkUrl: buildUrl(build.framework),
      codeUrl: buildUrl(build.code),
      streamingAssetsUrl: new URL("StreamingAssets/", location.href).href,
      companyName: "奶家",
      productName: "风起千屿",
      productVersion: build.version,
      devicePixelRatio: Math.min(window.devicePixelRatio || 1, 2),
      showBanner: unityMessage
    };
    if (build.symbols) config.symbolsUrl = buildUrl(build.symbols);

    setStatus("正在启动游戏引擎");
    await loadScript(buildUrl(build.loader));
    if (typeof window.createUnityInstance !== "function") throw new Error("找不到 Unity WebGL 加载入口。");
    await window.createUnityInstance(canvas, config, setProgress);
    if (failureDisplayed) return;
    loading.remove();
    canvas.inert = false;
    canvas.focus({ preventScroll: true });
  } catch (error) {
    showError("游戏启动失败", "请重新加载。若仍失败，请检查游戏文件，或换用开启硬件加速的新版浏览器。", errorText(error));
  }
}

async function enterWithSaveLease() {
  // All journey slots and presentation settings share one IndexedDB-backed
  // Unity preferences file. A second window may play but must not flush a
  // stale copy over the first. The lifetime is the actual page, not a timer.
  globalThis.tideWriteAccess = false;
  if (location.protocol === "file:") return start();
  // A legacy return carries the party and the exact site in a one-shot record
  // on this tab. Starting Unity in read-only mode would consume that record.
  const returning = new URL(location.href).searchParams.get("road") === "west";
  function withoutWriter(busy) {
    if (!returning) return start();
    showError(busy ? "另一页正在记录旅程" : "浏览器暂时无法保存旅程",
      busy ? "请保留本页，先在另一游戏页保存并关闭它。回到这里，在离开原旅程后十分钟内点「重新加载」，带回队伍和落脚点。"
           : "请保留本页，确认浏览器允许本机保存并支持 Web Locks，再点「重新加载」。原旅程的进度仍在原来的旅程编号下。");
  }
  if (!globalThis.navigator?.locks?.request) return withoutWriter(false);
  let launched = false;
  try {
    await navigator.locks.request("milkwa-tide-player-v2", {ifAvailable:true}, async lease => {
      launched = true;
      if (!lease) return withoutWriter(true);
      globalThis.tideWriteAccess = true;
      let release;
      const hold = new Promise(done => { release = done; });
      window.addEventListener("pagehide", () => {
        globalThis.tideWriteAccess = false;
        release();
      }, {once:true});
      window.addEventListener("pageshow", event => {
        if (event.persisted) location.reload();
      });
      await start();
      if (!failureDisplayed) await hold;
    });
  } catch (error) {
    if (!launched) return withoutWriter(false);
    showError("暂时无法开始旅程", "关闭其他游戏标签后重新加载。", errorText(error));
  }
}
enterWithSaveLease();
