// Личный журнал закреплён за профилем 1. Остальные профили доступны через API.
export const profileId = 1;
export const types = {
  pulse: ["Пульс", "уд/мин"], pressure: ["Давление", "мм рт. ст."],
  temperature: ["Температура", "°C"], sugar: ["Сахар крови", "ммоль/л"], weight: ["Вес", "кг"],
};

export function fillTypes(select) {
  for (const [key, [label]] of Object.entries(types)) select.add(new Option(label, key));
}

export async function request(path, options) {
  const response = await fetch(path, options);
  if (response.status === 204) return;
  const body = await response.json();
  if (!response.ok) throw new Error(body.detail || "Ошибка запроса");
  return body;
}

export async function load(action) {
  const failure = document.querySelector("#failure");
  const status = document.querySelector("#status");
  failure.hidden = true;
  status.textContent = "Загружаем измерения…";
  try {
    await action();
  } catch (error) {
    failure.querySelector("p").textContent = "Журнал пока недоступен. " + error.message;
    failure.querySelector("button").onclick = () => load(action);
    failure.hidden = false;
  } finally {
    status.textContent = "";
  }
}

for (const link of document.querySelectorAll("nav a")) {
  if (link.pathname === location.pathname) link.setAttribute("aria-current", "page");
}
window.addEventListener("pageshow", event => {
  if (event.persisted) location.reload();
});
