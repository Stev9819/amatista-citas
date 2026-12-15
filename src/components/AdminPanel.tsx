"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { LogOut, MessageCircle, Plus, Search } from "lucide-react";
import { CalendarPicker } from "@/components/CalendarPicker";
import { GemMark } from "@/components/GemMark";
import { PrimaryButton, SecondaryButton, TextInput } from "@/components/ui";
import {
  addDaysISO,
  bogotaNow,
  closureReason,
  formatLongDate,
  type BogotaNow,
} from "@/lib/calendar";
import {
  MAX_ADVANCE_DAYS,
  SALON_WHATSAPP_IS_PLACEHOLDER,
  specialistName,
} from "@/lib/config";
import {
  formatCOP,
  formatDuration,
  formatPhone,
  formatTime,
  normalizePhone,
  validateName,
  validatePhone,
} from "@/lib/format";
import { availableSlots, type Slot } from "@/lib/schedule";
import {
  bookAppointment,
  dataSource,
  getAppointments,
  getClients,
  getServices,
  getSpecialDates,
  removeSpecialDate,
  updateAppointmentStatus,
  updateService,
  upsertSpecialDate,
} from "@/lib/store";
import {
  CATEGORIES,
  type Appointment,
  type AppointmentStatus,
  type Client,
  type Service,
  type SpecialistChoice,
  type SpecialistId,
  type SpecialDate,
} from "@/lib/types";
import { clientWhatsappLink } from "@/lib/whatsapp";

type Tab = "agenda" | "clientas" | "servicios";
type Draft = { price: string; duration: string };

const STATUS_LABEL: Record<AppointmentStatus, string> = {
  confirmada: "Confirmada",
  completada: "Completada",
  cancelada: "Cancelada",
};

const MONTH_NAMES = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
];

function formatMonthLabel(yearMonth: string) {
  const [year, month] = yearMonth.split("-");
  const idx = Number(month) - 1;
  if (!year || idx < 0 || idx > 11) return yearMonth;
  return `${MONTH_NAMES[idx]} de ${year}`;
}

async function postAdminAction(payload: Record<string, unknown>) {
  const res = await fetch("/api/admin/data", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) {
    throw new Error(data.error ?? "No se pudo completar la operación.");
  }
  return data;
}

export function AdminPanel() {
  const [ready, setReady] = useState(false);
  const [authed, setAuthed] = useState(false);

  useEffect(() => {
    setAuthed(window.sessionStorage.getItem("amatista.admin") === "1");
    setReady(true);
  }, []);

  if (!ready) {
    return <main className="mx-auto max-w-5xl px-4 py-16 text-sm">Abriendo el panel...</main>;
  }

  if (!authed) {
    return (
      <Lock
        onUnlock={() => {
          window.sessionStorage.setItem("amatista.admin", "1");
          setAuthed(true);
        }}
      />
    );
  }

  return (
    <Dashboard
      onLock={() => {
        void fetch("/api/admin/logout", { method: "POST" });
        window.sessionStorage.removeItem("amatista.admin");
        setAuthed(false);
      }}
    />
  );
}

const MAX_ATTEMPTS = 4;
const LOCK_DURATION_MS = 5 * 60 * 1000;
const LOCK_STORAGE_KEY = "amatista_admin_lock_v1";

