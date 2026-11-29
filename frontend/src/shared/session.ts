let access = "";
let refreshing: Promise<boolean> | undefined;

export function setAccess(token: string) {
  access = token;
}

async function refresh() {
  const response = await fetch("/api/auth/refresh", { method: "POST" });
  if (response.status === 401) {
    access = "";
    return false;
  }
  if (!response.ok) throw new Error("Не удалось обновить сессию");
  access = (await response.json()).access_token;
  return true;
}

export async function privateRequest(url: string, options?: RequestInit) {
  const send = () =>
    fetch(url, {
      ...options,
      headers: { ...options?.headers, Authorization: "Bearer " + access },
    });
  if (access) {
    const response = await send();
    if (response.status !== 401) return response;
  }
  refreshing ??= refresh().finally(() => {
    refreshing = undefined;
  });
  if (!(await refreshing)) {
    location.replace("/login");
    throw new Error("Войдите в аккаунт");
  }
  return send();
}

export async function loadUser(): Promise<{ id: number; login: string }> {
  const response = await privateRequest("/api/auth/me");
  if (!response.ok) throw new Error("Не удалось загрузить пользователя");
  return response.json();
}
