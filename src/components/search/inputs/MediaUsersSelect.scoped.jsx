import { useSearchParams } from "@solidjs/router";
import { createMemo, createSignal, Match, Show, Switch } from "solid-js";
import { useParsedSearchParams } from "@/state/providers.js";
import { FilterSelect } from "@/components/filters/FilterSelect.scoped.jsx";
import { UserSearchIcon, UsersIcon } from "@/assets/icons.jsx";
import "./MediaUsersSelect.scoped.css"
import { LoaderCircle } from "@/components/LoaderCircle.scoped.jsx";
import { cachedUserInfos } from "@/state/globalState.js";

export const [usersData, setUsersData] = createSignal({}, { equals: false });

export function MediaUsersSelect() {
  const parsedSearchParams = useParsedSearchParams();
  const [, setSearchParams] = useSearchParams();
  const [input, setInput] = createSignal("");

  const usersOptions = createMemo(() => {

    const { users, excludedUsers } = parsedSearchParams();
    const cachedUser = cachedUserInfos();
    const optionsMap = new Map();
    users                    .forEach(name => optionsMap.set(name.toLowerCase(),      { description: name                           }));
    excludedUsers            .forEach(name => optionsMap.set(name.toLowerCase(),      { description: name                           }));
    Object.values(cachedUser).forEach(user => optionsMap.set(user.name.toLowerCase(), { description: user.name, avatar: user.avatar }));

    const options = [];
    optionsMap.forEach((obj, id) => {
      obj.id = id;
      options.push(obj);
    });

    options.sort((a, b) => a.id.localeCompare(b.id));

    if (input().length && !optionsMap.has(input().toLowerCase())) options.push({ id: input().toLowerCase(), description: input(), internalSearch: true });

    return options;

  });

  const usersValues = createMemo(() => {
    const { users, excludedUsers } = parsedSearchParams();
    return [...users.map(name => name.toLowerCase()), ...excludedUsers.map(name => "-" + name.toLowerCase())];
  });

  const handleUsersChange = ({ user }) => {
    const nameOf = id => usersOptions().find(option => option.id === id)?.description ?? id;
    setSearchParams({ user: user.map(token => token[0] === "-" ? "ex-" + nameOf(token.slice(1)) : "in-" + nameOf(token)) }, { replace: true });
  };

  return (
    <FilterSelect
      param="user"
      excludable
      noPreview
      noEscapeCancel
      tooltip="Filter by the lists of other users. Click once to include, twice to exclude"
      each={usersOptions()}
      value={usersValues()}
      setSearchParams={handleUsersChange}
      onQueryChange={setInput}
      icon={<UsersIcon />}
      button="User List"
      emptyText="Type a username to search for it"
      rowIcon={row => (
        <Switch>
          <Match when={row.internalSearch}>
            <UserSearchIcon scoped class="user-search" />
          </Match>
          <Match when={true}>
            <div class="profile-wrapper">
              <Show when={row.avatar} fallback={<LoaderCircle scoped class="loader-circle" />}>
                <img src={row.avatar} alt="Profile picture" />
              </Show>
            </div>
          </Match>
        </Switch>
      )}
      rowLabel={row => row.internalSearch ? `Search for: ${row.description}` : row.description}
    />
  );
}