function Lock({ onUnlock }: { onUnlock: () => void }) {
  const [pin, setPin] = useState("");
  const [showPin, setShowPin] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [lockUntil, setLockUntil] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    try {
      const raw = localStorage.getItem(LOCK_STORAGE_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw) as { attempts?: number; lockUntil?: number | null };
      if (typeof saved.attempts === "number") {
        setFailedAttempts(saved.attempts);
      }
      if (typeof saved.lockUntil === "number" && saved.lockUntil > Date.now()) {
        setLockUntil(saved.lockUntil);
      } else {
        localStorage.removeItem(LOCK_STORAGE_KEY);
      }
    } catch {
      // Ignorar errores de acceso a localStorage
    }
  }, []);

  useEffect(() => {
    if (!lockUntil) return;
    const interval = window.setInterval(() => {
      const current = Date.now();
      setNow(current);
      if (current >= lockUntil) {
        setLockUntil(null);
        setFailedAttempts(0);
        setError(null);
        localStorage.removeItem(LOCK_STORAGE_KEY);
      }
    }, 1000);
    return () => window.clearInterval(interval);
  }, [lockUntil]);

  const isLocked = lockUntil !== null && now < lockUntil;
  const remainingSeconds = isLocked ? Math.ceil((lockUntil - now) / 1000) : 0;
  const remainingMins = Math.floor(remainingSeconds / 60);
  const remainingSecs = String(remainingSeconds % 60).padStart(2, "0");

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (submitting) return;
    const currentTime = Date.now();
    setNow(currentTime);

    if (lockUntil !== null && currentTime < lockUntil) {
      setError("Acceso bloqueado temporalmente por demasiados intentos fallidos.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin }),
      });

      if (res.ok) {
        setFailedAttempts(0);
        setLockUntil(null);
        setError(null);
        setPin("");
        localStorage.removeItem(LOCK_STORAGE_KEY);
        onUnlock();
        return;
      }

      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (res.status === 500) {
        setError(data.error ?? "Error de configuración en el servidor.");
        return;
      }

      const nextAttempts = failedAttempts + 1;
      setPin("");

      if (nextAttempts > MAX_ATTEMPTS) {
        const until = currentTime + LOCK_DURATION_MS;
        setLockUntil(until);
        setFailedAttempts(0);
        setError("Superaste los 4 intentos permitidos. Acceso bloqueado por 5 minutos.");
        localStorage.setItem(
          LOCK_STORAGE_KEY,
          JSON.stringify({ attempts: 0, lockUntil: until })
        );
        return;
      }

      setFailedAttempts(nextAttempts);
      const leftBeforeLock = MAX_ATTEMPTS + 1 - nextAttempts;
      setError(
        `${data.error ?? "PIN incorrecto."} Te quedan ${leftBeforeLock} ${
          leftBeforeLock === 1 ? "intento" : "intentos"
        } antes del bloqueo de 5 minutos.`
      );
      localStorage.setItem(
        LOCK_STORAGE_KEY,
        JSON.stringify({ attempts: nextAttempts, lockUntil: null })
      );
    } catch {
      setError("No se pudo conectar con el servidor para validar el PIN.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-full max-w-md flex-col justify-center px-5 py-16">
      <GemMark className="size-12 text-plum" />
      <h1 className="mt-4 text-5xl">Panel de Susan</h1>
      <p className="mt-2 text-sm text-ink/65">Amatista · Barrio San Carlos, Cali</p>
      <form onSubmit={submit} className="mt-8 rounded-[28px] bg-paper p-5">
        <label className="block text-sm font-medium" htmlFor="pin">
          PIN numérico
        </label>
        <div className="relative mt-2 flex items-center">
          <TextInput
            id="pin"
            type={showPin ? "text" : "password"}
            disabled={isLocked || submitting}
            className="pr-16 tracking-[0.4em]"
            inputMode="numeric"
            autoComplete="off"
            maxLength={8}
            value={pin}
            onChange={(event) => setPin(event.target.value.replace(/\D/g, ""))}
          />
          <button
            type="button"
            disabled={isLocked || submitting}
            onClick={() => setShowPin((prev) => !prev)}
            aria-label={showPin ? "Ocultar PIN" : "Mostrar PIN"}
            className="absolute right-3 rounded-lg px-2 py-1 text-xs font-semibold text-ink/70 transition hover:text-ink disabled:cursor-not-allowed disabled:opacity-40"
          >
            {showPin ? "Ocultar" : "Ver"}
          </button>
        </div>
        {isLocked ? (
          <p role="alert" className="mt-2 text-sm text-blush">
            Acceso bloqueado. Intenta de nuevo en {remainingMins}:{remainingSecs}.
          </p>
        ) : error ? (
          <p role="alert" className="mt-2 text-sm text-blush">
            {error}
          </p>
        ) : null}
        <PrimaryButton type="submit" disabled={isLocked || submitting} className="mt-4 w-full">
          {submitting ? "Verificando..." : "Entrar"}
        </PrimaryButton>
      </form>
      <Link href="/" className="mt-6 text-sm font-semibold text-plum">
        Volver a la reserva
      </Link>
    </main>
  );
}

