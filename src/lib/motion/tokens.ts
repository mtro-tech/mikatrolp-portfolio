// Motion tokens for the GSAP scenes. CSS motion tokens live in src/styles/tokens.css.

/** The breakpoint where scenes switch from the phone layout to the desktop layout. */
export const DESKTOP = "(width >= 60rem)";

/** Shared by every held scene. */
export const stage = {
  /** Seconds the scene trails the scrollbar, so motion glides instead of ticking. */
  scrub: 0.6,
  /** A scene's timeline is built once its frame is within this many screen heights. */
  buildAhead: 1,
  /** Units on a scene's way-in timeline. */
  approach: 4,
  /**
   * The way in plays on its own once the chapter's frame is `at` of the way up the
   * screen; one of its units takes `rate` seconds.
   */
  arrive: { at: 0.45, rate: 0.5 },
  /**
   * Playing a scene from moment to moment (stage.ts: Moment). One timeline unit takes
   * `rate` seconds forwards (never more than `longest` for one moment) and `back`
   * seconds backwards; skipping several moments at once takes `skip` seconds. A
   * stretch that follows the scroll trails it by `follow` seconds.
   */
  play: {
    rate: 1,
    back: 0.35,
    longest: 4,
    skip: 0.7,
    follow: 1,
    followEase: "power2.out",
  },
  /** How a text beat arrives and leaves: it rises into place, then lifts away. */
  /** `duration` is in timeline units (scrubbed scenes); `seconds` is for cues. */
  beatIn: { duration: 0.5, seconds: 0.7, ease: "power2.out", y: 28 },
  beatOut: { duration: 0.35, seconds: 0.35, ease: "power1.in", y: -20 },
  /**
   * Coming to rest on a moment: once scrolling has stopped for `wait` ms within
   * `reach` (a share of the screen) of a rest point, the page glides there.
   */
  rest: {
    reach: "20%",
    /** A swipe that starts within this many pixels of a rest point is already on it. */
    near: 4,
    wait: 220,
    duration: 0.8,
    easing: (t: number) => 1 - (1 - t) ** 3,
  },
  /** Pixels of page a phone browser shows under its toolbar, below a held frame. */
  under: 140,
} as const;

/** Peak 1: the scroll into the map at the end of the Arrival hero. */
export const arrival = {
  /** How long the hero is held, in screens. */
  screens: 1,
  /** How far the view moves into the map, as a scale around the pin. */
  zoom: 1.75,
  zoomEase: "power2.inOut",
  /** The copy leaves upwards (percent of its own height) during the first half. */
  copyLift: -70,
  copyEase: "power1.in",
  copyDuration: 0.5,
  /** The route starts running down once the zoom is under way. */
  routeStart: 0.25,
  routeDuration: 0.75,
} as const;

/**
 * Foundations: the ruler, 60 pegs, one goes first, carried on. Objects first, then the
 * line, then a rest (CLAUDE.md §4).
 */
