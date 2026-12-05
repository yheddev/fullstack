export const types = {
  pulse: ["Пульс", "уд/мин"],
  pressure: ["Давление", "мм рт. ст."],
  temperature: ["Температура", "°C"],
  sugar: ["Сахар крови", "ммоль/л"],
  weight: ["Вес", "кг"],
} as const;
export type Kind = keyof typeof types;
export const kinds = Object.keys(types) as Kind[];

interface CommonFields {
  measured_at: string;
  note: string;
}
export type MeasurementInput = CommonFields &
  (
    | { type: "pressure"; systolic: number; diastolic: number }
    | { type: Exclude<Kind, "pressure">; value: number }
  );
export type Measurement = MeasurementInput & { id: number; profile_id: number };
