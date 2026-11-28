import { ArrowUpRight, MapPin } from "lucide-react";

const cities = [
  "Lewisville",
  "Flower Mound",
  "Highland Village",
  "The Colony",
  "Carrollton",
  "Denton",
  "Southlake",
  "Aubrey",
];

const mapsSearchUrl =
  "https://www.google.com/maps/search/?api=1&query=Lewisville%2C+TX";

const mapsEmbedUrl =
  "https://maps.google.com/maps?q=Lewisville%2C+Texas&z=12&output=embed";

export function ServiceAreaMap() {
  return (
    <section id="area" className="border-t border-border bg-ice py-24">
      <div className="mx-auto grid max-w-6xl items-center gap-12 px-6 lg:grid-cols-2">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-accent">
            Cobertura
          </p>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight text-primary sm:text-4xl">
            Dónde hacemos nuestros servicios
          </h2>
          <p className="mt-4 text-sm leading-relaxed text-slate">
            Brindamos servicios de riego automatizado, paisajismo y
            mantenimiento en Lewisville, Texas y áreas cercanas del metroplex.
          </p>

          <ul className="mt-6 grid grid-cols-2 gap-2.5 text-sm text-carbon">
            {cities.map((city) => (
              <li
                key={city}
                className="flex items-center gap-2 border border-border bg-white px-3.5 py-2.5"
              >
                <MapPin className="h-3.5 w-3.5 shrink-0 text-accent" />
                <span>{city}</span>
              </li>
            ))}
          </ul>

          <a
            href={mapsSearchUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-8 inline-flex items-center justify-center gap-2 bg-primary px-5 py-3 text-sm font-medium text-white transition hover:bg-primary/90"
          >
            Cómo llegar
            <ArrowUpRight className="h-4 w-4" />
          </a>
        </div>

        <div className="overflow-hidden border border-border bg-white p-1.5">
          <iframe
            title="Mapa del área de servicio en Lewisville, Texas"
            src={mapsEmbedUrl}
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            className="h-[320px] w-full border-0 lg:h-[420px]"
          />
        </div>
      </div>
    </section>
  );
}
