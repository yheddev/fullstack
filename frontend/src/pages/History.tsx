import { useState } from "react";
import { Button, TextField } from "@mui/material";
import { useLoaderData } from "react-router-dom";
import { kinds, types, type Measurement } from "../entities/measurement/model";
import { DeletableRecords } from "../features/DeleteMeasurement";

export function History() {
  const entries = useLoaderData<Measurement[]>();
  const [kind, setKind] = useState("");
  const [search, setSearch] = useState("");
  const [order, setOrder] = useState("desc");
  const visible = entries.filter(
    (entry) =>
      (!kind || entry.type === kind) &&
      entry.note.toLowerCase().includes(search.trim().toLowerCase()),
  );
  if (order === "asc") visible.reverse();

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
      <DeletableRecords
        entries={visible}
        empty={
          entries.length
            ? "По вашему запросу ничего не найдено"
            : "Пока нет измерений"
        }
      />
    </>
  );
}
