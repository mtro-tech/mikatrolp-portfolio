// Staged chapters (CLAUDE.md §4): a chapter's frame is held on screen while the reader
// scrolls through its timeline. Every chapter scene uses holdStage, so they all feel
// like one continuous stage.
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import type Lenis from "lenis";
import Snap from "lenis/snap";
import { smoothScroll } from "./index";
import { stage as tokens } from "./tokens";

export const headerHeight = () =>
  document.querySelector("header")?.offsetHeight ?? 0;

/**
 * A moment of a staged scene. When the reader has scrolled `at` (in quarter screens)
 * into the scene, its timeline is played, in real time, up to the time `to`. With
 * `follow`, the stretch from this moment's `at` to the next one's is not played but
 * follows the scroll (from the moment before's `to` up to this `to`): for the few
 * movements the reader drives.
 */
export type Moment = { at: number; to: number; follow?: boolean };

/**
 * Hold `frame` below the header and play a timeline while the reader scrolls through
 * it. `build` fills the timeline; its positions are free units. Call inside a Scene
 * (src/lib/motion), so gsap.matchMedia() reverts it for us, and return the cleanup it
 * gives back from the scene.
 *
 * Two ways to play it:
 * - `options.moments` (with `options.span`, the scene's length in quarter screens):
 *   nothing follows the wheel. Scrolling only reaches moments; each one plays the
 *   timeline on, in real time (one unit is `stage.play.rate` seconds), and scrolling
 *   back plays it backwards. See Moment for the stretches that do follow the scroll.
 * - without moments, the timeline is scrubbed over `screens` screens (Check-in, which
 *   starts its beats with `cues`).
 *
 * The hold itself is set up at once, so the page has its final height from the start.
 * The timeline is filled only when the frame comes near (CLAUDE.md §5: lazy-init):
 * building every scene's tweens at page load made the browser re-measure the page
 * hundreds of times in one long task. Until then the scene's CSS keeps its pieces
 * off stage.
 *
 * `approach` fills a second timeline for the way in. A scene builds its place there,
 * so the route never arrives at an empty page between two chapters. It plays on its
 * own once the frame is `stage.arrive.at` of the way in; its positions are units of
 * `stage.arrive.rate` seconds, and it is `stage.approach` units long.
 *
 * `options.rests` are the places the scene comes to rest on (quarter screens with
 * moments, timeline positions without): when the reader stops scrolling near one, the
 * page glides the last bit to it (see restOn).
 *
 * `options.tones`: iPhone browsers show the page behind a held frame under their
 * toolbar, and do not redraw it when something changes there (tried on a phone,
 * 2026-12-09: a new background colour, a layer's opacity and a fixed strip all failed).
 * So the colours are painted into that page once, at the stretch of scrolling where
 * the scene has them: scrolling brings the colour under the toolbar by itself.
 */
