export const CATEGORIES = [
  "Cabello",
  "Uñas",
  "Cejas y Pestañas",
  "Tratamientos",
] as const;

export type Category = (typeof CATEGORIES)[number];

export type SpecialistId = "susan" | "vanesa";
export type SpecialistChoice = SpecialistId | "cualquiera";
export type AppointmentStatus = "confirmada" | "completada" | "cancelada";
export type DataSource = "supabase" | "local";

export type Service = {
  id: string;
  name: string;
  category: Category;
  price: number;
  durationMinutes: number;
  active: boolean;
  notice: string | null;
  advanceHours: number;
  sortOrder: number;
};

export type Client = {
  id: string;
  fullName: string;
  whatsapp: string;
  createdAt: string;
};

export type Appointment = {
  id: string;
  clientId: string;
  clientName: string;
  clientWhatsapp: string;
  serviceId: string;
  serviceName: string;
  category: Category;
  specialist: SpecialistId;
  date: string;
  startTime: string;
  endTime: string;
  price: number;
  durationMinutes: number;
  status: AppointmentStatus;
  createdAt: string;
};

export type SpecialDate = {
  date: string;
  isOpen: boolean;
  note: string;
};

export type Database = {
  services: Service[];
  clients: Client[];
  appointments: Appointment[];
  specialDates: SpecialDate[];
};

export type BookInput = {
  fullName: string;
  whatsapp: string;
  serviceId: string;
  choice: SpecialistChoice;
  date: string;
  startTime: string;
};

export type ServicePatch = Partial<
  Pick<Service, "price" | "durationMinutes" | "active">
>;
