import { useState } from "react";
import { loadUser, type User } from "../entities/user/api";
import { loadJournalProfile } from "../entities/profile/api";
import { Profile } from "../pages/Profile";
import { ApiError, checkResponse, fetchResponse } from "../shared/response";
import { setAccess } from "../shared/session";
import { Login } from "../pages/Login";
import { createTheme, ThemeProvider, Button } from "@mui/material";
import {
  createBrowserRouter,
  RouterProvider,
  Link,
  NavLink,
  Outlet,
  useNavigation,
  useNavigate,
  useLoaderData,
  useRevalidator,
  useRouteError,
} from "react-router-dom";
import {
  getMeasurement,
  listMeasurements,
} from "../entities/measurement/api";
import type { Measurement } from "../entities/measurement/model";
import { MeasurementForm } from "../features/MeasurementForm";
import { History } from "../pages/History";
import { Home } from "../pages/Home";
import "./style.css";

function Layout() {
  const navigation = useNavigation();
  const navigate = useNavigate();
  const user = useLoaderData<User>();
  const [error, setError] = useState("");
  async function logout() {
    try {
      await checkResponse(await fetchResponse("/api/auth/logout", { method: "POST" }));
      setAccess("");
      await navigate("/login", { replace: true });
    } catch (error) {
      setError("Не удалось выйти. " + (error as Error).message);
    }
  }
  return (
    <>
      <a className="skip" href="#content">
        К содержимому
      </a>
      <aside>
        <Link to="/" className="brand">
          <b>♡</b> рядом<span>.</span>
        </Link>
        <small>журнал здоровья</small>
        <nav aria-label="Основная навигация">
          <NavLink end to="/">
            Главная
          </NavLink>
          <NavLink end to="/measurements">
            История
          </NavLink>
          <NavLink to="/measurements/new">Добавить измерение</NavLink>
          <NavLink to="/profile">Личный кабинет</NavLink>
        </nav>
      </aside>
      <header>
        Домашний мониторинг <span>{user.login}</span>
        <Button onClick={logout}>Выйти</Button>
      </header>
      <main id="content" tabIndex={-1}>
        {navigation.state === "loading" && <Loading />}
        {error && <p role="alert">{error}</p>}
        <Outlet context={user} />
      </main>
    </>
  );
}

function Loading() {
  return <p role="status">Загружаем данные…</p>;
}
function LoadError() {
  const error = useRouteError() as Error;
  const { revalidate } = useRevalidator();
  return (
    <div role="alert">
      <p>Журнал пока недоступен. {error.message}</p>
      <Button onClick={() => revalidate()}>Повторить загрузку</Button>
    </div>
  );
}
function EditError() {
  const error = useRouteError();
  if (!(error instanceof ApiError) || error.status !== 404) return <LoadError />;
  return (
    <>
      <h1 role="alert">Измерение не найдено</h1>
      <Link to="/measurements">Вернуться в историю</Link>
    </>
  );
}

function Edit() {
  const entry = useLoaderData<Measurement>();
  return <MeasurementForm key={entry.id} entry={entry} />;
}

const router = createBrowserRouter([
  { path: "/login", element: <Login /> },
  {
    element: <Layout />,
    loader: loadUser,
    errorElement: <LoadError />,
    hydrateFallbackElement: <Loading />,
    children: [
      {
        path: "/",
        loader: listMeasurements,
        element: <Home />,
        errorElement: <LoadError />,
      },
      {
        path: "/measurements",
        loader: listMeasurements,
        element: <History />,
        errorElement: <LoadError />,
      },
      {
        path: "/profile",
        loader: loadJournalProfile,
        element: <Profile />,
        errorElement: <LoadError />,
      },
      { path: "/measurements/new", element: <MeasurementForm /> },
      {
        path: "/measurements/:id/edit",
        loader: ({ params }) => getMeasurement(params.id!),
        element: <Edit />,
        errorElement: <EditError />,
      },
      {
        path: "*",
        element: (
          <>
            <h1>Страница не найдена</h1>
            <Link to="/">На главную</Link>
          </>
        ),
      },
    ],
  },
]);
const theme = createTheme({
  palette: { primary: { main: "#7551a8" } },
  typography: {
    fontFamily: "system-ui, sans-serif",
    button: { textTransform: "none" },
  },
});
export function App() {
  return (
    <ThemeProvider theme={theme}>
      <RouterProvider router={router} />
    </ThemeProvider>
  );
}
