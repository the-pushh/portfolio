import { useSyncExternalStore } from "react";

// The listening room only works on a laptop, so phones and tablets skip it. draft.css has the same line.
export const ROOMLESS = "(max-width: 720px), (hover: none) and (pointer: coarse)";

// The menu in the header and in Lenon's panel, in the order of the page.
const all = [
  { id: "work", name: "Work" },
  { id: "projects", name: "Projects" },
  { id: "room", name: "Room" },
  { id: "letter", name: "Letter" },
  { id: "hello", name: "Say hello" },
];
const roomless = all.filter(({ id }) => id !== "room");
const watch = (changed: () => void) => {
  const query = matchMedia(ROOMLESS);
  query.addEventListener("change", changed);
  return () => query.removeEventListener("change", changed);
};
export const useSections = () => useSyncExternalStore(watch, () => matchMedia(ROOMLESS).matches ? roomless : all, () => all);