function Dashboard({ onLock }: { onLock: () => void }) {
  const [tab, setTab] = useState<Tab>("agenda");
  const [services, setServices] = useState<Service[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [specials, setSpecials] = useState<SpecialDate[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      if (dataSource() === "supabase") {
        const res = await fetch("/api/admin/data", { cache: "no-store" });
        const data = (await res.json().catch(() => ({}))) as {
          error?: string;
          services?: Service[];
          clients?: Client[];
          appointments?: Appointment[];
          specialDates?: SpecialDate[];
        };
        if (!res.ok) {
          throw new Error(data.error ?? "No se pudo cargar el panel.");
        }
        setServices(data.services ?? []);
        setClients(data.clients ?? []);
        setAppointments(data.appointments ?? []);
        setSpecials(data.specialDates ?? []);
      } else {
        const [nextServices, nextClients, nextAppointments, nextSpecials] =
          await Promise.all([
            getServices(),
            getClients(),
            getAppointments(),
            getSpecialDates(),
          ]);
        setServices(nextServices);
        setClients(nextClients);
        setAppointments(nextAppointments);
        setSpecials(nextSpecials);
      }
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo cargar el panel.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  return (
    <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs tracking-[0.22em] text-gold uppercase">Amatista</p>
          <h1 className="text-4xl">Agenda del salón</h1>
          <p className="mt-1 text-sm text-ink/60">
            {dataSource() === "local"
              ? "Modo local: los datos viven en este navegador."
              : "Conectado a Supabase."}
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            href="/"
            className="inline-flex h-11 items-center rounded-full border border-line bg-paper px-4 text-sm font-semibold"
          >
            Ver reserva
          </Link>
          <button
            type="button"
            onClick={onLock}
            className="inline-flex h-11 items-center gap-2 rounded-full border border-line bg-paper px-4 text-sm font-semibold"
          >
            <LogOut size={16} />
            Salir
          </button>
        </div>
      </header>

      {SALON_WHATSAPP_IS_PLACEHOLDER ? (
        <p className="mt-4 rounded-2xl bg-[#f8f1e4] px-4 py-3 text-sm text-gold">
          El WhatsApp del salón es un número de demostración. Define
          NEXT_PUBLIC_SALON_WHATSAPP con el celular real.
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="mt-4 text-sm text-blush">
          {error}
        </p>
      ) : null}

      <div className="mt-5 flex gap-2 overflow-x-auto">
        {(
          [
            ["agenda", "Agenda"],
            ["clientas", "Clientas"],
            ["servicios", "Servicios y fechas"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`h-11 shrink-0 rounded-full px-4 text-sm font-semibold ${
              tab === id ? "bg-plum text-cream" : "bg-paper text-ink"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {loading ? <p className="mt-8 text-sm">Cargando...</p> : null}

      {!loading && tab === "agenda" ? (
        <Agenda
          appointments={appointments}
          services={services}
          specials={specials}
          onChanged={reload}
        />
      ) : null}
      {!loading && tab === "clientas" ? (
        <Clients clients={clients} appointments={appointments} />
      ) : null}
      {!loading && tab === "servicios" ? (
        <Catalog
          services={services}
          specials={specials}
          appointments={appointments}
          onChanged={reload}
        />
      ) : null}
    </main>
  );
}

function MonthlySummary({ appointments }: { appointments: Appointment[] }) {
  const [month, setMonth] = useState("");

  useEffect(() => {
    setMonth(bogotaNow().date.slice(0, 7));
  }, []);

  const summary = useMemo(() => {
    if (!month) {
      return {
        susanTotal: 0,
        susanCount: 0,
        vanesaTotal: 0,
        vanesaCount: 0,
        grandTotal: 0,
        totalCount: 0,
        completedCount: 0,
        confirmedCount: 0,
      };
    }

    const activeMonthItems = appointments.filter(
      (item) => item.date.startsWith(month) && item.status !== "cancelada",
    );

    let susanTotal = 0;
    let susanCount = 0;
    let vanesaTotal = 0;
    let vanesaCount = 0;
    let completedCount = 0;
    let confirmedCount = 0;

    for (const item of activeMonthItems) {
      if (item.specialist === "susan") {
        susanTotal += item.price;
        susanCount += 1;
      } else if (item.specialist === "vanesa") {
        vanesaTotal += item.price;
        vanesaCount += 1;
      }
      if (item.status === "completada") completedCount += 1;
      if (item.status === "confirmada") confirmedCount += 1;
    }

    return {
      susanTotal,
      susanCount,
      vanesaTotal,
      vanesaCount,
      grandTotal: susanTotal + vanesaTotal,
      totalCount: activeMonthItems.length,
      completedCount,
      confirmedCount,
    };
  }, [appointments, month]);

  return (
    <div className="mb-6 rounded-[28px] bg-paper p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs tracking-[0.2em] text-gold uppercase">Resumen mensual</p>
          <h2 className="text-2xl capitalize">
            {month ? formatMonthLabel(month) : "Cargando mes..."}
          </h2>
        </div>
        <label className="flex items-center gap-2 text-sm font-medium">
          <span>Mes</span>
          <input
            type="month"
            value={month}
            onChange={(event) => setMonth(event.target.value)}
            className="h-10 rounded-2xl border border-line bg-cream px-3 text-sm"
          />
        </label>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <div className="rounded-3xl bg-cream p-4">
          <p className="text-xs font-semibold tracking-wider text-ink/55 uppercase">
            Susan
          </p>
          <p className="mt-1 text-2xl font-semibold text-ink">
            {formatCOP(summary.susanTotal)}
          </p>
          <p className="mt-1 text-xs text-ink/60">
            {summary.susanCount}{" "}
            {summary.susanCount === 1 ? "servicio" : "servicios"}
          </p>
        </div>

        <div className="rounded-3xl bg-cream p-4">
          <p className="text-xs font-semibold tracking-wider text-ink/55 uppercase">
            Vanesa
          </p>
          <p className="mt-1 text-2xl font-semibold text-ink">
            {formatCOP(summary.vanesaTotal)}
          </p>
          <p className="mt-1 text-xs text-ink/60">
            {summary.vanesaCount}{" "}
            {summary.vanesaCount === 1 ? "servicio" : "servicios"}
          </p>
        </div>

        <div className="rounded-3xl bg-lilac p-4">
          <p className="text-xs font-semibold tracking-wider text-plum/80 uppercase">
            Total Amatista
          </p>
          <p className="mt-1 text-2xl font-semibold text-plum">
            {formatCOP(summary.grandTotal)}
          </p>
          <p className="mt-1 text-xs text-plum/75">
            {summary.totalCount}{" "}
            {summary.totalCount === 1 ? "cita activa" : "citas activas"} ·{" "}
            {summary.completedCount} completadas, {summary.confirmedCount} confirmadas
          </p>
        </div>
      </div>
    </div>
  );
}

function Agenda({
  appointments,
  services,
  specials,
  onChanged,
}: {
  appointments: Appointment[];
  services: Service[];
  specials: SpecialDate[];
  onChanged: () => Promise<void>;
}) {
  const [date, setDate] = useState("");
  const [who, setWho] = useState<"todas" | SpecialistId>("todas");
  const [manual, setManual] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);

  useEffect(() => {
    setDate(bogotaNow().date);
  }, []);

  const visible = appointments
    .filter((item) => item.date === date)
    .filter((item) => who === "todas" || item.specialist === who)
    .sort((left, right) => left.startTime.localeCompare(right.startTime));
  const morning = visible.filter((item) => item.startTime < "12:00");
  const afternoon = visible.filter((item) => item.startTime >= "12:00");
  const reason = date ? closureReason(date, specials) : null;

  async function changeStatus(id: string, status: AppointmentStatus) {
    setStatusError(null);
    try {
      if (dataSource() === "supabase") {
        await postAdminAction({ action: "updateAppointmentStatus", id, status });
      } else {
        await updateAppointmentStatus(id, status);
      }
      await onChanged();
    } catch (error) {
      setStatusError(error instanceof Error ? error.message : "No se pudo actualizar.");
    }
  }

  return (
    <section className="mt-6">
      <MonthlySummary appointments={appointments} />

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          className="grid size-11 place-items-center rounded-full border border-line bg-paper"
          aria-label="Día anterior"
          onClick={() => date && setDate(addDaysISO(date, -1))}
        >
          ‹
        </button>
        <input
          type="date"
          value={date}
          onChange={(event) => setDate(event.target.value)}
          className="h-11 rounded-2xl border border-line bg-paper px-3"
        />
        <button
          type="button"
          className="grid size-11 place-items-center rounded-full border border-line bg-paper"
          aria-label="Día siguiente"
          onClick={() => date && setDate(addDaysISO(date, 1))}
        >
          ›
        </button>
        <button
          type="button"
          className="h-11 rounded-full border border-line bg-paper px-4 text-sm font-semibold"
          onClick={() => setDate(bogotaNow().date)}
        >
          Hoy
        </button>
        <PrimaryButton type="button" className="ml-auto" onClick={() => setManual(true)}>
          <Plus size={16} />
          Agendar manual
        </PrimaryButton>
      </div>

      <div className="mt-4 flex gap-2">
        {(["todas", "susan", "vanesa"] as const).map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setWho(item)}
            className={`h-10 rounded-full px-4 text-sm font-semibold ${
              who === item ? "bg-lilac text-plum" : "bg-paper"
            }`}
          >
            {item === "todas" ? "Todas" : specialistName(item)}
          </button>
        ))}
      </div>

      {date ? (
        <p className="mt-4 text-sm text-ink/60">
          {formatLongDate(date)}
          {reason ? ` · Cerrado: ${reason}` : ""}
        </p>
      ) : null}
      {statusError ? (
        <p role="alert" className="mt-2 text-sm text-blush">
          {statusError}
        </p>
      ) : null}

      {visible.length === 0 ? (
        <p className="mt-6 rounded-3xl bg-paper px-4 py-6 text-sm">
          No hay citas para este filtro.
        </p>
      ) : (
        <div className="mt-4 space-y-3">
          {morning.map((item) => (
            <AppointmentCard key={item.id} appointment={item} onStatus={changeStatus} />
          ))}
          {who !== "vanesa" ? (
            <p className="rounded-2xl border border-dashed border-line px-4 py-2 text-center text-xs text-ink/50">
              Almuerzo de Susan · 12:00 p. m. – 1:00 p. m.
            </p>
          ) : null}
          {afternoon.map((item) => (
            <AppointmentCard key={item.id} appointment={item} onStatus={changeStatus} />
          ))}
        </div>
      )}

      {manual ? (
        <ManualBooking
          services={services.filter((item) => item.active)}
          appointments={appointments}
          specials={specials}
          initialDate={date}
          onClose={() => setManual(false)}
          onSaved={async () => {
            setManual(false);
            await onChanged();
          }}
        />
      ) : null}
    </section>
  );
}

function AppointmentCard({
  appointment,
  onStatus,
}: {
  appointment: Appointment;
  onStatus: (id: string, status: AppointmentStatus) => void;
}) {
  const muted = appointment.status === "cancelada";
  return (
    <article className={`rounded-3xl bg-paper p-4 ${muted ? "opacity-60" : ""}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-plum">
            {formatTime(appointment.startTime)} – {formatTime(appointment.endTime)}
          </p>
          <h3 className="text-2xl">{appointment.clientName}</h3>
          <p className="text-sm text-ink/70">
            {appointment.serviceName} · {specialistName(appointment.specialist)} ·{" "}
            {formatCOP(appointment.price)}
          </p>
        </div>
        <span
          className={`rounded-full px-3 py-1 text-xs font-semibold ${
            appointment.status === "confirmada"
              ? "bg-lilac text-plum"
              : appointment.status === "completada"
                ? "bg-emerald-50 text-moss"
                : "bg-cream text-ink/50"
          }`}
        >
          {STATUS_LABEL[appointment.status]}
        </span>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <a
          className="inline-flex h-10 items-center gap-2 rounded-full bg-moss px-4 text-sm font-semibold text-white"
          href={clientWhatsappLink(
            appointment.clientWhatsapp,
            `Hola ${appointment.clientName}, tu cita quedó asignada para el ${formatLongDate(appointment.date)} a las ${formatTime(appointment.startTime)}.`,
          )}
          target="_blank"
          rel="noopener noreferrer"
        >
          <MessageCircle size={15} />
          {formatPhone(appointment.clientWhatsapp)}
        </a>
        {appointment.status !== "completada" ? (
          <SecondaryButton
            type="button"
            className="h-10"
            onClick={() => onStatus(appointment.id, "completada")}
          >
            Completada
          </SecondaryButton>
        ) : null}
        {appointment.status !== "cancelada" ? (
          <SecondaryButton
            type="button"
            className="h-10"
            onClick={() => onStatus(appointment.id, "cancelada")}
          >
            Cancelar
          </SecondaryButton>
        ) : (
          <SecondaryButton
            type="button"
            className="h-10"
            onClick={() => onStatus(appointment.id, "confirmada")}
          >
            Reactivar
          </SecondaryButton>
        )}
      </div>
    </article>
  );
}

function Clients({
  clients,
  appointments,
}: {
  clients: Client[];
  appointments: Appointment[];
}) {
  const [query, setQuery] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const needle = query.trim().toLowerCase();
  const digits = normalizePhone(query);
  const filtered = clients.filter((client) => {
    if (!needle) return true;
    return (
      client.fullName.toLowerCase().includes(needle) ||
      (digits.length > 0 && client.whatsapp.includes(digits))
    );
  });

  return (
    <section className="mt-6">
      <div className="relative">
        <Search size={16} className="absolute top-3.5 left-4 text-ink/40" />
        <TextInput
          className="pl-10"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Buscar por nombre o teléfono"
          aria-label="Buscar clientas"
        />
      </div>
      {filtered.length === 0 ? (
        <p className="mt-4 text-sm">No hay clientas con ese dato.</p>
      ) : (
        <ul className="mt-4 space-y-3">
          {filtered.map((client) => {
            const history = appointments
              .filter((item) => item.clientWhatsapp === client.whatsapp)
              .sort((left, right) =>
                `${right.date}${right.startTime}`.localeCompare(
                  `${left.date}${left.startTime}`,
                ),
              );
            const visits = history.filter((item) => item.status !== "cancelada").length;
            const open = openId === client.id;
            return (
              <li key={client.id} className="rounded-3xl bg-paper p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    className="text-left"
                    onClick={() => setOpenId(open ? null : client.id)}
                  >
                    <span className="block text-xl">{client.fullName}</span>
                    <span className="text-sm text-ink/60">
                      {formatPhone(client.whatsapp)} · {visits}{" "}
                      {visits === 1 ? "visita" : "visitas"}
                    </span>
                  </button>
                  <a
                    className="inline-flex h-10 items-center gap-2 rounded-full bg-moss px-4 text-sm font-semibold text-white"
                    href={clientWhatsappLink(
                      client.whatsapp,
                      `Hola, ${client.fullName}, te hablamos de amatista, tu cita ya quedo asignada.`,
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <MessageCircle size={15} />
                    WhatsApp
                  </a>
                </div>
                {open ? (
                  history.length === 0 ? (
                    <p className="mt-3 text-sm text-ink/60">Todavía no tiene citas.</p>
                  ) : (
                    <ul className="mt-3 space-y-2 border-t border-line pt-3 text-sm">
                      {history.map((item) => (
                        <li key={item.id} className="flex flex-wrap justify-between gap-2">
                          <span>
                            {formatLongDate(item.date)} · {formatTime(item.startTime)} ·{" "}
                            {item.serviceName} · {specialistName(item.specialist)}
                          </span>
                          <span className="text-ink/55">{STATUS_LABEL[item.status]}</span>
                        </li>
                      ))}
                    </ul>
                  )
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function Catalog({
  services,
  specials,
  appointments,
  onChanged,
}: {
  services: Service[];
  specials: SpecialDate[];
  appointments: Appointment[];
  onChanged: () => Promise<void>;
}) {
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [rowError, setRowError] = useState<string | null>(null);
  const [date, setDate] = useState("");
  const [openDay, setOpenDay] = useState(false);
  const [note, setNote] = useState("");

  useEffect(() => {
    const next: Record<string, Draft> = {};
    for (const service of services) {
      next[service.id] = {
        price: String(service.price),
        duration: String(service.durationMinutes),
      };
    }
    setDrafts(next);
  }, [services]);

  async function save(service: Service) {
    const draft = drafts[service.id];
    if (!draft) return;
    setRowError(null);
    const patch = {
      price: Number(draft.price),
      durationMinutes: Number(draft.duration),
    };
    try {
      if (dataSource() === "supabase") {
        await postAdminAction({ action: "updateService", id: service.id, patch });
      } else {
        await updateService(service.id, patch);
      }
      await onChanged();
    } catch (error) {
      setRowError(error instanceof Error ? error.message : "No se pudo guardar.");
    }
  }

  async function toggle(service: Service) {
    setRowError(null);
    const patch = { active: !service.active };
    try {
      if (dataSource() === "supabase") {
        await postAdminAction({ action: "updateService", id: service.id, patch });
      } else {
        await updateService(service.id, patch);
      }
      await onChanged();
    } catch (error) {
      setRowError(error instanceof Error ? error.message : "No se pudo actualizar.");
    }
  }

  async function saveDate(event: React.FormEvent) {
    event.preventDefault();
    setRowError(null);
    try {
      if (dataSource() === "supabase") {
        await postAdminAction({
          action: "upsertSpecialDate",
          date,
          isOpen: openDay,
          note,
        });
      } else {
        await upsertSpecialDate(date, openDay, note);
      }
      setNote("");
      await onChanged();
    } catch (error) {
      setRowError(error instanceof Error ? error.message : "No se pudo guardar la fecha.");
    }
  }

  const conflicts = appointments.filter(
    (item) => item.date === date && item.status !== "cancelada",
  ).length;

  return (
    <section className="mt-6 space-y-8">
      {rowError ? (
        <p role="alert" className="text-sm text-blush">
          {rowError}
        </p>
      ) : null}
      {CATEGORIES.map((category) => (
        <div key={category}>
          <h2 className="text-3xl">{category}</h2>
          <ul className="mt-3 space-y-3">
            {services
              .filter((service) => service.category === category)
              .map((service) => {
                const draft = drafts[service.id];
                const dirty =
                  draft &&
                  (Number(draft.price) !== service.price ||
                    Number(draft.duration) !== service.durationMinutes);
                return (
                  <li key={service.id} className="rounded-3xl bg-paper p-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <p className="font-semibold">{service.name}</p>
                      <button
                        type="button"
                        onClick={() => toggle(service)}
                        className={`h-9 rounded-full px-3 text-xs font-semibold ${
                          service.active ? "bg-lilac text-plum" : "bg-cream text-ink/50"
                        }`}
                      >
                        {service.active ? "Activo" : "Inactivo"}
                      </button>
                    </div>
                    <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
                      <label className="text-xs text-ink/55">
                        Precio COP
                        <input
                          type="number"
                          min={1000}
                          step={1000}
                          value={draft?.price ?? ""}
                          onChange={(event) =>
                            setDrafts((current) => ({
                              ...current,
                              [service.id]: {
                                price: event.target.value,
                                duration: current[service.id]?.duration ?? "",
                              },
                            }))
                          }
                          className="mt-1 h-11 w-full rounded-2xl border border-line px-3 text-sm text-ink"
                        />
                      </label>
                      <label className="text-xs text-ink/55">
                        Duración (min)
                        <input
                          type="number"
                          min={15}
                          max={360}
                          step={5}
                          value={draft?.duration ?? ""}
                          onChange={(event) =>
                            setDrafts((current) => ({
                              ...current,
                              [service.id]: {
                                price: current[service.id]?.price ?? "",
                                duration: event.target.value,
                              },
                            }))
                          }
                          className="mt-1 h-11 w-full rounded-2xl border border-line px-3 text-sm text-ink"
                        />
                      </label>
                      <SecondaryButton
                        type="button"
                        className="self-end"
                        disabled={!dirty}
                        onClick={() => save(service)}
                      >
                        Guardar
                      </SecondaryButton>
                    </div>
                    <p className="mt-2 text-xs text-ink/45">
                      Ahora: {formatCOP(service.price)} · {formatDuration(service.durationMinutes)}
                    </p>
                  </li>
                );
              })}
          </ul>
        </div>
      ))}

      <div className="rounded-[28px] bg-paper p-5">
        <h2 className="text-3xl">Fechas especiales</h2>
        <p className="mt-2 text-sm leading-6 text-ink/65">
          Abre o cierra un día puntual. Los domingos 13, 20 y 27 de diciembre de
          2026 ya abren solos; un cierre manual los anula.
        </p>
        <form onSubmit={saveDate} className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="text-sm">
            Fecha
            <input
              type="date"
              required
              value={date}
              onChange={(event) => setDate(event.target.value)}
              className="mt-1 h-11 w-full rounded-2xl border border-line px-3"
            />
          </label>
          <label className="text-sm">
            Acción
            <select
              value={openDay ? "open" : "closed"}
              onChange={(event) => setOpenDay(event.target.value === "open")}
              className="mt-1 h-11 w-full rounded-2xl border border-line bg-paper px-3"
            >
              <option value="closed">Cerrar</option>
              <option value="open">Abrir</option>
            </select>
          </label>
          <label className="text-sm sm:col-span-2">
            Nota
            <TextInput
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="Capacitación, domingo extra, festivo local..."
            />
          </label>
          {date && !openDay && conflicts > 0 ? (
            <p className="text-sm text-gold sm:col-span-2">
              Hay {conflicts} {conflicts === 1 ? "cita activa" : "citas activas"} ese día.
              Cerrar la fecha no las cancela.
            </p>
          ) : null}
          <PrimaryButton type="submit">Guardar fecha</PrimaryButton>
        </form>
        <ul className="mt-5 space-y-2">
          {specials.length === 0 ? (
            <li className="text-sm text-ink/55">Todavía no hay excepciones.</li>
          ) : (
            specials.map((item) => (
              <li
                key={item.date}
                className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-cream px-3 py-3 text-sm"
              >
                <span>
                  {formatLongDate(item.date)} · {item.isOpen ? "Abierta" : "Cerrada"}
                  {item.note ? ` · ${item.note}` : ""}
                </span>
                <button
                  type="button"
                  className="font-semibold text-blush"
                  onClick={async () => {
                    if (dataSource() === "supabase") {
                      await postAdminAction({
                        action: "removeSpecialDate",
                        date: item.date,
                      });
                    } else {
                      await removeSpecialDate(item.date);
                    }
                    await onChanged();
                  }}
                >
                  Quitar
                </button>
              </li>
            ))
          )}
        </ul>
      </div>
    </section>
  );
}

function ManualBooking({
  services,
  appointments,
  specials,
  initialDate,
  onClose,
  onSaved,
}: {
  services: Service[];
  appointments: Appointment[];
  specials: SpecialDate[];
  initialDate: string;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const [now, setNow] = useState<BogotaNow | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [serviceId, setServiceId] = useState(services[0]?.id ?? "");
  const [choice, setChoice] = useState<SpecialistChoice>("susan");
  const [date, setDate] = useState(initialDate);
  const [slot, setSlot] = useState<Slot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setNow(bogotaNow());
  }, []);

  const service = services.find((item) => item.id === serviceId) ?? null;
  const effectiveChoice: SpecialistChoice =
    service?.category === "Uñas" ? choice : "susan";

  const slots = useMemo(() => {
    if (!service || !date || !now) return [];
    return availableSlots({
      date,
      service,
      choice: effectiveChoice,
      appointments,
      now,
    });
  }, [appointments, date, effectiveChoice, now, service]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!service || !slot) {
      setError("Elige un horario libre.");
      return;
    }
    const digits = normalizePhone(phone);
    const message = validateName(name) ?? validatePhone(digits);
    if (message) {
      setError(message);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const bookingInput = {
        fullName: name,
        whatsapp: digits,
        serviceId: service.id,
        choice: effectiveChoice,
        date,
        startTime: slot.time,
      };
      if (dataSource() === "supabase") {
        await postAdminAction({ action: "bookAppointment", input: bookingInput });
      } else {
        await bookAppointment(bookingInput);
      }
      await onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo agendar.");
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-20 grid place-items-end bg-ink/40 p-3 sm:place-items-center">
      <form
        onSubmit={submit}
        className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-[28px] bg-cream p-5"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-3xl">Cita manual</h2>
            <p className="mt-1 text-sm text-ink/60">
              Para quien escribe por chat o llega al salón.
            </p>
          </div>
          <button type="button" onClick={onClose} className="text-sm font-semibold" aria-label="Cerrar">
            Cerrar
          </button>
        </div>
        <div className="mt-4 grid gap-3">
          <TextInput value={name} onChange={(event) => setName(event.target.value)} placeholder="Nombre completo" />
          <TextInput value={phone} onChange={(event) => setPhone(event.target.value)} inputMode="numeric" placeholder="WhatsApp" />
          <select
            value={serviceId}
            onChange={(event) => {
              setServiceId(event.target.value);
              setSlot(null);
            }}
            className="h-12 rounded-2xl border border-line bg-paper px-3"
          >
            {services.map((item) => (
              <option key={item.id} value={item.id}>
                {item.category} · {item.name} · {formatCOP(item.price)}
              </option>
            ))}
          </select>
          {service?.category === "Uñas" ? (
            <select
              value={choice}
              onChange={(event) => {
                setChoice(event.target.value as SpecialistChoice);
                setSlot(null);
              }}
              className="h-12 rounded-2xl border border-line bg-paper px-3"
            >
              <option value="susan">Susan</option>
              <option value="vanesa">Vanesa</option>
              <option value="cualquiera">Cualquiera disponible</option>
            </select>
          ) : (
            <p className="text-sm text-ink/60">Se asigna a Susan.</p>
          )}
          {service?.notice ? <p className="text-sm text-gold">{service.notice}</p> : null}
          {now ? (
            <CalendarPicker
              value={date || null}
              onChange={(iso) => {
                setDate(iso);
                setSlot(null);
              }}
              specialDates={specials}
              minDate={now.date}
              maxDate={addDaysISO(now.date, MAX_ADVANCE_DAYS)}
              today={now.date}
            />
          ) : null}
          <div className="flex flex-wrap gap-2">
            {slots.map((item) => (
              <button
                key={`${item.time}-${item.specialist}`}
                type="button"
                onClick={() => setSlot(item)}
                className={`rounded-2xl px-3 py-2 text-sm ${
                  slot?.time === item.time
                    ? "bg-plum text-cream"
                    : "bg-paper text-ink hover:bg-lilac"
                }`}
              >
                {formatTime(item.time)}
              </button>
            ))}
          </div>
          {error ? (
            <p role="alert" className="text-sm text-blush">
              {error}
            </p>
          ) : null}
          <div className="mt-2 flex justify-end gap-2">
            <SecondaryButton type="button" onClick={onClose}>
              Cancelar
            </SecondaryButton>
            <PrimaryButton type="submit" disabled={saving}>
              {saving ? "Guardando..." : "Guardar cita"}
            </PrimaryButton>
          </div>
        </div>
      </form>
    </div>
  );
}
