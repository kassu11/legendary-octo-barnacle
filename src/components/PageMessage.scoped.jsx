import "./PageMessage.scoped.css";

/**
 * Text in the body column of the page grid. Plain text would be placed in the narrow side column
 * @param {Object} props
 * @param {import("solid-js").JSX.Element} props.children
 */
export function PageMessage(props) {
  return <p class="page-message">{props.children}</p>;
}
