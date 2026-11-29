import { useState } from "react";
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  TextField,
} from "@mui/material";
import { useLoaderData, useRevalidator } from "react-router-dom";
import {
  deleteMeasurement,
  formatValue,
  kinds,
  types,
  type Measurement,
} from "../measurements/api";
import { Records } from "../shared/Records";

export function History() {
  const entries = useLoaderData<Measurement[]>();
  const { revalidate } = useRevalidator();
  const [kind, setKind] = useState("");
  const [search, setSearch] = useState("");
  const [order, setOrder] = useState("desc");
  const [selected, setSelected] = useState<Measurement | null>(null);
  const [removing, setRemoving] = useState(false);
  const [error, setError] = useState("");
  const visible = entries.filter(
    (entry) =>
      (!kind || entry.type === kind) &&
      entry.note.toLowerCase().includes(search.trim().toLowerCase()),
  );
  if (order === "asc") visible.reverse();

  async function remove() {
    if (!selected) return;
    setRemoving(true);
    try {
      await deleteMeasurement(selected.id);
      setSelected(null);
      await revalidate();
    } catch (e) {
      setError("Не удалось удалить измерение. " + (e as Error).message);
    } finally {
      setRemoving(false);
    }
  }
  return (
    <>
      <h1>История измерений</h1>
      <div id="filters" className="panel">
        <TextField
          select
          label="Тип показателя"
          value={kind}
          onChange={(e) => setKind(e.target.value)}
          slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}
        >
          <option value="">Все показатели</option>
          {kinds.map((k) => (
            <option key={k} value={k}>
              {types[k][0]}
            </option>
          ))}
        </TextField>
        <TextField
          label="Поиск по заметке"
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <TextField
          select
          label="Порядок записей"
          value={order}
          onChange={(e) => setOrder(e.target.value)}
          slotProps={{ select: { native: true } }}
        >
          <option value="desc">Сначала новые</option>
          <option value="asc">Сначала старые</option>
        </TextField>
        <Button
          onClick={() => {
            setKind("");
            setSearch("");
            setOrder("desc");
          }}
        >
          Сбросить
        </Button>
      </div>
      <Records
        entries={visible}
        empty={
          entries.length
            ? "По вашему запросу ничего не найдено"
            : "Пока нет измерений"
        }
        onDelete={(entry) => {
          setError("");
          setSelected(entry);
        }}
      />
      <Dialog
        open={!!selected}
        onClose={() => {
          if (!removing) setSelected(null);
        }}
        aria-labelledby="delete-title"
      >
        <DialogTitle id="delete-title">Удалить измерение?</DialogTitle>
        <DialogContent>
          {selected &&
            [
              types[selected.type][0],
              formatValue(selected),
              types[selected.type][1],
              selected.note,
            ].join(" ")}
          {error && <p role="alert">{error}</p>}
        </DialogContent>
        <DialogActions>
          <Button
            autoFocus
            disabled={removing}
            onClick={() => setSelected(null)}
          >
            Отмена
          </Button>
          <Button disabled={removing} onClick={remove}>
            Удалить
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
