import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import * as motion from "../src/lib/motion/tokens";

for (const [locale, other] of [
  ["en", "de"],
  ["de", "en"],
] as const) {
  test(`/${locale}/ loads and switches to /${other}/`, async ({ page }) => {
    await page.goto(`/${locale}/`);
    await expect(page.locator("html")).toHaveAttribute("lang", locale);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Mika Trolp",
    );
    // Arrival is the h1; the other seven chapters are h2s.
    await expect(page.getByRole("heading", { level: 2 })).toHaveCount(7);

    await page.locator(`a[hreflang="${other}"]`).click();
    await expect(page).toHaveURL(new RegExp(`/${other}/$`));
    await expect(page.locator("html")).toHaveAttribute("lang", other);
  });
}

test("/ redirects to /en/", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/en\/$/);
});

test("the hero line is decorative and static under reduced motion", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/en/");
  await expect(page.locator("html")).toHaveAttribute("data-motion", "off");
  // Two drawings exist (desktop and mobile); one is shown per width, in two layers:
  // the map ground, and the objects on it.
  const layers = page.locator("svg.scene:visible");
  await expect(layers).toHaveCount(2);
  const scene = layers.last();
  await expect(layers.first()).toHaveAttribute("aria-hidden", "true");
  await expect(scene).toHaveAttribute("aria-hidden", "true");
  await expect(scene.locator(".skyline")).toHaveCSS("animation-name", "none");
  // Without motion the whole route is drawn and nothing gets pinned.
  await expect(scene.locator(".route-start")).toHaveCSS(
    "stroke-dashoffset",
    "0px",
  );
  await expect(page.locator(".pin-spacer")).toHaveCount(0);
  await expect(scene.getByText("St. Gallen")).toBeVisible();
});

test("the motion toggle switches motion off and remembers it", async ({
  page,
}) => {
  await page.goto("/en/");
  const html = page.locator("html");
  const toggle = page.getByRole("button", { name: /Motion/ });
  await expect(html).toHaveAttribute("data-motion", "on");
  // The accessible name leaves out the hidden state, as a screen reader would.
  await expect(toggle).toHaveAccessibleName("Motion: on");

  await toggle.click();
  await expect(html).toHaveAttribute("data-motion", "off");
  await expect(toggle).toHaveAccessibleName("Motion: off");
  await expect(page.locator("svg.scene:visible .skyline")).toHaveCSS(
    "animation-name",
    "none",
  );

  await page.reload();
  await expect(html).toHaveAttribute("data-motion", "off");

  // The setting is the only thing the site stores, and no cookie is set.
  expect(await page.evaluate(() => Object.keys(localStorage))).toEqual([
    "motion",
  ]);
  expect(await page.context().cookies()).toEqual([]);
});

test("the header shows the chapter being read", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/en/");
  const stage = page.locator("[data-stage]");
  await expect(stage).toHaveText("Arrival");
  await page.locator(".check-in").scrollIntoViewIfNeeded();
  await page.getByText("Languages").scrollIntoViewIfNeeded();
  await expect(stage).toHaveText("Check-in");
  await page
    .locator('[data-foundations] [data-group="carry"]')
    .scrollIntoViewIfNeeded();
  await expect(stage).toHaveText("Foundations");
  await page
    .locator('[data-bar] [data-group="learning"]')
    .scrollIntoViewIfNeeded();
  await expect(stage).toHaveText("Behind the bar");
  await page
    .locator("[data-academy] [data-module]")
    .last()
    .scrollIntoViewIfNeeded();
  await expect(stage).toHaveText("The academy");
  await page
    .locator('[data-flight] [data-group="learn"]')
    .scrollIntoViewIfNeeded();
  await expect(stage).toHaveText("Next destination");
  await page
    .locator('[data-concierge] [data-group="project"]')
    .scrollIntoViewIfNeeded();
  await expect(stage).toHaveText("Concierge of the future");
  // The last chapter: the end of the page.
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await expect(stage).toHaveText("Check-out");
});

test("Check-in is complete and static without motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/de/");
  const chapter = page.locator("[data-check-in]");
  // Every part of the route is drawn and nothing is held or animated.
  for (const path of await chapter.locator(".route-line:visible").all()) {
    await expect(path).toHaveCSS("stroke-dashoffset", "0px");
    await expect(path).toHaveCSS("animation-name", "none");
  }
  await expect(page.locator(".pin-spacer")).toHaveCount(0);
  await expect(chapter.getByRole("heading", { level: 2 })).toHaveText(
    "Check-in",
  );
  // All ten lines of the copy are on the page at once.
  const lines = chapter.locator("[data-beat], [data-line]");
  await expect(lines).toHaveCount(10);
  for (const line of await lines.all()) {
    await expect(line).toBeVisible();
    await expect(line).toHaveCSS("opacity", "1");
  }
  await expect(chapter.getByRole("listitem")).toHaveCount(3);
});

// Scroll a held scene to a share (0 to 1) of its timeline. `screens` is how long the
// scene is held, as in src/lib/motion/tokens.ts.
async function playStage(
  page: Page,
  chapter: string,
  share: number,
  screens: { desktop: number; phone: number },
) {
  await page.evaluate(
    ({ chapter, share, screens }) => {
      const frame = document.querySelector(`${chapter} [data-stage-frame]`)!;
      const spacer = frame.closest(".pin-spacer") ?? frame;
      const top =
        spacer.getBoundingClientRect().top +
        window.scrollY -
        document.querySelector("header")!.offsetHeight;
      const held = window.matchMedia("(width >= 60rem)").matches
        ? screens.desktop
        : screens.phone;
      window.scrollTo(0, top + share * window.innerHeight * held);
    },
    { chapter, share, screens },
  );
}

// A scene that is played from moment to moment (src/lib/motion/stage.ts): scroll to
// just past where its moment `index` starts. The moment then plays by itself.
const toMoment = (
  page: Page,
  chapter: string,
  scene: { span: number; moments: readonly { at: number }[] },
  index: number,
) =>
  playStage(page, chapter, (scene.moments[index].at + 0.05) / scene.span, {
    desktop: scene.span / 4,
    phone: scene.span / 4,
  });
const playFoundations = (page: Page, moment: number) =>
  toMoment(page, "[data-foundations]", motion.foundations, moment);

// Positions are units on each scene's timeline (checkIn.at, bar.at, …).
const playCheckIn = (page: Page, position: number) =>
  playStage(page, "[data-check-in]", position / 16, { desktop: 4, phone: 3.7 });
const playBar = (page: Page, moment: number) =>
  toMoment(page, "[data-bar]", motion.bar, moment);
const playFlight = (page: Page, moment: number) =>
  toMoment(page, "[data-flight]", motion.flight, moment);
// Into the flight itself, which follows the scroll: `share` of the way through it.
const flyTo = (page: Page, share: number) =>
  playStage(
    page,
    "[data-flight]",
    (motion.flight.moments[1].at +
      share * (motion.flight.moments[2].at - motion.flight.moments[1].at)) /
      motion.flight.span,
    { desktop: motion.flight.span / 4, phone: motion.flight.span / 4 },
  );
const playConcierge = (page: Page, moment: number) =>
  toMoment(page, "[data-concierge]", motion.concierge, moment);
const playCheckOut = (page: Page, moment: number) =>
  toMoment(page, "[data-check-out]", motion.checkOut, moment);
const playAcademy = (page: Page, moment: number) =>
  toMoment(page, "[data-academy]", motion.academy, moment);

test("Check-in plays as a held scene, one beat at a time", async ({ page }) => {
  await page.goto("/en/");
  await expect(page.locator("html")).toHaveAttribute("data-motion-ready", "");
  const chapter = page.locator("[data-check-in]");
  const began = chapter.locator('[data-beat="began"]');
  const meaning = chapter.locator("[data-line]");

  // Nothing is written before its moment.
  await expect(began.first()).toHaveCSS("opacity", "0");

  const header = page.locator(".site-header");
  await playCheckIn(page, 0.8);
  await expect(began.first()).toHaveCSS("opacity", "1");
  await expect(header).not.toHaveAttribute("data-tone");
  await expect(began.last()).toHaveCSS("opacity", "0");
  await expect(meaning.first()).toHaveCSS("opacity", "0");

  // The dark scene: the hospitality lines have gathered, the first beats are gone.
  await playCheckIn(page, 6.2);
  await expect(meaning.last()).toHaveCSS("opacity", "1");
  await expect(began.first()).toHaveCSS("opacity", "0");
  // The header has joined the dark scene (pine ink), and its text is still readable.
  await expect(header).toHaveAttribute("data-tone", "ink");
  await expect(header).toHaveCSS("background-color", "rgb(30, 43, 38)");
  const dark = await new AxeBuilder({ page })
    .include("[data-check-in]")
    .include(".site-header")
    .withRules(["color-contrast"])
    .analyze();
  expect(dark.violations).toEqual([]);

  // The route and its line belong together: they start together, are under way
  // together, and are done together.
  const routeLeft = () =>
    chapter
      .locator("[data-route]:visible")
      .evaluate((path) =>
        Number.parseFloat(getComputedStyle(path).strokeDashoffset),
      );
  const legShown = () =>
    chapter
      .locator('[data-beat="leg"]')
      .first()
      .evaluate((line) => Number(getComputedStyle(line).opacity));
  await playCheckIn(page, 9.6);
  await expect(header).not.toHaveAttribute("data-tone");
  expect(await routeLeft()).toBeGreaterThan(990);
  expect(await legShown()).toBe(0);
  await playCheckIn(page, 10.0);
  // Somewhere in the middle of the drawing, the line is in the middle of arriving.
  await expect.poll(routeLeft, { intervals: [30] }).toBeLessThan(700);
  const midway = await legShown();
  expect(midway).toBeGreaterThan(0.1);
  expect(midway).toBeLessThan(0.97);
  await expect(chapter.locator("[data-route]:visible")).toHaveCSS(
    "stroke-dashoffset",
    "0px",
  );
  await expect(chapter.locator('[data-beat="leg"]').first()).toHaveCSS(
    "opacity",
    "1",
  );

  // The end: the map is drawn and the languages hang on their rail.
  await playCheckIn(page, 15.8);
  await expect(chapter.locator("[data-route]:visible")).toHaveCSS(
    "stroke-dashoffset",
    "0px",
  );
  await expect(chapter.locator("[data-tag]").last()).toHaveCSS("opacity", "1");
});

