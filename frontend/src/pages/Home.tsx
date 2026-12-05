import { formatDate, formatValue } from "../entities/measurement/format";
import { Link, useLoaderData } from "react-router-dom";
import {
  kinds,
  types,
  type Measurement,
} from "../entities/measurement/model";
import { Records } from "../entities/measurement/Records";

export function Home() {
  const entries = useLoaderData<Measurement[]>();
  return (
    <>
      <h1>Обзор показателей</h1>
      <section className="banner">
        <div>
          <h2>Больше внимания себе</h2>
          <p>
            Записывайте показатели здоровья дома и возвращайтесь к ним в удобное
            время.
          </p>
          <Link className="primary" to="/measurements/new">
            Добавить измерение
          </Link>
        </div>
        <img src="/favicon.svg" alt="" />
      </section>
      <h2>Последние измерения</h2>
      <div id="metrics">
        {kinds.map((kind) => {
          const latest = entries.find((entry) => entry.type === kind);
          return (
            <article key={kind} className={"metric " + kind}>
              <h3>{types[kind][0]}</h3>
              <b>{latest ? formatValue(latest) : "—"}</b>
              <small>{types[kind][1]}</small>
              <time>{latest ? formatDate(latest) : "Пока нет записей"}</time>
            </article>
          );
        })}
      </div>
      <div className="section-heading">
        <h2>Последние записи</h2>
        <Link to="/measurements">Вся история</Link>
      </div>
      <Records entries={entries.slice(0, 5)} />
    </>
  );
}
