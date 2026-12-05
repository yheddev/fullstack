import { useLoaderData, useOutletContext } from "react-router-dom";
import type { JournalProfile } from "../entities/profile/api";
import type { User } from "../entities/user/api";

export function Profile() {
  const user = useOutletContext<User>();
  const profile = useLoaderData<JournalProfile>();
  return (
    <>
      <h1>Личный кабинет</h1>
      <dl className="panel profile-details">
        <dt>Логин аккаунта</dt>
        <dd>{user.login}</dd>
        <dt>Имя профиля журнала</dt>
        <dd>{profile.name}</dd>
      </dl>
    </>
  );
}
