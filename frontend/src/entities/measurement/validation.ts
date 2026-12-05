import { types, type Kind } from "./model";

export type ValueField = "value" | "systolic" | "diastolic";
type Indicator = Exclude<Kind, "pressure"> | Exclude<ValueField, "value">;

const limits: Record<Indicator, readonly [number, number, string]> = {
  pulse: [10, 350, "пульс"],
  systolic: [20, 350, "верхнее давление"],
  diastolic: [10, 250, "нижнее давление"],
  temperature: [20, 50, "температуру"],
  sugar: [0.1, 100, "сахар крови"],
  weight: [0.2, 700, "вес"],
};

export function validateValue(indicator: Indicator, raw: string): string | undefined {
  const [min, max, label] = limits[indicator];
  const pressure = indicator === "systolic" || indicator === "diastolic";
  const integer = pressure || indicator === "pulse";
  const unit = types[pressure ? "pressure" : indicator][1];
  const number = Number(raw.replace(",", "."));
  if (!/^\d+([.,]\d+)?$/.test(raw) || number < min || number > max ||
      (integer && !Number.isSafeInteger(number))) {
    return `Введите ${label} от ${min.toLocaleString("ru-RU")} до ${max} ${unit}${integer ? " целым числом" : ""}.`;
  }
}
