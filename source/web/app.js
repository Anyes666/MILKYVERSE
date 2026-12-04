(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const icons = {
    bone: '<path d="M8.8 15.2 15.2 8.8a3 3 0 0 1 2.5-4.9 2.3 2.3 0 0 1 2.3 2.3 2.3 2.3 0 0 1 2 2.3 3 3 0 0 1-4.9 2.3l-6.3 6.4a3 3 0 0 1-2.5 4.7A2.3 2.3 0 0 1 6 19.8a2.3 2.3 0 0 1-2-2.3 3 3 0 0 1 4.8-2.3Z" transform="translate(-1 -1)"/>',
    image:
      '<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="8.5" cy="9" r="1.4"/><path d="m4 17 5-5 3.5 3.3 3.4-3.6 5 5.2"/>',
    download:
      '<path d="M12 3v11m-4-4 4 4 4-4M4 15v4a1.5 1.5 0 0 0 1.5 1.5h13A1.5 1.5 0 0 0 20 19v-4"/>',
    orbit:
      '<ellipse cx="12" cy="12" rx="10" ry="4.8" transform="rotate(-32 12 12)"/><path d="M8.1 4.7a7.5 7.5 0 0 1 10.2 9.5m-2.7 4.9A7.5 7.5 0 0 1 5.5 9.6"/>',
    expand: '<path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/>',
    collapse: '<path d="M9 4v5H4m16 0h-5V4m0 16v-5h5M4 15h5v5"/>',
    play: '<path d="m8 4.8 11 7.2-11 7.2z"/>',
    pause: '<path d="M8 5v14m8-14v14" stroke-width="2.6"/>',
    minus: '<path d="M5 12h14"/>',
    plus: '<path d="M5 12h14m-7-7v14"/>',
    reset: '<path d="M4.2 10a8 8 0 1 1 1.3 7.2M4 4.8V10h5.3"/>',
    close: '<path d="m6 6 12 12M18 6 6 18"/>',
    check: '<path d="m5 12 4 4L19 6"/>',
    hand: '<path d="M8 12V6.3a1.5 1.5 0 0 1 3 0v4.2-6a1.5 1.5 0 0 1 3 0v6-4.2a1.4 1.4 0 0 1 2.8 0v4.9-2.4a1.4 1.4 0 0 1 2.8 0v5.8c0 4.1-2.2 6.1-5.8 6.1h-.8c-2.5 0-4.1-1.2-5.5-3.1L4.6 14a1.5 1.5 0 0 1 2.2-2l2.3 2.3"/>',
  };
  function icon(name) {
    return `<svg class="icon" aria-hidden="true" viewBox="0 0 24 24">${icons[name]}</svg>`;
  }
  for (const el of document.querySelectorAll("i[data-icon]"))
    el.innerHTML = icon(el.dataset.icon);
  const dialog = $("reference-dialog");
  $("reference-open").addEventListener("click", () => dialog.showModal());
  $("reference-close").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (e) => {
    if (e.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    if (
      e.clientX < box.left ||
      e.clientX > box.right ||
      e.clientY < box.top ||
      e.clientY > box.bottom
    )
      dialog.close();
  });

  const raw = atob($("asset").textContent.trim());
  const file = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) file[i] = raw.charCodeAt(i);
  $("download").addEventListener("click", () => {
    const url = URL.createObjectURL(
      new Blob([file], { type: "model/gltf-binary" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "叉腰小黄-骨骼动作.glb";
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  });

  const stage = $("stage");
  let canvas = $("viewport"),
    model,
    renderer;
  function fail(error) {
    const message = $("stage-error");
    message.textContent = "三维视图加载失败，可下载模型在 Blender 中打开。";
    message.hidden = false;
    console.error(error);
  }
  try {
    model = CharacterRenderer.readModel(file.buffer);
    renderer = CharacterRenderer.create(canvas, model);
    canvas = renderer.canvas;
  } catch (error) {
    fail(error);
    return;
  }

  const rad = Math.PI / 180,
    clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const home = { yaw: -13 * rad, pitch: 5.5 * rad, zoom: 1 };
  const presets = {
    front: [0, 0],
    back: [180, 0],
    left: [-90, 0],
    right: [90, 0],
    top: [0, 90],
    bottom: [0, -90],
  };
  const labels = {
    front: "正面",
    back: "背面",
    left: "左侧",
    right: "右侧",
    top: "顶面",
    bottom: "底面",
    free: "自由视角",
  };
  const camera = { ...home };
  let spin = false,
    selected = "free",
    animation = null,
    frameId = 0,
    lastTime = 0,
    width = 1,
    height = 1;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const motion = createMotionControls(
    model.rig,
    icon,
    invalidate,
    reduced.matches,
  );
  const tiles = Array.from(document.querySelectorAll(".tile"));
  const zoomMin = 0.6,
    zoomMax = 2.6;
  const normalAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  function setView(name) {
    selected = name;
    $("view-name").textContent = labels[name];
    for (const tile of tiles)
      tile.setAttribute("aria-pressed", String(tile.dataset.view === name));
  }
  function setSpin(on) {
    spin = on;
    const button = $("spin");
    button.setAttribute("aria-pressed", String(on));
    button.querySelector("i").innerHTML = icon(on ? "pause" : "play");
    button.querySelector("span").textContent = on ? "暂停旋转" : "自动旋转";
    button.title = on ? "暂停旋转" : "自动旋转";
    if (on) {
      animation = null;
      setView("free");
      lastTime = 0;
      invalidate();
    }
  }
  function zoomTo(value) {
    camera.zoom = clamp(value, zoomMin, zoomMax);
    if (animation) {
      animation.from.zoom = camera.zoom;
      animation.to.zoom = camera.zoom;
    }
    invalidate();
  }
  function drawShadow(frame, pitch) {
    const { unit, centerY, basis } = frame;
    const fade = clamp((pitch + 0.07) / 0.16, 0, 1);
    const shadow = (id, x, z, w, h, alpha) => {
      const node = $(id),
        dx = basis[0] * x + basis[3] * -1.41 + basis[6] * z,
        dy = basis[1] * x + basis[4] * -1.41 + basis[7] * z;
      node.style.left = `${width / 2 + dx * unit}px`;
      node.style.top = `${centerY - dy * unit + 1}px`;
      node.style.width = `${w * unit}px`;
      node.style.height = `${h * unit}px`;
      node.style.opacity = String(fade * alpha);
    };
    const tilt = Math.abs(Math.sin(pitch)),
      side = Math.abs(Math.sin(camera.yaw));
    const left = model.rig?.joint("Foot.R") || [-0.46, 0.145, 0];
    const right = model.rig?.joint("Foot.L") || [0.46, 0.145, 0];
    const gap = Math.max(0, Math.min(left[1], right[1]) - 0.145);
    shadow(
      "shadow-wide",
      0.12 + (left[0] + right[0]) / 2,
      -0.09 + (left[2] + right[2]) / 2,
      2.32 - side * 0.25 + 0.45 * gap,
      0.18 + 0.92 * tilt + 0.16 * gap,
      0.82 / (1 + 1.6 * gap),
    );
    for (const [id, foot] of [
      ["shadow-left", left],
      ["shadow-right", right],
    ])
      shadow(
        id,
        foot[0],
        foot[2],
        0.68 + 0.1 * side,
        0.062 + 0.5 * tilt,
        0.72 * Math.exp(-9 * Math.max(0, foot[1] - 0.145)),
      );
  }
  function draw() {
    const basis = CharacterRenderer.getBasis(camera.yaw, camera.pitch);
    const unit =
      (motion.active
        ? Math.min((height * 0.725) / 2.98, (width * 0.91) / 3.45)
        : Math.min((height * 0.735) / 2.837, (width * 0.84) / 2.56)) *
      camera.zoom;
    const frame = { width, height, unit, centerY: height * 0.475, basis };
    renderer.render(frame);
    motion.drawSkeleton(frame);
    drawShadow(frame, camera.pitch);
    $("poster").hidden = true;
    const az = Math.round(normalAngle(camera.yaw) / rad),
      el = Math.round(camera.pitch / rad);
    const signed = (n) => (n < 0 ? "−" + Math.abs(n) : String(n));
    const angleLabel = `水平 ${signed(az)}°<em>/</em>仰角 ${signed(el)}°`;
    if ($("angle-info").innerHTML !== angleLabel)
      $("angle-info").innerHTML = angleLabel;
    const zoomLabel = Math.round(camera.zoom * 100) + "%";
    if ($("zoom-value").textContent !== zoomLabel)
      $("zoom-value").textContent = zoomLabel;
    $("zoom-in").disabled = camera.zoom >= zoomMax - 0.0001;
    $("zoom-out").disabled = camera.zoom <= zoomMin + 0.0001;
  }
  function tick(time) {
    frameId = 0;
    const dt = lastTime ? Math.min((time - lastTime) / 1000, 0.08) : 0;
    lastTime = time;
    if (animation) {
      const t = clamp((time - animation.time) / animation.duration, 0, 1),
        s = t * t * (3 - 2 * t);
      camera.yaw =
        animation.from.yaw + (animation.to.yaw - animation.from.yaw) * s;
      camera.pitch =
        animation.from.pitch + (animation.to.pitch - animation.from.pitch) * s;
      camera.zoom =
        animation.from.zoom + (animation.to.zoom - animation.from.zoom) * s;
      if (t === 1) animation = null;
    } else if (spin) {
      camera.yaw = normalAngle(camera.yaw + dt * 0.44);
    }
    motion.sample(time);
    draw();
    if (spin || animation || motion.playing) invalidate();
  }
  function invalidate() {
    if (!frameId && !document.hidden) frameId = requestAnimationFrame(tick);
  }
  function travel(yaw, pitch, zoom, name) {
    setSpin(false);
    setView(name);
    const to = { yaw: camera.yaw + normalAngle(yaw - camera.yaw), pitch, zoom };
    if (reduced.matches) {
      Object.assign(camera, to);
      animation = null;
    } else
      animation = {
        from: { ...camera },
        to,
        time: performance.now(),
        duration: 360,
      };
    invalidate();
  }
  function reset() {
    travel(home.yaw, home.pitch, home.zoom, "free");
  }
  for (const tile of tiles)
    tile.addEventListener("click", () => {
      const name = tile.dataset.view,
        [a, b] = presets[name];
      travel(a * rad, b * rad, camera.zoom, name);
    });
  $("spin").addEventListener("click", () => setSpin(!spin));
  $("reset").addEventListener("click", reset);
  $("zoom-in").addEventListener("click", () => zoomTo(camera.zoom * 1.2));
  $("zoom-out").addEventListener("click", () => zoomTo(camera.zoom / 1.2));

  const pointers = new Map();
  let pinch = 0,
    moved = false;
  const distance = () => {
    const [a, b] = Array.from(pointers.values());
    return Math.hypot(a.x - b.x, a.y - b.y);
  };
  stage.addEventListener("pointerdown", (e) => {
    if (e.target !== canvas || (e.pointerType === "mouse" && e.button !== 0))
      return;
    if (animation) {
      animation = null;
      setView("free");
    }
    setSpin(false);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    canvas.setPointerCapture(e.pointerId);
    canvas.classList.add("grabbing");
    canvas.focus({ preventScroll: true });
    if (pointers.size === 2) pinch = distance();
    moved = false;
  });
  stage.addEventListener("pointermove", (e) => {
    const old = pointers.get(e.pointerId);
    if (!old) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 1) {
      const dx = e.clientX - old.x,
        dy = e.clientY - old.y;
      if (!dx && !dy) return;
      if (!moved) setView("free");
      moved = true;
      camera.yaw = normalAngle(camera.yaw - dx * 0.009);
      camera.pitch = clamp(
        camera.pitch + dy * 0.009,
        -Math.PI / 2,
        Math.PI / 2,
      );
      invalidate();
    } else if (pointers.size === 2) {
      const next = distance();
      if (pinch > 3 && next > 3) zoomTo((camera.zoom * next) / pinch);
      pinch = next;
    }
  });
  function release(e) {
    pointers.delete(e.pointerId);
    if (pointers.size < 2) pinch = 0;
    if (!pointers.size) canvas.classList.remove("grabbing");
  }
  for (const name of ["pointerup", "pointercancel", "lostpointercapture"])
    stage.addEventListener(name, release);
  stage.addEventListener(
    "wheel",
    (e) => {
      if (e.target !== canvas) return;
      e.preventDefault();
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? height : 1;
      zoomTo(
        camera.zoom * Math.exp(-clamp(e.deltaY * unit, -240, 240) * 0.0018),
      );
    },
    { passive: false },
  );
  stage.addEventListener("keydown", (e) => {
    if (e.target !== canvas) return;
    if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) {
      e.preventDefault();
      animation = null;
      setView("free");
      setSpin(false);
      const step = (e.shiftKey ? 2 : 10) * rad;
      if (e.key === "ArrowLeft") camera.yaw -= step;
      if (e.key === "ArrowRight") camera.yaw += step;
      if (e.key === "ArrowUp") camera.pitch += step;
      if (e.key === "ArrowDown") camera.pitch -= step;
      camera.pitch = clamp(camera.pitch, -Math.PI / 2, Math.PI / 2);
      invalidate();
    } else if (["+", "=", "-", "_"].includes(e.key)) {
      e.preventDefault();
      zoomTo(camera.zoom * (e.key === "-" || e.key === "_" ? 1 / 1.2 : 1.2));
    } else if (e.key === "0") {
      e.preventDefault();
      reset();
    } else if (e.code === "Space") {
      e.preventDefault();
      setSpin(!spin);
    }
  });

  function fullState() {
    const full =
        document.fullscreenElement === stage ||
        stage.classList.contains("fullscreen-local"),
      button = $("fullscreen");
    button.innerHTML = icon(full ? "collapse" : "expand");
    button.title = full ? "退出全屏" : "全屏查看";
    button.setAttribute("aria-label", button.title);
    document.body.classList.toggle("expanded", full);
  }
  $("fullscreen").addEventListener("click", async () => {
    if (document.fullscreenElement === stage) {
      await document.exitFullscreen();
      return;
    }
    if (stage.classList.contains("fullscreen-local")) {
      stage.classList.remove("fullscreen-local");
      fullState();
      return;
    }
    try {
      await stage.requestFullscreen();
    } catch {
      stage.classList.add("fullscreen-local");
      fullState();
    }
  });
  document.addEventListener("fullscreenchange", fullState);
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && stage.classList.contains("fullscreen-local")) {
      stage.classList.remove("fullscreen-local");
      fullState();
      $("fullscreen").focus();
    }
  });
  document.addEventListener("visibilitychange", () => {
    lastTime = 0;
    if (!document.hidden) invalidate();
  });
  // Keep interaction alive if a browser revokes its GPU context while the tab is open.
  canvas.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    pointers.clear();
    try {
      renderer = CharacterRenderer.create(canvas, model, true);
      canvas = renderer.canvas;
      invalidate();
    } catch (error) {
      fail(error);
    }
  });
  function resize() {
    width = stage.clientWidth;
    height = stage.clientHeight;
    invalidate();
  }
  new ResizeObserver(resize).observe(stage);
  resize();
})();