export const foundations = {
  /** The scene's length, in quarter screens of scrolling. */
  span: 11.2,
  /**
   * The moments (stage.ts: Moment): where the reader reaches each one, and how far
   * it plays the timeline. The ruler; the count; the leader steps out; the others
   * follow; the arcs; back onto the route; the ride down it.
   */
  moments: [
    { at: 0.2, to: 0.9 },
    { at: 1.8, to: 2.3 },
    { at: 3.4, to: 3.4 },
    { at: 5.0, to: 5.1 },
    { at: 6.6, to: 6.5 },
    { at: 8.2, to: 7.5 },
    { at: 9.6, to: 8.9 },
  ],
  /** Where the scene comes to rest, in quarter screens. */
  rests: [0.8, 2.4, 4.0, 5.6, 7.2, 8.8, 10.2],
  /**
   * When each thing starts on the timeline, in units of a second. A line that belongs
   * to an animation starts with it (rank2 with the count, lesson2 with the others
   * following, lesson3 with the arcs, carry2 with the ride).
   */
  at: {
    title: 0,
    rank1: 0.3,
    count: 1.0,
    rank2: 1.0,
    lesson: 2.7,
    lesson1: 2.7,
    follow: 3.4,
    lesson2: 3.4,
    arcs: 5.1,
    lesson3: 5.1,
    exit: 6.9,
    carry1: 6.9,
    ride: 7.5,
    carry2: 7.5,
    end: 9,
  },
  /** On the way in (of stage.approach units): the ruler slides in beside the route. */
  approach: { ruler: 1.8 },
  ruler: { fromX: -80, duration: 0.9, ease: "power2.out" },
  /** The pegs pop up on the ticks one by one while the numeral counts with them. */
  count: { duration: 1.2, pop: 0.15, popEase: "back.out(3)", dot: 0.42 },
  ground: { duration: 0.6, ease: "power2.out", fromScale: 0.9 },
  /** The leader steps out first; the others follow one after another. */
  step: { duration: 0.6, ease: "back.out(1.4)" },
  follow: { span: 1.2, duration: 0.5, ease: "power2.inOut" },
  /** One arc each way, the second a moment after the first. */
  arcs: { duration: 0.6, gap: 0.5, head: 0.2 },
  /** Back onto the route, then down it and out of the frame. */
  exit: { duration: 0.5, ease: "power2.inOut" },
  ride: { duration: 1.3, ease: "power1.in" },
} as const;

/**
 * The academy: Lucerne's waterfront, the school, where I am now, the modules. Objects
 * first, then the line, then a rest (CLAUDE.md §4). One unit is about a quarter of a
 * screen of scrolling.
 */
export const academy = {
  /** The scene's length, in quarter screens of scrolling. */
  span: 9.6,
  /**
   * The moments (stage.ts: Moment): the first line; the flowers and the school; the
   * pin; the closed book; it opens and the names are written; the route runs on.
   */
  moments: [
    { at: 0.2, to: 0.9 },
    { at: 1.8, to: 3.0 },
    { at: 3.4, to: 4.0 },
    { at: 5.0, to: 5.0 },
    { at: 6.4, to: 6.7 },
    { at: 8.0, to: 7.9 },
  ],
  /** Where the scene comes to rest, in quarter screens. */
  rests: [0.8, 2.4, 4.0, 5.6, 7.0, 8.8],
  /** On the way in (of stage.approach units): the town builds, from the top down. */
  approach: { town: 0.4, water: 0.8, tower: 1.3, bridge: 1.7 },
  /**
   * When each thing starts on the timeline, in units of a second. The school's line
   * arrives with the flowers, and the names with the opening book.
   */
  at: {
    title: 0,
    programme: 0.3,
    flowers: 1.3,
    school: 1.3,
    pin: 3.4,
    now: 3.4,
    books: 4.4,
    // One book: it drops, it opens, then the names are written in one by one.
    drop: 4.4,
    open: 5.0,
    names: 5.2,
    nameStep: 0.45,
    route: 6.7,
    end: 8,
  },
  ridge: { fromY: 40, duration: 0.6, ease: "power2.out" },
  water: { fromY: 50, duration: 0.7, ease: "power2.out" },
  tower: { fromY: 60, duration: 0.6, ease: "back.out(1.4)" },
  /** The bridge's sections arrive one after another, from the bank the route is on. */
  spans: { fromY: -30, duration: 0.4, stagger: 0.25, ease: "power2.out" },
  flowers: { duration: 0.3, stagger: 0.12, ease: "back.out(3)" },
  pin: { fromY: -90, duration: 0.55, ease: "bounce.out" },
  /** A closed book is one page wide and lies in the middle of its open width. */
  book: { fromY: -90, duration: 0.5, ease: "bounce.out", closedShift: -25 },
  open: { duration: 0.7 },
  route: { duration: 1.2 },
} as const;

/**
 * Behind the bar: the room, the house, the pour, responsibility and growth, learning
 * the new. In every moment the objects move first, then the line arrives, then it
 * rests (CLAUDE.md §4). One unit is about a quarter of a screen of scrolling.
 */
