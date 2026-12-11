// Tiny progressive-enhancement script: mobile menu, scroll reveal, hero audit demo.
const menuBtn = document.querySelector<HTMLButtonElement>("[data-menu]");
const links = document.getElementById("nav-links");
if (menuBtn && links) {
  const set = (open: boolean) => {
    menuBtn.setAttribute("aria-expanded", String(open));
    links.classList.toggle("open", open);
  };
  menuBtn.addEventListener("click", () => set(menuBtn.getAttribute("aria-expanded") !== "true"));
  links.addEventListener("click", (e) => { if ((e.target as HTMLElement).closest("a")) set(false); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") set(false); });
}

const items = document.querySelectorAll<HTMLElement>(".reveal");
if ("IntersectionObserver" in window && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
  const io = new IntersectionObserver((entries) => {
    for (const en of entries) if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); }
  }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
  items.forEach((el) => io.observe(el));
} else {
  items.forEach((el) => el.classList.add("in"));
}
