const menuButton = document.querySelector(".menu-toggle");
const navigation = document.querySelector(".navigation");
const themeButton = document.querySelector(".theme-toggle");
const projectDialog = document.querySelector(".project-dialog");
const projectOpen = document.querySelector(".project-open");
const projectClose = document.querySelector(".dialog-close");

menuButton.addEventListener("click", () => {
  const isOpen = menuButton.getAttribute("aria-expanded") === "true";
  menuButton.setAttribute("aria-expanded", String(!isOpen));
  navigation.classList.toggle("is-open", !isOpen);
});

navigation.addEventListener("click", (event) => {
  if (event.target.closest("a")) {
    menuButton.setAttribute("aria-expanded", "false");
    navigation.classList.remove("is-open");
  }
});

themeButton.addEventListener("click", () => {
  const isDark = document.documentElement.dataset.theme === "dark";
  document.documentElement.dataset.theme = isDark ? "light" : "dark";
  themeButton.setAttribute("aria-label", isDark ? "Switch to dark theme" : "Switch to light theme");
});

themeButton.setAttribute("aria-label", "Switch to dark theme");
projectOpen.addEventListener("click", () => projectDialog.showModal());
projectClose.addEventListener("click", () => projectDialog.close());
