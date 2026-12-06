import { read } from "../../shared/http";

import { sessionSignal } from "../../shared/session";

export interface JournalProfile {
  id: number;
  name: string;
  created_at: string;
}

// Один promise на сессию объединяет параллельные загрузчики. Смена сессии
// освобождает ключ, а ошибка запроса позволяет повторить загрузку.
const journalIds = new WeakMap<AbortSignal, Promise<number>>();

export function getJournalProfileId() {
  const session = sessionSignal();
  const cached = journalIds.get(session);
  if (cached) return cached;
  const pending = read<Pick<JournalProfile, "id">>("/api/journal-profile")
    .then(({ id }) => {
      if (session.aborted) throw new Error("Сессия завершена.");
      return id;
    })
    .catch((error: unknown) => {
      journalIds.delete(session);
      throw error;
    });
  journalIds.set(session, pending);
  return pending;
}

export async function loadJournalProfile() {
  const id = await getJournalProfileId();
  return read<JournalProfile>(`/api/profiles/${id}`);
}
