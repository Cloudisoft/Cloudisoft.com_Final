/* Cloudi's day. The visitor's local time picks the room and what Cloudi is
   doing there; weekends run on a lazier schedule. */

export type Room = "bedroom" | "office" | "coffee" | "fitness" | "dining" | "garden" | "living";

export type Activity =
  | "sleep" // curled up in bed
  | "stretch" // just woke up
  | "coffee" // sipping a mug
  | "type" // working at the desk
  | "call" // on a headset call at the desk
  | "eat" // lunch / dinner
  | "lift" // dumbbells
  | "yoga" // floaty stretches on the mat
  | "water" // watering the flowers
  | "relax" // swinging in the garden
  | "tv" // watching TV on the sofa
  | "read"; // reading a book

export type Slot = { from: number; room: Room; activity: Activity; label: string };

// `from` is minutes after midnight; a slot lasts until the next one.
const h = (hh: number, mm = 0) => hh * 60 + mm;

const WEEKDAY: Slot[] = [
  { from: h(0), room: "bedroom", activity: "sleep", label: "sleeping" },
  { from: h(6, 30), room: "bedroom", activity: "stretch", label: "waking up" },
  { from: h(7, 30), room: "coffee", activity: "coffee", label: "having morning coffee" },
  { from: h(9), room: "office", activity: "type", label: "working at the desk" },
  { from: h(11), room: "office", activity: "call", label: "on a client call" },
  { from: h(12, 30), room: "dining", activity: "eat", label: "having lunch" },
  { from: h(13, 30), room: "office", activity: "type", label: "building something cool" },
  { from: h(16), room: "coffee", activity: "coffee", label: "on a tea break" },
  { from: h(16, 30), room: "office", activity: "call", label: "on a client call" },
  { from: h(17, 30), room: "fitness", activity: "lift", label: "working out" },
  { from: h(18, 30), room: "garden", activity: "water", label: "watering the garden" },
  { from: h(19, 30), room: "dining", activity: "eat", label: "having dinner" },
  { from: h(20, 30), room: "living", activity: "tv", label: "watching TV" },
  { from: h(22), room: "bedroom", activity: "read", label: "reading before bed" },
  { from: h(23), room: "bedroom", activity: "sleep", label: "sleeping" },
];

const WEEKEND: Slot[] = [
  { from: h(0), room: "bedroom", activity: "sleep", label: "sleeping in" },
  { from: h(8, 30), room: "bedroom", activity: "stretch", label: "waking up slowly" },
  { from: h(9, 15), room: "coffee", activity: "coffee", label: "on a lazy coffee" },
  { from: h(10, 30), room: "garden", activity: "water", label: "gardening" },
  { from: h(12), room: "dining", activity: "eat", label: "having brunch" },
  { from: h(13, 30), room: "living", activity: "read", label: "reading on the sofa" },
  { from: h(15), room: "fitness", activity: "yoga", label: "doing yoga" },
  { from: h(16, 30), room: "garden", activity: "relax", label: "relaxing in the garden" },
  { from: h(18, 30), room: "dining", activity: "eat", label: "having dinner" },
  { from: h(19, 30), room: "living", activity: "tv", label: "on a movie night" },
  { from: h(23, 30), room: "bedroom", activity: "sleep", label: "sleeping" },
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
