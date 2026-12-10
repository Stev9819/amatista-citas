import { KERATIN_NOTICE } from "./config";
import type { Category, Service } from "./types";

function serviceId(index: number) {
  return `00000000-0000-4000-8000-${String(index).padStart(12, "0")}`;
}

function item(
  index: number,
  name: string,
  category: Category,
  price: number,
  durationMinutes: number,
  keratin = false,
): Service {
  return {
    id: serviceId(index),
    name,
    category,
    price,
    durationMinutes,
    active: true,
    notice: keratin ? KERATIN_NOTICE : null,
    advanceHours: keratin ? 24 : 0,
    sortOrder: index,
  };
}

export function seedServices(): Service[] {
  return [
    // Cabello
    item(1, "Corte dama (recto, en V o UV)", "Cabello", 15000, 20),
    item(2, "Cepillado corto", "Cabello", 30000, 60),
    item(3, "Cepillado largo", "Cabello", 45000, 90),
    item(4, "Cepillado con repolarización", "Cabello", 80000, 90),
    item(23, "Tinte de cabello corto", "Cabello", 25000, 90),
    item(24, "Tinte de cabello corto con tratamiento", "Cabello", 50000, 90),
    item(25, "Tinte de cabello largo", "Cabello", 35000, 90),
    item(26, "Tinte de cabello largo con tratamiento", "Cabello", 55000, 90),

    // Uñas
    item(5, "Manicure tradicional", "Uñas", 20000, 40),
    item(6, "Manicure en semipermanente", "Uñas", 35000, 60),
    item(7, "Manicure en recubrimiento con dipping", "Uñas", 60000, 90),
    item(8, "Manicure poligel", "Uñas", 70000, 120),
    item(9, "Uñas acrílicas con postizas", "Uñas", 80000, 90),
    item(10, "Uñas acrílicas en molde", "Uñas", 95000, 120),
    item(11, "Pedicure tradicional", "Uñas", 20000, 40),
    item(12, "Pedicure semipermanente", "Uñas", 35000, 60),
    item(13, "Retiro de semipermanente", "Uñas", 6000, 15),
    item(14, "Decoraciones o diseños extra (c/u)", "Uñas", 3000, 15),
    item(15, "Combo manicure y pedicure tradicional", "Uñas", 30000, 90),
    item(16, "Combo manicure y pedicure semipermanente", "Uñas", 60000, 120),

    // Cejas y Pestañas (20 minutos)
    item(17, "Depilación de cejas con cuchilla", "Cejas y Pestañas", 6000, 20),
    item(18, "Depilación de cejas en cera", "Cejas y Pestañas", 15000, 20),
    item(19, "Depilación de cejas con cuchilla y henna", "Cejas y Pestañas", 20000, 20),
    item(20, "Depilación de cejas en cera con diseño henna", "Cejas y Pestañas", 30000, 20),
    item(27, "Pestañas punto a punto", "Cejas y Pestañas", 25000, 30),

    // Tratamientos
    item(21, "Queratina orgánica (cabello corto, 8 a.m. - 2 p.m.)", "Tratamientos", 200000, 180, true),
    item(22, "Queratina orgánica (cabello largo, 8 a.m. - 2 p.m.)", "Tratamientos", 250000, 240, true),
  ];
}

export const CATEGORY_COPY: Record<Category, string> = {
  Cabello: "Cortes y cepillados en el local",
  Uñas: "Manos, pies, sistemas y combos",
  "Cejas y Pestañas": "Depilación y diseño con Susan",
  Tratamientos: "Queratinas orgánicas (24 h antes)",
};