import { read } from "../../shared/http";

export interface JournalProfile {
  id: number;
  name: string;
  created_at: string;
}

export async function getJournalProfileId() {
  const profile = await read<Pick<JournalProfile, "id">>("/api/journal-profile");
  return profile.id;
}

export async function loadJournalProfile() {
  const id = await getJournalProfileId();
  return read<JournalProfile>(`/api/profiles/${id}`);
}
