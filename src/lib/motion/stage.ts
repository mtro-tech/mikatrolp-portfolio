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
 * Hold `frame` below the header for `screens` screen-heights of scrolling and scrub a
 * timeline over that distance. `build` fills the timeline; its positions are free units.
 * Call inside a Scene (src/lib/motion), so gsap.matchMedia() reverts it for us, and
 * return the cleanup it gives back from the scene.
 *
 * The hold itself is set up at once, so the page has its final height from the start.
 * The timeline is filled only when the frame comes near (CLAUDE.md §5: lazy-init):
 * building every scene's tweens at page load made the browser re-measure the page
 * hundreds of times in one long task. Until then the scene's CSS keeps its pieces
 * off stage.
 *
 * `approach` fills a second timeline that plays while the frame scrolls into view,
 * from its top entering the bottom of the screen until it is held. A scene builds its
 * place there, so the route never arrives at an empty page between two chapters. Its
 * positions are units too; the whole way in is `stage.approach` units long.
 *
 * `options.scrub` gives this scene its own catch-up time. `options.rests` are timeline
 * positions the scene comes to rest on: when the reader stops scrolling near one, the
 * page glides the last bit to it (see restOn).
 */
export function holdStage(
  frame: Element,
  screens: number,
  build: (timeline: gsap.core.Timeline) => void,
  approach?: (timeline: gsap.core.Timeline) => void,
  options: { scrub?: number; rests?: readonly number[] } = {},
): () => void {
  // The frame's section: the frame itself is taken out of the flow while it is held.
  const section = frame.closest("section") ?? frame;
  const entering =
    approach &&
    gsap.timeline({
      defaults: { ease: "none" },
      scrollTrigger: {
        trigger: section,
        start: "top bottom",
        end: () => `top ${headerHeight()}`,
        scrub: tokens.scrub,
        invalidateOnRefresh: true,
      },
    });
  const timeline = gsap.timeline({
    defaults: { ease: "none" },
    scrollTrigger: {
      trigger: frame,
      start: () => `top ${headerHeight()}`,
      end: () => `+=${window.innerHeight * screens}`,
      pin: true,
      scrub: options.scrub ?? tokens.scrub,
      invalidateOnRefresh: true,
    },
  });
  let unrest: (() => void) | undefined;
  // A plain observer, not a ScrollTrigger callback: those can run while ScrollTrigger is
  // re-measuring the page, which is no moment to create tweens.
  const near = new IntersectionObserver(
    (entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      near.disconnect();
      // The way in first: the held part may start from what it leaves behind.
      if (entering && approach) {
        approach(entering);
        entering.set({}, {}, tokens.approach);
        entering.progress(entering.scrollTrigger?.progress ?? 0);
      }
      build(timeline);
      // If the reader jumped straight into the scene, show the moment they are at.
      timeline.progress(timeline.scrollTrigger?.progress ?? 0);
      if (options.rests) unrest = restOn(timeline, options.rests);
    },
    { rootMargin: `${tokens.buildAhead * 100}% 0px` },
  );
  near.observe(section);
  return () => {
    near.disconnect();
    unrest?.();
    // A scene may have coloured the header (toneHeader); GSAP cannot revert that.
    delete document.querySelector("header")?.dataset.tone;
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
 * `stage.rest.reach` of one of these timeline positions, the page glides the last bit
 * to it, so a scene is never left in the middle of a beat. Returns the undo.
 */
function restOn(timeline: gsap.core.Timeline, rests: readonly number[]) {
  const lenis = smoothScroll();
  const trigger = timeline.scrollTrigger;
  if (!lenis || !trigger) return () => {};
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
  }
  const helper = snap;
  let remove: (() => void)[] = [];
  // Where each moment is on the page depends on the window: place them again
  // whenever ScrollTrigger has re-measured.
  const place = () => {
    for (const each of remove) each();
    const total = timeline.duration();
    remove = rests.map((position) =>
      helper.add(
        Math.round(
          trigger.start + (position / total) * (trigger.end - trigger.start),
        ),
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
  const header = document.querySelector("header");
  if (!header) return;
  onTime(timeline, (time) => {
    if (time >= from && time < to) header.dataset.tone = tone;
    else if (header.dataset.tone === tone) delete header.dataset.tone;
  });
}

/**
 * How text beats arrive and leave on a stage's timeline. Text fades with opacity only
 * (never visibility), so every line stays available to screen readers the whole time,
 * whatever is on stage.
 */
export function beatMoves(timeline: gsap.core.Timeline) {
  const beatIn = (target: gsap.TweenTarget, position: number) =>
    timeline.fromTo(
      target,
      { opacity: 0, y: tokens.beatIn.y },
      {
        opacity: 1,
        y: 0,
        duration: tokens.beatIn.duration,
        ease: tokens.beatIn.ease,
      },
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
