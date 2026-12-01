// Check-in, staged: the key, the door, the map, the languages.
// What the reader should feel: being handed a key, the door opening into what
// hospitality means (the one dark, intimate moment of the chapter), then stepping
// back out to see where the journey leads.
// Trial (2026-12-01): beats play on their own. A line of text, the key's turn, the
// door, the map, the pin and the tags each start when the reader reaches their point
// and then play in their own time, instead of moving exactly as far as the wheel
// turns. Only what is one continuous movement still follows the scroll: the plane's
// crossing and the route being drawn. And the scene comes to rest on its moments.
// Idle motion (the key swaying, flecks, shimmer) is CSS, on inner elements.
import { gsap } from "gsap";
import type { Scene } from "../../lib/motion";
import { cues, holdStage, onTime, visible } from "../../lib/motion/stage";
import { checkIn as tokens, stage } from "../../lib/motion/tokens";

// Scroll-drawn paths declare pathLength="1000" (CheckInScene.astro).
const ROUTE_LENGTH = 1000;

export const checkInScene: Scene = ({ isDesktop }) => {
  const section = document.querySelector<HTMLElement>("[data-check-in]");
  const frame = section?.querySelector<HTMLElement>("[data-stage-frame]");
  if (!section || !frame) return;

  const one = <T extends Element = Element>(selector: string) =>
    visible<T>(frame, selector) ?? null;
  const all = (selector: string) => [...frame.querySelectorAll(selector)];

  const backdrop = one<HTMLElement>("[data-backdrop]");
  const keyhole = one("[data-keyhole]");
  const keyTurn = one("[data-key-turn]");
  const plane = one<SVGGElement>("[data-plane]");
  const trail = one("[data-trail]");
  const flecks = one("[data-flecks]");
  const route = one("[data-route]");
  // Desktop: the map is a group in the one drawing. Phones: a layer of its own that
  // takes the key's place.
  const map = isDesktop ? one("[data-map]") : one("[data-map-layer]");
  const keyLayer = isDesktop ? null : one("[data-key-layer]");
  const mapDrawing = isDesktop ? null : one("[data-map-layer] [data-map]");
  const pin = one("[data-pin]");
  const halo = one("[data-halo]");
  const markers = all("[data-marker]").filter(
    (marker) => marker.getClientRects().length > 0,
  );

  const title = one("[data-title]");
  const began = all('[data-beat="began"]');
  const lines = all("[data-line]");
  const promise = all('[data-beat="promise"]');
  const leg = all('[data-beat="leg"]');
  const tagsLabel = one("[data-tags-label]");
  const tags = all("[data-tag]");
  const tagsRail = one(".tags");
  const header = document.querySelector<HTMLElement>("header");

  const { at } = tokens;
  const out = stage.beatOut.seconds;

  // The dark scene grows from the keyhole. Where that is, and how large the circle
  // must get to reach the farthest corner, depends on the screen.
  const door = () => {
    const box = frame.getBoundingClientRect();
    const hole = keyhole?.getBoundingClientRect() ?? box;
    const x = hole.left + hole.width / 2 - box.left;
    const y = hole.top + hole.height / 2 - box.top;
    const reach = Math.hypot(
      Math.max(x, box.width - x),
      Math.max(y, box.height - y),
    );
    // The circle is 100px wide (CheckIn.astro), so its radius is 50px.
    return { x, y, scale: (reach / 50) * 1.05 };
  };

  let releaseCues: (() => void) | undefined;
  let toneCall: gsap.core.Tween | undefined;
  const releaseStage = holdStage(
    frame,
    isDesktop ? tokens.screens.desktop : tokens.screens.phone,
    (timeline) => {
      const { show, hide, beatIn, beatOut, release } = cues(timeline);
      releaseCues = release;
      // Text leaves a moment before the next thing starts.
      const lead = 0.1;

      // 1. How it began. The key is already hanging there as the scene arrives.
      beatIn(title, at.title);
      beatIn(began[0], at.began1);
      beatOut(began[0], at.plane - lead);

      // The plane to Toronto crosses as the reader scrolls: one continuous movement,
      // so it follows the scroll.
      if (plane && trail) {
        const dx = Number(plane.dataset.dx);
        const dy = Number(plane.dataset.dy);
        show(
          [plane, trail],
          at.plane - lead,
          { autoAlpha: 0 },
          { autoAlpha: 1, duration: out, ease: "none" },
        );
        hide([plane, trail], at.turn - lead, { autoAlpha: 0 });
        timeline
          .fromTo(
            trail,
            { strokeDashoffset: ROUTE_LENGTH },
            {
              strokeDashoffset: 0,
              duration: tokens.plane.duration,
              ease: tokens.plane.ease,
            },
            at.plane,
          )
          .fromTo(
            plane,
            { x: 0, y: 0 },
            {
              x: dx,
              y: dy,
              duration: tokens.plane.duration,
              ease: tokens.plane.ease,
            },
            at.plane,
          );
      }
      beatIn(began[1], at.began2);
      beatOut(began[1], at.turn - lead);
      beatOut(title, at.turn - lead);

      // 2. The key turns and the door opens into the dark scene; 3. later it closes
      //    back into the keyhole and the key turns home.
      // The ring's centre: the group's box is 88 × 256 with the ring at the top.
      const turning = { transformOrigin: "50% 17.19%", ...tokens.turn };
      show(
        keyTurn,
        at.turn,
        { rotation: 0, transformOrigin: "50% 17.19%" },
        turning,
      );
      hide(keyTurn, at.close, { ...turning, rotation: 0 });
      if (backdrop) {
        show(
          backdrop,
          at.door,
          { scale: 0 },
          {
            left: () => door().x,
            top: () => door().y,
            scale: () => door().scale,
            duration: tokens.door.duration,
            ease: tokens.door.ease,
          },
        );
        hide(backdrop, at.close, {
          scale: 0,
          duration: tokens.door.duration,
          ease: tokens.door.ease,
        });
        // The header joins the dark scene once the circle has reached it, and leaves
        // as the circle pulls back (reachesHeader: that share of the door's opening).
        let dark = false;
        onTime(timeline, (time) => {
          const now = time >= at.door && time < at.close;
          if (now === dark || !header) return;
          dark = now;
          toneCall?.kill();
          const wait =
            tokens.door.duration *
            (now ? tokens.door.reachesHeader : 1 - tokens.door.reachesHeader);
          toneCall = gsap.delayedCall(wait, () => {
            if (now) header.dataset.tone = "ink";
            else delete header.dataset.tone;
          });
        });
      }
      show(
        flecks,
        at.door,
        { autoAlpha: 0 },
        { autoAlpha: 1, duration: tokens.door.duration, ease: "none" },
      );
      hide(flecks, at.close - lead, { autoAlpha: 0 });

      // What good hospitality means: the lines gather one by one and stay.
      lines.forEach((line, index) =>
        beatIn(line, at.meaning + index * at.meaningStep),
      );
      for (const line of lines) beatOut(line, at.promise - lead);
      beatIn(promise, at.promise);
      beatOut(promise, at.close - lead);

      // The map unfolds (on phones it takes the key's place) and the route crosses it.
      if (mapDrawing) gsap.set(mapDrawing, { autoAlpha: 1 });
      if (keyLayer) {
        show(
          keyLayer,
          0,
          { autoAlpha: 1 },
          { autoAlpha: 1, duration: 0, ease: "none" },
        );
        hide(keyLayer, at.map - lead, { autoAlpha: 0 });
      }
      show(
        map,
        at.map,
        {
          autoAlpha: 0,
          scale: tokens.map.fromScale,
          rotation: tokens.map.fromRotation,
          transformOrigin: "50% 50%",
        },
        {
          autoAlpha: 1,
          scale: 1,
          rotation: 0,
          duration: tokens.map.duration,
          ease: tokens.map.ease,
        },
      );
      // The route is drawn as the reader scrolls: it follows the scroll.
      timeline.fromTo(
        route,
        { strokeDashoffset: ROUTE_LENGTH },
        {
          strokeDashoffset: 0,
          duration: tokens.route.duration,
          ease: tokens.route.ease,
        },
        at.route,
      );
      // St. Gallen's marker pops as the line leaves it; the pin drops onto Lucerne as
      // the line arrives, and its brass ring starts to breathe.
      show(
        markers,
        at.route + tokens.route.duration * 0.12,
        { scale: 0, transformOrigin: "50% 50%" },
        { scale: 1, ...tokens.marker },
      );
      const landing = at.route + tokens.route.duration * 0.62;
      show(
        pin,
        landing,
        { autoAlpha: 0, y: tokens.pin.fromY },
        {
          autoAlpha: 1,
          y: 0,
          duration: tokens.pin.duration,
          ease: tokens.pin.ease,
        },
      );
      show(
        halo,
        landing,
        { autoAlpha: 0 },
        {
          autoAlpha: 1,
          duration: 0.3,
          delay: tokens.pin.duration,
          ease: "none",
        },
      );

      beatIn(leg[0], at.leg1);
      beatOut(leg[0], at.leg2 - lead);
      beatIn(leg[1], at.leg2);

      // 4. The languages drop onto their rail and swing to rest.
      // Phones have room for one thing at a time: the last beat makes way for the tags.
      if (!isDesktop) beatOut(leg[1], at.tags - lead);
      beatIn(tagsLabel, at.tags);
      beatIn(tagsRail, at.tags);
      show(
        tags,
        at.tags,
        {
          opacity: 0,
          y: tokens.tags.fromY,
          rotation: tokens.tags.fromRotation,
        },
        { opacity: 1, y: 0, rotation: 0, delay: 0.15, ...tokens.tags },
      );

      // The scene's length: the last moment rests before the scene lets go.
      timeline.set({}, {}, at.end);
    },
    undefined,
    { scrub: tokens.scrub, rests: tokens.rests },
  );

  return () => {
    releaseStage();
    toneCall?.kill();
    releaseCues?.();
  };
};