export const bar = {
  /** The scene's length, in quarter screens of scrolling. */
  span: 23.6,
  /**
   * The moments (stage.ts: Moment): the first line; the house; the pour and the
   * flood; the shaker and its measure; the ice and the second tin; **the shake, which
   * follows the scroll** for a screen; its line; the drain and the last pour; the
   * tray; the finished drinks; learning; the tools; the route runs on.
   */
  moments: [
    { at: 0.2, to: 0.8 },
    { at: 1.8, to: 2.7 },
    { at: 3.4, to: 5.5 },
    { at: 5.2, to: 9.0 },
    { at: 7.0, to: 12.7 },
    { at: 8.8, to: 16.9, follow: true },
    { at: 12.8, to: 17.7 },
    { at: 14.4, to: 22.4 },
    { at: 16.2, to: 23.1 },
    { at: 17.6, to: 24.3 },
    { at: 19.2, to: 25.2 },
    { at: 20.6, to: 27.0 },
    { at: 22.4, to: 28.2 },
  ],
  /** Where the scene comes to rest, in quarter screens (never inside the shake). */
  rests: [0.8, 2.6, 4.2, 6.0, 7.8, 13.4, 15.2, 16.8, 18.2, 19.8, 21.4, 23.0],
  /** On the way in (of stage.approach units): the room builds, from the top down. */
  approach: { room: 0.5, wall: 1.0, globes: 1.4, counter: 2.2, edge: 2.7 },
  /**
   * When each thing starts on the timeline, in units of a second. Lines that belong
   * to an animation start with it (joined2 with the glasses, responsibility with the
   * tray, growth with the garnishes, learning2 with the tools).
   */
  at: {
    title: 0,
    joined1: 0.2,
    stools: 1.2,
    glasses: 1.5,
    joined2: 1.5,
    bottle: 3.1,
    pour: 3.5,
    fill: 3.7,
    flood: 4.2,
    pourEnd: 4.5,
    // On the red, one step at a time: the shaker, the jigger and its measure, the
    // scoop and its ice, the second tin, the shake, a rest, then the line.
    shaker: 5.5,
    jigger: 6.1,
    jiggerTip: 6.6,
    measure: 7.1,
    measureEnd: 7.7,
    jiggerLeave: 8.5,
    scoop: 9.0,
    scoopTip: 9.8,
    cubes: 10.1,
    scoopLeave: 11.9,
    cap: 12.3,
    shake: 12.7,
    rest: 16.7,
    today: 17.1,
    drain: 18.1,
    // The shaker tips over the last glass and pours it.
    serve: 19.0,
    stream: 19.9,
    streamEnd: 21.0,
    leave: 21.9,
    tray: 22.4,
    responsibility: 22.4,
    ice: 23.5,
    peel: 23.8,
    growth: 23.5,
    learning1: 24.7,
    tools: 25.6,
    learning2: 25.6,
    route: 27.0,
    end: 28.4,
  },
  ceiling: { fromY: -60, duration: 0.7, ease: "power2.out" },
  wall: { fromY: 30, duration: 0.6, ease: "power2.out" },
  globes: { fromY: -220, duration: 0.6, stagger: 0.25, ease: "back.out(1.4)" },
  counter: { fromY: 40, duration: 0.6, ease: "power2.out" },
  /** The route running across as the counter's top edge. */
  edge: { duration: 0.7 },
  stools: { fromY: 60, duration: 0.5, stagger: 0.2, ease: "power2.out" },
  glasses: { fromX: 90, duration: 0.5, stagger: 0.3, ease: "back.out(1.6)" },
  bottle: { fromY: -50, duration: 0.4, ease: "power2.out" },
  /** Every stream grows from the lip, and later runs out, over this long. */
  stream: { duration: 0.3, pause: 0.4 },
  fill: { duration: 0.6, ease: "power1.inOut" },
  /** Red rises to cover the frame, and later drains away at the same pace. */
  flood: { duration: 0.9, ease: "power2.inOut", reachesHeader: 0.9 },
  /** The shaker drops onto the red and stands. */
  shaker: { fromY: -80, duration: 0.5, ease: "back.out(1.4)" },
  /** The jigger comes in upright above the tin (hover), then turns over its rim. */
  jigger: {
    fromX: -70,
    fromY: -150,
    hover: -90,
    duration: 0.45,
    tip: 125,
    ease: "power2.out",
  },
  /** The scoop comes in from the side with its cubes, and tips over the rim. */
  scoop: { fromX: -120, duration: 0.5, ease: "power2.out" },
  /** The cubes tumble in one after another. */
  cube: { duration: 0.5, stagger: 0.32, turn: 120 },
  cap: { fromY: -90, duration: 0.4, ease: "back.out(1.2)" },
  /** The scrolling shakes it: leaning over, then swings along its length. */
  shake: { lean: 28, travel: 22, swings: 16, duration: 3.5, settle: 0.2 },
  /** Over the last glass: smaller, tipped so the drink leaves from the rim's corner. */
  serve: {
    scale: 0.45,
    duration: 0.8,
    tip: 118,
    fill: 0.7,
    leave: 0.5,
    ease: "power2.inOut",
  },
  tray: { fromX: -90, duration: 0.6, ease: "back.out(1.4)" },
  garnish: { fromY: -40, duration: 0.4, ease: "back.out(2.5)" },
  /** The tools land in their niches one after another. */
  tools: { fromY: -30, duration: 0.45, stagger: 0.45, ease: "back.out(2)" },
  route: { duration: 1.2 },
} as const;

