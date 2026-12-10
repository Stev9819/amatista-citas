import { seedServices } from "./catalog";
import { addDaysISO, bogotaNow, isSalonOpen, nextOpenDate } from "./calendar";
import { supabase } from "./supabase";
import {
  availableSlots,
  canCancel,
  minutesToTime,
  timeToMinutes,
} from "./schedule";
import type {
  Appointment,
  AppointmentStatus,
  BookInput,
  Category,
  Client,
  Database,
  DataSource,
  Service,
  ServicePatch,
  SpecialDate,
  SpecialistId,
} from "./types";
import { cleanName, normalizePhone, validateName, validatePhone } from "./format";

const STORAGE_KEY = "amatista.v2";

let memory: Database | null = null;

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

function emptyDatabase(): Database {
  return { services: [], clients: [], appointments: [], specialDates: [] };
}

function createSeed(): Database {
  const services = seedServices();
  const now = new Date().toISOString();
  const today = bogotaNow().date;
  const clients: Client[] = [
    {
      id: crypto.randomUUID(),
      fullName: "María Fernanda López",
      whatsapp: "3105550101",
      createdAt: now,
    },
    {
      id: crypto.randomUUID(),
      fullName: "Camila Andrea Restrepo",
      whatsapp: "3205550199",
      createdAt: now,
    },
  ];
  const corte = services.find((service) => service.name === "Corte dama");
  const manicure = services.find(
    (service) => service.name === "Manicure semipermanente",
  );
  const hydration = services.find(
    (service) => service.name === "Hidratación profunda",
  );
  const upcoming = nextOpenDate(today, [], false) ?? addDaysISO(today, 1);
  const appointments: Appointment[] = [];
  if (corte) {
    appointments.push(
      buildAppointment(clients[0], corte, "susan", upcoming, "09:00", "confirmada"),
    );
  }
  if (manicure) {
    appointments.push(
      buildAppointment(
        clients[1],
        manicure,
        "vanesa",
        upcoming,
        "15:00",
        "confirmada",
      ),
    );
  }
  if (hydration) {
    appointments.push(
      buildAppointment(
        clients[0],
        hydration,
        "susan",
        addDaysISO(today, -5),
        "10:00",
        "completada",
      ),
    );
  }
  return { services, clients, appointments, specialDates: [] };
}

function buildAppointment(
  client: Client,
  service: Service,
  specialist: SpecialistId,
  date: string,
  startTime: string,
  status: AppointmentStatus,
): Appointment {
  return {
    id: crypto.randomUUID(),
    clientId: client.id,
    clientName: client.fullName,
    clientWhatsapp: client.whatsapp,
    serviceId: service.id,
    serviceName: service.name,
    category: service.category,
    specialist,
    date,
    startTime,
    endTime: minutesToTime(timeToMinutes(startTime) + service.durationMinutes),
    price: service.price,
    durationMinutes: service.durationMinutes,
    status,
    createdAt: new Date().toISOString(),
  };
}

function readLocal(): Database {
  if (memory) return memory;
  if (typeof window === "undefined") {
    memory = emptyDatabase();
    return memory;
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      memory = JSON.parse(raw) as Database;
      return memory;
    }
  } catch {
    memory = null;
  }
  memory = createSeed();
  persistLocal(memory);
  return memory;
}

function persistLocal(database: Database) {
  memory = database;
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(database));
  } catch {
    memory = database;
  }
}

function updateLocal(change: (database: Database) => void) {
  const next = structuredClone(readLocal());
  change(next);
  persistLocal(next);
  return next;
}

export function dataSource(): DataSource {
  return supabase ? "supabase" : "local";
}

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

async function remoteServices() {
  const client = supabase;
  if (!client) return [];
  const { data, error } = await client
    .from("services")
    .select("*")
    .order("sort_order");
  if (error) throw new Error(error.message);
  const rows = (data ?? []) as ServiceRow[];
  if (rows.length > 0) return rows.map(mapService);
  const seed = seedServices();
  const inserted = await client.from("services").insert(seed.map(serviceToRow));
  if (inserted.error) throw new Error(inserted.error.message);
  return seed;
}

