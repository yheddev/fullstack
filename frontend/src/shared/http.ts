import { privateRequest } from "./session";

export async function request(url: string, options?: RequestInit) {
  const response = await privateRequest(url, options);
  if (!response.ok) {
    const body = await response.json();
    throw new Error(body.detail || "Ошибка запроса");
  }
  return response;
}

export async function read<T>(url: string): Promise<T> {
  return (await request(url)).json();
}