/**
 * Check-out: the guestbook. Desktop only, and short: the form must be reached quickly.
 * Objects first, then the line, then a rest (CLAUDE.md §4). One unit is about a
 * quarter of a screen of scrolling.
 */
export const checkOut = {
  /** The scene's length, in quarter screens of scrolling. */
  span: 7.2,
  /**
   * The moments (stage.ts: Moment): the book opens on the invitation; the pen rules
   * the page; the links hang; the route signs off.
   */
  moments: [
    { at: 0.2, to: 1.2 },
    { at: 1.6, to: 4.2 },
    { at: 3.6, to: 5.3 },
    { at: 5.2, to: 7.2 },
  ],
  /** Where the scene comes to rest, in quarter screens. */
  rests: [0.8, 2.4, 4.2, 6.2],
  /** On the way in (of stage.approach units): the closed book, then the pen beside it. */
  approach: { book: 0.8, pen: 2.0 },
  /**
   * When each thing starts on the timeline, in units of a second. The invitation
   * arrives as the left page unfolds, and the links' line with the tags.
   */
  at: {
    open: 0.2,
    title: 0.55,
    line: 0.6,
    rules: 1.5,
    tags: 4.4,
    more: 4.4,
    seal: 5.3,
    flourish: 5.5,
    stop: 6.9,
    end: 7.4,
  },
  /** The closed book is dropped onto the page: one page wide, lying in the middle. */
  book: { fromY: -90, duration: 0.5, ease: "bounce.out", closedShift: -25 },
  pen: { fromY: 30, duration: 0.5, ease: "power2.out", move: 0.25 },
  open: { duration: 0.7 },
  /** One writing line, and the pause before the next. */
  rule: { duration: 0.34, stagger: 0.4, settle: 0.2 },
  /** The link tags drop onto their rail and swing to rest, like the language tags. */
  tags: {
    fromY: -30,
    fromRotation: 10,
    duration: 0.45,
    ease: "back.out(2.2)",
    stagger: 0.25,
  },
  seal: { fromY: -40, duration: 0.5, ease: "bounce.out" },
  flourish: { duration: 1.4 },
  stop: { duration: 0.25 },
} as const;

/**
 * Concierge of the future: the bell, the circuit, the key, the desk, the website.
 * Objects first, then the line, then a rest (CLAUDE.md §4). One unit is about a
 * quarter of a screen of scrolling.
 */
