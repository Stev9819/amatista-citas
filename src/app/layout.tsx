import type { Metadata, Viewport } from "next";
import { Fraunces, Outfit } from "next/font/google";
import "./globals.css";

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
});

const outfit = Outfit({
  subsets: ["latin"],
  variable: "--font-outfit",
});

export const metadata: Metadata = {
  title: "Amatista | Agenda tu cita",
  description:
    "Salón de belleza Amatista en el Barrio San Carlos, Cali. Reserva corte, uñas, cejas y tratamientos con Susan y Vanesa.",
  openGraph: {
    title: "Amatista | Salón de Belleza",
    description:
      "Agenda tu cita en el Barrio San Carlos, Cali. Reserva corte, uñas, cejas y tratamientos con Susan y Vanesa.",
    locale: "es_CO",
    type: "website",
  },
  twitter: {
    card: "summary",
    title: "Amatista | Salón de Belleza",
    description:
      "Agenda tu cita en el Barrio San Carlos, Cali. Reserva corte, uñas, cejas y tratamientos.",
  },
};

export const viewport: Viewport = {
  themeColor: "#fce7f3",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className={`${fraunces.variable} ${outfit.variable} h-full`}>
      <body className="min-h-full text-ink antialiased">{children}</body>
    </html>
  );
}