test("Check-in's beats play on their own and end in the right state", async ({
  page,
}) => {
  await page.goto("/en/");
  await expect(page.locator("html")).toHaveAttribute("data-motion-ready", "");
  const chapter = page.locator("[data-check-in]");
  const header = page.locator(".site-header");
  const began = chapter.locator('[data-beat="began"]');
  const backdrop = () =>
    chapter
      .locator("[data-backdrop]")
      .evaluate((circle) => circle.getBoundingClientRect().width);

  // Stopping just past a line's point: the line still arrives completely, by itself.
  await playCheckIn(page, 0.25);
  await expect(began.first()).toHaveCSS("opacity", "1");
  // Just past the door's point: it opens all the way and the header follows.
  await playCheckIn(page, 4.5);
  await expect.poll(backdrop).toBeGreaterThan(page.viewportSize()!.width);
  await expect(header).toHaveAttribute("data-tone", "ink");

  // A jump to the end and straight back to the start leaves every piece where it
  // belongs: nothing half shown, nothing left over from the moments in between.
  await playCheckIn(page, 15.8);
  await expect(chapter.locator("[data-tag]").last()).toHaveCSS("opacity", "1");
  await expect(header).not.toHaveAttribute("data-tone");
  await playCheckIn(page, 0.8);
  await expect(began.first()).toHaveCSS("opacity", "1");
  await expect(began.last()).toHaveCSS("opacity", "0");
  await expect(chapter.locator("[data-tag]").last()).toHaveCSS("opacity", "0");
  await expect(chapter.locator("[data-line]").last()).toHaveCSS("opacity", "0");
  await expect(chapter.locator("[data-pin]:visible")).toHaveCount(0);
  await expect.poll(backdrop).toBeLessThan(2);
  await expect(header).not.toHaveAttribute("data-tone");
});

test("Check-in comes to rest on a moment when the wheel stops", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "needs a mouse wheel");
  await page.goto("/en/");
  await expect(page.locator("html")).toHaveAttribute("data-motion-ready", "");
  // Where a timeline position is on the page.
  const place = (position: number) =>
    page.evaluate((share) => {
      const frame = document.querySelector(
        "[data-check-in] [data-stage-frame]",
      )!;
      const spacer = frame.closest(".pin-spacer") ?? frame;
      return Math.round(
        spacer.getBoundingClientRect().top +
          window.scrollY -
          document.querySelector("header")!.offsetHeight +
          share * 4 * window.innerHeight,
      );
    }, position / 16);
  const scroll = () => page.evaluate(() => Math.round(window.scrollY));

  // A little short of the second moment (3.2), then one small turn of the wheel:
  // the page glides on to the moment.
  await playCheckIn(page, 2.8);
  await page.mouse.move(700, 400);
  await page.mouse.wheel(0, 30);
  const moment = await place(3.2);
  await expect.poll(scroll, { timeout: 4000 }).toBeGreaterThan(moment - 4);
  await page.waitForTimeout(600);
  expect(Math.abs((await scroll()) - moment)).toBeLessThan(4);

  // Far from any moment: the page stays where it was put.
  await playCheckIn(page, 9.1);
  await page.mouse.wheel(0, 30);
  await page.waitForTimeout(1800);
  const stayed = await scroll();
  expect(Math.abs(stayed - (await place(9.1)))).toBeLessThan(60);

  // Just past the chapter's end: nothing pulls the reader back into it.
  await playCheckIn(page, 16.3);
  await page.mouse.wheel(0, 30);
  await page.waitForTimeout(1800);
  expect(await scroll()).toBeGreaterThan(await place(16.3));
});

test("the route line keeps one thickness on screen", async ({ page }) => {
  await page.goto("/en/");
  await expect(page.locator("html")).toHaveAttribute("data-motion-ready", "");
  // Thickness on screen = the stroke width times the scale the path is drawn at.
  const thickness = (selector: string) =>
    page.evaluate((sel) => {
      const path = [...document.querySelectorAll<SVGPathElement>(sel)].find(
        (element) => element.getClientRects().length > 0,
      )!;
      const ctm = path.getScreenCTM()!;
      const width = Number.parseFloat(
        getComputedStyle(path).strokeWidth.replace("calc(", ""),
      );
      return width * Math.hypot(ctm.a, ctm.b);
    }, selector);

  const atLoad = await thickness(".skyline");
  // Scroll through the hero's zoom (held on desktop) and on into Check-in.
  await page.evaluate(() => window.scrollTo(0, window.innerHeight * 0.9));
  await expect.poll(() => thickness(".skyline")).toBeCloseTo(atLoad, 1);
  await playCheckIn(page, 1);
  await expect
    .poll(() => thickness("[data-check-in] .route-line"))
    .toBeCloseTo(atLoad, 1);
  await playFoundations(page, 0);
  await expect
    .poll(() => thickness("[data-foundations] .route-line"))
    .toBeCloseTo(atLoad, 1);
  await playBar(page, 0);
  await expect
    .poll(() => thickness("[data-bar] .route-line"))
    .toBeCloseTo(atLoad, 1);
  await playAcademy(page, 0);
  await expect
    .poll(() => thickness("[data-academy] .route-line"))
    .toBeCloseTo(atLoad, 1);
  await flyTo(page, 0.1);
  await expect
    .poll(() => thickness("[data-flight] [data-flight-path]"))
    .toBeCloseTo(atLoad, 1);
  await playConcierge(page, 0);
  await expect
    .poll(() => thickness("[data-concierge] .route-line"))
    .toBeCloseTo(atLoad, 1);
});

test("Behind the bar is complete and static without motion", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/de/");
  const chapter = page.locator("[data-bar]");
  const drawing = chapter.locator("svg:visible");
  await expect(drawing).toHaveCount(1);
  await expect(chapter.getByRole("heading", { level: 2 })).toHaveText(
    "Hinter der Bar",
  );
  // All seven lines of the copy are on the page at once.
  const lines = chapter.locator("[data-line]");
  await expect(lines).toHaveCount(7);
  for (const line of await lines.all()) {
    await expect(line).toBeVisible();
    await expect(line).toHaveCSS("opacity", "1");
  }
  // Three glasses, three tools, the route drawn; the pour and the flood are not shown.
  await expect(drawing.locator("[data-glass]")).toHaveCount(3);
  await expect(drawing.locator("[data-tool]")).toHaveCount(3);
  await expect(drawing.locator("[data-route]")).toHaveCSS(
    "stroke-dashoffset",
    "0px",
  );
  for (const part of [
    "[data-flood]",
    "[data-shaker]",
    "[data-pour]",
    "[data-serve]",
    "[data-bottle]",
  ]) {
    await expect(chapter.locator(part).first()).toBeHidden();
  }
});

