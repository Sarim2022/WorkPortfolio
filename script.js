const tabs = document.querySelectorAll(".tab");
const tabContents = document.querySelectorAll(".tab-content");

function changeTab(tabId, element) {
  tabs.forEach((tab) => tab.classList.remove("active"));
  tabContents.forEach((content) => content.classList.remove("active"));
  element.classList.add("active");
  document.getElementById(tabId).classList.add("active");
}

(function initTheme() {
  const toggle = document.getElementById("theme-toggle");
  if (!toggle) return;

  const stored = localStorage.getItem("theme");
  const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  const isDark = stored === "dark" || (!stored && prefersDark);

  function applyTheme(dark) {
    document.body.classList.toggle("dark-mode", dark);
    toggle.setAttribute("aria-pressed", dark ? "true" : "false");
    toggle.setAttribute("aria-label", dark ? "Switch to light mode" : "Switch to dark mode");
  }

  applyTheme(isDark);

  toggle.addEventListener("click", () => {
    const next = !document.body.classList.contains("dark-mode");
    applyTheme(next);
    localStorage.setItem("theme", next ? "dark" : "light");
  });

  window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", (e) => {
    if (!localStorage.getItem("theme")) {
      applyTheme(e.matches);
    }
  });
})();
