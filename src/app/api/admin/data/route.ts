import { NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { seedServices } from "@/lib/catalog";
import { bogotaNow, isSalonOpen } from "@/lib/calendar";
import { availableSlots, minutesToTime, timeToMinutes } from "@/lib/schedule";
import { cleanName, normalizePhone, validateName, validatePhone } from "@/lib/format";
import type {
  Appointment,
  AppointmentStatus,
  BookInput,
  Category,
  Client,
  Service,
  ServicePatch,
  SpecialDate,
  SpecialistId,
} from "@/lib/types";

type ServiceRow = {
  id: string;
  name: string;
  category: string;
  price: number;
  duration_minutes: number;
  active: boolean;
  notice: string | null;
  advance_hours: number;
  sort_order: number;
};

type ClientRow = {
  id: string;
  full_name: string;
  whatsapp: string;
  created_at: string;
};

type AppointmentRow = {
  id: string;
  client_id: string;
  client_name: string;
  client_whatsapp: string;
  service_id: string;
  service_name: string;
  category: string;
  specialist: string;
  date: string;
  start_time: string;
  end_time: string;
  price: number;
  duration_minutes: number;
  status: string;
  created_at: string;
};

type SpecialDateRow = {
  date: string;
  is_open: boolean;
  note: string | null;
};

function asCategory(value: string): Category {
  if (
    value === "Cabello" ||
    value === "Uñas" ||
    value === "Cejas y Pestañas" ||
    value === "Tratamientos"
  ) {
    return value;
  }
  throw new Error(`Categoría desconocida: ${value}`);
}

function asSpecialist(value: string): SpecialistId {
  if (value === "susan" || value === "vanesa") return value;
  throw new Error(`Especialista desconocida: ${value}`);
}

function asStatus(value: string): AppointmentStatus {
  if (value === "confirmada" || value === "completada" || value === "cancelada") {
    return value;
  }
  throw new Error(`Estado desconocido: ${value}`);
}

function mapService(row: ServiceRow): Service {
  return {
    id: row.id,
    name: row.name,
    category: asCategory(row.category),
    price: row.price,
    durationMinutes: row.duration_minutes,
    active: row.active,
    notice: row.notice,
    advanceHours: row.advance_hours,
    sortOrder: row.sort_order,
  };
}

function mapClient(row: ClientRow): Client {
  return {
    id: row.id,
    fullName: row.full_name,
    whatsapp: row.whatsapp,
    createdAt: row.created_at,
  };
}

function mapAppointment(row: AppointmentRow): Appointment {
  return {
    id: row.id,
    clientId: row.client_id,
    clientName: row.client_name,
    clientWhatsapp: row.client_whatsapp,
    serviceId: row.service_id,
    serviceName: row.service_name,
    category: asCategory(row.category),
    specialist: asSpecialist(row.specialist),
    date: row.date,
    startTime: row.start_time.slice(0, 5),
    endTime: row.end_time.slice(0, 5),
    price: row.price,
    durationMinutes: row.duration_minutes,
    status: asStatus(row.status),
    createdAt: row.created_at,
  };
}

function mapSpecial(row: SpecialDateRow): SpecialDate {
  return {
    date: row.date,
    isOpen: row.is_open,
    note: row.note ?? "",
  };
}

function serviceToRow(service: Service): ServiceRow {
  return {
    id: service.id,
    name: service.name,
    category: service.category,
    price: service.price,
    duration_minutes: service.durationMinutes,
    active: service.active,
    notice: service.notice,
    advance_hours: service.advanceHours,
    sort_order: service.sortOrder,
  };
}

function phoneDigits10(value: string) {
  return normalizePhone(value).slice(-10);
}

function findOverlappingAppointment(params: {
  appointments: Appointment[];
  whatsapp: string;
  date: string;
  startTime: string;
  endTime: string;
  ignoreId?: string;
}) {
  const targetPhone = phoneDigits10(params.whatsapp);
  if (!targetPhone) return null;

  const newStart = timeToMinutes(params.startTime);
  const newEnd = timeToMinutes(params.endTime);

  return (
    params.appointments.find((item) => {
      if (item.id === params.ignoreId) return false;
      if (item.status === "cancelada" || item.date !== params.date) return false;
      if (phoneDigits10(item.clientWhatsapp) !== targetPhone) return false;

      const existingStart = timeToMinutes(item.startTime);
      const existingEnd = timeToMinutes(item.endTime);

      return newStart < existingEnd && newEnd > existingStart;
    }) ?? null
  );
}

function formatOverlapMarker(conflict: Appointment) {
  const specialistLabel =
    conflict.specialist.charAt(0).toUpperCase() + conflict.specialist.slice(1);
  return `CLIENT_OVERLAP|${specialistLabel}|${conflict.startTime}|${conflict.endTime}|${conflict.serviceName}`;
}

async function loadAllAdminData() {
  const db = getSupabaseAdmin();

  const [servicesRes, clientsRes, appointmentsRes, specialsRes] = await Promise.all([
    db.from("services").select("*").order("sort_order"),
    db.from("clients").select("*").order("full_name"),
    db.from("appointments").select("*").order("date").order("start_time"),
    db.from("special_dates").select("*").order("date"),
  ]);

  if (servicesRes.error) throw new Error(servicesRes.error.message);
  if (clientsRes.error) throw new Error(clientsRes.error.message);
  if (appointmentsRes.error) throw new Error(appointmentsRes.error.message);
  if (specialsRes.error) throw new Error(specialsRes.error.message);

  let services: Service[];
  const serviceRows = (servicesRes.data ?? []) as ServiceRow[];
  if (serviceRows.length > 0) {
    services = serviceRows.map(mapService);
  } else {
    const seed = seedServices();
    const inserted = await db.from("services").insert(seed.map(serviceToRow));
    if (inserted.error) throw new Error(inserted.error.message);
    services = seed;
  }

  return {
    services,
    clients: ((clientsRes.data ?? []) as ClientRow[]).map(mapClient),
    appointments: ((appointmentsRes.data ?? []) as AppointmentRow[]).map(mapAppointment),
    specialDates: ((specialsRes.data ?? []) as SpecialDateRow[]).map(mapSpecial),
  };
}

export async function GET() {
  const authed = await isAdminAuthenticated();
  if (!authed) {
    return NextResponse.json({ error: "No autorizado." }, { status: 401 });
  }

  try {
    const payload = await loadAllAdminData();
    return NextResponse.json(payload);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error cargando datos." },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  const authed = await isAdminAuthenticated();
  if (!authed) {
    return NextResponse.json({ error: "No autorizado." }, { status: 401 });
  }

  try {
    const body = (await request.json()) as {
      action?: string;
      id?: string;
      status?: AppointmentStatus;
      patch?: ServicePatch;
      date?: string;
      isOpen?: boolean;
      note?: string;
      input?: BookInput;
    };

    const db = getSupabaseAdmin();

    if (body.action === "updateAppointmentStatus") {
      if (!body.id || !body.status) {
        return NextResponse.json({ error: "Datos incompletos." }, { status: 400 });
      }
      const { services, appointments } = await loadAllAdminData();
      const current = appointments.find((item) => item.id === body.id);
      if (!current) {
        return NextResponse.json({ error: "No encontramos esa cita." }, { status: 404 });
      }

      if (body.status === "confirmada" && current.status === "cancelada") {
        const service = services.find((item) => item.id === current.serviceId);
        if (!service) {
          return NextResponse.json(
            { error: "El servicio de esta cita ya no existe." },
            { status: 400 },
          );
        }
        const slots = availableSlots({
          date: current.date,
          service: {
            ...service,
            advanceHours: 0,
            durationMinutes: current.durationMinutes,
          },
          choice: current.specialist,
          appointments,
          now: { date: "1970-01-01", minutes: 0 },
          ignoreId: current.id,
        });
        if (!slots.some((slot) => slot.time === current.startTime)) {
          return NextResponse.json(
            { error: "Ese horario ya está ocupado y no se puede reactivar." },
            { status: 409 },
          );
        }
        const clientConflict = findOverlappingAppointment({
          appointments,
          whatsapp: current.clientWhatsapp,
          date: current.date,
          startTime: current.startTime,
          endTime: current.endTime,
          ignoreId: current.id,
        });
        if (clientConflict) {
          return NextResponse.json(
            {
              error: `La clienta ya tiene otra cita ese día (${clientConflict.startTime} – ${clientConflict.endTime}).`,
            },
            { status: 409 },
          );
        }
      }

      const { error } = await db
        .from("appointments")
        .update({ status: body.status })
        .eq("id", body.id);
      if (error) throw new Error(error.message);
      return NextResponse.json({ ok: true });
    }

    if (body.action === "updateService") {
      const patch = body.patch;
      if (!body.id || !patch) {
        return NextResponse.json({ error: "Datos incompletos." }, { status: 400 });
      }
      if (
        patch.price !== undefined &&
        (!Number.isInteger(patch.price) || patch.price < 1000)
      ) {
        return NextResponse.json(
          { error: "El precio debe ser un valor en pesos, mínimo 1.000." },
          { status: 400 },
        );
      }
      if (
        patch.durationMinutes !== undefined &&
        (!Number.isInteger(patch.durationMinutes) ||
          patch.durationMinutes < 15 ||
          patch.durationMinutes > 360)
      ) {
        return NextResponse.json(
          { error: "La duración debe estar entre 15 y 360 minutos." },
          { status: 400 },
        );
      }

      const row: Record<string, number | boolean> = {};
      if (patch.price !== undefined) row.price = patch.price;
      if (patch.durationMinutes !== undefined) {
        row.duration_minutes = patch.durationMinutes;
      }
      if (patch.active !== undefined) row.active = patch.active;

      const { error } = await db.from("services").update(row).eq("id", body.id);
      if (error) throw new Error(error.message);
      return NextResponse.json({ ok: true });
    }

    if (body.action === "upsertSpecialDate") {
      if (!body.date || !/^\d{4}-\d{2}-\d{2}$/.test(body.date)) {
        return NextResponse.json({ error: "Elige una fecha válida." }, { status: 400 });
      }
      const { error } = await db.from("special_dates").upsert({
        date: body.date,
        is_open: Boolean(body.isOpen),
        note: (body.note ?? "").trim(),
      });
      if (error) throw new Error(error.message);
      return NextResponse.json({ ok: true });
    }

    if (body.action === "removeSpecialDate") {
      if (!body.date) {
        return NextResponse.json({ error: "Fecha inválida." }, { status: 400 });
      }
      const { error } = await db.from("special_dates").delete().eq("date", body.date);
      if (error) throw new Error(error.message);
      return NextResponse.json({ ok: true });
    }

    if (body.action === "bookAppointment" && body.input) {
      const input = body.input;
      const nameError = validateName(input.fullName);
      if (nameError) {
        return NextResponse.json({ error: nameError }, { status: 400 });
      }
      const phoneError = validatePhone(input.whatsapp);
      if (phoneError) {
        return NextResponse.json({ error: phoneError }, { status: 400 });
      }

      const fullName = cleanName(input.fullName);
      const { services, appointments, specialDates } = await loadAllAdminData();

      const service = services.find(
        (item) => item.id === input.serviceId && item.active,
      );
      if (!service) {
        return NextResponse.json(
          { error: "Ese servicio ya no está disponible." },
          { status: 400 },
        );
      }
      if (service.category !== "Uñas" && input.choice !== "susan") {
        return NextResponse.json(
          { error: "Este servicio lo atiende Susan." },
          { status: 400 },
        );
      }
      if (!isSalonOpen(input.date, specialDates)) {
        return NextResponse.json(
          { error: "Ese día el salón está cerrado." },
          { status: 400 },
        );
      }

      const slots = availableSlots({
        date: input.date,
        service,
        choice: input.choice,
        appointments,
        now: bogotaNow(),
      });
      const slot = slots.find((item) => item.time === input.startTime);
      if (!slot) {
        return NextResponse.json(
          { error: "Ese horario ya no está libre. Elige otro." },
          { status: 409 },
        );
      }

      const endTime = minutesToTime(
        timeToMinutes(input.startTime) + service.durationMinutes,
      );
      const clientConflict = findOverlappingAppointment({
        appointments,
        whatsapp: input.whatsapp,
        date: input.date,
        startTime: input.startTime,
        endTime,
      });
      if (clientConflict) {
        return NextResponse.json(
          { error: formatOverlapMarker(clientConflict) },
          { status: 409 },
        );
      }

      const { data: clientData, error: clientError } = await db
        .from("clients")
        .upsert(
          { full_name: fullName, whatsapp: input.whatsapp },
          { onConflict: "whatsapp" },
        )
        .select("*")
        .single();
      if (clientError) throw new Error(clientError.message);
      const client = mapClient(clientData as ClientRow);

      const { data: apptData, error: apptError } = await db
        .from("appointments")
        .insert({
          client_id: client.id,
          client_name: client.fullName,
          client_whatsapp: client.whatsapp,
          service_id: service.id,
          service_name: service.name,
          category: service.category,
          specialist: slot.specialist,
          date: input.date,
          start_time: input.startTime,
          end_time: endTime,
          price: service.price,
          duration_minutes: service.durationMinutes,
          status: "confirmada",
        })
        .select("*")
        .single();
      if (apptError) throw new Error(apptError.message);

      return NextResponse.json({ appointment: mapAppointment(apptData as AppointmentRow) });
    }

    return NextResponse.json({ error: "Acción no reconocida." }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error en el servidor." },
      { status: 500 },
    );
  }
}
