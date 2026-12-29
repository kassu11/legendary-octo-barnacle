import { SectionHeader } from "@/components/ui/SectionHeader.scoped.jsx";
import { ErrorBoundary, For, Show } from "solid-js";
import "./StaffPreview.scoped.css";
import { A } from "@solidjs/router";
import { formatTitleToUrl } from "@/utils/formatUtils.js";
import { PageMessage } from "@/components/PageMessage.scoped.jsx";

export function StaffPreview(props) {
  return (
    <ErrorBoundary fallback={<PageMessage>Anilist staff preview error</PageMessage>}>
      <Show when={props.staff}>
        <div class="staff-preview">
          <SectionHeader subNavigation href="staff" title="Staff" />
          <ol>
            <For each={props.staff}>{staff => (
              <li>
                <A scoped href={"/ani/staff/" + staff.node.id + "/" + formatTitleToUrl(staff.node.name.userPreferred) + (props.isAdult ? "?age=any" : "")}>
                  <img src={staff.node.image.large} alt="Staff profile" />
                  <div>
                    <p>{staff.node.name.userPreferred}</p>
                    <p>{staff.role}</p>
                  </div>
                </A>
              </li>
            )}</For>
          </ol>
        </div>
      </Show>
    </ErrorBoundary>
  );
}