export const concierge = {
  /** The scene's length, in quarter screens of scrolling. */
  span: 15.6,
  /**
   * The moments (stage.ts: Moment): the question; looking inside (the dark, the
   * circuit); the key and the traces around it; behind the desk; margins; the first
   * project; more will follow; the route runs on.
   */
  moments: [
    { at: 0.2, to: 1.1 },
    { at: 1.8, to: 5.4 },
    { at: 4.2, to: 8.1 },
    { at: 6.6, to: 11.4 },
    { at: 9.0, to: 12.3 },
    { at: 10.6, to: 13.3 },
    { at: 12.2, to: 14.2 },
    { at: 13.8, to: 15.4 },
  ],
  /** Where the scene comes to rest, in quarter screens. */
  rests: [0.8, 3.0, 5.4, 7.8, 9.8, 11.4, 13.0, 14.8],
  /** On the way in (of stage.approach units): the desk, then the bell on it. */
  approach: { desk: 0.6, bell: 1.8 },
  /**
   * When each thing starts on the timeline, in units of a second. Lines that belong
   * to an animation start with it: "how it really works" with the circuit, the
   * people line with the traces going around the key, the background line with the
   * desk's wiring, "More will follow" with the empty frames.
   */
  at: {
    ring: 0,
    title: 0.3,
    ask: 0.5,
    lift: 1.5,
    door: 1.7,
    trunk: 2.3,
    circuit: 2.8,
    how: 2.8,
    key: 5.8,
    around: 6.3,
    people: 6.3,
    close: 8.5,
    office: 9.5,
    wiring: 9.9,
    behind1: 9.9,
    behind2: 11.8,
    project: 12.7,
    first: 12.7,
    frames: 13.3,
    more: 13.3,
    route: 14.2,
    end: 15.6,
  },
  desk: { fromY: 50, duration: 0.8, ease: "power2.out" },
  /** The bell lands on the desk and bounces to rest. */
  bell: { fromY: -80, duration: 0.55, ease: "bounce.out" },
  /** A ring: the dome dips under the route's touch and springs back. */
  ring: { dip: 5, down: 0.12, up: 0.35, ease: "back.out(3)", fade: 0.5 },
  /** The dome lifts off its base before the dark opens out of the bell. */
  lift: { y: -22, duration: 0.5, ease: "power2.out" },
  /** The dark scene opens from the bell and closes back into it. */
  door: { duration: 0.9, ease: "power2.inOut", reachesHeader: 0.85 },
  trunk: { duration: 0.8 },
  /** One trace of the circuit, the pause before the next, and its node lighting up. */
  trace: { duration: 0.7, stagger: 0.4, node: 0.2 },
  key: { fromY: -40, duration: 0.6, ease: "power2.out" },
  /** The things behind the desk appear one after another. */
  /** Then the traces reach them, quicker than in the dark: three short runs. */
  office: { fromY: 16, duration: 0.4, ease: "power2.out", stagger: 0.2 },
  wiring: { duration: 0.8, stagger: 0.3 },
  browser: { fromY: 24, duration: 0.5, ease: "power2.out", stagger: 0.3 },
  route: { duration: 1.2 },
} as const;

/**
 * Next destination: the flight to Hong Kong. Objects first, then the line, then a rest
 * (CLAUDE.md §4); during the flight the map keeps drifting under a line that rests.
 * One unit is about a quarter of a screen of scrolling.
 */
