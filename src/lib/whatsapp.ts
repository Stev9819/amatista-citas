import { SALON_WHATSAPP, specialistName } from "./config";
import type { Appointment } from "./types";
import { formatCOP, formatPhone, formatTime } from "./format";
import { formatLongDate } from "./calendar";

export function waLink(phoneWithCountry: string, text?: string) {
  const base = `https://wa.me/${phoneWithCountry}`;
  if (!text) return base;
  return `${base}?text=${encodeURIComponent(text)}`;
}

export function salonWhatsappLink(text: string) {
  return waLink(SALON_WHATSAPP, text);
}

export function clientWhatsappLink(localPhone: string, text?: string) {
  return waLink(`57${localPhone}`, text);
}

export function receiptMessage(appointment: Appointment) {
  return [
    "Hola Amatista, confirmo mi cita:",
    "",
    `Nombre: ${appointment.clientName}`,
    `WhatsApp: ${formatPhone(appointment.clientWhatsapp)}`,
    `Servicio: ${appointment.serviceName}`,
    `Especialista: ${specialistName(appointment.specialist)}`,
    `Fecha: ${formatLongDate(appointment.date)}`,
    `Hora: ${formatTime(appointment.startTime)} – ${formatTime(appointment.endTime)}`,
    `Valor: ${formatCOP(appointment.price)}`,
    "",
    "Quedo atenta. Gracias.",
  ].join("\n");
}

export const SALON_INTRO_MESSAGE =
  "Hola Amatista, quiero información sobre sus servicios.";