export async function getServices() {
  if (supabase) return remoteServices();
  return structuredClone(readLocal().services).sort(
    (left, right) => left.sortOrder - right.sortOrder,
  );
}

export async function getClients() {
  if (supabase) {
    const { data, error } = await supabase
      .from("clients")
      .select("*")
      .order("full_name");
    if (error) throw new Error(error.message);
    return ((data ?? []) as ClientRow[]).map(mapClient);
  }
  return structuredClone(readLocal().clients).sort((left, right) =>
    left.fullName.localeCompare(right.fullName, "es"),
  );
}

export async function getAppointments() {
  if (supabase) {
    const { data, error } = await supabase
      .from("appointments")
      .select("*")
      .order("date")
      .order("start_time");
    if (error) throw new Error(error.message);
    return ((data ?? []) as AppointmentRow[]).map(mapAppointment);
  }
  return structuredClone(readLocal().appointments).sort((left, right) =>
    `${left.date}${left.startTime}`.localeCompare(`${right.date}${right.startTime}`),
  );
}

export async function getSpecialDates() {
  if (supabase) {
    const { data, error } = await supabase
      .from("special_dates")
      .select("*")
      .order("date");
    if (error) throw new Error(error.message);
    return ((data ?? []) as SpecialDateRow[]).map(mapSpecial);
  }
  return structuredClone(readLocal().specialDates).sort((left, right) =>
    left.date.localeCompare(right.date),
  );
}

async function upsertRemoteClient(fullName: string, whatsapp: string) {
  const client = supabase;
  if (!client) throw new Error("Supabase no está configurado.");
  const { data, error } = await client
    .from("clients")
    .upsert(
      { full_name: fullName, whatsapp },
      { onConflict: "whatsapp" },
    )
    .select("*")
    .single();
  if (error) throw new Error(error.message);
  return mapClient(data as ClientRow);
}

export async function bookAppointment(input: BookInput) {
  const nameError = validateName(input.fullName);
  if (nameError) throw new Error(nameError);
  const phoneError = validatePhone(input.whatsapp);
  if (phoneError) throw new Error(phoneError);

  const fullName = cleanName(input.fullName);
  const services = await getServices();
  const service = services.find(
    (item) => item.id === input.serviceId && item.active,
  );
  if (!service) throw new Error("Ese servicio ya no está disponible.");
  if (service.category !== "Uñas" && input.choice !== "susan") {
    throw new Error("Este servicio lo atiende Susan.");
  }

  const specials = await getSpecialDates();
  if (!isSalonOpen(input.date, specials)) {
    throw new Error("Ese día el salón está cerrado.");
  }

  const appointments = await getAppointments();
  const slots = availableSlots({
    date: input.date,
    service,
    choice: input.choice,
    appointments,
    now: bogotaNow(),
  });
  const slot = slots.find((item) => item.time === input.startTime);
  if (!slot) {
    throw new Error("Ese horario ya no está libre. Elige otro.");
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
    throw new Error(formatOverlapMarker(clientConflict));
  }

  if (supabase) {
    const client = await upsertRemoteClient(fullName, input.whatsapp);
    const row = {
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
    };
    const { data, error } = await supabase
      .from("appointments")
      .insert(row)
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return mapAppointment(data as AppointmentRow);
  }

  let saved: Appointment | null = null;
  updateLocal((database) => {
    const localConflict = findOverlappingAppointment({
      appointments: database.appointments,
      whatsapp: input.whatsapp,
      date: input.date,
      startTime: input.startTime,
      endTime,
    });
    if (localConflict) {
      throw new Error(formatOverlapMarker(localConflict));
    }

    let client = database.clients.find(
      (item) => item.whatsapp === input.whatsapp,
    );
    if (client) {
      client.fullName = fullName;
    } else {
      client = {
        id: crypto.randomUUID(),
        fullName,
        whatsapp: input.whatsapp,
        createdAt: new Date().toISOString(),
      };
      database.clients.push(client);
    }
    saved = buildAppointment(
      client,
      service,
      slot.specialist,
      input.date,
      input.startTime,
      "confirmada",
    );
    database.appointments.push(saved);
  });
  if (!saved) throw new Error("No se pudo guardar la cita.");
  return saved;
}

