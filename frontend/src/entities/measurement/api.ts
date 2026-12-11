import { getJournalProfileId } from "../profile/api";
import { read, request } from "../../shared/http";
import { ApiError } from "../../shared/response";
import type { Measurement, MeasurementInput } from "./model";

const collection = "/api/measurements";
export async function listMeasurements() {
  const owner = await getJournalProfileId();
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
  if (!/^[1-9]\d*$/.test(id)) throw new ApiError(404, "Измерение не найдено", []);
  return read<Measurement>(
    collection + "/" + id + "?profile_id=" + (await getJournalProfileId()),
  );
}

export async function saveMeasurement(data: MeasurementInput, id?: number) {
  const owner = await getJournalProfileId();
  const url = id ? collection + "/" + id + "?profile_id=" + owner : collection;
  await request(url, {
    method: id ? "PUT" : "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...data, profile_id: owner }),
  });
}

export async function deleteMeasurement(id: number) {
  await request(collection + "/" + id + "?profile_id=" + (await getJournalProfileId()), {
    method: "DELETE",
  });
}
