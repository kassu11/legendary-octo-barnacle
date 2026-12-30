import { A } from "@solidjs/router";
import { LogoIcon } from "@/assets/icons.jsx";
import "./NavigationBrand.scoped.css";

export function NavigationBrand() {
  return (
    <A scoped href="/" end class="brand" aria-label="Legendary Octo Barnacle, home">
      <LogoIcon scoped class="logo" />
      <span class="name" aria-hidden="true">Octo Barnacle</span>
    </A>
  );
}
