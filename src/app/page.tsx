"use client";

import { useState } from "react";
import Link from "next/link";
import { Clock, MapPin, MessageCircle } from "lucide-react";
import { BookingFlow } from "@/components/BookingFlow";
import { GemMark } from "@/components/GemMark";
import { MyAppointments } from "@/components/MyAppointments";
import { SALON } from "@/lib/config";
import { dataSource } from "@/lib/store";
import { SALON_INTRO_MESSAGE, salonWhatsappLink } from "@/lib/whatsapp";

export default function HomePage() {
  const [tab, setTab] = useState<"reserva" | "citas">("reserva");

  return (
    <div className="min-h-full">
      <header className="relative overflow-hidden bg-pink-100 text-ink">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 size-72 rounded-full bg-gold/15 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -left-16 size-64 rounded-full bg-plum/10 blur-3xl"
        />

        <div className="relative mx-auto max-w-3xl px-5 py-8 sm:py-10">
          <div className="animate-fade-up flex items-center gap-3 text-gold">
            <GemMark className="animate-float-slow size-10" />
            <p className="text-xs tracking-[0.28em] uppercase">Salón de belleza</p>
          </div>

          <h1 className="animate-fade-up delay-100 mt-3 text-6xl leading-none sm:text-7xl">
            {SALON.name}
          </h1>

          <p className="animate-fade-up delay-200 mt-3 text-sm text-ink/80">
            {SALON.neighborhood}, {SALON.city}
          </p>

          <div className="animate-fade-up delay-300 mt-5 flex flex-col gap-2 text-sm text-ink/80 sm:flex-row sm:gap-6">
            <p className="flex items-center gap-2">
              <MapPin size={16} className="text-gold" />
              Carrera 33 A # 29-25 
            </p>
            <p className="flex items-center gap-2">
              <Clock size={16} className="text-gold" />
              Lun a sáb · 8:00 a. m. – 7:00 p. m.
            </p>
          </div>

          <p className="animate-fade-up delay-400 mt-3 max-w-xl text-sm leading-5 text-ink/80">
            Amatista, donde el cuidado de tus uñas se convierte en un momento de belleza y bienestar.
          </p>

          <div className="animate-fade-up delay-500 mt-5">
            <a
              href={salonWhatsappLink(SALON_INTRO_MESSAGE)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-12 items-center gap-2 rounded-full bg-gold px-5 text-sm font-semibold text-ink shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:shadow-md active:scale-95"
            >
              <MessageCircle size={18} />
              WhatsApp del salón
            </a>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-6 sm:px-5">
        {dataSource() === "local" ? (
          <p className="mb-4 text-xs text-ink/50">
            Modo de prueba: la agenda se guarda en este navegador hasta conectar Supabase.
          </p>
        ) : null}

        <div className="mb-4 grid grid-cols-2 gap-2 rounded-full bg-paper p-1 shadow-inner">
          <button
            type="button"
            onClick={() => setTab("reserva")}
            className={`h-11 rounded-full text-sm font-semibold transition-all duration-300 ${
              tab === "reserva"
                ? "bg-plum text-cream shadow-sm scale-[1.01]"
                : "text-ink/70 hover:text-ink"
            }`}
          >
            Reservar
          </button>
          <button
            type="button"
            onClick={() => setTab("citas")}
            className={`h-11 rounded-full text-sm font-semibold transition-all duration-300 ${
              tab === "citas"
                ? "bg-plum text-cream shadow-sm scale-[1.01]"
                : "text-ink/70 hover:text-ink"
            }`}
          >
            Mis citas
          </button>
        </div>

        <div key={tab} className="animate-fade-fast">
          {tab === "reserva" ? <BookingFlow /> : <MyAppointments />}
        </div>

        <footer className="mt-8 flex items-center justify-between text-xs text-ink/45">
          <p>Amatista · San Carlos, Cali</p>
          <Link
            href="/admin"
            className="font-semibold text-plum transition-opacity hover:opacity-75"
          >
            Administrar
          </Link>
        </footer>
      </main>
    </div>
  );
}