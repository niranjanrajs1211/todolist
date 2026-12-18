"use strict";

(() => {
  const STORAGE_KEY = "taskflow.tasks";
  const FILTERS = new Set(["all", "active", "done"]);
  const EMPTY_COPY = {
    all: {
      heading: "No tasks yet",
      helper: "Add your first task above to get started."
    },
    active: {
      heading: "Nothing active right now",
      helper: "All your tasks are done. Nice work!"
    },
    done: {
      heading: "No completed tasks yet",
      helper: "Finish a task and it will show up here."
    }
  };

  const form = document.querySelector("#task-form");
  const input = document.querySelector("#task-input");
  const counter = document.querySelector("#task-counter");
  const list = document.querySelector("#task-list");
  const emptyState = document.querySelector("#empty-state");
  const emptyHeading = document.querySelector("#empty-heading");
  const emptyHelper = document.querySelector("#empty-helper");
  const clearButton = document.querySelector("#clear-completed");
  const filterTabs = [...document.querySelectorAll(".filter-tab")];

  let tasks = [];
  let currentFilter = "all";

  function isTask(value) {
    return value !== null
      && typeof value === "object"
      && typeof value.id === "number"
      && typeof value.text === "string"
      && typeof value.completed === "boolean";
  }

  function loadState() {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === null) return;

    try {
      const state = JSON.parse(stored);
      if (!state || !Array.isArray(state.tasks) || !FILTERS.has(state.filter)) {
        throw new TypeError("Saved TaskFlow data has an invalid shape.");
      }
      if (!state.tasks.every(isTask)) {
        throw new TypeError("Saved TaskFlow tasks have an invalid shape.");
      }
      tasks = state.tasks;
      currentFilter = state.filter;
    } catch (error) {
      console.error("Could not read saved TaskFlow data; starting with an empty list.", error);
      tasks = [];
      currentFilter = "all";
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        tasks,
        filter: currentFilter
      }));
    } catch (error) {
      console.error("Could not save TaskFlow data to localStorage.", error);
    }
  }

  function makeSvg(className, paths, viewBox = "0 0 24 24") {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", viewBox);
    svg.setAttribute("aria-hidden", "true");
    if (className) svg.setAttribute("class", className);

    for (const [tag, attributes] of paths) {
      const element = document.createElementNS("http://www.w3.org/2000/svg", tag);
      for (const [name, value] of Object.entries(attributes)) {
        element.setAttribute(name, value);
      }
      svg.appendChild(element);
    }
    return svg;
  }

  function visibleTasks() {
    if (currentFilter === "active") return tasks.filter(task => !task.completed);
    if (currentFilter === "done") return tasks.filter(task => task.completed);
    return tasks;
  }

  function updateCounter() {
    const remaining = tasks.filter(task => !task.completed).length;
    counter.textContent = remaining === 0
      ? "All done!"
      : `${remaining} task${remaining === 1 ? "" : "s"} left`;
  }

  function updateEmptyState(isEmpty) {
    emptyState.hidden = !isEmpty;
    list.hidden = isEmpty;
    if (!isEmpty) return;

    const copy = EMPTY_COPY[currentFilter];
    emptyHeading.textContent = copy.heading;
    emptyHelper.textContent = copy.helper;
  }

  function createTaskRow(task) {
    const row = document.createElement("li");
    row.className = "task-row";

    const label = document.createElement("label");
    label.className = "task-label";

    const checkbox = document.createElement("input");
    checkbox.className = "task-checkbox";
    checkbox.type = "checkbox";
    checkbox.checked = task.completed;
    checkbox.dataset.taskId = String(task.id);
    checkbox.setAttribute("aria-label", `Mark "${task.text}" as ${task.completed ? "active" : "done"}`);

    const checkboxVisual = document.createElement("span");
    checkboxVisual.className = "checkbox-visual";
    checkboxVisual.appendChild(makeSvg("", [["path", { d: "m5 12 4 4L19 6" }]]));

    const text = document.createElement("span");
    text.className = `task-text${task.completed ? " is-completed" : ""}`;
    text.textContent = task.text;

    label.append(checkbox, checkboxVisual, text);

    const deleteButton = document.createElement("button");
    deleteButton.className = "delete-button";
    deleteButton.type = "button";
    deleteButton.dataset.action = "delete";
    deleteButton.dataset.taskId = String(task.id);
    deleteButton.setAttribute("aria-label", `Delete ${task.text}`);
    deleteButton.appendChild(makeSvg("", [
      ["path", { d: "M4 7h16" }],
      ["path", { d: "M10 11v6M14 11v6" }],
      ["path", { d: "m5 7 1 13h12l1-13" }],
      ["path", { d: "M9 7V4h6v3" }]
    ]));

    row.append(label, deleteButton);
    return row;
  }

  function render() {
    updateCounter();
    const filteredTasks = visibleTasks();
    list.replaceChildren(...filteredTasks.map(createTaskRow));
    updateEmptyState(filteredTasks.length === 0);

    for (const tab of filterTabs) {
      tab.setAttribute("aria-pressed", String(tab.dataset.filter === currentFilter));
    }
  }

  form.addEventListener("submit", event => {
    event.preventDefault();
    const text = input.value.trim();
    if (!text) {
      input.focus();
      return;
    }

    const nextId = tasks.reduce((maxId, task) => Math.max(maxId, task.id), 0) + 1;
    tasks.unshift({ id: nextId, text, completed: false });
    saveState();
    render();
    input.value = "";
    input.focus();
  });

  list.addEventListener("change", event => {
    const checkbox = event.target.closest("input[data-task-id]");
    if (!checkbox) return;

    const task = tasks.find(item => item.id === Number(checkbox.dataset.taskId));
    if (!task) return;
    task.completed = checkbox.checked;
    saveState();
    render();
    const restoredCheckbox = list.querySelector(`input[data-task-id="${task.id}"]`);
    if (restoredCheckbox) restoredCheckbox.focus();
  });

  list.addEventListener("click", event => {
    const button = event.target.closest('button[data-action="delete"]');
    if (!button) return;

    const index = tasks.findIndex(task => task.id === Number(button.dataset.taskId));
    if (index === -1) return;
    tasks.splice(index, 1);
    saveState();
    render();

    const replacementTask = visibleTasks()[Math.min(index, visibleTasks().length - 1)];
    if (replacementTask) {
      list.querySelector(`button[data-task-id="${replacementTask.id}"]`).focus();
    } else {
      input.focus();
    }
  });

  for (const tab of filterTabs) {
    tab.addEventListener("click", () => {
      currentFilter = tab.dataset.filter;
      saveState();
      render();
    });
  }

  clearButton.addEventListener("click", () => {
    const remainingTasks = tasks.filter(task => !task.completed);
    if (remainingTasks.length === tasks.length) return;
    tasks = remainingTasks;
    saveState();
    render();
  });

  try {
    loadState();
  } catch (error) {
    console.error("Could not access TaskFlow data in localStorage.", error);
  }
  render();
})();
