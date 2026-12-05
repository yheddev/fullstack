import { Button } from "@mui/material";
import { Link } from "react-router-dom";
import { formatDate, formatValue } from "./format";
import { types, type Measurement } from "./model";

interface Props {
  entries: Measurement[];
  empty?: string;
  onDelete?: (entry: Measurement) => void;
}

export function Records({
  entries,
  empty = "Пока нет измерений",
  onDelete,
}: Props) {
  return (
    <section id="records" aria-label="Записи журнала">
      {!entries.length && <p>{empty}</p>}
      {entries.map((entry) => (
        <article className="record" key={entry.id}>
          <strong className={entry.type}>{types[entry.type][0]}</strong>
          <b>
            {formatValue(entry)} {types[entry.type][1]}
          </b>
          <time dateTime={entry.measured_at}>{formatDate(entry)}</time>
          <span>{entry.note}</span>
          {onDelete && (
            <div className="actions">
              <Link to={"/measurements/" + entry.id + "/edit"}>Изменить</Link>
              <Button onClick={() => onDelete(entry)}>Удалить</Button>
            </div>
          )}
        </article>
      ))}
    </section>
  );
}
