interface FieldIssue {
  field: string;
  message: string;
}

export class ApiError extends Error {
  readonly status: number;
  readonly issues: FieldIssue[];

  constructor(status: number, message: string, issues: FieldIssue[]) {
    super(message);
    this.status = status;
    this.issues = issues;
  }
}

function readable(value: unknown): string | undefined {
  if (typeof value !== "string" || !/[а-яё]/i.test(value)) return;
  if (/<[^>]+>|SyntaxError|Unexpected token|Failed to fetch/i.test(value)) return;
  return value.replace(/^Value error, /, "").trim();
}

export async function fetchResponse(url: string, options?: RequestInit) {
  try {
    return await fetch(url, options);
  } catch {
    throw new Error("Не удалось связаться с сервером. Проверьте подключение и повторите попытку.");
  }
}

export async function checkResponse(response: Response) {
  if (response.ok) return response;
  const body = await response.json().catch(() => null);
  const fallback = response.status >= 500
    ? "Сервер временно недоступен. Попробуйте позже."
    : "Запрос не выполнен. Проверьте данные и повторите попытку.";
  const issues = response.status === 422 && Array.isArray(body?.errors)
    ? body.errors.filter((issue: FieldIssue | null) =>
        typeof issue?.field === "string" && typeof issue.message === "string")
    : [];
  throw new ApiError(response.status, readable(body?.detail) ?? fallback, issues);
}

export async function readJson<T>(response: Response): Promise<T> {
  try {
    return await response.json();
  } catch {
    throw new Error("Сервер прислал некорректный ответ. Попробуйте ещё раз.");
  }
}

export function formErrors(error: unknown, hints: Record<string, string>) {
  const fields: Record<string, string> = {};
  const general: string[] = [];
  if (error instanceof ApiError) {
    for (const issue of error.issues) {
      const field = issue.field.replace(/^body\./, "");
      if (Object.hasOwn(hints, field)) {
        fields[field] = readable(issue.message) ?? hints[field];
      } else {
        general.push(readable(issue.message) ?? error.message);
      }
    }
  }
  if (!general.length && !Object.keys(fields).length) {
    general.push(error instanceof Error ? error.message : "Не удалось выполнить запрос.");
  }
  return { fields, message: [...new Set(general)].join(" ") };
}
