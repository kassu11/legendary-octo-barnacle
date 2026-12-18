import { Link } from "@/components/ui/Link.scoped.jsx";
import { useParams } from "@solidjs/router";
import { useUser } from "@/state/providers.js";
import { For } from "solid-js";
import { GenresCardStats } from "./GenresCardStats.scoped.jsx";
import { GenreMediaCardsScoped } from "./GenreMediaCards.scoped.jsx";
import { COMBINED_LIST } from "@/constants/mediaLists.js";
import "./GenreItems.scoped.css";

export function GenreItems(props) {
  const params = useParams();
  const {user} = useUser();

  return (
    <ol class="grid-column-auto-fill">
      <For
        each={props.genres.sort((a, b) => b[props.state()] - a[props.state()] || a.genre.localeCompare(b.genre))}>{(genre, i) => (
        <li class="item">
          <div class="header">
            <div class="flex-space-between">
              <h2>
                <Link href={"/ani/search/" + params.type + "?onList=false&genre=" + encodeURIComponent(genre.genre)}>
                  {genre.genre}
                </Link>
              </h2>
              <p class="ranking">#{i() + 1}</p>
            </div>
            <GenresCardStats genre={genre}/>
          </div>
          <div class="wrapper">
            <div className="flex-space-between">
              <p>User {params.type}</p>
              <Link noScroll href={"/user/" + user().name + "/" + params.type + "/list?genre=" + encodeURIComponent(genre.genre) + "&list=" + COMBINED_LIST + "&userStatus=-PLANNING"}>Show all</Link>
            </div>
            <GenreMediaCardsScoped store={props.store} setStore={props.setStore} mediaIds={genre.mediaIds} allMediaIds={props.mediaIds()} />
          </div>
        </li>
      )}</For>
    </ol>
  );
}