test("Behind the bar plays as a held scene, objects before text", async ({
  page,
}) => {
  // Thirteen moments, each waited for while it plays: three times the usual limit.
  test.slow();
  await page.goto("/en/");
  await expect(page.locator("html")).toHaveAttribute("data-motion-ready", "");
  const chapter = page.locator("[data-bar]");
  const drawing = chapter.locator("svg:visible");
  const header = page.locator(".site-header");
  const line = (moment: string, index = 0) =>
    chapter.locator(`[data-group="${moment}"] [data-line]`).nth(index);
  const shown = (part: string) => expect(drawing.locator(part).last());
  const shaker = chapter.locator("[data-shaker]");
  const lastDrink = drawing.locator("[data-liquid]").last();
  // What lies on top at a point of a drawing: `x`, `y` are in the units of the first
  // visible element matching `of`. Answers whether that point is covered by `by`.
  const covered = (of: string, x: number, y: number, by: string) =>
    page.evaluate(
      ({ of, x, y, by }) => {
        const element = [
          ...document.querySelectorAll<SVGGraphicsElement>(of),
        ].find((candidate) => candidate.getClientRects().length > 0)!;
        const matrix = element.getScreenCTM()!;
        const top = document.elementFromPoint(
          matrix.a * x + matrix.c * y + matrix.e,
          matrix.b * x + matrix.d * y + matrix.f,
        );
        return Boolean(top?.closest(by));
      },
      { of, x, y, by },
    );
  // Where a stream in the bar's drawing starts, in its own units.
  const streamStart = (stream: string) =>
    page.evaluate((stream) => {
      const path = [
        ...document.querySelectorAll<SVGPathElement>(`[data-bar] ${stream}`),
      ].find((candidate) => candidate.getClientRects().length > 0)!;
      const { x, y } = path.getPointAtLength(0);
      return { x, y };
    }, stream);
  // A drink waits below its glass until it is poured: then its group is back at 0, 0.
  const poured = /,0,0\)$/;

  // Nothing is on stage before its moment.
  await expect(line("joined")).toHaveCSS("opacity", "0");
  for (const part of ["[data-counter]", "[data-wall]", "[data-ceiling]"]) {
    await shown(part).toHaveCSS("opacity", "0");
  }
  await expect(chapter.locator("[data-flood]")).toHaveCSS("opacity", "0");

  // A stage inside a moment lasts a fraction of a second. So it is watched from
  // inside the page, frame by frame, starting before the moment is reached: `sees`
  // says whether `check` was true at some frame while `go` played out.
  // `check` runs in the page and can use nothing from here; `window.seen` is its
  // notebook for things that must have happened first.
  const sees = async (
    go: () => Promise<unknown>,
    checks: (() => boolean)[],
    ms = 9000,
  ) => {
    const watching = checks.map((check) =>
      page.evaluate(
        ([source, ms]) =>
          new Promise<boolean>((resolve) => {
            const check = new Function(`return (${source})()`) as () => boolean;
            const end = performance.now() + (ms as number);
            const look = () => {
              let ok = false;
              try {
                ok = check();
              } catch {
                ok = false;
              }
              if (ok) resolve(true);
              else if (performance.now() > end) resolve(false);
              else requestAnimationFrame(look);
            };
            look();
          }),
        [check.toString(), ms] as const,
      ),
    );
    await go();
    expect(await Promise.all(watching)).toEqual(checks.map(() => true));
  };
  await page.evaluate(() => {
    const w = window as unknown as Record<string, unknown>;
    w.seen = {};
    // The piece shown at this screen size, and what covers a point of a drawing.
    w.shownPart = (part: string) =>
      [...document.querySelectorAll(`[data-bar] ${part}`)].findLast(
        (element) => element.getClientRects().length > 0,
      );
    w.opacityOf = (part: string) =>
      getComputedStyle((w.shownPart as (part: string) => Element)(part))
        .opacity;
    w.coveredBy = (
      of: SVGGraphicsElement,
      x: number,
      y: number,
      by: string,
    ) => {
      const matrix = of.getScreenCTM()!;
      return Boolean(
        document
          .elementFromPoint(
            matrix.a * x + matrix.c * y + matrix.e,
            matrix.b * x + matrix.d * y + matrix.f,
          )
          ?.closest(by),
      );
    };
  });

  // The room was built on the way in. The first line rests; no glasses yet.
  await playBar(page, 0);
  await expect(line("joined")).toHaveCSS("opacity", "1");
  await shown("[data-counter]").toHaveCSS("opacity", "1");
  await shown("[data-glass]").toHaveCSS("opacity", "0");

  // The house: every glass is in place, and its line has arrived with them.
  await playBar(page, 1);
  await shown("[data-glass]").toHaveCSS("opacity", "1");
  await expect(line("joined", 1)).toHaveCSS("opacity", "1");

  // The first pour: the stream comes out of the bottle (its top end is covered by
  // it), and when it stops the stream is gone while the bottle is still there.
  await sees(
    () => playBar(page, 2),
    [
      () => {
        const w = window as any;
        const pour = w.shownPart("[data-pour]");
        if (w.opacityOf("[data-pour]") !== "1") return false;
        const start = pour.getPointAtLength(0);
        w.seen.pour = true;
        return w.coveredBy(pour, start.x, start.y, "[data-bottle]");
      },
      () => {
        const w = window as any;
        return (
          w.seen.pour &&
          w.opacityOf("[data-pour]") === "0" &&
          w.opacityOf("[data-bottle]") === "1"
        );
      },
    ],
  );
  // The red has risen, and the header with it.
  await expect(header).toHaveAttribute("data-tone", "red");

  // On the red: the jigger pours its measure into the open shaker while the third
  // glass is still empty. The measure comes out of the jigger's cup, just right of
  // the rim's corner at -28, -204 (Shaker.astro): its top end, 16 units above, is
  // covered by the jigger. Then it runs out (its tail has no height left) while the
  // jigger is still there.
  await sees(
    () => playBar(page, 3),
    [
      () => {
        const w = window as any;
        if (w.opacityOf("[data-shaker] [data-measure]") !== "1") return false;
        w.seen.measure = true;
        const tin = document.querySelector("[data-shaker] svg");
        return (
          w.opacityOf("[data-shaker]") === "1" &&
          w.opacityOf("[data-shaker] [data-jigger]") === "1" &&
          w.opacityOf("[data-shaker] [data-cap]") === "0" &&
          w.coveredBy(tin, -24.5, -218, "[data-jigger]")
        );
      },
      () => {
        const w = window as any;
        const tail = document.querySelector(
          "[data-shaker] [data-measure-tail]",
        )!;
        return (
          w.seen.measure &&
          /^matrix\(1,0,0,0,/.test(tail.getAttribute("transform") ?? "") &&
          w.opacityOf("[data-shaker] [data-jigger]") === "1"
        );
      },
    ],
  );
  await expect(lastDrink).not.toHaveAttribute("transform", poured);

  // The scoop arrives: scoop and ice fade in as one group (the ice and the wall have
  // no opacity of their own), so the ice never shows through, also halfway in. Once
  // in and still level, the ice lies inside it: the centre of every cube is covered
  // by the scoop's wall. Then it tips all five cubes in before the shaker is closed.
  await sees(
    () => playBar(page, 4),
    [
      () => {
        const w = window as any;
        const inScoop = [
          ...document.querySelectorAll("[data-shaker] [data-cube]"),
        ].every((cube) => {
          const box = cube.getBoundingClientRect();
          return Boolean(
            document
              .elementFromPoint(
                box.left + box.width / 2,
                box.top + box.height / 2,
              )
              ?.closest("[data-scoop-wall]"),
          );
        });
        const fading = Number(w.opacityOf("[data-shaker] [data-scoop-enter]"));
        return (
          fading > 0 &&
          fading < 1 &&
          inScoop &&
          w.opacityOf("[data-shaker] [data-scoop]") === "1" &&
          w.opacityOf("[data-shaker] [data-cube]") === "1"
        );
      },
      () => {
        const w = window as any;
        return (
          w.opacityOf("[data-shaker] [data-scoop-enter]") === "1" &&
          [...document.querySelectorAll("[data-shaker] [data-cube]")].every(
            (cube) => {
              const box = cube.getBoundingClientRect();
              return Boolean(
                document
                  .elementFromPoint(
                    box.left + box.width / 2,
                    box.top + box.height / 2,
                  )
                  ?.closest("[data-scoop-wall]"),
              );
            },
          )
        );
      },
      () =>
        [...document.querySelectorAll("[data-shaker] [data-cube]")].length ===
          5 &&
        [...document.querySelectorAll("[data-shaker] [data-cube]")].every(
          (cube) => /matrix/.test(cube.getAttribute("transform") ?? ""),
        ) &&
        (window as any).opacityOf("[data-shaker] [data-cap]") === "0",
    ],
  );
  // Then it is closed; its line is not up yet.
  await expect(shaker.locator("[data-cap]")).toHaveCSS("opacity", "1");
  await expect(line("today")).toHaveCSS("opacity", "0");

  // The shake follows the scroll: the shaker stands differently a little further on,
  // and stays as it is while the page does.
  const stance = () =>
    shaker
      .locator("[data-shake]")
      .evaluate((element) => element.getAttribute("transform"));
  const shakeAt = (share: number) =>
    playStage(
      page,
      "[data-bar]",
      (motion.bar.moments[5].at +
        share * (motion.bar.moments[6].at - motion.bar.moments[5].at)) /
        motion.bar.span,
      { desktop: motion.bar.span / 4, phone: motion.bar.span / 4 },
    );
  await shakeAt(0.4);
  await page.waitForTimeout(1800);
  const first = await stance();
  await page.waitForTimeout(400);
  expect(await stance()).toBe(first);
  await shakeAt(0.43);
  await expect.poll(stance).not.toBe(first);
  await expect(line("today")).toHaveCSS("opacity", "0");

  // The red moment: the shaker rests, paper-coloured text on the flood, readable.
  await playBar(page, 6);
  await expect(line("today")).toHaveCSS("opacity", "1");
  // The header has turned red with the flood, and its text is still readable.
  await expect(header).toHaveAttribute("data-tone", "red");
  await expect(header).toHaveCSS("background-color", "rgb(166, 52, 27)");
  const red = await new AxeBuilder({ page })
    .include("[data-bar]")
    .include(".site-header")
    .withRules(["color-contrast"])
    .analyze();
  expect(red.violations).toEqual([]);

  // The red drains. The drink falls from the low corner of the shaker's rim: the
  // stream starts within a few pixels of that corner on screen, its top end is up
  // inside the shaker (covered by it), and over the bar the shaker is under half the
  // size it has on the red. When the glass is full the stream has run out while the
  // shaker is still there.
  await sees(
    () => playBar(page, 7),
    [
      () => {
        const w = window as any;
        if (w.opacityOf("[data-serve]") !== "1") return false;
        const onScreen = (
          element: SVGGraphicsElement,
          x: number,
          y: number,
        ) => {
          const matrix = element.getScreenCTM()!;
          return [
            matrix.a * x + matrix.c * y + matrix.e,
            matrix.b * x + matrix.d * y + matrix.f,
          ];
        };
        const stream = w.shownPart("[data-serve]");
        // The stream comes out of the shaker `data-inside` units below its hidden
        // start. The rim's corner in the shaker's own drawing (Shaker.astro) is 58
        // to the side of the mouth, which is at (0, -170).
        const out = stream.getPointAtLength(Number(stream.dataset.inside));
        const [streamX, streamY] = onScreen(stream, out.x, out.y);
        const tin = document.querySelector<SVGSVGElement>("[data-shaker] svg")!;
        const [cornerX, cornerY] = onScreen(tin, 58, -170);
        const start = stream.getPointAtLength(0);
        const shaker = document.querySelector("[data-shaker]")!;
        const size = new DOMMatrix(getComputedStyle(shaker).transform);
        w.seen.serve = true;
        return (
          Math.hypot(streamX - cornerX, streamY - cornerY) < 4 &&
          w.coveredBy(stream, start.x, start.y, "[data-shaker]") &&
          Math.abs(Math.hypot(size.a, size.b) - 0.45) < 0.01
        );
      },
      () => {
        const w = window as any;
        const drinks = [
          ...w
            .shownPart("[data-liquid]")
            .ownerSVGElement.querySelectorAll("[data-liquid]"),
        ];
        return (
          w.seen.serve &&
          w.opacityOf("[data-serve]") === "0" &&
          w.opacityOf("[data-shaker]") === "1" &&
          /,0,0\)$/.test(drinks.at(-1).getAttribute("transform") ?? "")
        );
      },
    ],
  );
  await expect(header).not.toHaveAttribute("data-tone");

  // Responsibility: the shaker has left, the tray is there with its line; the drinks
  // are not finished yet.
  await playBar(page, 8);
  await expect(shaker).toHaveCSS("opacity", "0");
  await expect(header).not.toHaveAttribute("data-tone");
  await expect(line("responsibility")).toHaveCSS("opacity", "1");
  await shown("[data-tray]").toHaveCSS("opacity", "1");
  await shown('[data-garnish="ice"]').toHaveCSS("opacity", "0");

  // Growth: both garnishes have landed, and its line with them.
  await playBar(page, 9);
  await expect(line("growth")).toHaveCSS("opacity", "1");
  await shown('[data-garnish="peel"]').toHaveCSS("opacity", "1");
  await shown("[data-tool]").toHaveCSS("opacity", "0");

  // The end: the tools are in their niches, the last line is up, the route has run on.
  await playBar(page, 12);
  await shown("[data-tool]").toHaveCSS("opacity", "1");
  await expect(line("learning", 1)).toHaveCSS("opacity", "1");
  await expect(line("learning")).toHaveCSS("opacity", "0");
  await expect(drawing.locator("[data-route]")).toHaveCSS(
    "stroke-dashoffset",
    "0px",
  );
});

