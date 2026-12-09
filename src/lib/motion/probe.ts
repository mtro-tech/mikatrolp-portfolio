// Temporary, to be removed before this branch is merged: with ?probe in the address,
// three strips behind every held scene change colour once a second, each in another
// way. Which of them blink under a phone browser's toolbar tells how a colour can be
// changed there. (route.css: .probe-strip)
export function probe() {
  if (!location.search.includes("probe")) return;
  const box = document.createElement("pre");
  box.className = "probe-box";
  box.textContent =
    "probe 2\nunder the toolbar:\nwhich strips blink?\nleft, middle, right";
  document.body.append(box);
  const strips: HTMLElement[] = [];
  const add = () => {
    for (const spacer of document.querySelectorAll(".pin-spacer")) {
      if (spacer.querySelector(".probe-strip")) continue;
      for (const kind of ["", "probe-strip--fade", "probe-strip--layer"]) {
        const strip = document.createElement("div");
        strip.className = `probe-strip ${kind}`;
        spacer.prepend(strip);
        strips.push(strip);
      }
    }
  };
  let on = false;
  setInterval(() => {
    add();
    on = !on;
    for (const strip of strips) strip.classList.toggle("is-on", on);
  }, 1000);
}
