const STORAGE_KEY = "daylist-tasks-v1";
const categories = ["Work", "Personal", "Study", "Other"];
const form = document.querySelector("#task-form");
const titleInput = document.querySelector("#task-title");
const categoryInput = document.querySelector("#task-category");
const dueInput = document.querySelector("#task-due");
const formHeading = document.querySelector("#form-heading");
const submitButton = document.querySelector("#submit-task");
const cancelButton = document.querySelector("#cancel-edit");
const list = document.querySelector("#task-list");
const emptyState = document.querySelector("#empty-state");
const statusMessage = document.querySelector("#status-message");
const searchInput = document.querySelector("#task-search");
const filterButtons = document.querySelectorAll(".filter");
let tasks = [];
let currentFilter = "all";
let editingId = null;
let storageReady = false;

function isValidTask(task) {
  return task && typeof task.id === "string" && typeof task.title === "string" &&
    task.title.trim().length > 0 && categories.includes(task.category) &&
    typeof task.due === "string" && typeof task.completed === "boolean";
}

function loadTasks() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    const parsed = saved === null ? [] : JSON.parse(saved);
    if (!Array.isArray(parsed) || !parsed.every(isValidTask) ||
        new Set(parsed.map((task) => task.id)).size !== parsed.length) {
      throw new Error("Invalid task data");
    }
    tasks = parsed;
    storageReady = true;
  } catch (error) {
    storageReady = false;
    statusMessage.textContent = "Could not load saved tasks. Your data has not been changed. Check your browser storage settings or saved data.";
    submitButton.disabled = true;
  }
}

function saveTasks(updatedTasks) {
  if (!storageReady) return false;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedTasks));
    tasks = updatedTasks;
    statusMessage.textContent = "";
    return true;
  } catch (error) {
    statusMessage.textContent = "Could not save your changes. Check your browser storage settings or available space and try again.";
    return false;
  }
}

function resetForm() {
  form.reset();
  editingId = null;
  formHeading.textContent = "Add a task";
  submitButton.textContent = "Add task +";
  cancelButton.hidden = true;
}

function makeButton(label, action, task) {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = label;
  button.setAttribute("aria-label", `${label} ${task.title}`);
  button.addEventListener("click", action);
  return button;
}

function render() {
  const active = tasks.filter((task) => !task.completed).length;
  document.querySelector("#total-count").textContent = tasks.length;
  document.querySelector("#active-count").textContent = active;
  document.querySelector("#completed-count").textContent = tasks.length - active;

  const query = searchInput.value.trim().toLowerCase();
  const visible = tasks.filter((task) => {
    const matchesStatus = currentFilter === "all" ||
      (currentFilter === "active" && !task.completed) ||
      (currentFilter === "completed" && task.completed);
    return matchesStatus && `${task.title} ${task.category}`.toLowerCase().includes(query);
  });
  document.querySelector("#visible-count").textContent = `${visible.length} ${visible.length === 1 ? "task" : "tasks"}`;
  list.replaceChildren();
  emptyState.hidden = visible.length > 0 || !storageReady;

  visible.forEach((task) => {
    const item = document.createElement("li");
    item.className = `task-item${task.completed ? " is-completed" : ""}`;
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.className = "task-check";
    checkbox.checked = task.completed;
    checkbox.setAttribute("aria-label", `Mark ${task.title} ${task.completed ? "active" : "complete"}`);
    checkbox.addEventListener("change", () => {
      if (saveTasks(tasks.map((entry) => entry.id === task.id ? { ...entry, completed: checkbox.checked } : entry))) {
        render();
      } else {
        checkbox.checked = task.completed;
      }
    });

    const details = document.createElement("div");
    details.className = "task-details";
    const title = document.createElement("p");
    title.className = "task-title";
    title.textContent = task.title;
    const meta = document.createElement("div");
    meta.className = "task-meta";
    const category = document.createElement("span");
    category.className = "category";
    category.textContent = task.category;
    meta.append(category);
    if (task.due) {
      const due = document.createElement("span");
      due.textContent = `Due ${task.due}`;
      meta.append(due);
    }
    details.append(title, meta);

    const actions = document.createElement("div");
    actions.className = "task-actions";
    actions.append(
      makeButton("Edit", () => {
        editingId = task.id;
        titleInput.value = task.title;
        categoryInput.value = task.category;
        dueInput.value = task.due;
        formHeading.textContent = "Edit task";
        submitButton.textContent = "Save changes";
        cancelButton.hidden = false;
        titleInput.focus();
      }, task),
      makeButton("Delete", () => {
        if (saveTasks(tasks.filter((entry) => entry.id !== task.id))) {
          if (editingId === task.id) resetForm();
          render();
        }
      }, task)
    );
    item.append(checkbox, details, actions);
    list.append(item);
  });
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const title = titleInput.value.trim();
  if (!title) {
    titleInput.setCustomValidity("Please enter a task name.");
    titleInput.reportValidity();
    return;
  }
  const values = { title, category: categoryInput.value, due: dueInput.value };
  const updated = editingId === null
    ? [...tasks, { id: `${Date.now()}-${Math.random().toString(36).slice(2)}`, ...values, completed: false }]
    : tasks.map((task) => task.id === editingId ? { ...task, ...values } : task);
  if (saveTasks(updated)) {
    resetForm();
    render();
    titleInput.focus();
  }
});

titleInput.addEventListener("input", () => titleInput.setCustomValidity(""));
cancelButton.addEventListener("click", resetForm);
searchInput.addEventListener("input", render);
filterButtons.forEach((button) => {
  button.addEventListener("click", () => {
    currentFilter = button.dataset.filter;
    filterButtons.forEach((filter) => {
      const selected = filter === button;
      filter.classList.toggle("is-active", selected);
      filter.setAttribute("aria-pressed", String(selected));
    });
    render();
  });
});

loadTasks();
render();