// Between two chapters the next one builds its place while it scrolls into view, so
// the route never arrives at an empty page.
test("each chapter's place is built on the way in", async ({ page }) => {
  await page.goto("/en/");
  await expect(page.locator("html")).toHaveAttribute("data-motion-ready", "");
  // Scroll to a point on a chapter's way in: `left` screens before it is held.
  const wayIn = (chapter: string, left: number) =>
    page.evaluate(
      ({ chapter, left }) => {
        const frame = document.querySelector(`${chapter} [data-stage-frame]`)!;
        const spacer = frame.closest(".pin-spacer") ?? frame;
        const held =
          spacer.getBoundingClientRect().top +
          window.scrollY -
          document.querySelector("header")!.offsetHeight;
        window.scrollTo(0, held - left * window.innerHeight);
      },
      { chapter, left },
    );
  const places: [string, string[], string][] = [
    ["[data-foundations]", ["[data-ruler]", "[data-leader]"], "[data-line]"],
    [
      "[data-bar]",
      ["[data-ceiling]", "[data-wall]", "[data-globe]", "[data-counter]"],
      "[data-line]",
    ],
    [
      "[data-academy]",
      ["[data-ridge]", "[data-water]", "[data-tower]", "[data-span]"],
      "[data-line]",
    ],
    [
      "[data-flight]",
      ["[data-origin-map]", "[data-land]", "[data-origin-pin]", "[data-plane]"],
      "[data-line]",
    ],
    [
      "[data-concierge]",
      ["[data-desk]", "[data-desk-top]", "[data-bell]"],
      "[data-line]",
    ],
  ];
  for (const [chapter, parts, firstLine] of places) {
    const drawing = page.locator(`${chapter} svg:visible`);
    // Still a screen and a half away: nothing is there yet.
    await wayIn(chapter, 1.5);
    await expect(drawing.locator(parts[0]).last()).toHaveCSS("opacity", "0");
    // Halfway in, the first piece is arriving.
    await wayIn(chapter, 0.45);
    await expect(drawing.locator(parts[0]).last()).not.toHaveCSS(
      "opacity",
      "0",
    );
    // Held: everything stands, and the first line is not up yet.
    await wayIn(chapter, 0);
    for (const part of parts) {
      await expect(drawing.locator(part).last()).toHaveCSS("opacity", "1");
    }
    await expect(page.locator(`${chapter} ${firstLine}`).first()).toHaveCSS(
      "opacity",
      "0",
    );
  }
});

test("the route meets between chapters on a short, wide window", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "phones use the fixed rail");
  // A window like this shrinks every scene's drawing to fit the frame.
  await page.setViewportSize({ width: 1470, height: 760 });
  await page.goto("/en/");
  await expect(page.locator("html")).toHaveAttribute("data-motion-ready", "");
  const width = await page.evaluate(() => document.documentElement.clientWidth);
  // Where a route path starts or ends on screen (x in pixels).
  const onScreen = (chapter: string, path: string, end: "start" | "end") =>
    page.evaluate(
      ({ chapter, path, end }) => {
        const drawing = [...document.querySelectorAll(`${chapter} svg`)].find(
          (svg) => svg.getClientRects().length > 0 && svg.querySelector(path),
        )!;
        const route = drawing.querySelector<SVGPathElement>(path)!;
        const point = route.getPointAtLength(
          end === "end" ? route.getTotalLength() : 0,
        );
        const matrix = route.getScreenCTM()!;
        return matrix.a * point.x + matrix.c * point.y + matrix.e;
      },
      { chapter, path, end },
    );
  const entry = (chapter: string) => onScreen(chapter, ".route-line", "start");
  const exit = (chapter: string) => onScreen(chapter, "[data-route]", "end");

  // The hero hands the route to Check-in at 72.22% of the page width, at any moment
  // of its zoom: its route is exactly vertical from the pin down.
  for (const share of [0, 0.5, 0.95]) {
    await page.evaluate(
      (y) => window.scrollTo(0, window.innerHeight * y),
      share,
    );
    for (const end of ["start", "end"] as const) {
      await expect
        .poll(() => onScreen("[data-arrival]", "[data-route-start]", end))
        .toBeCloseTo(width * 0.7222, 0);
    }
  }
  expect(await entry("[data-check-in]")).toBeCloseTo(width * 0.7222, 0);

  // Foundations sits in the middle of the page, and Check-in's route bends to meet it.
  expect(await entry("[data-foundations]")).toBeCloseTo(width / 2, 0);
  expect(await exit("[data-check-in]")).toBeCloseTo(width / 2, 0);
  expect(await exit("[data-foundations]")).toBeCloseTo(width / 2, 0);
  expect(await entry("[data-bar]")).toBeCloseTo(width / 2, 0);
  // Behind the bar hands the route on at a fixed place: 72.22% of the page width.
  expect(await exit("[data-bar]")).toBeCloseTo(width * 0.7222, 0);
  expect(await entry("[data-academy]")).toBeCloseTo(width * 0.7222, 0);
  // The academy hands it on at a quarter of the page width, where the flight's map
  // takes it. (The map is a strip that slides: its entry is measured where the
  // chapter starts and its exit where it ends.)
  expect(await exit("[data-academy]")).toBeCloseTo(width * 0.25, 0);
  await playFlight(page, 0);
  await expect.poll(() => entry("[data-flight]")).toBeCloseTo(width * 0.25, 0);
  // Next destination hands it on in the middle of the page.
  await playFlight(page, 6);
  await expect.poll(() => exit("[data-flight]")).toBeCloseTo(width / 2, 0);
  // Concierge of the future takes it there and hands it on there too.
  await playConcierge(page, 7);
  expect(await entry("[data-concierge]")).toBeCloseTo(width / 2, 0);
  await expect.poll(() => exit("[data-concierge]")).toBeCloseTo(width / 2, 0);
  // Check-out takes it there, onto the guestbook's spine. The route ends in it.
  expect(await entry("[data-check-out]")).toBeCloseTo(width / 2, 0);
});

