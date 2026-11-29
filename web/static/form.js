import { fillTypes, load, profileId, request, types } from "./common.js";

const form = document.querySelector("#measurement");
const fields = form.elements;
const editing = location.pathname.endsWith("/edit");
const id = location.pathname.split("/")[2];
const collection = "/api/measurements";
const heading = editing ? "Редактировать измерение" : "Добавить измерение";
document.querySelector("h1").textContent = heading;
const submit = form.querySelector("[type=submit]");
const errorBox = document.querySelector("#save-error");
if (editing) submit.textContent = "Сохранить изменения";
fillTypes(fields.type);

function showFields() {
  const pressure = fields.type.value === "pressure";
  document.querySelector("#pressure").hidden = !pressure;
  document.querySelector("#single").hidden = pressure;
  fields.value.disabled = pressure;
  fields.systolic.disabled = fields.diastolic.disabled = !pressure;
  document.querySelector("#single span").textContent = "Значение, " + types[fields.type.value][1];
}
fields.type.onchange = showFields;

function localTime(date) {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, -1);
}

let originalDate;
let originalInput;
load(async () => {
  if (editing) {
    if (!/^[1-9]\d*$/.test(id)) throw new Error("Измерение не найдено");
    const record = await request(collection + "/" + id + "?profile_id=" + profileId);
    fields.type.value = record.type;
    for (const key of ["value", "systolic", "diastolic", "note"]) fields[key].value = record[key] ?? "";
    originalDate = record.measured_at;
    fields.measuredAt.value = localTime(new Date(originalDate));
    originalInput = fields.measuredAt.value;
  } else {
    fields.measuredAt.value = localTime(new Date()).slice(0, 16);
  }
  showFields();
  form.hidden = false;
});

form.oninput = event => {
  event.target.setCustomValidity("");
  errorBox.textContent = "";
};

form.onsubmit = async event => {
  event.preventDefault();
  const type = fields.type.value;
  const measuredAt = fields.measuredAt.value;
  const data = {profile_id: profileId, type, note: fields.note.value,
    measured_at: editing && measuredAt === originalInput ? originalDate : new Date(measuredAt).toISOString()};
  for (const key of type === "pressure" ? ["systolic", "diastolic"] : ["value"]) {
    const input = fields[key];
    const raw = input.value.trim().replace(",", ".");
    const number = Number(raw);
    const integer = type === "pressure" || type === "pulse";
    if (!/^\d+(\.\d+)?$/.test(raw) || !Number.isFinite(number) || number <= 0 ||
        (integer && !Number.isSafeInteger(number)) || (type === "pressure" && number > 2147483647)) {
      input.setCustomValidity(integer ? "Введите целое положительное число." : "Введите положительное число.");
      input.reportValidity();
      return;
    }
    data[key] = number;
  }
  submit.disabled = true;
  try {
    await request(editing ? collection + "/" + id + "?profile_id=" + profileId : collection, {
      method: editing ? "PUT" : "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify(data),
    });
    location.assign("/measurements");
  } catch (error) {
    errorBox.textContent = "Не удалось сохранить измерение. " + error.message;
    submit.disabled = false;
  }
};
