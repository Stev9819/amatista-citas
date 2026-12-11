"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  Clock3,
  Eye,
  MessageCircle,
  Paintbrush,
  Scissors,
  Sparkles,
} from "lucide-react";
import { CalendarPicker } from "@/components/CalendarPicker";
import { PrimaryButton, SecondaryButton, TextInput } from "@/components/ui";
import { CATEGORY_COPY } from "@/lib/catalog";
import { addDaysISO, bogotaNow, formatLongDate, type BogotaNow } from "@/lib/calendar";
import { MAX_ADVANCE_DAYS, SPECIALISTS, specialistName } from "@/lib/config";
import {
  formatCOP,
  formatDuration,
  formatPhone,
  formatTime,
  normalizePhone,
  receiptCode,
  validateName,
  validatePhone,
} from "@/lib/format";
import { availableSlots, type Slot } from "@/lib/schedule";
import { bookAppointment, getAppointments, getServices, getSpecialDates } from "@/lib/store";
import {
  CATEGORIES,
  type Appointment,
  type Category,
  type Service,
  type SpecialistChoice,
  type SpecialDate,
} from "@/lib/types";
import { receiptMessage, salonWhatsappLink } from "@/lib/whatsapp";

const STEPS = ["Servicio", "Especialista", "Horario", "Datos"] as const;

const ICONS: Record<Category, typeof Scissors> = {
  Cabello: Scissors,
  Uñas: Paintbrush,
  "Cejas y Pestañas": Eye,
  Tratamientos: Sparkles,
};

const TINTE_VARIANTS: Record<string, string> = {
  "Tinte de cabello corto": "Tinte de cabello corto con tratamiento",
  "Tinte de cabello largo": "Tinte de cabello largo con tratamiento",
};

