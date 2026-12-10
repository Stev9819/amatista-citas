# Amatista · Sistema de Agendamiento de Citas

Plataforma web de autogestión de reservas desarrollada para el **Salón de Belleza Amatista** (Barrio San Carlos, Cali, Colombia). Permite a las clientas consultar disponibilidad en tiempo real, agendar múltiples servicios y gestionar o cancelar sus citas de forma autónoma.

🔗 **Demo en vivo:** [https://amatista-citas.vercel.app](https://amatista-citas.vercel.app)

---

## ✨ Características principales

- **Cálculo inteligente de disponibilidad:** Generación dinámica de franjas horarias en intervalos de 5 minutos respetando la jornada laboral (8:00 a. m. – 7:00 p. m.), turnos por especialista y tiempos obligatorios de desinfección (5 minutos) entre servicios.
- **Autogestión de citas ("Mis citas"):** Consulta de reservas próximas mediante número de WhatsApp, ordenamiento cronológico automático y cancelación individual con validación de antelación mínima (2 horas).
- **Soporte para múltiples reservas:** Permite agendar distintos servicios en una misma jornada sin solapamientos en la agenda de las especialistas.
- **Integración directa con WhatsApp:** Enlaces preconfigurados para atención rápida con el salón y confirmación de datos.
- **Panel administrativo (`/admin`):** Vista dedicada para el control y seguimiento de la agenda del salón.
- **Diseño responsivo y accesible:** Interfaz optimizada para dispositivos móviles y escritorio con transiciones suaves y tipografía personalizada.

---

## 🛠️ Tecnologías utilizadas

- **Framework:** Next.js (App Router)
- **Lenguaje:** TypeScript
- **Librería UI:** React
- **Estilos:** Tailwind CSS
- **Iconografía:** Lucide React
- **Despliegue:** Vercel

---

## 📂 Estructura del proyecto

```text
src/
├── app/
│   ├── admin/          # Panel de administración de citas
│   ├── globals.css     # Variables de tema, estilos base y animaciones
│   ├── layout.tsx      # Metadatos SEO, OpenGraph y tipografías
│   └── page.tsx        # Página principal (Reservar / Mis citas)
├── components/
│   ├── BookingFlow.tsx     # Flujo paso a paso de reserva
│   ├── MyAppointments.tsx  # Consulta y cancelación de citas por cliente
│   ├── GemMark.tsx         # Identidad visual del salón
│   └── ui.tsx              # Componentes reutilizables de interfaz
└── lib/
    ├── calendar.ts     # Manejo de fechas y zona horaria (America/Bogota)
    ├── config.ts       # Configuración del salón, especialistas y servicios
    ├── format.ts       # Formateo de moneda (COP), horas y teléfonos
    ├── schedule.ts     # Lógica de disponibilidad, bloques y desinfección
    ├── store.ts        # Persistencia de datos (almacenamiento local / backend)
    ├── types.ts        # Definiciones de tipos TypeScript
    └── whatsapp.ts     # Generación de enlaces y mensajes de WhatsApp
```

---

## 🚀 Instalación y ejecución local

1. **Clona este repositorio:**
   ```bash
   git clone [https://github.com/Stev9819/amatista-citas.git](https://github.com/Stev9819/amatista-citas.git)
   cd amatista-citas
   ```

2. **Instala las dependencias:**
   ```bash
   npm install
   ```

3. **Inicia el servidor de desarrollo:**
   ```bash
   npm run dev
   ```

4. Abre [http://localhost:3000](http://localhost:3000) en tu navegador.

---

## 📌 Próximas mejoras planificadas

- Conexión persistente con base de datos en la nube (Supabase) para sincronización multi-dispositivo.
- Recordatorios automáticos y notificaciones de confirmación.