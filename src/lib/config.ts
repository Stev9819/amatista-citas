import type { SpecialistId } from "./types";

export const SALON = {
  name: "Amatista",
  owner: "Susan",
  neighborhood: "Barrio San Carlos",
  city: "Cali, Colombia",
};

const envWhatsapp = (process.env.NEXT_PUBLIC_SALON_WHATSAPP ?? "").replace(
  /\D/g,
  "",
);

export const SALON_WHATSAPP_IS_PLACEHOLDER = envWhatsapp.length === 0;

export const SALON_WHATSAPP = SALON_WHATSAPP_IS_PLACEHOLDER
  ? "573001112233"
  : envWhatsapp.startsWith("57")
    ? envWhatsapp
    : `57${envWhatsapp}`;

export const ADMIN_PIN = process.env.NEXT_PUBLIC_ADMIN_PIN?.trim() || "1234";

export const SUSAN_START = 8 * 60;
export const SUSAN_END = 19 * 60;
export const LUNCH_START = 12 * 60;
export const LUNCH_END = 13 * 60;
export const VANESA_START = 14 * 60;
export const VANESA_END = 19 * 60;
export const BUFFER_MINUTES = 5;
export const CANCEL_NOTICE_MINUTES = 120;
export const MAX_ADVANCE_DAYS = 90;

export const KERATIN_NOTICE =
  "La queratina se agenda con mínimo 24 horas de anticipación.";

export const SPECIAL_OPEN_SUNDAYS = [
  "2026-12-13",
  "2026-12-20",
  "2026-12-27",
];

export const SPECIALISTS: Record<
  SpecialistId,
  { name: string; role: string; hours: string }
> = {
  susan: {
    name: "Susan",
    role: "Propietaria · todas las áreas",
    hours: "8:00 a. m. – 7:00 p. m.",
  },
  vanesa: {
    name: "Vanesa",
    role: "Especialista en uñas",
    hours: "2:00 p. m. – 7:00 p. m.",
  },
};

export function specialistName(id: SpecialistId) {
  return SPECIALISTS[id].name;
}