test("The academy is complete and static without motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/en/");
  const chapter = page.locator("[data-academy]");
  const drawing = chapter.locator("svg:visible");
  await expect(drawing).toHaveCount(1);
  await expect(chapter.getByRole("heading", { level: 2 })).toHaveText(
    "The academy",
  );
  // The three lines of the copy and the three modules are on the page at once.
  const lines = chapter.locator("[data-line], [data-module]");
  await expect(lines).toHaveCount(6);
  for (const line of await lines.all()) {
    await expect(line).toBeVisible();
    await expect(line).toHaveCSS("opacity", "1");
  }
  await expect(chapter.getByRole("listitem")).toHaveCount(3);
  // One open book (no closed cover) with two pages of the same width, and a name on
  // each page.
  const book = chapter.locator("[data-book]");
  await expect(book).toHaveCount(1);
  await expect(chapter.locator("[data-book-cover]")).toBeHidden();
  const pages = await book.evaluate((element) => {
    const halves = [...element.querySelectorAll(".half")].map((half) =>
      half.getBoundingClientRect(),
    );
    const spine = halves[0].right;
    const names = [...element.querySelectorAll("[data-module]")].map((name) =>
      name.getBoundingClientRect(),
    );
    return {
      widths: halves.map((half) => half.width),
      left: names.filter((name) => name.right <= spine).length,
      right: names.filter((name) => name.left >= spine).length,
    };
  });
  expect(Math.abs(pages.widths[0] - pages.widths[1])).toBeLessThan(1);
  expect(pages.left).toBeGreaterThan(0);
  expect(pages.right).toBeGreaterThan(0);
  await expect(drawing.locator("[data-pin]")).toHaveCount(1);
  await expect(drawing.locator("[data-route]")).toHaveCSS(
    "stroke-dashoffset",
    "0px",
  );
});