export async function updateAppointmentStatus(
  id: string,
  status: AppointmentStatus,
) {
  const appointments = await getAppointments();
  const current = appointments.find((item) => item.id === id);
  if (!current) throw new Error("No encontramos esa cita.");

  if (status === "confirmada" && current.status === "cancelada") {
    const service = (await getServices()).find(
      (item) => item.id === current.serviceId,
    );
    if (!service) throw new Error("El servicio de esta cita ya no existe.");
    const slots = availableSlots({
      date: current.date,
      service: { ...service, advanceHours: 0, durationMinutes: current.durationMinutes },
      choice: current.specialist,
      appointments,
      now: { date: "1970-01-01", minutes: 0 },
      ignoreId: current.id,
    });
    if (!slots.some((slot) => slot.time === current.startTime)) {
      throw new Error("Ese horario ya está ocupado y no se puede reactivar.");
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
      throw new Error(
        `La clienta ya tiene otra cita ese día (${clientConflict.startTime} – ${clientConflict.endTime}).`,
      );
    }
  }

  if (supabase) {
    const { error } = await supabase
      .from("appointments")
      .update({ status })
      .eq("id", id);
    if (error) throw new Error(error.message);
    return;
  }

  updateLocal((database) => {
    const appointment = database.appointments.find((item) => item.id === id);
    if (appointment) appointment.status = status;
  });
}

export async function cancelAppointmentAsClient(id: string) {
  const appointment = (await getAppointments()).find((item) => item.id === id);
  if (!appointment) throw new Error("No encontramos esa cita.");
  if (!canCancel(appointment, bogotaNow())) {
    throw new Error(
      "Solo puedes cancelar con al menos 2 horas de anticipación.",
    );
  }
  await updateAppointmentStatus(id, "cancelada");
}

export async function updateService(id: string, patch: ServicePatch) {
  if (
    patch.price !== undefined &&
    (!Number.isInteger(patch.price) || patch.price < 1000)
  ) {
    throw new Error("El precio debe ser un valor en pesos, mínimo 1.000.");
  }
  if (
    patch.durationMinutes !== undefined &&
    (!Number.isInteger(patch.durationMinutes) ||
      patch.durationMinutes < 15 ||
      patch.durationMinutes > 360)
  ) {
    throw new Error("La duración debe estar entre 15 y 360 minutos.");
  }

  if (supabase) {
    const row: Record<string, number | boolean> = {};
    if (patch.price !== undefined) row.price = patch.price;
    if (patch.durationMinutes !== undefined) {
      row.duration_minutes = patch.durationMinutes;
    }
    if (patch.active !== undefined) row.active = patch.active;
    const { error } = await supabase.from("services").update(row).eq("id", id);
    if (error) throw new Error(error.message);
    return;
  }

  updateLocal((database) => {
    const service = database.services.find((item) => item.id === id);
    if (!service) return;
    if (patch.price !== undefined) service.price = patch.price;
    if (patch.durationMinutes !== undefined) {
      service.durationMinutes = patch.durationMinutes;
    }
    if (patch.active !== undefined) service.active = patch.active;
  });
}

export async function upsertSpecialDate(
  date: string,
  isOpen: boolean,
  note: string,
) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw new Error("Elige una fecha válida.");
  }
  if (supabase) {
    const { error } = await supabase.from("special_dates").upsert({
      date,
      is_open: isOpen,
      note: note.trim(),
    });
    if (error) throw new Error(error.message);
    return;
  }
  updateLocal((database) => {
    const current = database.specialDates.find((item) => item.date === date);
    if (current) {
      current.isOpen = isOpen;
      current.note = note.trim();
      return;
    }
    database.specialDates.push({ date, isOpen, note: note.trim() });
  });
}

export async function removeSpecialDate(date: string) {
  if (supabase) {
    const { error } = await supabase
      .from("special_dates")
      .delete()
      .eq("date", date);
    if (error) throw new Error(error.message);
    return;
  }
  updateLocal((database) => {
    database.specialDates = database.specialDates.filter(
      (item) => item.date !== date,
    );
  });
}