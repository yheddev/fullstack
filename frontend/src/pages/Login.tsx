import { useState, type FormEvent } from "react";
import { Button, TextField } from "@mui/material";
import { useNavigate } from "react-router-dom";
import { setAccess } from "../shared/session";

export function Login() {
  const navigate = useNavigate();
  const [register, setRegister] = useState(false);
  const [busy, setBusy] = useState(false);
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
    setError("");
    try {
      if (register) {
        const result = await fetch("/api/auth/register", options);
        if (!result.ok) throw new Error((await result.json()).detail);
      }
      const result = await fetch("/api/auth/login", options);
      if (!result.ok) throw new Error((await result.json()).detail);
      setAccess((await result.json()).access_token);
      await navigate("/", {replace: true});
    } catch (e) {
      setError((e as Error).message);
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
          helperText="3–64 символа: латиница, цифры, точка, дефис и подчёркивание"
          slotProps={{
            htmlInput: { pattern: "[A-Za-z0-9_.\\-]{3,64}", maxLength: 64 },
          }}
        />
        <TextField
          name="password"
          label="Пароль"
          type="password"
          required
          helperText="От 8 до 128 символов"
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
            setError("");
          }}
        >
          {register ? "У меня есть аккаунт" : "Зарегистрироваться"}
        </Button>
      </form>
    </main>
  );
}