export function holdStage(
  frame: Element,
  screens: number,
  build: (timeline: gsap.core.Timeline) => void,
  approach?: (timeline: gsap.core.Timeline) => void,
  options: {
    scrub?: number;
    rests?: readonly number[];
    moments?: readonly Moment[];
    span?: number;
    /** The colours the scene fills the frame with, in timeline positions. */
    tones?: readonly { tone: "ink" | "red"; from: number; to: number }[];
  } = {},
): () => void {
  // The frame's section: the frame itself is taken out of the flow while it is held.
  const section = frame.closest("section") ?? frame;
  const { moments, span } = options;
  const stepped = moments !== undefined && span !== undefined;
  const length = stepped ? span / 4 : screens;

  const entering = approach
    ? gsap.timeline({ paused: true, defaults: { ease: "none" } })
    : undefined;
  const arriving = entering
    ? ScrollTrigger.create({
        trigger: section,
        start: "top bottom",
        end: () => `top ${headerHeight()}`,
      })
    : undefined;
  const hold = {
    trigger: frame,
    start: () => `top ${headerHeight()}`,
    end: () => `+=${window.innerHeight * length}`,
    pin: true,
    invalidateOnRefresh: true,
  };
  const timeline = stepped
    ? gsap.timeline({ paused: true, defaults: { ease: "none" } })
    : gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: { ...hold, scrub: options.scrub ?? tokens.scrub },
      });
  const held = stepped ? ScrollTrigger.create(hold) : timeline.scrollTrigger;

  // Where the timeline should be for a scroll position (in quarter screens), and
  // whether that place follows the scroll.
  const wanted = (position: number) => {
    if (!moments || span === undefined) return { time: 0, follows: false };
    let index = -1;
    while (index + 1 < moments.length && moments[index + 1].at <= position)
      index += 1;
    if (index < 0) return { time: 0, follows: false, index };
    const moment = moments[index];
    if (!moment.follow) return { time: moment.to, follows: false, index };
    const from = index > 0 ? moments[index - 1].to : 0;
    const until = moments[index + 1]?.at ?? span;
    const share = Math.min(1, (position - moment.at) / (until - moment.at));
    return { time: from + (moment.to - from) * share, follows: true, index };
  };

  let goal = -1;
  let reached = -1;
  let arrived: number | undefined;
  // Checked on every frame rather than in a ScrollTrigger callback: those can run
  // while ScrollTrigger is re-measuring the page, which is no moment to make tweens.
  const follow = () => {
    if (entering && arriving) {
      const want =
        arriving.progress >= tokens.arrive.at ? entering.duration() : 0;
      if (want !== arrived) {
        const first = arrived === undefined;
        arrived = want;
        gsap.to(entering, {
          time: want,
          duration: first
            ? 0
            : want
              ? entering.duration() * tokens.arrive.rate
              : tokens.play.skip,
          ease: "none",
          overwrite: true,
        });
      }
    }
    if (!stepped || !held) return;
    const { time, follows, index = -1 } = wanted(held.progress * span);
    if (time === goal) return;
    const first = goal < 0;
    const now = timeline.time();
    const distance = Math.abs(time - now);
    // Forwards a moment plays at its own pace; backwards, or when several moments
    // were skipped at once, it is brought there quickly.
    const duration = first
      ? 0
      : follows
        ? tokens.play.follow
        : time > now && index - reached <= 1
          ? Math.min(distance * tokens.play.rate, tokens.play.longest)
          : Math.min(distance * tokens.play.back, tokens.play.skip);
    goal = time;
    reached = index;
    gsap.to(timeline, {
      time,
      duration,
      ease: follows ? tokens.play.followEase : "none",
      overwrite: true,
    });
  };
  // Values measured from the page (where a circle must grow to, how far a route
  // bends) change with the window: read them again after every re-measuring.
  const remeasure = () => {
    if (!stepped) return;
    const time = timeline.time();
    // Silently: rewinding must not fire the scene's own callbacks (the header's colour).
    timeline.time(0, true).invalidate().time(time, true);
  };

  // The scene's colours on the page behind the frame (route.css, --behind-tones).
  const paintBehind = () => {
    const behind = frame.parentElement;
    const total = stepped ? span : timeline.duration();
    if (!options.tones || !total || !behind?.classList.contains("pin-spacer"))
      return;
    const run = window.innerHeight * length;
    const top = (frame as HTMLElement).offsetHeight;
    const steps = 400;
    const bands: string[] = [];
    for (const { tone, from, to } of options.tones) {
      let start: number | undefined;
      for (let step = 0; step <= steps + 1; step += 1) {
        const position = (total * step) / steps;
        const time = stepped ? wanted(position).time : position;
        const on = step <= steps && time >= from && time < to;
        if (on && start === undefined) start = step;
        if (on || start === undefined) continue;
        const a = Math.round(top + (run * start) / steps);
        const b = Math.round(top + (run * step) / steps + tokens.under);
        const colour = `var(--color-${tone === "ink" ? "ink" : "route"})`;
        bands.push(
          `linear-gradient(to bottom, transparent ${a}px, ${colour} ${a}px, ${colour} ${b}px, transparent ${b}px)`,
        );
        start = undefined;
      }
    }
    (behind as HTMLElement).style.setProperty(
      "--behind-tones",
      bands.join(", ") || "none",
    );
  };
  paintBehind();
  ScrollTrigger.addEventListener("refresh", paintBehind);

  let unrest: (() => void) | undefined;
  let built = false;
  // A plain observer, for the same reason as above.
  const near = new IntersectionObserver(
    (entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      near.disconnect();
      // The way in first: the held part may start from what it leaves behind.
      if (entering && approach) {
        approach(entering);
        entering.set({}, {}, tokens.approach);
      }
      build(timeline);
      built = true;
      paintBehind();
      // If the reader jumped straight into the scene, show the moment they are at.
      if (!stepped) timeline.progress(held?.progress ?? 0);
      follow();
      gsap.ticker.add(follow);
      ScrollTrigger.addEventListener("refresh", remeasure);
      if (options.rests && held) {
        const rests = options.rests;
        unrest = restOn(held, () =>
          rests.map((rest) => rest / (stepped ? span : timeline.duration())),
        );
      }
    },
    { rootMargin: `${tokens.buildAhead * 100}% 0px` },
  );
  near.observe(section);
  return () => {
    near.disconnect();
    unrest?.();
    if (built) {
      gsap.ticker.remove(follow);
      ScrollTrigger.removeEventListener("refresh", remeasure);
      gsap.killTweensOf(timeline);
      if (entering) gsap.killTweensOf(entering);
    }
    ScrollTrigger.removeEventListener("refresh", paintBehind);
    // A scene may have coloured the header (toneHeader); GSAP cannot revert that.
    wishTone(timeline);
  };
}

