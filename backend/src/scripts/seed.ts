import { connectDb } from "../config/db";
import { env } from "../config/env";
import { QuoteRequest } from "../models/QuoteRequest";
import { Service } from "../models/Service";
import { User } from "../models/User";
import { WorkOrder } from "../models/WorkOrder";

async function seed() {
  await connectDb();

  console.log("Clearing collections...");
  await Promise.all([
    User.deleteMany({}),
    Service.deleteMany({}),
    QuoteRequest.deleteMany({}),
    WorkOrder.deleteMany({}),
  ]);

  const [admin, tech, client] = await User.create([
    {
      name: "Admin Triple G",
      email: "admin@tripleg.com",
      password: "Admin123!",
      role: "ADMIN",
      phone: "+1-555-0100",
      address: "Triple G HQ",
    },
    {
      name: "Carlos Técnico",
      email: "tech@tripleg.com",
      password: "Tech123!",
      role: "TECH",
      phone: "+1-555-0101",
      address: "Crew Base",
    },
    {
      name: "María Cliente",
      email: "client@tripleg.com",
      password: "Client123!",
      role: "CLIENT",
      phone: "+1-555-0102",
      address: "742 Evergreen Terrace",
    },
  ]);

  const services = await Service.create([
    {
      title: "Riego Inteligente",
      slug: "riego-inteligente",
      category: "IRRIGATION",
      description:
        "Diseño e instalación de sistemas de riego automatizado con controladores inteligentes y sensores de humedad.",
      basePrice: 1200,
      features: [
        "Controlador Wi‑Fi",
        "Zonas programables",
        "Sensores de lluvia",
        "Garantía 1 año",
      ],
      isActive: true,
    },
    {
      title: "Paisajismo Residencial",
      slug: "paisajismo-residencial",
      category: "LANDSCAPING",
      description:
        "Diseño de jardines, selección vegetal y ejecución de hardscape para propiedades residenciales y comerciales.",
      basePrice: 2500,
      features: [
        "Diseño 2D/3D",
        "Plantación premium",
        "Mulch y bordes",
        "Iluminación opcional",
      ],
      isActive: true,
    },
    {
      title: "Mantenimiento y Poda",
      slug: "mantenimiento-poda",
      category: "MAINTENANCE",
      description:
        "Planes recurrentes de poda, fertilización y revisión del sistema de riego para mantener el jardín en óptimas condiciones.",
      basePrice: 180,
      features: [
        "Visitas mensuales",
        "Poda de arbustos",
        "Revisión de aspersores",
        "Reporte fotográfico",
      ],
      isActive: true,
    },
    {
      title: "Iluminación de Jardín",
      slug: "iluminacion-jardin",
      category: "LANDSCAPING",
      description:
        "Iluminación paisajística LED de bajo voltaje para realzar fachadas, senderos y elementos ornamentales.",
      basePrice: 900,
      features: [
        "Diseño de escenas",
        "LED bajo consumo",
        "Transformador incluido",
        "Instalación certificada",
      ],
      isActive: true,
    },
  ]);

  console.log("Seed completed successfully");
  console.log({
    mongoUri: env.mongoUri,
    users: {
      admin: { email: admin.email, password: "Admin123!" },
      tech: { email: tech.email, password: "Tech123!" },
      client: { email: client.email, password: "Client123!" },
    },
    services: services.map((s) => s.slug),
  });

  process.exit(0);
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
