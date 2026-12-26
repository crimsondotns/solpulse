/**
 * Where something that must lie above everything has to be drawn. The browser puts an open modal
 * dialog above the whole page, whatever the z-index, and only what is inside it can be pressed.
 */
export function topLayer(): HTMLElement {
  return [...document.querySelectorAll<HTMLElement>("dialog[open]")].at(-1) ?? document.body;
}