// A timeline has one update callback; several helpers want to follow its time
// (the header's tone, the cues), so they share it through this list.
const followers = new WeakMap<gsap.core.Timeline, ((time: number) => void)[]>();

/** Call `follow` with the timeline's time whenever it changes. */
export function onTime(
  timeline: gsap.core.Timeline,
  follow: (time: number) => void,
) {
  let list = followers.get(timeline);
  if (!list) {
    const created: ((time: number) => void)[] = [];
    list = created;
    followers.set(timeline, created);
    timeline.eventCallback("onUpdate", () => {
      const time = timeline.time();
      for (const each of created) each(time);
    });
  }
  list.push(follow);
}

// One snap helper per Lenis instance (a new instance is made when motion is switched
// back on). It listens to wheel and touch scrolling only: jumps, the scrollbar and
// keyboard focus never trigger a glide.
const snaps = new WeakMap<Lenis, Snap>();

/**
 * The scene comes to rest on its moments: when the reader stops scrolling within
 * `stage.rest.reach` of one of these places, the page glides the last bit to it, so
 * a scene is never left in the middle of a beat. `shares` gives each place as a share
 * of the way through the hold. Returns the undo.
 */
function restOn(trigger: ScrollTrigger, shares: () => number[]) {
  const lenis = smoothScroll();
  if (!lenis) return () => {};
  let snap = snaps.get(lenis);
  if (!snap) {
    snap = new Snap(lenis, {
      type: "proximity",
      distanceThreshold: tokens.rest.reach,
      debounce: tokens.rest.wait,
      duration: tokens.rest.duration,
      easing: tokens.rest.easing,
    });
    snaps.set(lenis, snap);
    const points = snap.snaps;
    // The glide after a swipe, a spin of the wheel or a push on the trackpad would
    // coast across several moments, and they would be skipped. It ends at the next
    // rest point on its way instead: one push, one moment. Lenis sets the glide right
    // after this event, hence the microtask.
    lenis.on("virtual-scroll", ({ event }) => {
      const wheel = event.type === "wheel";
      if (!wheel && event.type !== "touchend") return;
      queueMicrotask(() => {
        const from = lenis.scroll;
        const to = lenis.targetScroll;
        const down = to > from;
        const passed = [...points.values()]
          .map((point) => point.value)
          .filter((value) =>
            down
              ? value > from + tokens.rest.near && value < to
              : value < from - tokens.rest.near && value > to,
          );
        if (passed.length === 0) return;
        // A wheel or trackpad goes on sending after the push: until the page has
        // come to rest that is ignored (`lock`), or it would run on to the next one.
        lenis.scrollTo(
          down ? Math.min(...passed) : Math.max(...passed),
          wheel
            ? {
                lock: true,
                duration: tokens.rest.duration,
                easing: tokens.rest.easing,
              }
            : { lerp: lenis.options.syncTouchLerp },
        );
      });
    });
  }
  const helper = snap;
  let remove: (() => void)[] = [];
  // Where each place is on the page depends on the window: place them again
  // whenever ScrollTrigger has re-measured.
  const place = () => {
    for (const each of remove) each();
    remove = shares().map((share) =>
      helper.add(
        Math.round(trigger.start + share * (trigger.end - trigger.start)),
      ),
    );
  };
  place();
  ScrollTrigger.addEventListener("refresh", place);
  return () => {
    ScrollTrigger.removeEventListener("refresh", place);
    for (const each of remove) each();
  };
}