test("The academy plays as a held scene, objects before text", async ({
  page,
}) => {
  await page.goto("/de/");
  await expect(page.locator("html")).toHaveAttribute("data-motion-ready", "");
  const chapter = page.locator("[data-academy]");
  const drawing = chapter.locator("svg:visible");
  const line = (index: number) => chapter.locator("[data-line]").nth(index);
  const shown = (part: string) => expect(drawing.locator(part).last());
  const book = chapter.locator("[data-book]");
  const cover = chapter.locator("[data-book-cover]");
  const names = chapter.locator("[data-module]");
  // A closed cover is at full width; an opened one has narrowed away at the spine.
  const closed = /^matrix\(1, /;
  const opened = /^matrix\(0, /;

  // Nothing is on stage before its moment.
  await expect(line(0)).toHaveCSS("opacity", "0");
  for (const part of ["[data-ridge]", "[data-tower]", "[data-span]"]) {
    await shown(part).toHaveCSS("opacity", "0");
  }

  // The town was built on the way in. The first line rests; the flowers have not
  // bloomed and the pin has not landed.
  await playAcademy(page, 0);
  await shown("[data-span]").toHaveCSS("opacity", "1");
  await expect(line(0)).toHaveCSS("opacity", "1");
  await shown("[data-flower]").toHaveCSS("opacity", "0");
  await shown("[data-pin]").toHaveCSS("opacity", "0");

  // Where I am now: the pin has landed and its line rests. No book yet.
  await playAcademy(page, 2);
  await expect(line(2)).toHaveCSS("opacity", "1");
  await shown("[data-pin]").toHaveCSS("opacity", "1");
  await expect(book).toHaveCSS("opacity", "0");

  // The book has been dropped and is still closed.
  await playAcademy(page, 3);
  await expect(book).toHaveCount(1);
  await expect(book).toHaveCSS("opacity", "1");
  await expect(cover).toHaveCSS("transform", closed);

  // It opens, and the names are written onto its pages with the opening.
  await playAcademy(page, 4);
  await expect(cover).toHaveCSS("transform", opened);
  await expect(names.first()).toHaveCSS("opacity", "1");
  await expect(names.last()).toHaveCSS("opacity", "1");

  // The end: all three names on the two pages, readable; the route has run on.
  await playAcademy(page, 5);
  await expect(names).toHaveCount(3);
  for (const name of await names.all()) {
    await expect(name).toHaveCSS("opacity", "1");
  }
  const contrast = await new AxeBuilder({ page })
    .include("[data-academy]")
    .withRules(["color-contrast"])
    .analyze();
  expect(contrast.violations).toEqual([]);
  await expect(line(2)).toHaveCSS("opacity", "0");
  await expect(drawing.locator("[data-route]")).toHaveCSS(
    "stroke-dashoffset",
    "0px",
  );
});

test("Next destination is complete and static without motion", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/en/");
  const chapter = page.locator("[data-flight]");
  const drawing = chapter.locator("svg:visible");
  await expect(drawing).toHaveCount(1);
  await expect(chapter.getByRole("heading", { level: 2 })).toHaveText(
    "Next destination",
  );
  // Upcoming, never shown as done (CLAUDE.md §2.4).
  await expect(chapter.locator("[data-title]")).toContainText("Upcoming");
  await expect(page.locator(".pin-spacer")).toHaveCount(0);
  // All five lines of the copy are on the page at once.
  const lines = chapter.locator("[data-line]");
  await expect(lines).toHaveCount(5);
  for (const line of await lines.all()) {
    await expect(line).toBeVisible();
    await expect(line).toHaveCSS("opacity", "1");
  }
  // The skyline with its pin and the hotel's tower, named; the route drawn; no
  // night sky and no clouds.
  await expect(drawing.locator("[data-place-pin]")).toBeVisible();
  await expect(drawing.locator("[data-tower]").first()).toBeVisible();
  await expect(drawing.locator("[data-route]")).toHaveCSS(
    "stroke-dashoffset",
    "0px",
  );
  await expect(chapter.locator("[data-night]")).toBeHidden();
  await expect(drawing.locator("[data-rosewood]")).toBeVisible();
  await expect(drawing.locator("[data-rosewood-label]")).toHaveText(
    "Rosewood Hong Kong",
  );
  await expect(drawing.locator("[data-clouds]").first()).toBeHidden();
  // The small joints were taken out of the chapter (Mika, 2026-11-15).
  await expect(chapter.locator("[data-joint]")).toHaveCount(0);
  await expect(chapter).not.toContainText("small joints");
  await expect(drawing).toHaveAttribute("aria-hidden", "true");
});

test("Next destination plays as a held scene, objects before text", async ({
  page,
}) => {
  // Many moments, each waited for while it plays: three times the usual limit.
  test.slow();
  await page.goto("/de/");
  await expect(page.locator("html")).toHaveAttribute("data-motion-ready", "");
  const chapter = page.locator("[data-flight]");
  const drawing = chapter.locator("svg:visible");
  const header = page.locator(".site-header");
  const line = (moment: string, index = 0) =>
    chapter.locator(`[data-group="${moment}"] [data-line]`).nth(index);
  const shown = (part: string) => expect(drawing.locator(part).last());
  const night = chapter.locator("[data-night]");
  // How far the strip of map has slid, as a share of its whole way.
  const slid = () =>
    drawing.locator("[data-world]").evaluate((world: SVGGElement) => {
      const x = Number(
        /translate\((-?[\d.]+)/.exec(world.getAttribute("transform")!)![1],
      );
      return -x / Number(world.dataset.travel);
    });

  // Nothing is on stage before its moment.
  await expect(line("next")).toHaveCSS("opacity", "0");
  await shown("[data-plane]").toHaveCSS("opacity", "0");
  await shown("[data-tower]").toHaveCSS("opacity", "0");

  // Departure: the map, the pin and the plane were there on the way in; the first
  // line rests, the plane has not left and the sky is still paper.
  await playFlight(page, 0);
  await expect(line("next")).toHaveCSS("opacity", "1");
  await shown("[data-plane]").toHaveCSS("opacity", "1");
  await expect(night).toHaveCSS("opacity", "0");
  await expect(header).not.toHaveAttribute("data-tone");
  await expect.poll(slid).toBeLessThan(0.02);

  // The flight follows the scroll. Its first stretch is flown by day: the plane is
  // airborne over the land, the sky is still paper, and a cloud has drifted in.
  await flyTo(page, 0.24);
  await expect.poll(slid).toBeGreaterThan(0.08);
  await expect(night).toHaveCSS("opacity", "0");
  await expect(header).not.toHaveAttribute("data-tone");
  await shown("[data-land]").toHaveCSS("opacity", "1");
  await shown("[data-city-lights]").toHaveCSS("opacity", "0");
  const cloud = drawing.locator("[data-cloud]").first();
  const cloudAt = async () => (await cloud.boundingBox())!.x;
  await page.waitForTimeout(1500);
  const cloudBefore = await cloudAt();
  expect(cloudBefore).toBeLessThan(page.viewportSize()!.width);
  // It stays where the scroll is, and moves on when the scroll does.
  await page.waitForTimeout(400);
  expect(await cloudAt()).toBeCloseTo(cloudBefore, 0);
  await flyTo(page, 0.29);
  await expect.poll(cloudAt).toBeLessThan(cloudBefore - 5);

  // Night: the sky is dark, the header has turned with it, the cities' windows are
  // lit, and the night line is up, paper-coloured on ink and readable.
  await flyTo(page, 0.5);
  await expect(night).toHaveCSS("opacity", "1");
  await expect(header).toHaveAttribute("data-tone", "ink");
  await shown("[data-city-lights]").toHaveCSS("opacity", "1");
  await expect(line("night")).toHaveCSS("opacity", "1");
  await expect(header).toHaveCSS("background-color", "rgb(30, 43, 38)");
  const dark = await new AxeBuilder({ page })
    .include("[data-flight]")
    .include(".site-header")
    .withRules(["color-contrast"])
    .analyze();
  expect(dark.violations).toEqual([]);
  // Layering: the lit windows are a layer above the land, so no tree may stand in
  // front of a block (it would be behind a window it should hide), and every window
  // lies on its block above the meadow.
  const misplaced = await drawing.evaluate((svg) => {
    const box = (el: Element) => el.getBoundingClientRect();
    const meets = (a: DOMRect, b: DOMRect) =>
      a.left < b.right &&
      b.left < a.right &&
      a.top < b.bottom &&
      b.top < a.bottom;
    const land = svg.querySelector("[data-land]")!;
    const lights = [...svg.querySelectorAll("[data-city-lights] rect")].map(
      box,
    );
    const trees = [...land.querySelectorAll("use")]
      .filter((use) => /tree|fir/.test(use.getAttribute("href")!))
      .map(box);
    const blocks = [...land.querySelectorAll("rect")].map(box);
    return lights.filter(
      (light) =>
        trees.some((tree) => meets(tree, light)) ||
        !blocks.some(
          (block) =>
            block.left <= light.left &&
            light.right <= block.right &&
            block.top <= light.top,
        ),
    ).length;
  });
  expect(misplaced).toBe(0);
  const before = await slid();
  await flyTo(page, 0.56);
  await expect.poll(slid).toBeGreaterThan(before);

  // Landed: the sky is paper again, the whole skyline stands with the hotel's name,
  // and "no better place" has arrived with it. The pin has not dropped yet.
  await playFlight(page, 2);
  await expect(night).toHaveCSS("opacity", "0");
  await expect(header).not.toHaveAttribute("data-tone");
  await expect.poll(slid).toBeCloseTo(1, 2);
  await shown("[data-tower]").toHaveCSS("opacity", "1");
  await shown("[data-rosewood]").toHaveCSS("opacity", "1");
  await shown("[data-rosewood-label]").toHaveCSS("opacity", "1");
  await shown("[data-land]").toHaveCSS("opacity", "1");
  await expect(line("place")).toHaveCSS("opacity", "1");
  await shown("[data-place-pin]").toHaveCSS("opacity", "0");

  // The pin lands with its name; the windows are not lit yet.
  await playFlight(page, 3);
  await shown("[data-place-pin]").toHaveCSS("opacity", "1");
  await shown("[data-place-labels]").toHaveCSS("opacity", "1");
  await expect(drawing.locator("[data-place-labels]")).toContainText(
    "Hongkong",
  );
  await shown("[data-window]").toHaveCSS("opacity", "0");

  // Every window is lit, and the first learning line has arrived with them.
  await playFlight(page, 4);
  await shown("[data-window]").toHaveCSS("opacity", "1");
  await expect(line("learn")).toHaveCSS("opacity", "1");

  // The end: the last line is up, the one before it gone, the route has run on.
  await playFlight(page, 6);
  await expect(line("learn", 1)).toHaveCSS("opacity", "1");
  await expect(line("learn")).toHaveCSS("opacity", "0");
  await expect(drawing.locator("[data-route]")).toHaveCSS(
    "stroke-dashoffset",
    "0px",
  );
});

test("a scene's header colour survives jumping straight into it", async ({
  page,
}) => {
  // Three scenes turn the header ink. Loading the page and jumping straight into
  // the last of them builds the others' timelines afterwards: they must not take
  // away a colour they did not give.
  await page.goto("/en/");
  await expect(page.locator("html")).toHaveAttribute("data-motion-ready", "");
  const header = page.locator(".site-header");
  await playConcierge(page, 2);
  await expect(header).toHaveAttribute("data-tone", "ink");
  // The other scenes are built in the meantime (the page may shift a little while
  // they are, so the scroll is put back on the moment).
  await page.waitForTimeout(1500);
  await playConcierge(page, 2);
  await expect(header).toHaveAttribute("data-tone", "ink");
  // And after the page is re-measured.
  await page.setViewportSize({
    width: page.viewportSize()!.width - 20,
    height: page.viewportSize()!.height,
  });
  await page.waitForTimeout(1500);
  await playConcierge(page, 2);
  await expect(header).toHaveAttribute("data-tone", "ink");
});

test("Concierge of the future is complete and static without motion", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/en/");
  const chapter = page.locator("[data-concierge]");
  const drawing = chapter.locator("svg:visible");
  await expect(drawing).toHaveCount(1);
  await expect(drawing).toHaveAttribute("aria-hidden", "true");
  await expect(chapter.getByRole("heading", { level: 2 })).toHaveText(
    "Concierge of the future",
  );
  await expect(page.locator(".pin-spacer")).toHaveCount(0);
  // All seven lines of the copy are on the page at once.
  const lines = chapter.locator("[data-line]");
  await expect(lines).toHaveCount(7);
  for (const line of await lines.all()) {
    await expect(line).toBeVisible();
    await expect(line).toHaveCSS("opacity", "1");
  }
  // The desk with its bell, what is behind it, the small browser window and the two
  // empty frames; the route drawn. No dark scene: no backdrop, circuit or key.
  for (const part of ["[data-desk]", "[data-bell]", "[data-browser]"])
    await expect(drawing.locator(part)).toBeVisible();
  await expect(drawing.locator("[data-frame]")).toHaveCount(2);
  await expect(drawing.locator("[data-office-piece]").first()).toBeVisible();
  await expect(drawing.locator("[data-route]")).toHaveCSS(
    "stroke-dashoffset",
    "0px",
  );
  for (const part of ["[data-circuit]", "[data-key-stage]"])
    await expect(drawing.locator(part)).toBeHidden();
  await expect(chapter.locator("[data-backdrop]")).toBeHidden();
  // The tools are left out of the chapter (Mika, 2026-11-16).
  for (const tool of ["Claude", "Firecrawl", "Notion"])
    await expect(chapter).not.toContainText(tool);
});

test("Concierge of the future plays as a held scene, objects before text", async ({
  page,
}) => {
  // Many moments, each waited for while it plays: three times the usual limit.
  test.slow();
  await page.goto("/en/");
  await expect(page.locator("html")).toHaveAttribute("data-motion-ready", "");
  const chapter = page.locator("[data-concierge]");
  const drawing = chapter.locator("svg:visible");
  const header = page.locator(".site-header");
  const line = (moment: string, index = 0) =>
    chapter.locator(`[data-group="${moment}"] [data-line]`).nth(index);
  const shown = (part: string) => expect(drawing.locator(part).last());
  const drawn = (part: string) =>
    expect(drawing.locator(part).last()).toHaveCSS("stroke-dashoffset", "0px");
  // How large the dark circle is, as a share of the frame's width.
  const dark = () =>
    chapter.evaluate((el) => {
      const circle = el.querySelector("[data-backdrop]")!;
      return (
        circle.getBoundingClientRect().width / el.getBoundingClientRect().width
      );
    });

  // Nothing is on stage before its moment.
  await expect(line("ask")).toHaveCSS("opacity", "0");
  await shown("[data-bell]").toHaveCSS("opacity", "0");
  await shown("[data-browser]").toHaveCSS("opacity", "0");

  // The question: the desk and the bell were there on the way in; the first line
  // rests on paper.
  await playConcierge(page, 0);
  await shown("[data-bell]").toHaveCSS("opacity", "1");
  await shown("[data-desk]").toHaveCSS("opacity", "1");
  await expect(line("ask")).toHaveCSS("opacity", "1");
  expect(await dark()).toBeLessThan(0.01);
  await expect(header).not.toHaveAttribute("data-tone");

  // Looking inside: the frame is dark, the header has turned, the desk has stepped
  // back, the whole first circuit is drawn, and its line has arrived with it.
  await playConcierge(page, 1);
  await expect.poll(dark).toBeGreaterThan(1);
  await expect(header).toHaveAttribute("data-tone", "ink");
  await shown("[data-desk]").toHaveCSS("opacity", "0");
  await drawn('[data-trace="spread"]');
  await shown('[data-node="spread"]').toHaveCSS("opacity", "1");
  await shown("[data-key-stage]").toHaveCSS("opacity", "0");
  await expect(line("how")).toHaveCSS("opacity", "1");
  // Paper-coloured on ink, and readable.
  await expect(header).toHaveCSS("background-color", "rgb(30, 43, 38)");
  const contrast = await new AxeBuilder({ page })
    .include("[data-concierge]")
    .include(".site-header")
    .withRules(["color-contrast"])
    .analyze();
  expect(contrast.violations).toEqual([]);

  // People first: the key hangs there, the traces have gone around it, and the
  // line has arrived with them. No trace, and not the route, enters the key's box.
  await playConcierge(page, 2);
  await shown("[data-key-stage]").toHaveCSS("opacity", "1");
  await drawn('[data-trace="around"]');
  await expect(line("people")).toHaveCSS("opacity", "1");
  const crossings = await drawing.evaluate((svg) => {
    const box = svg
      .querySelector("[data-concierge-key] rect:last-of-type")!
      .getBoundingClientRect();
    let inside = 0;
    for (const path of svg.querySelectorAll<SVGPathElement>(
      "[data-trace], [data-route]",
    )) {
      const matrix = path.getScreenCTM()!;
      const length = path.getTotalLength();
      for (let at = 0; at <= length; at += 4) {
        const point = path.getPointAtLength(at).matrixTransform(matrix);
        if (
          point.x > box.left &&
          point.x < box.right &&
          point.y > box.top &&
          point.y < box.bottom
        )
          inside += 1;
      }
    }
    return { inside, box: box.width * box.height };
  });
  expect(crossings.box).toBeGreaterThan(0);
  expect(crossings.inside).toBe(0);

  // Behind the scenes: paper again, the header with it; the desk is back with the
  // things behind it, wired up, and their line; the circuit and the key are gone.
  await playConcierge(page, 3);
  await expect.poll(dark).toBeLessThan(0.01);
  await expect(header).not.toHaveAttribute("data-tone");
  await shown("[data-desk]").toHaveCSS("opacity", "1");
  await shown("[data-office-piece]").toHaveCSS("opacity", "1");
  await drawn("[data-office-trace]");
  await shown("[data-circuit]").toHaveCSS("opacity", "0");
  await shown("[data-key-stage]").toHaveCSS("opacity", "0");
  await expect(line("behind")).toHaveCSS("opacity", "1");

  // The browser window stands with its line; the empty frames are not there yet.
  await playConcierge(page, 5);
  await shown("[data-browser]").toHaveCSS("opacity", "1");
  await expect(line("project")).toHaveCSS("opacity", "1");
  await shown("[data-frame]").toHaveCSS("opacity", "0");
  await expect(line("project", 1)).toHaveCSS("opacity", "0");
  // Then the frames, and "More will follow" with them.
  await playConcierge(page, 6);
  await shown("[data-frame]").toHaveCSS("opacity", "1");
  await expect(line("project", 1)).toHaveCSS("opacity", "1");

  // The end: both last lines are still up, and the route has run on.
  await playConcierge(page, 7);
  await expect(line("project")).toHaveCSS("opacity", "1");
  await expect(line("project", 1)).toHaveCSS("opacity", "1");
  await drawn("[data-route]");
});

test("Check-out is the open guestbook without motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/en/");
  const chapter = page.locator("[data-check-out]");
  await expect(chapter.getByRole("heading", { level: 2 })).toHaveText(
    "Check-out",
  );
  await expect(page.locator(".pin-spacer")).toHaveCount(0);
  // Both lines of the copy, and the book open (no closed cover).
  const lines = chapter.locator("[data-line]");
  await expect(lines).toHaveCount(2);
  for (const line of await lines.all()) {
    await expect(line).toBeVisible();
    await expect(line).toHaveCSS("opacity", "1");
  }
  await expect(chapter.locator("[data-book-cover]")).toBeHidden();
  // The two profiles, as links that open safely.
  for (const [name, href] of [
    ["LinkedIn", "https://www.linkedin.com/in/mika-trolp-767b63381/"],
    ["GitHub", "https://github.com/mtro-tech"],
  ]) {
    const link = chapter.getByRole("link", { name });
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute("href", href);
    await expect(link).toHaveAttribute("rel", "noopener noreferrer");
  }
  // The contact form is switched off until its endpoint and the privacy notice
  // exist (CLAUDE.md §7): no part of a form is on the page, only an empty ruled page.
  await expect(page.locator("main form")).toHaveCount(0);
  await expect(page.locator("main").locator("input, textarea")).toHaveCount(0);
  await expect(chapter.locator("[data-rule]")).toHaveCount(5);
  await expect(chapter.locator("[data-rule]").first()).toBeVisible();
});

