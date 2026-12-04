(function () {
  var root = document.documentElement;
  root.classList.add("js");
  var reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

  var top = document.querySelector(".top");
  function onScroll() {
    top.classList.toggle("scrolled", window.scrollY > 10);
    var list = document.getElementById("timeline-list");
    if (list) {
      var r = list.getBoundingClientRect();
      var p = (innerHeight * 0.6 - r.top) / r.height;
      list.style.setProperty("--progress", Math.max(0, Math.min(1, p)));
    }
  }
  addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  document.querySelectorAll(".reveal").forEach(function (el, i) {
    el.style.setProperty("--d", (i % 3) * 0.08 + "s");
  });
  var revealObs = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (e.isIntersecting) { e.target.classList.add("in"); revealObs.unobserve(e.target); }
    });
  }, { threshold: 0.2 });
  document.querySelectorAll(".reveal").forEach(function (el) { revealObs.observe(el); });

  var diagram = document.getElementById("diagram");
  var steps = document.querySelectorAll(".step");
  var stepObs = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (e.isIntersecting) {
        steps.forEach(function (s) { s.classList.toggle("on", s === e.target); });
        diagram.dataset.phase = e.target.dataset.phase;
      }
    });
  }, { rootMargin: "-45% 0px -45% 0px" });
  steps.forEach(function (s) { stepObs.observe(s); });
  steps[0].classList.add("on");

  var links = document.querySelectorAll("nav a[href^='#']");
  var secObs = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (e.isIntersecting) {
        links.forEach(function (a) { a.classList.toggle("active", a.getAttribute("href") === "#" + e.target.id); });
      }
    });
  }, { rootMargin: "-40% 0px -55% 0px" });
  links.forEach(function (a) { var s = document.querySelector(a.getAttribute("href")); if (s) secObs.observe(s); });
})();
