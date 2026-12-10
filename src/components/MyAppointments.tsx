"use client";

import { useEffect, useState } from "react";
import { MessageCircle } from "lucide-react";
import { PrimaryButton, SecondaryButton, TextInput } from "@/components/ui";
import { bogotaNow, formatLongDate } from "@/lib/calendar";
import { specialistName } from "@/lib/config";
import {
  formatCOP,
  formatPhone,
  formatTime,
  normalizePhone,
  validatePhone,
} from "@/lib/format";
import { canCancel, isUpcoming } from "@/lib/schedule";
import {
  cancelAppointmentAsClient,
  dataSource,
  getAppointments,
} from "@/lib/store";
import type { Appointment } from "@/lib/types";
import { SALON_INTRO_MESSAGE, salonWhatsappLink } from "@/lib/whatsapp";

function sortAppointments(items: Appointment[]): Appointment[] {
  return [...items].sort((left, right) =>
    `${left.date}${left.startTime}`.localeCompare(
      `${right.date}${right.startTime}`,
    ),
  );
}

export function MyAppointments() {
  const [phone, setPhone] = useState("");
  const [results, setResults] = useState<Appointment[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    const stored = window.sessionStorage.getItem("amatista.phone");
    if (stored) {
      setPhone(formatPhone(stored));
    }
  }, []);

  async function fetchUpcomingByPhone(digits: string): Promise<Appointment[]> {
    const now = bogotaNow();
    const all = await getAppointments();
    const mine = all.filter(
      (item) => item.clientWhatsapp === digits && isUpcoming(item, now),
    );
    return sortAppointments(mine);
  }

  async function search(event?: React.FormEvent) {
    event?.preventDefault();

    const digits = normalizePhone(phone);
    const phoneError = validatePhone(digits);
    if (phoneError) {
      setError(phoneError);
      setResults(null);
      return;
    }

    setBusy(true);
    setNotice(null);

    try {
      const mine = await fetchUpcomingByPhone(digits);
      setResults(mine);
      setPhone(formatPhone(digits));
      setError(null);
      setPendingId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo consultar.");
    } finally {
      setBusy(false);
    }
  }

  async function cancel(id: string) {
    setBusy(true);
    setError(null);

    try {
      await cancelAppointmentAsClient(id);
      setNotice("La cita quedó cancelada.");
      setPendingId(null);

      const digits = normalizePhone(phone);
      const mine = await fetchUpcomingByPhone(digits);
      setResults(mine);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo cancelar.");
    } finally {
      setBusy(false);
    }
  }

  const clock = results ? bogotaNow() : null;

  return (
    <section className="rounded-[28px] bg-paper p-4 shadow-[0_24px_60px_-36px_rgba(34,20,31,0.55)] sm:p-6">
      <h2 className="text-3xl">Mis citas</h2>
      <p className="mt-2 text-sm leading-6 text-ink/65">
        Escribe el WhatsApp con el que reservaste. Puedes cancelar si faltan al
        menos 2 horas.
      </p>

      {dataSource() === "local" ? (
        <p className="mt-2 text-xs text-ink/50">
          En esta prueba hay citas de ejemplo en 310 555 0101 y 320 555 0199.
        </p>
      ) : null}

      <form className="mt-4 flex flex-col gap-3 sm:flex-row" onSubmit={search}>
        <TextInput
          value={phone}
          onChange={(event) => setPhone(event.target.value)}
          inputMode="numeric"
          autoComplete="tel"
          placeholder="300 123 4567"
          aria-label="WhatsApp"
        />
        <PrimaryButton type="submit" disabled={busy}>
          {busy ? "Buscando..." : "Ver citas"}
        </PrimaryButton>
      </form>

      {error ? (
        <p role="alert" className="mt-3 text-sm text-blush">
          {error}
        </p>
      ) : null}

      {notice ? <p className="mt-3 text-sm text-moss">{notice}</p> : null}

      {results && results.length === 0 ? (
        <p className="mt-5 rounded-3xl bg-cream px-4 py-4 text-sm">
          No tienes citas próximas con este número.
        </p>
      ) : null}

      {results && clock ? (
        <ul className="mt-5 space-y-3">
          {results.map((appointment) => {
            const allowed = canCancel(appointment, clock);

            return (
              <li
                key={appointment.id}
                className="rounded-3xl border border-line p-4"
              >
                <p className="font-semibold">{appointment.serviceName}</p>
                <p className="mt-1 text-sm text-ink/70">
                  {formatLongDate(appointment.date)} ·{" "}
                  {formatTime(appointment.startTime)}
                </p>
                <p className="text-sm text-ink/70">
                  {specialistName(appointment.specialist)} ·{" "}
                  {formatCOP(appointment.price)}
                </p>

                {allowed ? (
                  pendingId === appointment.id ? (
                    <div className="mt-3 flex gap-2">
                      <PrimaryButton
                        type="button"
                        className="bg-blush hover:bg-ink"
                        disabled={busy}
                        onClick={() => cancel(appointment.id)}
                      >
                        Sí, cancelar
                      </PrimaryButton>
                      <SecondaryButton
                        type="button"
                        onClick={() => setPendingId(null)}
                      >
                        No
                      </SecondaryButton>
                    </div>
                  ) : (
                    <SecondaryButton
                      type="button"
                      className="mt-3"
                      onClick={() => setPendingId(appointment.id)}
                    >
                      Cancelar cita
                    </SecondaryButton>
                  )
                ) : (
                  <p className="mt-3 text-xs leading-5 text-ink/55">
                    Faltan menos de 2 horas. Para cancelar, escribe al salón.{" "}
                    <a
                      className="inline-flex items-center gap-1 font-semibold text-plum"
                      href={salonWhatsappLink(SALON_INTRO_MESSAGE)}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <MessageCircle size={12} />
                      WhatsApp
                    </a>
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      ) : null}
    </section>
  );
}