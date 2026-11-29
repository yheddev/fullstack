import { fillTypes, load, profileId, request, types } from "./common.js";

const records = document.querySelector("#records");
const filters = document.querySelector("#filters");
const dialog = document.querySelector("dialog");
let entries = [];
let selected;

function tag(name, text, className) {
  const node = document.createElement(name);
  node.textContent = text;
  if (className) node.className = className;
  return node;
}

function valueOf(entry) {
  if (entry.type === "pressure") return entry.systolic + "/" + entry.diastolic;
  return String(entry.value).replace(".", ",");
}

function dateOf(entry) {
  return new Date(entry.measured_at).toLocaleString("ru-RU", {dateStyle: "short", timeStyle: "short"});
}

function renderRow(entry) {
  const row = tag("article", "", "record");
  const [label, unit] = types[entry.type];
  row.append(tag("strong", label, entry.type), tag("b", valueOf(entry) + " " + unit),
    tag("time", dateOf(entry)), tag("span", entry.note, "note"));
  if (filters) {
    const actions = tag("div", "", "actions");
    const edit = tag("a", "Изменить");
    edit.href = "/measurements/" + entry.id + "/edit";
    const remove = tag("button", "Удалить");
    remove.onclick = () => {
      selected = entry;
      dialog.querySelector("[role=alert]").textContent = "";
      dialog.querySelector("#description").textContent = [label, valueOf(entry), unit, dateOf(entry), entry.note].join(" ");
      dialog.showModal();
    };
    actions.append(edit, remove);
    row.append(actions);
  }
  return row;
}

function render() {
  let list;
  if (filters) {
    const fields = filters.elements;
    const search = fields.search.value.trim().toLocaleLowerCase("ru");
    list = entries.filter(entry => (!fields.type.value || entry.type === fields.type.value) &&
      entry.note.toLocaleLowerCase("ru").includes(search));
    if (fields.order.value === "asc") list.reverse();
  } else {
    list = entries.slice(0, 5);
    const metrics = document.querySelector("#metrics");
    metrics.replaceChildren();
    for (const [type, [label, unit]] of Object.entries(types)) {
      const latest = entries.find(entry => entry.type === type);
      const card = tag("article", "", "metric " + type);
      card.setAttribute("aria-label", "Последнее измерение: " + label);
      card.append(tag("h3", label), tag("b", latest ? valueOf(latest) : "—"),
        tag("small", unit), tag("time", latest ? dateOf(latest) : "Пока нет записей"));
      metrics.append(card);
    }
  }
  records.replaceChildren(...list.map(renderRow));
  if (!list.length) records.append(tag("p", entries.length ? "По вашему запросу ничего не найдено" : "Пока нет измерений"));
}

if (filters) {
  fillTypes(filters.elements.type);
  filters.oninput = render;
  filters.onsubmit = event => event.preventDefault();
  filters.onreset = () => setTimeout(render);
  const confirm = dialog.querySelector("#confirm");
  confirm.onclick = async () => {
    confirm.disabled = true;
    try {
      await request("/api/measurements/" + selected.id + "?profile_id=" + profileId, {method: "DELETE"});
      entries = entries.filter(entry => entry.id !== selected.id);
      dialog.close();
      render();
    } catch (error) {
      dialog.querySelector("[role=alert]").textContent = "Не удалось удалить измерение. " + error.message;
    } finally {
      confirm.disabled = false;
    }
  };
}

load(async () => {
  const all = [];
  let batch;
  do {
    batch = await request("/api/measurements?profile_id=" + profileId + "&limit=100&offset=" + all.length);
    all.push(...batch);
  } while (batch.length === 100);
  entries = all;
  render();
});
