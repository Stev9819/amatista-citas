export function formatCOP(value: number) {
  return new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0,
  }).format(value);
}

export function formatDuration(minutes: number) {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours && rest) return `${hours} h ${rest} min`;
  if (hours) return hours === 1 ? "1 hora" : `${hours} horas`;
  return `${rest} min`;
}

export function formatTime(hhmm: string) {
  const [hourRaw, minuteRaw] = hhmm.split(":");
  const hour = Number(hourRaw);
  const minute = Number(minuteRaw);
  const suffix = hour >= 12 ? "p. m." : "a. m.";
  const hour12 = hour % 12 || 12;
  return `${hour12}:${String(minute).padStart(2, "0")} ${suffix}`;
}

export function formatPhone(digits: string) {
  if (digits.length !== 10) return digits;
  return `${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6)}`;
}

export function normalizePhone(input: string) {
  let digits = input.replace(/\D/g, "");
  if (digits.startsWith("57") && digits.length === 12) digits = digits.slice(2);
  return digits;
}

export function validatePhone(digits: string) {
  if (!/^3\d{9}$/.test(digits)) {
    return "Ingresa un WhatsApp colombiano de 10 dígitos, por ejemplo 300 123 4567.";
  }
  return null;
}

export function validateName(name: string) {
  const clean = name.trim().replace(/\s+/g, " ");
  if (clean.length < 5 || !clean.includes(" ")) {
    return "Escribe tu nombre y apellido.";
  }
  return null;
}

export function cleanName(name: string) {
  return name.trim().replace(/\s+/g, " ");
}

export function capitalize(value: string) {
  if (!value) return value;
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export function receiptCode(id: string) {
  return `AM-${id.replace(/-/g, "").slice(0, 6).toUpperCase()}`;
}
