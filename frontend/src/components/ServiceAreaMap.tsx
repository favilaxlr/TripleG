const cities = [
  "Lewisville",
  "Flower Mound",
  "Highland Village",
  "The Colony",
  "Carrollton",
  "Denton",
];

const mapsSearchUrl =
  "https://www.google.com/maps/search/?api=1&query=Lewisville%2C+TX";

const mapsEmbedUrl =
  "https://maps.google.com/maps?q=Lewisville%2C+Texas&z=12&output=embed";

export function ServiceAreaMap() {
  return (
    <section id="area" className="bg-ice py-16">
      <div className="mx-auto grid max-w-6xl items-center gap-12 px-6 lg:grid-cols-2">
        <div>
          <h2 className="text-3xl font-semibold tracking-tight text-primary sm:text-4xl">
            Dónde hacemos nuestros servicios
          </h2>
          <p className="mt-4 text-slate">
            Brindamos servicios de riego automatizado, paisajismo y
            mantenimiento en Lewisville, Texas y áreas cercanas.
          </p>
          <ul className="mt-6 grid grid-cols-2 gap-x-6 gap-y-2 text-sm text-carbon">
            {cities.map((city) => (
              <li key={city} className="flex items-center gap-2">
                <span
                  className="h-1.5 w-1.5 shrink-0 rounded-full bg-accent"
                  aria-hidden
                />
                {city}
              </li>
            ))}
          </ul>
          <a
            href={mapsSearchUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-8 inline-flex items-center justify-center bg-accent px-5 py-3 text-sm font-medium text-white transition hover:opacity-90"
          >
            Cómo llegar
          </a>
        </div>

        <div className="overflow-hidden rounded-xl">
          <iframe
            title="Mapa del área de servicio en Lewisville, Texas"
            src={mapsEmbedUrl}
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            className="h-[300px] w-full border-0 lg:h-[400px]"
          />
        </div>
      </div>
    </section>
  );
}
