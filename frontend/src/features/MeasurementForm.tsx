import { useState, type FormEvent } from "react";
import { Button, TextField } from "@mui/material";
import { Link, useNavigate } from "react-router-dom";
import {
  kinds,
  saveMeasurement,
  types,
  type Kind,
  type Measurement,
} from "../measurements/api";
import { validateNumber } from "../measurements/validation";

function localTime(date: Date) {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, -1);
}

export function MeasurementForm({ entry }: { entry?: Measurement }) {
  const navigate = useNavigate();
  const [kind, setKind] = useState<Kind>(entry?.type ?? "pulse");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const originalTime = entry ? localTime(new Date(entry.measured_at)) : "";
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const text = (name: string) => String(fields.get(name) ?? "").trim();
    const number = (name: string) => Number(text(name).replace(",", "."));
    for (const key of kind === "pressure"
      ? ["systolic", "diastolic"]
      : ["value"]) {
      const message = validateNumber(
        text(key),
        kind === "pressure" || kind === "pulse",
      );
      if (message || (kind === "pressure" && number(key) > 2147483647)) {
        setError(message || "Слишком большое значение давления.");
        (
          event.currentTarget.elements.namedItem(key) as HTMLInputElement
        ).focus();
        return;
      }
    }
    const date = new Date(text("measuredAt"));
    if (!Number.isFinite(date.getTime()) || date.getFullYear() > 9999) {
      setError("Укажите корректные дату и время.");
      return;
    }
    const unchanged =
      entry && date.getTime() === new Date(entry.measured_at).getTime();
    const common = {
      note: text("note"),
      measured_at: unchanged ? entry.measured_at : date.toISOString(),
    };
    setSaving(true);
    setError("");
    try {
      await saveMeasurement(
        kind === "pressure"
          ? {
              ...common,
              type: kind,
              systolic: number("systolic"),
              diastolic: number("diastolic"),
            }
          : { ...common, type: kind, value: number("value") },
        entry?.id,
      );
      await navigate("/measurements");
    } catch (e) {
      setError("Не удалось сохранить измерение. " + (e as Error).message);
      setSaving(false);
    }
  }
  return (
    <>
      <Link to="/measurements">← В историю</Link>
      <h1>{entry ? "Редактировать измерение" : "Добавить измерение"}</h1>
      <form id="measurement" className="panel" onSubmit={submit}>
        <TextField
          select
          label="Тип показателя"
          value={kind}
          onChange={(e) => setKind(e.target.value as Kind)}
          slotProps={{ select: { native: true } }}
        >
          {kinds.map((k) => (
            <option key={k} value={k}>
              {types[k][0]}
            </option>
          ))}
        </TextField>
        {kind === "pressure" ? (
          <div id="pressure">
            <TextField
              label="Верхнее давление, мм рт. ст."
              name="systolic"
              required
              defaultValue={entry?.type === kind ? entry.systolic : ""}
              slotProps={{ htmlInput: { inputMode: "numeric" } }}
            />
            <TextField
              label="Нижнее давление, мм рт. ст."
              name="diastolic"
              required
              defaultValue={entry?.type === kind ? entry.diastolic : ""}
              slotProps={{ htmlInput: { inputMode: "numeric" } }}
            />
          </div>
        ) : (
          <TextField
            key={kind}
            label={"Значение, " + types[kind][1]}
            name="value"
            required
            defaultValue={entry?.type === kind ? entry.value : ""}
            slotProps={{ htmlInput: { inputMode: "decimal" } }}
          />
        )}
        <TextField
          label="Дата и время"
          type="datetime-local"
          name="measuredAt"
          required
          defaultValue={originalTime || localTime(new Date()).slice(0, 16)}
          slotProps={{
            inputLabel: { shrink: true },
            htmlInput: { step: "any" },
          }}
        />
        <TextField
          label="Заметка к измерению"
          multiline
          minRows={3}
          name="note"
          defaultValue={entry?.note}
          slotProps={{ htmlInput: { maxLength: 500 } }}
        />
        {error && <p role="alert">{error}</p>}
        <div className="actions">
          <Button variant="contained" type="submit" disabled={saving}>
            {entry ? "Сохранить изменения" : "Сохранить"}
          </Button>
          <Link to="/measurements">Отмена</Link>
        </div>
      </form>
    </>
  );
}
