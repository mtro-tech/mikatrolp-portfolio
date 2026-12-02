// Check-in, staged: the key, the door, the map, the languages.
// What the reader should feel: being handed a key, the door opening into what
// hospitality means (the one dark, intimate moment of the chapter), then stepping
// back out to see where the journey leads.
// Trial (2026-12): nothing here moves exactly as far as the wheel turns. Scrolling only
// reaches moments; at each one its animation and its text start together, play in their
// own time and finish together (the line about Toronto with the plane, the first
// hospitality line with the door, "St. Gallen is home" with the route). Scrolling back
// plays a moment backwards. And the scene comes to rest on its moments.
// Idle motion (the key swaying, flecks, shimmer) is CSS, on inner elements.
import { gsap } from "gsap";
import type { Scene } from "../../lib/motion";
import { cues, holdStage, onTime, visible } from "../../lib/motion/stage";
import { checkIn as tokens, stage } from "../../lib/motion/tokens";

// Drawn paths declare pathLength="1000" (CheckInScene.astro).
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
  // How long a line takes to leave: the next one waits that long, so two lines are
  // never in the same place at once.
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

      // 1. How it began. The key is already hanging there as the scene arrives.
      beatIn(title, at.title);
      beatIn(began[0], at.began1);

      // 2. Toronto: the plane crosses and its line arrives with it. Both take the
      //    same time and are done together.
      const crossing = {
        duration: tokens.plane.seconds,
        ease: tokens.plane.ease,
      };
      if (plane && trail) {
        // The plane starts below the frame and ends above it (a little beyond both
        // ends of its trail), so it needs no fading; the trail is undrawn until it flies.
        const dx = Number(plane.dataset.dx);
        const dy = Number(plane.dataset.dy);
        show(
          plane,
          at.plane,
          { autoAlpha: 1, x: dx * -0.35, y: dy * -0.35 },
          {
            x: dx * 1.1,
            y: dy * 1.1,
            ...crossing,
          },
        );
        show(
          trail,
          at.plane,
          { autoAlpha: 1, strokeDashoffset: ROUTE_LENGTH },
          { strokeDashoffset: 0, ...crossing },
        );
        hide(trail, at.door, { autoAlpha: 0 });
      }
      beatOut(began[0], at.plane);
      beatIn(began[1], at.plane, {
        delay: out,
        duration: crossing.duration - out,
      });

      // 3. The key turns and the door opens into the dark scene. The hospitality
      //    lines follow by themselves, the first one arriving as the door is open.
      beatOut(began[1], at.door);
      beatOut(title, at.door);
      // The ring's centre: the group's box is 88 × 256 with the ring at the top.
      const turning = { transformOrigin: "50% 17.19%", ...tokens.turn };
      show(
        keyTurn,
        at.door,
        { rotation: 0, transformOrigin: "50% 17.19%" },
        turning,
      );
      hide(keyTurn, at.close, { ...turning, rotation: 0 });
      const opening = {
        duration: tokens.door.duration,
        ease: tokens.door.ease,
      };
      if (backdrop) {
        show(
          backdrop,
          at.door,
          { scale: 0 },
          {
            left: () => door().x,
            top: () => door().y,
            scale: () => door().scale,
            ...opening,
          },
        );
        hide(backdrop, at.close, { scale: 0, ...opening });
        // The header joins the dark scene once the circle has reached it, and leaves
        // as the circle pulls back (reachesHeader: that share of the door's opening).
        let dark = false;
        // Only take back a colour this scene gave (other scenes use ink too).
        let given = false;
        onTime(timeline, (time) => {
          const now = time >= at.door && time < at.close;
          if (now === dark || !header) return;
          dark = now;
          toneCall?.kill();
          const wait =
            tokens.door.duration *
            (now ? tokens.door.reachesHeader : 1 - tokens.door.reachesHeader);
          toneCall = gsap.delayedCall(wait, () => {
            if (now) {
              header.dataset.tone = "ink";
              given = true;
            } else if (given) {
              given = false;
              delete header.dataset.tone;
            }
          });
        });
      }
      show(flecks, at.door, { autoAlpha: 0 }, { autoAlpha: 1, ...opening });
      hide(flecks, at.close, { autoAlpha: 0 });
      lines.forEach((line, index) => {
        const delay = tokens.lines.first + index * tokens.lines.step;
        beatIn(line, at.door, {
          delay,
          // The first line is done exactly when the door is.
          duration:
            index === 0 ? tokens.door.duration - delay : stage.beatIn.seconds,
        });
        beatOut(line, at.promise);
      });
      beatIn(promise, at.promise, { delay: out });

      // 4. The door closes back into the keyhole, the key turns home, and the map
      //    unfolds (on phones it takes the key's place).
      beatOut(promise, at.close);
      if (mapDrawing) gsap.set(mapDrawing, { autoAlpha: 1 });
      if (keyLayer) {
        show(
          keyLayer,
          0,
          { autoAlpha: 1 },
          { autoAlpha: 1, duration: 0, ease: "none" },
        );
        hide(keyLayer, at.close, {
          autoAlpha: 0,
          delay: tokens.door.duration * 0.5,
        });
      }
      show(
        map,
        at.close,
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
          delay: tokens.door.duration * 0.6,
        },
      );

      // 5. The route crosses the map, and "St. Gallen is home" arrives with it: both
      //    take the same time. St. Gallen's marker pops as the line leaves it; the pin
      //    drops onto Lucerne as the line arrives, and its brass ring starts to breathe.
      const drawing = {
        duration: tokens.route.seconds,
        ease: tokens.route.ease,
      };
      show(
        route,
        at.route,
        { strokeDashoffset: ROUTE_LENGTH },
        { strokeDashoffset: 0, ...drawing },
      );
      show(
        markers,
        at.route,
        { scale: 0, transformOrigin: "50% 50%" },
        { scale: 1, ...tokens.marker, delay: drawing.duration * 0.12 },
      );
      const landing = drawing.duration * 0.62;
      show(
        pin,
        at.route,
        { autoAlpha: 0, y: tokens.pin.fromY },
        {
          autoAlpha: 1,
          y: 0,
          duration: tokens.pin.duration,
          ease: tokens.pin.ease,
          delay: landing,
        },
      );
      show(
        halo,
        at.route,
        { autoAlpha: 0 },
        {
          autoAlpha: 1,
          duration: 0.3,
          ease: "none",
          delay: landing + tokens.pin.duration,
        },
      );
      beatIn(leg[0], at.route, drawing);
      beatOut(leg[0], at.leg2);
      beatIn(leg[1], at.leg2, { delay: out });

      // 6. The languages drop onto their rail and swing to rest.
      // Phones have room for one thing at a time: the last beat makes way for the tags.
      const after = isDesktop ? 0 : out;
      if (!isDesktop) beatOut(leg[1], at.tags);
      beatIn(tagsLabel, at.tags, { delay: after });
      beatIn(tagsRail, at.tags, { delay: after });
      show(
        tags,
        at.tags,
        {
          opacity: 0,
          y: tokens.tags.fromY,
          rotation: tokens.tags.fromRotation,
        },
        { opacity: 1, y: 0, rotation: 0, delay: after + 0.15, ...tokens.tags },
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