/**
 * While a scene fills the frame with a colour, the header takes that colour too, so the
 * page reads as one surface (Header.astro styles data-tone). `from` and `to` are
 * timeline positions. The tone follows the timeline's position, not start and end
 * events, so it is right however the reader got here: jumping, or scrolling backwards.
 */
export function toneHeader(
  timeline: gsap.core.Timeline,
  tone: "ink" | "red",
  from: number,
  to: number,
) {
  let on = false;
  onTime(timeline, (time) => {
    const now = time >= from && time < to;
    if (now === on) return;
    on = now;
    wishTone(timeline, now ? tone : undefined);
  });
}

// Which scenes want the header in their colour at the moment. After a jump from one
// coloured scene into another, the one left behind lets go of its colour after the
// new one has asked for its own, in any order and even for the same colour: so the
// header shows what is still wished for, not what was set last.
const wishes = new Map<object, "ink" | "red">();

/** `scene` (any object that stands for it) wants the header in `tone`, or no longer. */
export function wishTone(scene: object, tone?: "ink" | "red") {
  if (tone) wishes.set(scene, tone);
  else wishes.delete(scene);
  const wished = [...wishes.values()].pop();
  const header = document.querySelector("header");
  if (!header) return;
  if (wished) header.dataset.tone = wished;
  else delete header.dataset.tone;
}

/**
 * How text beats arrive and leave on a stage's timeline. Text fades with opacity only
 * (never visibility), so every line stays available to screen readers the whole time,
 * whatever is on stage.
 */
export function beatMoves(timeline: gsap.core.Timeline) {
  // `duration` ties a line to the animation it belongs to: give it that animation's
  // length, and both are done at the same moment.
  const beatIn = (
    target: gsap.TweenTarget,
    position: number,
    duration: number = tokens.beatIn.duration,
  ) =>
    timeline.fromTo(
      target,
      { opacity: 0, y: tokens.beatIn.y },
      { opacity: 1, y: 0, duration, ease: tokens.beatIn.ease },
      position,
    );
  const beatOut = (target: gsap.TweenTarget, position: number) =>
    timeline.to(
      target,
      {
        opacity: 0,
        y: tokens.beatOut.y,
        duration: tokens.beatOut.duration,
        ease: tokens.beatOut.ease,
      },
      position,
    );
  return { beatIn, beatOut };
}

type Move = { duration: number; ease: string; stagger?: number };

/**
 * Cues: beats that start at a point on a stage's timeline and then play on their own,
 * in real time, instead of moving exactly as far as the reader scrolls. Scrolling back
 * past the point plays the beat backwards.
 *
 * A target belongs to one set of cues only (one element, or one list of elements).
 * Each target has a state before its first cue and one after each cue. Whenever the
 * timeline's time crosses a cue, the target is tweened to the state that belongs to
 * the current time. Because it follows the state and not the crossing, jumping straight
 * to any position always ends in the right picture.
 *
 * Returns the cue makers and `release`, which a scene must call from its cleanup: these
 * tweens are made while scrolling, outside what gsap.matchMedia() reverts.
 */
