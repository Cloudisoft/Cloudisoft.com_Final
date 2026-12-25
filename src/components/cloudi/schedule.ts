/* Cloudi's day. The visitor's local time picks the room and what Cloudi is
   doing there; weekends run on a lazier schedule. */

export type Room = "bedroom" | "office" | "coffee" | "fitness" | "dining" | "garden" | "living";

export type Activity =
  | "sleep" // asleep under the blanket
  | "stretch" // waking up, morning stretch
  | "coffee" // sipping coffee or water by the window
  | "workout" // light workout with dumbbells
  | "ready" // getting ready: headphones on, checking the watch
  | "type" // deep work at the desk
  | "call" // client call with a headset mic
  | "lunch" // eating while scrolling the phone
  | "sketch" // sketching ideas on a tablet
  | "music" // coffee break, nodding along to music
  | "bench" // chilling on the garden bench
  | "game" // gaming with a controller
  | "dinner" // dinner in front of the TV
  | "read" // reading under the lamp
  | "brunch" // slow brunch with the newspaper
  | "guitar" // jamming on a little guitar
  | "nap" // power nap on the sofa
  | "movie" // binge-watching on the TV
  | "lofi"; // late-night lo-fi and a book

export type Slot = { from: number; room: Room; activity: Activity; label: string };

// `from` is minutes after midnight in the visitor's local time; a slot lasts
// until the next one. Edit these tables to change Cloudi's routine.
const h = (hh: number, mm = 0) => hh * 60 + mm;

const WEEKDAY: Slot[] = [
  { from: h(0), room: "bedroom", activity: "read", label: "reading under the bedside lamp" },
  { from: h(0, 30), room: "bedroom", activity: "sleep", label: "sleeping peacefully" },
  { from: h(6, 30), room: "bedroom", activity: "stretch", label: "waking up with a big stretch" },
  { from: h(7), room: "bedroom", activity: "coffee", label: "sipping coffee by the window" },
  { from: h(7, 30), room: "fitness", activity: "workout", label: "doing a morning workout" },
  { from: h(8, 30), room: "bedroom", activity: "ready", label: "getting ready for the office" },
  { from: h(9, 30), room: "office", activity: "type", label: "in deep work mode" },
  { from: h(12), room: "office", activity: "call", label: "on a client call" },
  { from: h(13), room: "dining", activity: "lunch", label: "having lunch and scrolling reels" },
  { from: h(14), room: "office", activity: "sketch", label: "sketching ideas on the tablet" },
  { from: h(15, 15), room: "office", activity: "call", label: "taking afternoon calls" },
  { from: h(16, 30), room: "coffee", activity: "music", label: "on a chai break with music" },
  { from: h(17, 30), room: "garden", activity: "bench", label: "chilling on the garden bench" },
  { from: h(20), room: "living", activity: "game", label: "gaming on the sofa" },
  { from: h(21, 30), room: "living", activity: "dinner", label: "having dinner with a series" },
  { from: h(23), room: "bedroom", activity: "read", label: "reading under the bedside lamp" },
];

const WEEKEND: Slot[] = [
  { from: h(0), room: "bedroom", activity: "lofi", label: "listening to lo-fi with a book" },
  { from: h(0, 30), room: "bedroom", activity: "sleep", label: "in a deep sleep" },
  { from: h(8), room: "bedroom", activity: "sleep", label: "sleeping in" },
  { from: h(9), room: "bedroom", activity: "stretch", label: "waking up with a cosy stretch" },
  { from: h(9, 30), room: "coffee", activity: "brunch", label: "on a slow weekend brunch" },
  { from: h(11), room: "living", activity: "game", label: "on a weekend gaming session" },
  { from: h(12, 15), room: "living", activity: "guitar", label: "jamming on the guitar" },
  { from: h(13, 30), room: "dining", activity: "lunch", label: "having lunch and watching videos" },
  { from: h(14, 30), room: "living", activity: "nap", label: "taking a power nap" },
  { from: h(15, 30), room: "living", activity: "movie", label: "binge-watching movies" },
  { from: h(17), room: "garden", activity: "bench", label: "hanging out in the garden" },
  { from: h(20, 30), room: "living", activity: "dinner", label: "on movie night with dinner" },
  { from: h(23), room: "bedroom", activity: "lofi", label: "listening to lo-fi with a book" },
];

export function isWeekend(d: Date) {
  const day = d.getDay();
  return day === 0 || day === 6;
}

export function slotAt(d: Date): Slot {
  const list = isWeekend(d) ? WEEKEND : WEEKDAY;
  const m = d.getHours() * 60 + d.getMinutes();
  let cur = list[0];
  for (const s of list) if (s.from <= m) cur = s;
  return cur;
}

export type DayPart = "morning" | "afternoon" | "evening" | "night";
export function dayPart(d: Date): DayPart {
  const hr = d.getHours();
  if (hr >= 5 && hr < 12) return "morning";
  if (hr >= 12 && hr < 17) return "afternoon";
  if (hr >= 17 && hr < 21) return "evening";
  return "night";
}

/** Daylight for the room windows: 0 = night, 1 = full day. */
export function daylight(d: Date) {
  const t = d.getHours() + d.getMinutes() / 60;
  if (t < 5.5 || t > 20.5) return 0;
  if (t < 7.5) return (t - 5.5) / 2;
  if (t > 18.5) return (20.5 - t) / 2;
  return 1;
}

export const ROOM_NAMES: Record<Room, string> = {
  bedroom: "Bedroom",
  office: "Office desk",
  coffee: "Coffee corner",
  fitness: "Fitness corner",
  dining: "Dining lounge",
  garden: "Garden",
  living: "Living room",
};

/** `?cloudiAt=2026-12-26T18:45` lets QA preview any time of day. */
export function nowForCloudi(): Date {
  if (typeof window !== "undefined") {
    const q = new URLSearchParams(window.location.search).get("cloudiAt");
    if (q) {
      const d = new Date(q);
      if (!Number.isNaN(d.getTime())) {
        const offset = Date.now() - (window as unknown as { __cloudiT0?: number }).__cloudiT0!;
        return new Date(d.getTime() + (Number.isFinite(offset) ? offset : 0));
      }
    }
  }
  return new Date();
}
if (typeof window !== "undefined") (window as unknown as { __cloudiT0?: number }).__cloudiT0 = Date.now();
