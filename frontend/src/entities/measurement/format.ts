import type { Measurement } from "./model";

export function formatValue(m: Measurement) {
  return m.type === "pressure"
    ? m.systolic + "/" + m.diastolic
    : String(m.value).replace(".", ",");
}
export function formatDate(m: Measurement) {
  return new Date(m.measured_at).toLocaleString("ru-RU", {
    dateStyle: "short",
    timeStyle: "short",
  });
}
