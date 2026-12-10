import {
  BUFFER_MINUTES,
  CANCEL_NOTICE_MINUTES,
  LUNCH_END,
  LUNCH_START,
  SUSAN_END,
  SUSAN_START,
  VANESA_END,
  VANESA_START,
} from "./config";
import {
  addMinutes,
  type BogotaNow,
  compareDateTime,
} from "./calendar";
import type {
  Appointment,
  Service,
  SpecialistChoice,
  SpecialistId,
} from "./types";

export type Slot = {
  time: string;
  specialist: SpecialistId;
};

const SLOT_STEP_MINUTES = 5;

export function timeToMinutes(hhmm: string) {
  const [hour, minute] = hhmm.split(":").map(Number);
  return hour * 60 + minute;
}

export function minutesToTime(total: number) {
  const hour = Math.floor(total / 60);
  const minute = total % 60;
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

export function gridStep(_durationMinutes: number) {
  return SLOT_STEP_MINUTES;
}

export function windowsFor(specialist: SpecialistId): Array<[number, number]> {
  if (specialist === "vanesa") return [[VANESA_START, VANESA_END]];
  return [
    [SUSAN_START, LUNCH_START],
    [LUNCH_END, SUSAN_END],
  ];
}

function rangesOverlap(
  start: number,
  end: number,
  otherStart: number,
  otherEnd: number,
) {
  return start < otherEnd && otherStart < end;
}

function busyRanges(
  appointments: Appointment[],
  specialist: SpecialistId,
  date: string,
  ignoreId?: string,
) {
  return appointments
    .filter(
      (appointment) =>
        appointment.id !== ignoreId &&
        appointment.date === date &&
        appointment.specialist === specialist &&
        appointment.status !== "cancelada",
    )
    .map((appointment) => ({
      start: timeToMinutes(appointment.startTime),
      end: timeToMinutes(appointment.endTime) + BUFFER_MINUTES,
    }));
}

export function availableSlots(input: {
  date: string;
  service: Service;
  choice: SpecialistChoice;
  appointments: Appointment[];
  now: BogotaNow;
  ignoreId?: string;
}) {
  const { date, service, choice, appointments, now, ignoreId } = input;
  const step = gridStep(service.durationMinutes);
  const earliest = addMinutes(now, service.advanceHours * 60);
  const people: SpecialistId[] =
    service.category === "Uñas"
      ? choice === "cualquiera"
        ? ["susan", "vanesa"]
        : [choice]
      : ["susan"];

  const byTime = new Map<string, SpecialistId[]>();

  for (const person of people) {
    const busy = busyRanges(appointments, person, date, ignoreId);
    for (const [windowStart, windowEnd] of windowsFor(person)) {
      for (
        let start = windowStart;
        start + service.durationMinutes + BUFFER_MINUTES <= windowEnd;
        start += step
      ) {
        const blockEnd = start + service.durationMinutes + BUFFER_MINUTES;
        const conflict = busy.some((range) =>
          rangesOverlap(start, blockEnd, range.start, range.end),
        );
        if (conflict) continue;
        if (compareDateTime(date, start, earliest.date, earliest.minutes) < 0) {
          continue;
        }
        const key = minutesToTime(start);
        const current = byTime.get(key) ?? [];
        current.push(person);
        byTime.set(key, current);
      }
    }
  }

  return [...byTime.entries()]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([time, peopleAtTime]) => {
      const specialist =
        choice === "cualquiera"
          ? peopleAtTime.includes("vanesa")
            ? "vanesa"
            : "susan"
          : peopleAtTime[0];
      return { time, specialist };
    });
}

export function canCancel(appointment: Appointment, now: BogotaNow) {
  if (appointment.status !== "confirmada") return false;
  const limit = addMinutes(now, CANCEL_NOTICE_MINUTES);
  return (
    compareDateTime(
      appointment.date,
      timeToMinutes(appointment.startTime),
      limit.date,
      limit.minutes,
    ) >= 0
  );
}

export function isUpcoming(appointment: Appointment, now: BogotaNow) {
  if (appointment.status !== "confirmada") return false;
  const end = timeToMinutes(appointment.endTime);
  if (appointment.date > now.date) return true;
  if (appointment.date < now.date) return false;
  return end > now.minutes;
}