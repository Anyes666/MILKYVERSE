function createMotionControls(rig, icon, redraw, reduceMotion) {
  "use strict";
  const el = (id) => document.getElementById(id);
  const overlay = el("skeleton-overlay"),
    slider = el("clip-time"),
    clock = el("clip-clock");
  const clips = Array.from(document.querySelectorAll(".clip"));
  const toggle = el("clip-play"),
    fullToggle = el("full-play");
  let selected = null,
    duration = 0,
    time = 0,
    playing = false,
    lastFrame = null,
    bones = false;

  function transport() {
    const name = playing ? "暂停" : "播放";
    for (const button of [toggle, fullToggle]) {
      button.disabled = !duration;
      button.title = name + "动作";
      button.setAttribute(
        "aria-label",
        name + (button === fullToggle ? "全屏动作" : "动作"),
      );
      button.innerHTML = icon(playing ? "pause" : "play");
    }
    slider.disabled = !duration;
  }
  function choose(name, autoplay = true) {
    selected = name || null;
    duration = rig?.clips.get(selected)?.duration || 0;
    time = 0;
    lastFrame = null;
    playing = Boolean(autoplay && duration);
    for (const button of clips)
      button.setAttribute(
        "aria-pressed",
        String((button.dataset.clip || null) === selected),
      );
    slider.max = String(duration || 1);
    slider.value = "0";
    transport();
    redraw();
  }
  function togglePlaying() {
    if (!duration) return;
    if (!playing && time >= duration) time = 0;
    playing = !playing;
    lastFrame = null;
    transport();
    redraw();
  }
  for (const button of clips)
    button.addEventListener("click", () => choose(button.dataset.clip));
  toggle.addEventListener("click", togglePlaying);
  fullToggle.addEventListener("click", togglePlaying);
  slider.addEventListener("input", () => {
    playing = false;
    lastFrame = null;
    time = Math.max(0, Math.min(duration, Number(slider.value)));
    transport();
    redraw();
  });
  el("bones").addEventListener("click", () => {
    bones = !bones;
    overlay.hidden = !bones;
    el("bones").setAttribute("aria-pressed", String(bones));
    el("bones").setAttribute("aria-label", bones ? "隐藏骨骼" : "显示骨骼");
    redraw();
  });
  document.addEventListener("visibilitychange", () => {
    lastFrame = null;
  });
  function sample(now) {
    if (playing && lastFrame !== null)
      time = (time + (now - lastFrame) / 1000) % duration;
    lastFrame = playing ? now : null;
    rig?.sample(selected, time);
    slider.value = String(time);
    const display = duration
      ? `${time.toFixed(1)} / ${duration.toFixed(1)} 秒`
      : "静止";
    if (clock.textContent !== display) {
      clock.textContent = display;
      slider.setAttribute("aria-valuetext", display);
    }
  }
  function drawSkeleton(frame) {
    if (!bones || !rig) return;
    const { width, height, unit, centerY, basis: m } = frame;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const px = Math.round(width * dpr),
      py = Math.round(height * dpr);
    if (overlay.width !== px || overlay.height !== py) {
      overlay.width = px;
      overlay.height = py;
    }
    const ctx = overlay.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    const project = ([x, y, z]) => [
      width / 2 + unit * (m[0] * x + m[3] * (y - 1.41) + m[6] * z),
      centerY - unit * (m[1] * x + m[4] * (y - 1.41) + m[7] * z),
    ];
    const lines = rig
      .lines()
      .map((line) => ({
        a: project(line.a),
        b: project(line.b),
        name: line.name,
      }));
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (const halo of [true, false])
      for (const line of lines) {
        ctx.strokeStyle = halo
          ? "rgba(255,255,238,.9)"
          : line.name.endsWith(".L")
            ? "#256650"
            : line.name.endsWith(".R")
              ? "#925036"
              : "#344a3f";
        ctx.lineWidth = halo ? 5.8 : 2.6;
        ctx.beginPath();
        ctx.moveTo(...line.a);
        ctx.lineTo(...line.b);
        ctx.stroke();
      }
    for (const line of lines) {
      ctx.fillStyle = "#f6f7da";
      ctx.strokeStyle = "#425546";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(...line.a, 2.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }
  if (rig) choose("Groove", !reduceMotion);
  else {
    el("motion-panel").hidden = true;
    fullToggle.disabled = true;
  }
  return {
    sample,
    drawSkeleton,
    get playing() {
      return playing;
    },
    get active() {
      return Boolean(selected);
    },
  };
}
