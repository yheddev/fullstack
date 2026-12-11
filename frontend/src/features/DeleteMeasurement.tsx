import { useState } from "react";
import { Button, Dialog, DialogActions, DialogContent, DialogTitle } from "@mui/material";
import { useRevalidator } from "react-router-dom";
import { deleteMeasurement } from "../entities/measurement/api";
import { formatValue } from "../entities/measurement/format";
import { types, type Measurement } from "../entities/measurement/model";
import { Records } from "../entities/measurement/Records";

export function DeletableRecords({ entries, empty }: { entries: Measurement[]; empty: string }) {
  const { revalidate, state } = useRevalidator();
  const [selected, setSelected] = useState<Measurement | null>(null);
  const [removing, setRemoving] = useState(false);
  const [error, setError] = useState("");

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
  if (state === "loading") {
    return <p role="status">Обновляем историю…</p>;
  }

  return (
    <>
      <Records
        entries={entries}
        empty={empty}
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