export function cues(timeline: gsap.core.Timeline) {
  type Track = {
    target: gsap.TweenTarget;
    before: gsap.TweenVars;
    steps: { at: number; vars: gsap.TweenVars }[];
    index: number;
  };
  const tracks = new Map<gsap.TweenTarget, Track>();

  const step = (
    target: gsap.TweenTarget,
    at: number,
    vars: gsap.TweenVars,
    before?: gsap.TweenVars,
  ) => {
    if (!target || (Array.isArray(target) && target.length === 0)) return;
    let track = tracks.get(target);
    if (!track) {
      track = { target, before: before ?? {}, steps: [], index: -1 };
      tracks.set(target, track);
      if (before) gsap.set(target, before);
    }
    track.steps.push({ at, vars });
    track.steps.sort((a, b) => a.at - b.at);
  };

  onTime(timeline, (time) => {
    for (const track of tracks.values()) {
      let index = -1;
      while (
        index + 1 < track.steps.length &&
        track.steps[index + 1].at <= time
      )
        index += 1;
      if (index === track.index) continue;
      track.index = index;
      gsap.to(track.target, {
        duration: tokens.beatOut.seconds,
        ease: tokens.beatOut.ease,
        ...(index < 0 ? track.before : track.steps[index].vars),
        overwrite: true,
      });
    }
  });

  /** From `at` on, the target is in the state `to`; before its first cue, in `from`. */
  const show = (
    target: gsap.TweenTarget,
    at: number,
    from: gsap.TweenVars,
    to: gsap.TweenVars & Move,
  ) => step(target, at, to, from);
  /** From `at` on, the target is in the state `to` (usually: gone again). */
  const hide = (
    target: gsap.TweenTarget,
    at: number,
    to: gsap.TweenVars & Partial<Move>,
  ) => step(target, at, to);

  // Text: opacity only, never visibility, so every line stays available to screen
  // readers whatever is on stage.
  // `sync` ties a line to the animation it belongs to: give it that animation's
  // duration (and ease or delay), and both are done at the same moment.
  const beatIn = (
    target: gsap.TweenTarget,
    at: number,
    sync: { duration?: number; ease?: string; delay?: number } = {},
  ) =>
    show(
      target,
      at,
      { opacity: 0, y: tokens.beatIn.y },
      {
        opacity: 1,
        y: 0,
        duration: tokens.beatIn.seconds,
        ease: tokens.beatIn.ease,
        ...sync,
      },
    );
  const beatOut = (target: gsap.TweenTarget, at: number) =>
    hide(target, at, { opacity: 0, y: tokens.beatOut.y });

  const release = () => {
    for (const { target } of tracks.values()) {
      gsap.killTweensOf(target);
      gsap.set(target, { clearProps: "all" });
    }
    tracks.clear();
  };

  return { show, hide, beatIn, beatOut, release };
}

/**
 * For a route drawn in two goes (first a stretch that belongs to an object, later the
 * rest): the dash offset, of 1000, at which the first stretch is done. The path gives
 * that stretch's length as data-edge-length; 0 means the whole path is the first stretch.
 * Measured when asked, because an exit path bends with the window (src/lib/scroll.ts).
 */
export function undrawnAfter(route: SVGPathElement | null) {
  const length = Number(route?.dataset.edgeLength ?? 0);
  const total = route?.getTotalLength() ?? 0;
  return length && total ? 1000 * (1 - length / total) : 0;
}

/** The drawing shown at the current screen size (each scene has a desktop and a phone one). */
export function visible<T extends Element>(root: ParentNode, selector: string) {
  return [...root.querySelectorAll<T>(selector)].find(
    (element) => element.getClientRects().length > 0,
  );
}
