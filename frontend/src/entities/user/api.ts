import { read } from "../../shared/http";

export interface User {
  id: number;
  login: string;
}

export function loadUser() {
  return read<User>("/api/auth/me");
}