export function BookingFlow() {
  const cardRef = useRef<HTMLDivElement>(null);
  const firstRender = useRef(true);
  const [ready, setReady] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [services, setServices] = useState<Service[]>([]);
  const [specials, setSpecials] = useState<SpecialDate[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [now, setNow] = useState<BogotaNow | null>(null);
  const [step, setStep] = useState(1);
  const [service, setService] = useState<Service | null>(null);
  const [withTreatment, setWithTreatment] = useState<Record<string, boolean>>({});
  const [choice, setChoice] = useState<SpecialistChoice | null>(null);
  const [date, setDate] = useState<string | null>(null);
  const [slot, setSlot] = useState<Slot | null>(null);
  const [name, setName] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [receipt, setReceipt] = useState<Appointment | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([getServices(), getSpecialDates(), getAppointments()])
      .then(([nextServices, nextSpecials, nextAppointments]) => {
        if (!active) return;
        setServices(nextServices);
        setSpecials(nextSpecials);
        setAppointments(nextAppointments);
        setNow(bogotaNow());
      })
      .catch((error: unknown) => {
        if (!active) return;
        setLoadError(
          error instanceof Error
            ? error.message
            : "No se pudo cargar el catálogo.",
        );
      })
      .finally(() => {
        if (active) setReady(true);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    cardRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [step, receipt]);

  const slots = useMemo(() => {
    if (!service || !choice || !date || !now) return [];
    return availableSlots({
      date,
      service,
      choice,
      appointments,
      now,
    });
  }, [appointments, choice, date, now, service]);

  const clientOverlap = useMemo(() => {
    if (!service || !date || !slot) return null;
    return findClientOverlap({
      appointments,
      whatsapp,
      date,
      startTime: slot.time,
      durationMinutes: service.durationMinutes,
    });
  }, [appointments, date, service, slot, whatsapp]);

  function reachable(target: number) {
    if (target <= 1) return true;
    if (!service) return false;
    if (target === 2) return true;
    if (!choice) return false;
    if (target === 3) return true;
    return Boolean(date && slot);
  }

  function pickService(next: Service) {
    setService(next);
    setDate(null);
    setSlot(null);
    setChoice(next.category === "Uñas" ? choice : "susan");
    setStep(2);
  }

  function pickChoice(next: SpecialistChoice) {
    setChoice(next);
    setDate(null);
    setSlot(null);
    setStep(3);
  }

  async function refreshSchedule() {
    const [nextAppointments, clock] = await Promise.all([
      getAppointments(),
      Promise.resolve(bogotaNow()),
    ]);
    setAppointments(nextAppointments);
    setNow(clock);
  }

  async function confirm(event: React.FormEvent) {
    event.preventDefault();
    if (!service || !choice || !date || !slot) return;
    const phone = normalizePhone(whatsapp);
    const message = validateName(name) ?? validatePhone(phone);
    if (message) {
      setFormError(message);
      return;
    }

    const overlap = findClientOverlap({
      appointments,
      whatsapp: phone,
      date,
      startTime: slot.time,
      durationMinutes: service.durationMinutes,
    });
    if (overlap) {
      setFormError(
        `Ya tienes una cita ese día de ${formatTime(overlap.startTime)} a ${formatTime(overlap.endTime)} con ${specialistName(overlap.specialist)}. Cambia el horario para continuar.`,
      );
      return;
    }

    setSaving(true);
    setFormError(null);
    try {
      const appointment = await bookAppointment({
        fullName: name,
        whatsapp: phone,
        serviceId: service.id,
        choice,
        date,
        startTime: slot.time,
      });
      window.sessionStorage.setItem("amatista.phone", phone);
      setReceipt(appointment);
    } catch (error) {
      setFormError(formatDbError(error));
      await refreshSchedule().catch(() => undefined);
    } finally {
      setSaving(false);
    }
  }

  function restart() {
    setReceipt(null);
    setStep(1);
    setService(null);
    setWithTreatment({});
    setChoice(null);
    setDate(null);
    setSlot(null);
    setFormError(null);
  }

  if (!ready) {
    return (
      <div className="rounded-[28px] bg-paper p-6 shadow-[0_24px_60px_-36px_rgba(34,20,31,0.55)]">
        <div className="h-4 w-32 animate-pulse rounded-full bg-line" />
        <div className="mt-6 h-24 animate-pulse rounded-3xl bg-cream" />
        <div className="mt-3 h-24 animate-pulse rounded-3xl bg-cream" />
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="rounded-[28px] bg-paper p-6 text-sm text-blush" role="alert">
        {loadError}
      </div>
    );
  }

  if (receipt) {
    return (
      <article
        ref={cardRef}
        className="overflow-hidden rounded-[28px] bg-paper shadow-[0_24px_60px_-36px_rgba(34,20,31,0.55)]"
      >
        <div className="bg-ink px-6 py-6 text-cream">
          <Check className="size-8 text-gold" />
          <p className="mt-3 text-xs tracking-[0.22em] text-gold uppercase">
            Cita confirmada
          </p>
          <h2 className="mt-1 text-4xl leading-none">{receiptCode(receipt.id)}</h2>
        </div>
        <div className="space-y-3 px-6 py-6 text-sm">
          <Row label="Cliente" value={receipt.clientName} />
          <Row label="WhatsApp" value={formatPhone(receipt.clientWhatsapp)} />
          <Row label="Servicio" value={receipt.serviceName} />
          <Row label="Especialista" value={specialistName(receipt.specialist)} />
          <Row label="Fecha" value={formatLongDate(receipt.date)} />
          <Row
            label="Hora"
            value={`${formatTime(receipt.startTime)} – ${formatTime(receipt.endTime)}`}
          />
          <Row label="Valor" value={formatCOP(receipt.price)} />
          <p className="border-t border-dashed border-line pt-3 text-xs leading-5 text-ink/55">
            El puesto se desinfecta 5 minutos al terminar. Si necesitas cambiar
            la cita, puedes cancelarla desde Mis citas con al menos 2 horas de
            anticipación.
          </p>
        </div>
        <div className="grid gap-3 px-6 pb-6">
          <a
            className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-moss px-5 text-sm font-semibold text-white"
            href={salonWhatsappLink(receiptMessage(receipt))}
            target="_blank"
            rel="noopener noreferrer"
          >
            <MessageCircle size={18} />
            Enviar comprobante por WhatsApp al salón
          </a>
          <SecondaryButton type="button" onClick={restart}>
            Agendar otra cita
          </SecondaryButton>
        </div>
      </article>
    );
  }

  const active = services.filter((item) => item.active);
  const morning = slots.filter((item) => item.time < "12:00");
  const afternoon = slots.filter((item) => item.time >= "13:00");

  return (
    <div
      ref={cardRef}
      className="rounded-[28px] bg-paper p-4 shadow-[0_24px_60px_-36px_rgba(34,20,31,0.55)] sm:p-6"
    >
      <ol className="grid grid-cols-4 gap-2">
        {STEPS.map((label, index) => {
          const number = index + 1;
          const current = step === number;
          const enabled = reachable(number);
          return (
            <li key={label}>
              <button
                type="button"
                disabled={!enabled}
                onClick={() => enabled && setStep(number)}
                className={`w-full rounded-2xl px-1 py-2 text-center text-[11px] font-semibold tracking-wide uppercase sm:text-xs ${
                  current
                    ? "bg-plum text-cream"
                    : enabled
                      ? "bg-lilac text-plum"
                      : "bg-cream text-ink/35"
                }`}
              >
                {number}. {label}
              </button>
            </li>
          );
        })}
      </ol>

      {service ? (
        <p className="mt-4 text-sm text-ink/70">
          {service.name}
          {choice ? ` · ${choice === "cualquiera" ? "Quien esté libre" : specialistName(choice)}` : ""}
          {date ? ` · ${formatLongDate(date)}` : ""}
          {slot ? ` · ${formatTime(slot.time)}` : ""}
        </p>
      ) : null}

      {step === 1 ? (
        <div className="mt-5 space-y-6">
          {CATEGORIES.map((category) => {
            const treatmentNames = new Set(Object.values(TINTE_VARIANTS));
            const items = active.filter(
              (item) =>
                item.category === category && !treatmentNames.has(item.name),
            );
            if (items.length === 0) return null;
            const Icon = ICONS[category];
            return (
              <section key={category}>
                <div className="mb-3 flex items-end justify-between gap-3">
                  <h2 className="flex items-center gap-2 text-2xl">
                    <Icon size={18} className="text-gold" />
                    {category}
                  </h2>
                  <p className="text-xs text-ink/50">{CATEGORY_COPY[category]}</p>
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  {items.map((item) => {
                    const treatmentName = TINTE_VARIANTS[item.name];
                    const treatmentItem = treatmentName
                      ? active.find((s) => s.name === treatmentName)
                      : undefined;
                    const checked = Boolean(withTreatment[item.id]);
                    const chosenService =
                      checked && treatmentItem ? treatmentItem : item;
                    const selected =
                      service?.id === item.id ||
                      (Boolean(treatmentItem) && service?.id === treatmentItem?.id);

                    return (
                      <div
                        key={item.id}
                        className={`flex flex-col justify-between rounded-3xl border px-4 py-3 text-left transition ${
                          selected
                            ? "border-plum bg-lilac"
                            : "border-line bg-cream/60 hover:border-amethyst"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => pickService(chosenService)}
                          aria-pressed={selected}
                          className="w-full text-left"
                        >
                          <span className="flex items-start justify-between gap-3">
                            <span className="font-semibold">{item.name}</span>
                            <span className="shrink-0 text-sm font-semibold text-plum">
                              {formatCOP(chosenService.price)}
                            </span>
                          </span>
                          <span className="mt-1 flex items-center gap-1 text-xs text-ink/55">
                            <Clock3 size={12} />
                            {formatDuration(chosenService.durationMinutes)}
                          </span>
                          {item.notice ? (
                            <span className="mt-2 block text-xs leading-5 text-gold">
                              {item.notice}
                            </span>
                          ) : null}
                        </button>

                        {treatmentItem ? (
                          <label className="mt-3 flex cursor-pointer items-center justify-between gap-2 border-t border-line/70 pt-2.5 text-xs font-medium text-ink/80">
                            <span className="flex items-center gap-2">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={(e) => {
                                  const nextChecked = e.target.checked;
                                  setWithTreatment((prev) => ({
                                    ...prev,
                                    [item.id]: nextChecked,
                                  }));
                                  if (selected) {
                                    setService(
                                      nextChecked ? treatmentItem : item,
                                    );
                                  }
                                }}
                                className="size-4 rounded accent-plum"
                              />
                              Con tratamiento
                            </span>
                            <span className="font-semibold text-plum">
                              {formatCOP(treatmentItem.price)}
                            </span>
                          </label>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      ) : null}

      {step === 2 && service ? (
        <div className="mt-5">
          <h2 className="text-3xl">¿Con quién quieres agendar?</h2>
          {service.category === "Uñas" ? (
            <div className="mt-4 grid gap-3">
              <ChoiceCard
                title="Susan"
                detail={`${SPECIALISTS.susan.role}. ${SPECIALISTS.susan.hours}. Almuerzo de 12:00 p. m. a 1:00 p. m.`}
                selected={choice === "susan"}
                onClick={() => pickChoice("susan")}
              />
              <ChoiceCard
                title="Vanesa"
                detail={`${SPECIALISTS.vanesa.role}. ${SPECIALISTS.vanesa.hours}.`}
                selected={choice === "vanesa"}
                onClick={() => pickChoice("vanesa")}
              />
              <ChoiceCard
                title="Cualquiera disponible"
                detail="Asignamos a quien tenga el horario libre. Si ambas pueden, queda con Vanesa."
                selected={choice === "cualquiera"}
                onClick={() => pickChoice("cualquiera")}
              />
            </div>
          ) : (
            <div className="mt-4">
              <ChoiceCard
                title="Susan"
                detail="Este servicio se asigna automáticamente a Susan. Horario de atención: 8:00 a. m. a 12:00 p. m. y 1:00 p. m. a 8:00 p. m."
                selected
                onClick={() => pickChoice("susan")}
              />
            </div>
          )}
          <SecondaryButton type="button" className="mt-4" onClick={() => setStep(1)}>
            Volver
          </SecondaryButton>
        </div>
      ) : null}

      {step === 3 && service && choice && now ? (
        <div className="mt-5">
          <h2 className="text-3xl">Fecha y hora</h2>
          {service.notice ? (
            <p className="mt-3 rounded-2xl bg-[#f8f1e4] px-4 py-3 text-sm leading-6 text-gold">
              {service.notice}
            </p>
          ) : null}
          <div className="mt-4">
            <CalendarPicker
              value={date}
              today={now.date}
              minDate={now.date}
              maxDate={addDaysISO(now.date, MAX_ADVANCE_DAYS)}
              specialDates={specials}
              onChange={(iso) => {
                setDate(iso);
                setSlot(null);
                void refreshSchedule();
              }}
            />
          </div>
          {date ? (
            <div className="mt-5">
              <p className="text-sm font-medium">{formatLongDate(date)}</p>
              <p className="mt-1 text-xs leading-5 text-ink/55">
                Cada cita suma 5 minutos de desinfección antes de la siguiente.
                Ningún servicio pasa de las 12:00 p. m. ni de las 8:00 p. m.
              </p>
              {slots.length === 0 ? (
                <p className="mt-4 rounded-2xl bg-cream px-4 py-3 text-sm">
                  No hay horarios libres este día. Prueba otra fecha
                  {service.advanceHours ? " o una con más anticipación" : ""}.
                </p>
              ) : (
                <div className="mt-4 space-y-4">
                  <SlotGroup
                    label="Mañana"
                    slots={morning}
                    selected={slot?.time ?? null}
                    showName={choice === "cualquiera"}
                    onPick={setSlot}
                  />
                  {choice !== "vanesa" ? (
                    <p className="rounded-2xl border border-dashed border-line px-4 py-2 text-center text-xs text-ink/50">
                      Almuerzo 12:00 p. m. – 1:00 p. m.
                    </p>
                  ) : null}
                  <SlotGroup
                    label="Tarde"
                    slots={afternoon}
                    selected={slot?.time ?? null}
                    showName={choice === "cualquiera"}
                    onPick={setSlot}
                  />
                </div>
              )}
            </div>
          ) : null}
          <div className="mt-5 flex gap-3">
            <SecondaryButton type="button" onClick={() => setStep(2)}>
              Volver
            </SecondaryButton>
            <PrimaryButton
              type="button"
              disabled={!slot}
              onClick={() => setStep(4)}
            >
              Continuar
            </PrimaryButton>
          </div>
        </div>
      ) : null}

      {step === 4 && service && choice && date && slot ? (
        <form className="mt-5" onSubmit={confirm}>
          <h2 className="text-3xl">Tus datos</h2>
          <dl className="mt-4 space-y-2 rounded-3xl bg-cream px-4 py-4 text-sm">
            <Row label="Servicio" value={`${service.name} · ${formatCOP(service.price)}`} />
            <Row
              label="Especialista"
              value={
                choice === "cualquiera"
                  ? `${specialistName(slot.specialist)} (asignada)`
                  : specialistName(choice)
              }
            />
            <Row label="Fecha" value={formatLongDate(date)} />
            <Row
              label="Hora"
              value={`${formatTime(slot.time)} – ${formatTime(
                minutesAfter(slot.time, service.durationMinutes),
              )}`}
            />
          </dl>
          <div className="mt-4 grid gap-4">
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium">Nombre completo</span>
              <TextInput
                value={name}
                onChange={(event) => setName(event.target.value)}
                autoComplete="name"
                placeholder="María López"
                required
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium">WhatsApp</span>
              <TextInput
                value={whatsapp}
                onChange={(event) => {
                  setWhatsapp(event.target.value);
                  if (formError) setFormError(null);
                }}
                inputMode="numeric"
                autoComplete="tel"
                placeholder="300 123 4567"
                required
              />
            </label>
          </div>

          {clientOverlap ? (
            <p
              role="alert"
              className="mt-3 rounded-2xl bg-[#fdf2f4] px-4 py-3 text-sm text-blush"
            >
              Ya tienes una cita ese día de{" "}
              <strong>
                {formatTime(clientOverlap.startTime)} a {formatTime(clientOverlap.endTime)}
              </strong>{" "}
              con <strong>{specialistName(clientOverlap.specialist)}</strong> (
              {clientOverlap.serviceName}). Vuelve a <em>Horario</em> y elige una hora
              que no se cruce.
            </p>
          ) : null}

          {formError ? (
            <p role="alert" className="mt-3 text-sm text-blush">
              {formError}
            </p>
          ) : null}
          <div className="mt-5 flex gap-3">
            <SecondaryButton type="button" onClick={() => setStep(3)}>
              Volver
            </SecondaryButton>
            <PrimaryButton
              type="submit"
              disabled={saving || Boolean(clientOverlap)}
              className="flex-1"
            >
              {saving ? "Guardando..." : "Confirmar cita"}
            </PrimaryButton>
          </div>
        </form>
      ) : null}
    </div>
  );
}

function minutesAfter(start: string, duration: number) {
  const [hour, minute] = start.split(":").map(Number);
  const total = hour * 60 + minute + duration;
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

function timeToMinutes(hhmm: string) {
  const [hour, minute] = hhmm.split(":").map(Number);
  return hour * 60 + minute;
}

function phoneDigits10(value: string) {
  return normalizePhone(value).slice(-10);
}

function findClientOverlap(params: {
  appointments: Appointment[];
  whatsapp: string;
  date: string;
  startTime: string;
  durationMinutes: number;
}) {
  const targetPhone = phoneDigits10(params.whatsapp);
  if (targetPhone.length < 7) return null;

  const newStart = timeToMinutes(params.startTime);
  const newEnd = newStart + params.durationMinutes;

  return (
    params.appointments.find((item) => {
      if (item.status === "cancelada" || item.date !== params.date) return false;
      if (phoneDigits10(item.clientWhatsapp) !== targetPhone) return false;

      const existingStart = timeToMinutes(item.startTime);
      const existingEnd = timeToMinutes(item.endTime);

      return newStart < existingEnd && newEnd > existingStart;
    }) ?? null
  );
}

function formatDbError(error: unknown) {
  const raw = error instanceof Error ? error.message : String(error ?? "");
  const marker = "CLIENT_OVERLAP|";
  const idx = raw.indexOf(marker);
  if (idx !== -1) {
    const [specialistLabel, start, end, serviceName] = raw
      .slice(idx + marker.length)
      .split("|");
    return `Ya tienes una cita agendada ese día (${formatTime(start)} – ${formatTime(end)}) con ${specialistLabel}${serviceName ? ` (${serviceName})` : ""}. Elige otro horario para evitar cruces.`;
  }
  return raw || "No se pudo guardar la cita.";
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <dt className="text-ink/50">{label}</dt>
      <dd className="text-right font-medium">{value}</dd>
    </div>
  );
}

function ChoiceCard({
  title,
  detail,
  selected,
  onClick,
}: {
  title: string;
  detail: string;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={`rounded-3xl border px-4 py-4 text-left ${
        selected ? "border-plum bg-lilac" : "border-line hover:border-amethyst"
      }`}
    >
      <span className="block font-semibold">{title}</span>
      <span className="mt-1 block text-sm leading-6 text-ink/65">{detail}</span>
    </button>
  );
}

function SlotGroup({
  label,
  slots,
  selected,
  showName,
  onPick,
}: {
  label: string;
  slots: Slot[];
  selected: string | null;
  showName: boolean;
  onPick: (slot: Slot) => void;
}) {
  if (slots.length === 0) return null;
  return (
    <div>
      <p className="mb-2 text-xs font-semibold tracking-[0.16em] text-ink/45 uppercase">
        {label}
      </p>
      <div className="flex flex-wrap gap-2">
        {slots.map((item) => {
          const active = selected === item.time;
          return (
            <button
              key={item.time}
              type="button"
              onClick={() => onPick(item)}
              aria-pressed={active}
              className={`min-w-24 rounded-2xl px-3 py-2 text-sm ${
                active ? "bg-plum text-cream" : "bg-cream text-ink hover:bg-lilac"
              }`}
            >
              <span className="block font-semibold">{formatTime(item.time)}</span>
              {showName ? (
                <span className={`block text-[11px] ${active ? "text-cream/80" : "text-ink/50"}`}>
                  {specialistName(item.specialist)}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}