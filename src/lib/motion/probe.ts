// Temporary, to be removed before this branch is merged: with ?probe in the address,
// every layer that could show under a phone browser's toolbar gets its own colour, and
// a small box shows the sizes the browser reports. One screenshot from the phone then
// tells which layer its toolbar area shows. (route.css: html.probe)
export function probe() {
  if (!location.search.includes("probe")) return;
  document.documentElement.classList.add("probe");
  const box = document.createElement("pre");
  box.className = "probe-box";
  document.body.append(box);
  const size = (unit: string) => {
    const ruler = document.createElement("div");
    ruler.style.cssText = `position:fixed;top:0;height:100${unit};width:0`;
    document.body.append(ruler);
    const height = ruler.getBoundingClientRect().height;
    ruler.remove();
    return Math.round(height);
  };
  const read = () => {
    const held = [...document.querySelectorAll(".stage-frame")].find(
      (frame) => getComputedStyle(frame).position === "fixed",
    );
    const rect = held?.getBoundingClientRect();
    box.textContent = [
      "probe 1",
      `screen ${screen.height}  inner ${innerHeight}`,
      `visual ${Math.round(visualViewport?.height ?? 0)}  client ${document.documentElement.clientHeight}`,
      `svh ${size("svh")}  lvh ${size("lvh")}  dvh ${size("dvh")}`,
      `frame ${rect ? `${Math.round(rect.top)} to ${Math.round(rect.bottom)}` : "not held"}`,
      `tone ${document.documentElement.dataset.tone ?? "none"}`,
    ].join("\n");
  };
  read();
  setInterval(read, 500);
}