test("Check-out plays as a short held scene, objects before text", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "not held on phones");
  await page.goto("/de/");
  await expect(page.locator("html")).toHaveAttribute("data-motion-ready", "");
  const chapter = page.locator("[data-check-out]");
  const shown = (part: string) => expect(chapter.locator(part).last());
  // How much of a writing line is drawn, as a share of its width.
  const ruled = (index: number) =>
    chapter
      .locator("[data-rule]")
      .nth(index)
      .evaluate(
        (track) =>
          track.querySelector(".rule")!.getBoundingClientRect().width /
          track.getBoundingClientRect().width,
      );

  // On the way in the closed book and the pen are placed; no text is up.
  await playStage(page, "[data-check-out]", 0, { desktop: 1, phone: 1 });
  await shown("[data-book]").toHaveCSS("opacity", "1");
  await shown("[data-pen]").toHaveCSS("opacity", "1");
  await expect(chapter.locator("[data-book-cover]")).toBeVisible();
  await shown("[data-line]").toHaveCSS("opacity", "0");

  // The book is open on the invitation; the pen has not started ruling.
  await playCheckOut(page, 0);
  await expect(chapter.locator('[data-line="open"]')).toHaveCSS("opacity", "1");
  expect(await ruled(0)).toBeLessThan(0.05);

  // Every line is ruled, and dry (ink, not the route's red); the tags are not there.
  await playCheckOut(page, 1);
  for (const index of [0, 4])
    await expect.poll(() => ruled(index)).toBeGreaterThan(0.99);
  await shown("[data-rule] i").toHaveCSS("opacity", "0");
  await shown("[data-tag]").toHaveCSS("opacity", "0");

  // The tags hang, and their line has arrived with them.
  await playCheckOut(page, 2);
  await shown("[data-tag]").toHaveCSS("opacity", "1");
  await expect(chapter.locator('[data-line="more"]')).toHaveCSS("opacity", "1");

  // The end: the route has signed off with its full stop.
  await playCheckOut(page, 3);
  await expect(chapter.locator("[data-route]")).toHaveCSS(
    "stroke-dashoffset",
    "0px",
  );
  await shown("[data-stop]").toHaveCSS("opacity", "1");
});

test("on phones Check-out is a normal section, never held", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "mobile", "desktop holds it");
  await page.goto("/en/");
  await expect(page.locator("html")).toHaveAttribute("data-motion-ready", "");
  const chapter = page.locator("[data-check-out]");
  await expect(chapter.locator(".pin-spacer")).toHaveCount(0);
  await chapter.locator("[data-tags]").scrollIntoViewIfNeeded();
  await expect(chapter.locator('[data-line="open"]')).toBeVisible();
  // Whatever fades in while scrolling ends fully shown.
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await expect
    .poll(() =>
      chapter
        .getByRole("link", { name: "GitHub" })
        .evaluate((link) => getComputedStyle(link.closest("ul")!).opacity),
    )
    .toBe("1");
});

