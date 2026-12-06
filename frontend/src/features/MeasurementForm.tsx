import { useState, type FormEvent } from "react";
import { Button, TextField } from "@mui/material";
import { Link, useNavigate } from "react-router-dom";
import {
  kinds,
  types,
  type Kind,
  type Measurement,
} from "../entities/measurement/model";
import { formErrors } from "../shared/response";
import { saveMeasurement } from "../entities/measurement/api";
import { validateValue, valueHint, type ValueField } from "../entities/measurement/validation";

function localTime(date: Date) {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, -1);
}

export function MeasurementForm({ entry }: { entry?: Measurement }) {
  const navigate = useNavigate();
  const [kind, setKind] = useState<Kind>(entry?.type ?? "pulse");
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<ValueField | "type" | "measured_at" | "note", string>>>({});
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const originalTime = entry ? localTime(new Date(entry.measured_at)) : "";
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const text = (name: string) => String(fields.get(name) ?? "").trim();
    const number = (name: string) => Number(text(name).replace(",", "."));
    const errors: Partial<Record<ValueField, string>> = {};
    if (kind === "pressure") {
      errors.systolic = validateValue("systolic", text("systolic"));
      errors.diastolic = validateValue("diastolic", text("diastolic"));
      if (!errors.systolic && !errors.diastolic && number("systolic") <= number("diastolic")) {
        errors.systolic = "Верхнее давление должно быть больше нижнего.";
      }
    } else {
      errors.value = validateValue(kind, text("value"));
    }
    setFieldErrors(errors);
    setError("");
    const invalid = Object.entries(errors).find(([, message]) => message);
    if (invalid) {
      (event.currentTarget.elements.namedItem(invalid[0]) as HTMLInputElement).focus();
      return;
    }
    const date = new Date(text("measuredAt"));
    if (!Number.isFinite(date.getTime()) || date.getFullYear() > 9999) {
      setFieldErrors({ measured_at: "Укажите корректные дату и время." });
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
      const valueHints: Record<string, string> = kind === "pressure"
        ? { systolic: valueHint("systolic"), diastolic: valueHint("diastolic") }
        : { value: valueHint(kind) };
      const { fields, message } = formErrors(e, {
        type: "Выберите тип показателя.",
        measured_at: "Укажите корректные дату и время.",
        note: "Введите заметку до 500 символов без служебных символов.",
        ...valueHints,
      });
      setFieldErrors(fields);
      setError(message && "Не удалось сохранить измерение. " + message);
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
          error={!!fieldErrors.type}
          helperText={fieldErrors.type}
          value={kind}
          onChange={(e) => {
            setKind(e.target.value as Kind);
            setFieldErrors({});
            setError("");
          }}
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
              error={!!fieldErrors.systolic}
              helperText={fieldErrors.systolic}
              required
              defaultValue={entry?.type === kind ? entry.systolic : ""}
              slotProps={{ htmlInput: { inputMode: "numeric" } }}
            />
            <TextField
              label="Нижнее давление, мм рт. ст."
              name="diastolic"
              error={!!fieldErrors.diastolic}
              helperText={fieldErrors.diastolic}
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
            error={!!fieldErrors.value}
            helperText={fieldErrors.value}
            required
            defaultValue={entry?.type === kind ? entry.value : ""}
            slotProps={{ htmlInput: { inputMode: "decimal" } }}
          />
        )}
        <TextField
          label="Дата и время"
          type="datetime-local"
          name="measuredAt"
          error={!!fieldErrors.measured_at}
          helperText={fieldErrors.measured_at}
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
          error={!!fieldErrors.note}
          helperText={fieldErrors.note}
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
