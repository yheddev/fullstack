import { useState, type FormEvent } from "react";
import { Button, TextField } from "@mui/material";
import { useNavigate } from "react-router-dom";
import { checkResponse, fetchResponse, formErrors } from "../shared/response";
import { readAccessToken, setAccess } from "../shared/session";

const hints = {
  login: "3–64 символа: латиница, цифры, точка, дефис и подчёркивание",
  password: "От 8 до 128 символов",
};

export function Login() {
  const navigate = useNavigate();
  const [register, setRegister] = useState(false);
  const [busy, setBusy] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const body = JSON.stringify(
      Object.fromEntries(new FormData(event.currentTarget)),
    );
    const options = {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
    };
    setBusy(true);
    setFieldErrors({});
    setError("");
    try {
      if (register) {
        await checkResponse(await fetchResponse("/api/auth/register", options));
      }
      const result = await fetchResponse("/api/auth/login", options);
      setAccess(await readAccessToken(result));
      await navigate("/", {replace: true});
    } catch (e) {
      const { fields, message } = formErrors(e, hints);
      setFieldErrors(fields);
      setError(message);
      setBusy(false);
    }
  }

  return (
    <main>
      <h1>{register ? "Регистрация" : "Вход в журнал"}</h1>
      <form className="panel" id="measurement" onSubmit={submit}>
        <TextField
          name="login"
          label="Логин"
          required
          autoComplete="username"
          error={!!fieldErrors.login}
          helperText={fieldErrors.login || hints.login}
          slotProps={{
            htmlInput: { pattern: "[A-Za-z0-9_.\\-]{3,64}", maxLength: 64 },
          }}
        />
        <TextField
          name="password"
          label="Пароль"
          type="password"
          required
          error={!!fieldErrors.password}
          helperText={fieldErrors.password || hints.password}
          autoComplete={register ? "new-password" : "current-password"}
          slotProps={{ htmlInput: { minLength: 8, maxLength: 128 } }}
        />
        {error && <p role="alert">{error}</p>}
        <Button type="submit" variant="contained" disabled={busy}>
          {register ? "Создать аккаунт" : "Войти"}
        </Button>
        <Button
          disabled={busy}
          onClick={() => {
            setRegister(!register);
            setFieldErrors({});
            setError("");
          }}
        >
          {register ? "У меня есть аккаунт" : "Зарегистрироваться"}
        </Button>
      </form>
    </main>
  );
}
