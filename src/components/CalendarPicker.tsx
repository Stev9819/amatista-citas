"use client";

import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { SPECIAL_OPEN_SUNDAYS } from "@/lib/config";
import {
  dayNote,
  formatMonth,
  isSalonOpen,
  monthGrid,
  parseISODate,
} from "@/lib/calendar";
import type { SpecialDate } from "@/lib/types";

const WEEKDAYS = ["L", "M", "M", "J", "V", "S", "D"];

export function CalendarPicker({
  value,
  onChange,
  specialDates,
  minDate,
  maxDate,
  today,
}: {
  value: string | null;
  onChange: (iso: string) => void;
  specialDates: SpecialDate[];
  minDate: string;
  maxDate: string;
  today: string;
}) {
  const initial = parseISODate(value ?? minDate);
  const [cursor, setCursor] = useState({
    year: initial.getFullYear(),
    month: initial.getMonth(),
  });

  const cells = useMemo(
    () => monthGrid(cursor.year, cursor.month),
    [cursor.year, cursor.month],
  );
  const monthKey = `${cursor.year}-${String(cursor.month + 1).padStart(2, "0")}`;
  const canPrev = monthKey > minDate.slice(0, 7);
  const canNext = monthKey < maxDate.slice(0, 7);

  function shift(delta: number) {
    const next = new Date(cursor.year, cursor.month + delta, 1);
    setCursor({ year: next.getFullYear(), month: next.getMonth() });
  }

  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <button
          type="button"
          className="grid size-10 place-items-center rounded-full border border-line bg-paper disabled:opacity-30"
          onClick={() => shift(-1)}
          disabled={!canPrev}
          aria-label="Mes anterior"
        >
          <ChevronLeft size={18} />
        </button>
        <p className="text-lg">{formatMonth(cursor.year, cursor.month)}</p>
        <button
          type="button"
          className="grid size-10 place-items-center rounded-full border border-line bg-paper disabled:opacity-30"
          onClick={() => shift(1)}
          disabled={!canNext}
          aria-label="Mes siguiente"
        >
          <ChevronRight size={18} />
        </button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-xs font-semibold tracking-wide text-ink/45">
        {WEEKDAYS.map((day, index) => (
          <span key={`${day}-${index}`} className="py-1">
            {day}
          </span>
        ))}
      </div>
      <div className="mt-1 grid grid-cols-7 gap-1">
        {cells.map((cell) => {
          if (!cell.inMonth) {
            return <span key={cell.iso} />;
          }
          const closed = !isSalonOpen(cell.iso, specialDates);
          const outOfRange = cell.iso < minDate || cell.iso > maxDate;
          const disabled = closed || outOfRange;
          const selected = value === cell.iso;
          const note = dayNote(cell.iso, specialDates);
          const special =
            SPECIAL_OPEN_SUNDAYS.includes(cell.iso) && !closed;
          return (
            <button
              key={cell.iso}
              type="button"
              disabled={disabled}
              title={note ?? undefined}
              onClick={() => onChange(cell.iso)}
              className={`relative flex h-11 items-center justify-center rounded-2xl text-sm transition ${
                selected
                  ? "bg-plum font-semibold text-cream"
                  : disabled
                    ? "text-ink/25"
                    : cell.iso === today
                      ? "bg-lilac font-semibold text-plum"
                      : "bg-paper hover:bg-lilac"
              }`}
            >
              {Number(cell.iso.slice(8))}
              {special ? (
                <span className="absolute bottom-1.5 size-1 rounded-full bg-gold" />
              ) : null}
            </button>
          );
        })}
      </div>
      <p className="mt-3 text-xs leading-5 text-ink/55">
        Domingos y festivos de Colombia quedan bloqueados. El punto dorado marca
        los domingos 13, 20 y 27 de diciembre de 2026.
      </p>
    </div>
  );
}
