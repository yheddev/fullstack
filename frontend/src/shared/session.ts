import { checkResponse, fetchResponse, readJson } from "./response";

let access = "";
let session = new AbortController();
let refreshing: Promise<boolean> | undefined;

export function sessionSignal() {
  return session.signal;
}

// Вход и выход меняют сессию. Обновление access-токена сохраняет её.
export function setAccess(token: string) {
  session.abort();
  session = new AbortController();
  refreshing = undefined;
  access = token;
}

export async function readAccessToken(response: Response) {
  const body = await readJson<{ access_token?: string } | null>(await checkResponse(response));
  if (!body || typeof body.access_token !== "string" || !body.access_token) {
    throw new Error("Сервер не вернул токен входа. Повторите попытку.");
  }
  return body.access_token;
}

async function refresh(signal: AbortSignal) {
  const response = await fetchResponse("/api/auth/refresh", { method: "POST", signal });
  if (response.status === 401) return false;
  const token = await readAccessToken(response);
  if (signal.aborted) throw new Error("Сессия завершена.");
  // В заголовке наших JWT находится kid сессии. Если другая вкладка сменила
  // аккаунт, заново загрузим страницу с его cookie и чистым кэшем профиля.
  if (access && access.split(".")[0] !== token.split(".")[0]) {
    setAccess("");
    location.reload();
    throw new Error("Сессия изменилась.");
  }
  access = token;
  return true;
}

export async function privateRequest(url: string, options?: RequestInit) {
  const signal = session.signal;
  const send = () => fetchResponse(url, {
    ...options,
    signal,
    headers: { ...options?.headers, Authorization: "Bearer " + access },
  });
  const token = access;
  if (token) {
    const response = await send();
    if (response.status !== 401) return response;
  }
  if (signal.aborted) throw new Error("Сессия завершена.");
  if (access && token !== access) return send();
  refreshing ??= refresh(signal).finally(() => {
    if (!signal.aborted) refreshing = undefined;
  });
  const renewed = await refreshing;
  if (signal.aborted) throw new Error("Сессия завершена.");
  if (!renewed) {
    setAccess("");
    location.replace("/login");
    throw new Error("Войдите в аккаунт");
  }
  return send();
}
