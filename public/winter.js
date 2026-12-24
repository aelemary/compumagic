/* Light snowfall. Few flakes on phones, paused when the tab is hidden, off for reduced-motion users. */
(function () {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  var c = document.createElement("canvas");
  c.id = "snowfall"; c.setAttribute("aria-hidden", "true");
  var ctx = c.getContext("2d");
  var w = 0, h = 0, flakes = [], raf = 0, last = 0;
  var small = matchMedia("(max-width: 700px)").matches;
  var count = small ? 22 : 55;
  function resize() {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = innerWidth; h = innerHeight;
    c.width = w * dpr; c.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  function flake(top) {
    return { x: Math.random() * w, y: top ? -10 : Math.random() * h, r: 1 + Math.random() * 2.6,
      v: 22 + Math.random() * 38, s: Math.random() * 6.28, d: 8 + Math.random() * 18 };
  }
  function frame(t) {
    var dt = Math.min((t - last) / 1000 || 0.016, 0.05); last = t;
    ctx.clearRect(0, 0, w, h);
    for (var i = 0; i < flakes.length; i++) {
      var f = flakes[i];
      f.y += f.v * dt; f.s += dt;
      var x = f.x + Math.sin(f.s) * f.d;
      if (f.y > h + 5) flakes[i] = f = flake(true);
      ctx.beginPath();
      ctx.arc(x, f.y, f.r, 0, 6.2832);
      ctx.fillStyle = "rgba(255,255,255,.92)"; ctx.strokeStyle = "rgba(80,150,225,.75)"; ctx.lineWidth = 1;
      ctx.fill(); ctx.stroke();
    }
    raf = requestAnimationFrame(frame);
  }
  function start() { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } }
  function stop() { cancelAnimationFrame(raf); raf = 0; }
  resize();
  for (var i = 0; i < count; i++) flakes.push(flake(false));
  document.body.appendChild(c);
  addEventListener("resize", resize);
  document.addEventListener("visibilitychange", function () { document.hidden ? stop() : start(); });
  start();
})();