export const flight = {
  /** The scene's length, in quarter screens of scrolling. */
  span: 20.4,
  /**
   * The moments (stage.ts: Moment): departure; **the flight, which follows the
   * scroll** for three screens (take-off, dusk, the night line, dawn, the harbour and
   * the skyline rising); a rest on landing; the pin; the rooms and what he wants to
   * learn; the second line of it; the route runs on.
   */
  moments: [
    { at: 0.2, to: 0.9 },
    { at: 1.8, to: 14.3, follow: true },
    { at: 13.4, to: 14.9 },
    { at: 14.4, to: 16.3 },
    { at: 16.0, to: 17.9 },
    { at: 17.6, to: 18.8 },
    { at: 19.0, to: 20.0 },
  ],
  /** Where the scene comes to rest, in quarter screens (never inside the flight). */
  rests: [0.8, 13.9, 15.0, 16.6, 18.2, 19.8],
  /** On the way in (of stage.approach units): the map, the pin, the waiting plane. */
  approach: { map: 0.6, pin: 1.6, plane: 2.3 },
  /**
   * When each thing starts on the timeline, in units of a second (the flight's
   * stretch follows the scroll instead). "No better place" arrives on landing, when
   * the skyline stands, and the first learning line with the rooms lighting up.
   */
  at: {
    title: 0,
    next: 0.3,
    takeOff: 1.3,
    dusk: 5.1,
    benchmark: 6.3,
    dawn: 10.9,
    harbour: 11.3,
    towers: 11.7,
    landed: 14.3,
    noBetter: 14.3,
    pin: 15.1,
    windows: 16.7,
    learn1: 16.7,
    learn2: 18.3,
    route: 18.8,
    end: 20.2,
  },
  map: { fromY: 40, duration: 0.7, ease: "power2.out" },
  /** A pin drops and bounces to rest (the Lucerne one on the way in, then Hong Kong's). */
  pin: { fromY: -90, duration: 0.55, ease: "bounce.out" },
  /** The sky closes in to night, and opens again, over this long. */
  /** In the dark the grid, the land and the clouds are dimmed to these opacities. */
  night: {
    duration: 0.9,
    reachesHeader: 0.6,
    grid: 0.18,
    land: 0.4,
    clouds: 0.5,
  },
  /** The whole flight is one even movement: slow off the pin, slow onto the quay. */
  /** Over the last share of the way (levelOut) the plane turns level for landing. */
  /** It waits a little way off the pin (start), where it can be seen. */
  flight: { ease: "sine.inOut", levelOut: 0.05, start: 0.012 },
  harbour: { fromY: 60, duration: 0.8, ease: "power2.out" },
  /** The towers rise one after another, like the houses of St. Gallen in the hero. */
  towers: { duration: 0.6, stagger: 0.07, ease: "power2.out" },
  /** Windows light up one by one. */
  windows: { duration: 0.2, stagger: 0.025 },
  route: { duration: 1.2 },
  /** The phone's rail fades out at take-off and comes back when the route runs on. */
  rail: { duration: 0.4 },
} as const;

/**
 * Check-in: key, door, map, languages. Positions are units on the scene's timeline;
 * one unit is about a quarter of a screen of scrolling. Objects first, then the line,
 * then a rest (CLAUDE.md §4).
 */
export const checkIn = {
  /** Screens of scrolling the scene is held for. */
  screens: { desktop: 4, phone: 3.7 },
  /** How promptly a moment starts once the reader has scrolled to it. */
  scrub: 0.3,
  /**
   * Where each moment starts, in units of a quarter screen. Nothing follows the
   * scroll: a moment's animation and text start here and play on their own
   * (stage.ts: cues).
   */
  at: {
    title: 0,
    began1: 0.2,
    plane: 2.2,
    door: 4.4,
    promise: 6.8,
    close: 8.6,
    route: 9.8,
    leg2: 11.6,
    tags: 13.4,
    end: 16,
  },
  /** The moments the scene comes to rest on. */
  rests: [1.0, 3.2, 5.6, 7.6, 10.6, 12.4, 14.6],
  /** The key turns a quarter, like a key in a lock, with a little overshoot. */
  turn: { rotation: 90, duration: 0.7, ease: "back.out(1.6)" },
  /** The dark scene opens from the keyhole and closes back into it (seconds). */
  door: { duration: 0.9, ease: "power2.inOut", reachesHeader: 0.6 },
  /** The hospitality lines: the first starts this long after the door, then one per step. */
  lines: { first: 0.3, step: 0.32 },
  /** The plane's crossing, and with it the line about Toronto (seconds). */
  plane: { seconds: 1.5, ease: "power1.inOut" },
  map: { duration: 0.9, ease: "power2.out", fromRotation: -8, fromScale: 0.86 },
  /** The route crossing the map, and with it "St. Gallen is home" (seconds). */
  route: { seconds: 1.8, ease: "power1.inOut" },
  marker: { duration: 0.35, ease: "back.out(3)" },
  /** The pin drops onto Lucerne and bounces to rest. */
  pin: { fromY: -90, duration: 0.6, ease: "bounce.out" },
  /** Tags drop onto the rail one after another and swing to rest. */
  tags: {
    duration: 0.7,
    stagger: 0.14,
    ease: "back.out(2.2)",
    fromY: -70,
    fromRotation: 14,
  },
} as const;
