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

/* Header snow drift: soft, uneven, different every load. */
(function () {
  function f(n) { return Math.round(n * 10) / 10; }
  function drift(w) {
    var d = "M0 0V" + f(3 + Math.random() * 4), x = 0, y = 4;
    while (x < w) {
      var step = 30 + Math.random() * 70, ny = 2 + Math.random() * 11;
      if (Math.random() < .2) ny += 7;
      d += "Q" + f(x + step * .5) + " " + f(Math.max(ny, y) + 4) + " " + f(Math.min(x + step, w)) + " " + f(ny);
      x += step; y = ny;
    }
    return d + "V0Z";
  }
  function paint(el) {
    var w = Math.round(el.offsetWidth); if (!w) return;
    var h = el.querySelector(":scope > .w-top");
    if (!h) { h = document.createElement("span"); h.className = "w-top"; h.setAttribute("aria-hidden", "true"); el.appendChild(h); }
    if (h.dataset.w == w) return; h.dataset.w = w;
    h.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="' + w + '" height="26" viewBox="0 0 ' + w + ' 26"><defs><linearGradient id="wt" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".6" stop-color="#eef7ff"/><stop offset="1" stop-color="#c4e1fb"/></linearGradient></defs><path fill="url(#wt)" stroke="#9ccbf0" stroke-opacity=".5" stroke-width=".6" d="' + drift(w) + '"/></svg>';
  }
  var t = 0;
  function run() { document.querySelectorAll("header, .mobile-header").forEach(paint); }
  function soon() { clearTimeout(t); t = setTimeout(run, 80); }
  new MutationObserver(function (m) { if (m.some(function (r) { return [].some.call(r.addedNodes, function (n) { return n.nodeType === 1 && !n.classList.contains("w-top"); }); })) soon(); }).observe(document.body, { childList: true, subtree: true });
  addEventListener("resize", soon); addEventListener("load", soon); soon();
})();
