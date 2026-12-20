import { createMemo, createSignal, Match, Show, Switch } from "solid-js";
import { FilterSelect } from "@/components/filters/FilterSelect.scoped.jsx";
import { UserSearchIcon, UsersIcon } from "@/assets/icons.jsx";
import "./MediaUsersSelect.scoped.css"
import { LoaderCircle } from "@/components/LoaderCircle.scoped.jsx";
import { cachedUserInfos } from "@/state/globalState.js";

/**
 * @param {Object} props
 * @param {string[]} props.users Included user names
 * @param {string[]} props.excludedUsers Excluded user names
 * @param {(users: string[], excludedUsers: string[]) => void} props.onChange
 */
export function MediaUsersSelect(props) {
  const [input, setInput] = createSignal("");

  const usersOptions = createMemo(() => {

    const cachedUser = cachedUserInfos();
    const optionsMap = new Map();
    props.users              .forEach(name => optionsMap.set(name.toLowerCase(),      { description: name                           }));
    props.excludedUsers      .forEach(name => optionsMap.set(name.toLowerCase(),      { description: name                           }));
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

  const usersValues = createMemo(() => [...props.users.map(name => name.toLowerCase()), ...props.excludedUsers.map(name => "-" + name.toLowerCase())]);

  const handleUsersChange = ({ user }) => {
    const nameOf = id => usersOptions().find(option => option.id === id)?.description ?? id;
    const users = [];
    const excludedUsers = [];
    for (const token of user) {
      if (token[0] === "-") excludedUsers.push(nameOf(token.slice(1)));
      else users.push(nameOf(token));
    }
    props.onChange(users, excludedUsers);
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
