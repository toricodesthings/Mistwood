// Its own small entry, so the opening and rest never wait on the app bundle.
import { open, rest } from "./steady";

const away = () => rest(document.hidden || !document.hasFocus());
away();
for (const type of ["blur", "focus"]) addEventListener(type, away);
document.addEventListener("visibilitychange", away);
void open();