test("Foundations is complete and static without motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/en/");
  const chapter = page.locator("[data-foundations]");
  const drawing = chapter.locator("svg:visible");
  await expect(drawing).toHaveCount(1);
  await expect(chapter.getByRole("heading", { level: 2 })).toHaveText(
    "Foundations",
  );
  // All seven lines of the copy are on the page at once.
  const lines = chapter.locator("[data-line]");
  await expect(lines).toHaveCount(7);
  for (const line of await lines.all()) {
    await expect(line).toBeVisible();
    await expect(line).toHaveCSS("opacity", "1");
  }
  // The 60 people led, the one who leads, and the count beside them.
  await expect(drawing.locator("[data-peg]")).toHaveCount(60);
  await expect(drawing.locator("[data-leader]")).toHaveCount(1);
  await expect(drawing.locator("[data-numeral]")).toHaveText("60");
  for (const path of await drawing.locator(".route-line").all()) {
    await expect(path).toHaveCSS("stroke-dashoffset", "0px");
  }
});

test("Foundations plays as a held scene, one moment at a time", async ({
  page,
}) => {
  await page.goto("/de/");
  await expect(page.locator("html")).toHaveAttribute("data-motion-ready", "");
  const chapter = page.locator("[data-foundations]");
  const drawing = chapter.locator("svg:visible");
  const lines = (moment: string) =>
    chapter.locator(`[data-group="${moment}"] [data-line]`);
  const numeral = drawing.locator("[data-numeral]");
  const lastPeg = drawing.locator("[data-peg]").last();
  const drawnPlace = await lastPeg.evaluate(
    (peg: SVGElement) => `translate(${peg.dataset.x} ${peg.dataset.y})`,
  );

  // Nothing is on stage before its moment.
  await expect(lines("rank").first()).toHaveCSS("opacity", "0");
  for (const part of ["[data-ruler]", "[data-ground]", "[data-numeral]"]) {
    await expect(drawing.locator(part)).toHaveCSS("opacity", "0");
  }
  await expect(drawing.locator("[data-pegs]")).toHaveCSS("opacity", "0");

  // The count: the 60 are counted and the line that names them arrives with them.
  await playFoundations(page, 1);
  await expect(numeral).toHaveText("60");
  await expect(lines("rank").last()).toHaveCSS("opacity", "1");
  await expect(lines("lesson").first()).toHaveCSS("opacity", "0");

  // The block has formed behind the leader and the lesson is complete.
  await playFoundations(page, 4);
  await expect(lines("lesson").last()).toHaveCSS("opacity", "1");
  await expect(lines("rank").first()).toHaveCSS("opacity", "0");
  await expect(lastPeg).toHaveAttribute(
    "transform",
    new RegExp(`^${drawnPlace.replace(/[()]/g, "\\$&")} `),
  );

  // The end: the last line is up and the route has run on.
  await playFoundations(page, 6);
  await expect(lines("carry").last()).toHaveCSS("opacity", "1");
  for (const route of await drawing.locator("[data-route]").all()) {
    await expect(route).toHaveCSS("stroke-dashoffset", "0px");
  }

  // Switching motion off mid-scene puts the count and the pegs back as drawn.
  await playFoundations(page, 2);
  await expect(lines("rank").first()).toHaveCSS("opacity", "0");
  await expect(lastPeg).not.toHaveAttribute(
    "transform",
    new RegExp(`^${drawnPlace.replace(/[()]/g, "\\$&")} `),
  );
  await page.getByRole("button", { name: /Bewegung/ }).click();
  await expect(numeral).toHaveText("60");
  // Lines the scene had faded out are back, too (its tweens were built after load).
  await expect(lines("lesson").first()).toHaveCSS("opacity", "1");
  await expect(lastPeg).toHaveAttribute(
    "transform",
    new RegExp(`^${drawnPlace.replace(/[()]/g, "\\$&")} `),
  );
});

test("the hero does not scroll sideways", async ({ page }) => {
  await page.goto("/de/");
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

for (const locale of ["en", "de"]) {
  test(`every stage name fits the header on /${locale}/`, async ({ page }) => {
    await page.goto(`/${locale}/`);
    const stage = page.locator("[data-stage]");
    const stages = await page
      .getByRole("heading", { level: 2 })
      .allInnerTexts();
    const oneLine = await stage.evaluate((el) => el.clientHeight);

    for (const name of stages) {
      await stage.evaluate((el, text) => (el.textContent = text), name);
      const fit = await page.evaluate(() => {
        const header = document.querySelector("header")!;
        const el = document.querySelector("[data-stage]")!;
        return {
          overflow: header.scrollWidth - header.clientWidth,
          height: el.clientHeight,
        };
      });
      expect(fit.overflow, name).toBeLessThanOrEqual(0);
      // At both test widths (1440px and 390px) every name stays on one line.
      expect(fit.height, name).toBe(oneLine);
    }
  });
}

test("German copy uses Swiss spelling (no ß)", async ({ page }) => {
  await page.goto("/de/");
  expect(await page.locator("body").innerText()).not.toContain("ß");
});

test("every animation has its own name", () => {
  // Keyframe names are global: two components using the same name silently share one
  // animation (the hero's buildings once slid up like the name instead of growing).
  const files = readdirSync("src", {
    recursive: true,
    encoding: "utf8",
  }).filter((file) => /\.(astro|css)$/.test(file));
  const seen = new Map<string, string>();
  for (const file of files) {
    const source = readFileSync(join("src", file), "utf8");
    for (const [, name] of source.matchAll(/@keyframes\s+([\w-]+)/g)) {
      expect(seen.get(name), `@keyframes ${name} in ${file}`).toBeUndefined();
      seen.set(name, file);
    }
  }
  // Guards the guard: the scan must actually have found the animations.
  expect(seen.size).toBeGreaterThan(5);
});

test("the hero's drawings are not visible before they animate in", async ({
  page,
}) => {
  await page.goto("/en/");
  // Rewind every one-off animation to its first frame, as at the moment of first paint.
  await page.evaluate(() => {
    for (const animation of document.getAnimations()) {
      if (animation.effect?.getComputedTiming().iterations === Infinity)
        continue;
      // Scroll-linked animations (Check-out on phones) have no clock to rewind.
      if (!(animation.timeline instanceof DocumentTimeline)) continue;
      animation.pause();
      animation.currentTime = 0;
    }
  });
  const scene = page.locator("svg.scene:visible");
  for (const part of [".building", ".hill", ".pin-drop"]) {
    for (const element of await scene.locator(part).all()) {
      await expect(element).toHaveCSS("opacity", "0");
    }
  }
});

// How far into Foundations the page is, in quarter screens (as its rests are given).
const intoFoundations = (page: Page) =>
  page.evaluate(() => {
    const frame = document.querySelector(
      "[data-foundations] [data-stage-frame]",
    )!;
    const spacer = frame.closest(".pin-spacer")!;
    const top =
      spacer.getBoundingClientRect().top +
      window.scrollY -
      document.querySelector("header")!.offsetHeight;
    return (window.scrollY - top) / (window.innerHeight / 4);
  });

test("a hard spin of the wheel stops at the next rest point", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "needs a mouse wheel");
  await page.goto("/en/");
  await expect(page.locator("html")).toHaveAttribute("data-motion-ready", "");
  await playFoundations(page, 0);
  await page.waitForTimeout(600);
  const start = await intoFoundations(page);
  await page.mouse.move(700, 400);
  // Left alone, this would carry the page two screens on, past five rest points.
  for (let turn = 0; turn < 6; turn += 1) await page.mouse.wheel(0, 300);
  await page.waitForTimeout(2500);
  const next = motion.foundations.rests.find((rest) => rest > start + 0.05)!;
  expect(Math.abs((await intoFoundations(page)) - next)).toBeLessThan(0.1);
});

test.describe("on a touch screen", () => {
  test.use({ hasTouch: true });

  test("a fast swipe stops at the next rest point", async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "mobile", "touch scrolling");
    await page.goto("/en/");
    await expect(page.locator("html")).toHaveAttribute("data-motion-ready", "");
    const { rests } = motion.foundations;
    await playFoundations(page, 0);
    await page.waitForTimeout(600);
    const into = () => intoFoundations(page);
    // A hard flick: 70 pixels a frame for five frames, then let go. The events are made
    // in the page, one per frame as a finger makes them (sent through the browser's
    // debugger they arrive too slowly, and the flick has no speed).
    await page.evaluate(
      () =>
        new Promise<void>((done) => {
          const send = (type: string, y: number) => {
            const touch = new Touch({
              identifier: 1,
              target: document.body,
              clientX: 195,
              clientY: y,
            });
            const touches = type === "touchend" ? [] : [touch];
            window.dispatchEvent(
              new TouchEvent(type, {
                touches,
                targetTouches: touches,
                changedTouches: [touch],
                bubbles: true,
                cancelable: true,
              }),
            );
          };
          let step = 0;
          send("touchstart", 750);
          const next = () => {
            step += 1;
            send("touchmove", 750 - step * 70);
            if (step < 5) requestAnimationFrame(next);
            else {
              send("touchend", 750 - step * 70);
              done();
            }
          };
          requestAnimationFrame(next);
        }),
    );
    const released = await into();
    // Left alone, the glide would carry on past three rest points.
    await page.waitForTimeout(2500);
    const next = rests.find((rest) => rest > released + 0.05)!;
    expect(Math.abs((await into()) - next)).toBeLessThan(0.1);
  });
});
