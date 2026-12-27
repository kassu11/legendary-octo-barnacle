import { LoginButton } from "./LoginButton.scoped.jsx";
import "./LoginRequired.scoped.css";

/**
 * Shown in place of content that needs an AniList account
 * @param {Object} props
 * @param {string} props.message What the user gets by logging in
 */
export function LoginRequired(props) {
  return (
    <div data-scope-root class="login-required">
      <p>{props.message}</p>
      <LoginButton />
    </div>
  );
}
