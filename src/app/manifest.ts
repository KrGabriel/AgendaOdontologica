import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Agenda Odontológica – Dr. Mario Krause",
    short_name: "Agenda Dr. Krause",
    description:
      "Solicitudes de turnos y agenda del Dr. Mario Krause, Jardín América.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#f6f9fc",
    theme_color: "#1d61d8",
    lang: "es-AR",
    icons: [
      {
        src: "/icons/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
      {
        src: "/icons/icon-maskable.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "maskable",
      },
    ],
    shortcuts: [
      {
        name: "Solicitar turno",
        url: "/turno",
      },
      {
        name: "Panel del administrador",
        url: "/admin",
      },
    ],
  };
}
