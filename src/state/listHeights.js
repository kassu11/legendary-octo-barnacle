import { getSessionStorageJson, setSessionStorageJson } from "@/utils/sessionStorageUtils";

const STORAGE_KEY = "LOB-list-heights";
const heightsByList = getSessionStorageJson(STORAGE_KEY, {});
window.addEventListener("pagehide", () => setSessionStorageJson(STORAGE_KEY, heightsByList));

// Measured item heights of the virtual lists. Items with different heights are laid out the same way when the list opens again,
// so the same item is at the restored scroll position
export const getListHeights = listKey => heightsByList[listKey] ??= {};
