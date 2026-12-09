// Temporary, to be removed before this branch is merged: with ?probe in the address,
// the page asks for the dark colour and gives it back every two seconds, through the
// same code the scenes use. On a phone this shows whether the area under the toolbar
// follows the header.
import { wishTone } from "./stage";

export function probe() {
  if (!location.search.includes("probe")) return;
  const box = document.createElement("pre");
  box.className = "probe-box";
  document.body.append(box);
  const self = {};
  let on = false;
  setInterval(() => {
    on = !on;
    wishTone(self, on ? "ink" : undefined);
    box.textContent = `probe 4\nheader ${on ? "dark" : "light"}\ndoes the area under\nthe toolbar blink too?`;
  }, 2000);
}
