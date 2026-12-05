import { SPECIAL_OPEN_SUNDAYS } from "./config";
import type { SpecialDate } from "./types";

export type BogotaNow = {
  date: string;
  minutes: number;
};

export function toISODate(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function parseISODate(iso: string) {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(year, month - 1, day);
}

export function addDaysISO(iso: string, days: number) {
  const date = parseISODate(iso);
  return toISODate(
    new Date(date.getFullYear(), date.getMonth(), date.getDate() + days),
  );
}

export function weekday(iso: string) {
  return parseISODate(iso).getDay();
}

export function bogotaNow(from = new Date()): BogotaNow {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Bogota",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(from);

  const read = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? "";

  let hour = Number(read("hour"));
  if (hour === 24) hour = 0;

  return {
    date: `${read("year")}-${read("month")}-${read("day")}`,
    minutes: hour * 60 + Number(read("minute")),
  };
}

export function addMinutes(base: BogotaNow, minutes: number): BogotaNow {
  const [year, month, day] = base.date.split("-").map(Number);
  const total = base.minutes + minutes;
  const dayDelta = Math.floor(total / 1440);
  const nextMinutes = total - dayDelta * 1440;
  return {
    date: toISODate(new Date(year, month - 1, day + dayDelta)),
    minutes: nextMinutes,
  };
}

export function compareDateTime(
  date: string,
  minutes: number,
  otherDate: string,
  otherMinutes: number,
) {
  if (date === otherDate) return minutes - otherMinutes;
  return date < otherDate ? -1 : 1;
}

export function formatLongDate(iso: string) {
  const label = new Intl.DateTimeFormat("es-CO", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(parseISODate(iso));
  return label.charAt(0).toUpperCase() + label.slice(1);
}

export function formatShortDate(iso: string) {
  return new Intl.DateTimeFormat("es-CO", {
    day: "numeric",
    month: "short",
  }).format(parseISODate(iso));
}

export function formatMonth(year: number, monthIndex: number) {
  const label = new Intl.DateTimeFormat("es-CO", {
    month: "long",
    year: "numeric",
  }).format(new Date(year, monthIndex, 1));
  return label.charAt(0).toUpperCase() + label.slice(1);
}

export function monthGrid(year: number, monthIndex: number) {
  const first = new Date(year, monthIndex, 1);
  const pad = (first.getDay() + 6) % 7;
  const start = new Date(year, monthIndex, 1 - pad);
  return Array.from({ length: 42 }, (_, index) => {
    const date = new Date(
      start.getFullYear(),
      start.getMonth(),
      start.getDate() + index,
    );
    return {
      iso: toISODate(date),
      inMonth: date.getMonth() === monthIndex,
    };
  });
}

function shiftDate(date: Date, days: number) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

function toMonday(date: Date) {
  const copy = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const day = copy.getDay();
  if (day === 1) return copy;
  const add = day === 0 ? 1 : 8 - day;
  copy.setDate(copy.getDate() + add);
  return copy;
}

function easterSunday(year: number) {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(year, month - 1, day);
}

const holidayCache = new Map<number, Map<string, string>>();

export function holidaysFor(year: number) {
  const cached = holidayCache.get(year);
  if (cached) return cached;

  const map = new Map<string, string>();
  const fixed = (month: number, day: number, name: string) => {
    map.set(toISODate(new Date(year, month - 1, day)), name);
  };
  const monday = (month: number, day: number, name: string) => {
    map.set(toISODate(toMonday(new Date(year, month - 1, day))), name);
  };

  fixed(1, 1, "Año Nuevo");
  monday(1, 6, "Día de los Reyes Magos");
  monday(3, 19, "Día de San José");

  const easter = easterSunday(year);
  map.set(toISODate(shiftDate(easter, -3)), "Jueves Santo");
  map.set(toISODate(shiftDate(easter, -2)), "Viernes Santo");
  fixed(5, 1, "Día del Trabajo");
  map.set(toISODate(toMonday(shiftDate(easter, 39))), "Ascensión del Señor");
  map.set(toISODate(toMonday(shiftDate(easter, 60))), "Corpus Christi");
  map.set(toISODate(toMonday(shiftDate(easter, 68))), "Sagrado Corazón");
  monday(6, 29, "San Pedro y San Pablo");
  fixed(7, 20, "Independencia de Colombia");
  fixed(8, 7, "Batalla de Boyacá");
  monday(8, 15, "Asunción de la Virgen");
  monday(10, 12, "Día de la Raza");
  monday(11, 1, "Todos los Santos");
  monday(11, 11, "Independencia de Cartagena");
  fixed(12, 8, "Inmaculada Concepción");
  fixed(12, 25, "Navidad");

  holidayCache.set(year, map);
  return map;
}

export function holidayName(iso: string) {
  return holidaysFor(Number(iso.slice(0, 4))).get(iso) ?? null;
}

export function closureReason(iso: string, specials: SpecialDate[]) {
  const special = specials.find((item) => item.date === iso);
  if (special && !special.isOpen) {
    return special.note.trim() || "Cerrado por el salón";
  }
  if (special?.isOpen) return null;
  if (SPECIAL_OPEN_SUNDAYS.includes(iso)) return null;
  const holiday = holidayName(iso);
  if (holiday) return holiday;
  if (weekday(iso) === 0) return "Domingo";
  return null;
}

export function isSalonOpen(iso: string, specials: SpecialDate[]) {
  return closureReason(iso, specials) === null;
}

export function dayNote(iso: string, specials: SpecialDate[]) {
  const reason = closureReason(iso, specials);
  if (reason) return reason;
  if (SPECIAL_OPEN_SUNDAYS.includes(iso)) return "Domingo especial";
  const opened = specials.find((item) => item.date === iso && item.isOpen);
  if (opened) return opened.note.trim() || "Apertura especial";
  return null;
}

export function nextOpenDate(
  fromIso: string,
  specials: SpecialDate[],
  includeFrom: boolean,
) {
  let cursor = includeFrom ? fromIso : addDaysISO(fromIso, 1);
  for (let index = 0; index < 70; index += 1) {
    if (isSalonOpen(cursor, specials)) return cursor;
    cursor = addDaysISO(cursor, 1);
  }
  return null;
}
