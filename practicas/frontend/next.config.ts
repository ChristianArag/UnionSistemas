import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Requerido para el build multi-stage de Docker (imagen mínima de producción)
  output: "standalone",
};

export default nextConfig;
