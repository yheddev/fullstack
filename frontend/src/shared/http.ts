import { privateRequest } from "./session";
import { checkResponse, readJson } from "./response";

export async function request(url: string, options?: RequestInit) {
  return checkResponse(await privateRequest(url, options));
}

export async function read<T>(url: string): Promise<T> {
  return readJson<T>(await request(url));
}
