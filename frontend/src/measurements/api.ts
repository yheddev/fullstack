import { privateRequest } from "../shared/session";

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

async function request(url: string, options?: RequestInit) {
  const response = await privateRequest(url, options);
  if (!response.ok) {
    const body = await response.json();
    throw new Error(body.detail || "Ошибка запроса");
  }
  return response;
}

async function read<T>(url: string): Promise<T> {
  return (await request(url)).json();
}

async function profileId() {
  const profile = await read<{ id: number }>("/api/journal-profile");
  return profile.id;
}

const collection = "/api/measurements";
export async function listMeasurements() {
  const owner = await profileId();
  const all: Measurement[] = [];
  while (true) {
    const batch = await read<Measurement[]>(
      collection + "?profile_id=" + owner + "&limit=100&offset=" + all.length,
    );
    all.push(...batch);
    if (batch.length < 100) return all;
  }
}

export async function getMeasurement(id: string) {
  if (!/^[1-9]\d*$/.test(id)) throw new Error("Измерение не найдено");
  return read<Measurement>(
    collection + "/" + id + "?profile_id=" + (await profileId()),
  );
}

export async function saveMeasurement(data: MeasurementInput, id?: number) {
  const owner = await profileId();
  const url = id ? collection + "/" + id + "?profile_id=" + owner : collection;
  await request(url, {
    method: id ? "PUT" : "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...data, profile_id: owner }),
  });
}

export async function deleteMeasurement(id: number) {
  await request(collection + "/" + id + "?profile_id=" + (await profileId()), {
    method: "DELETE",
  });
}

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
