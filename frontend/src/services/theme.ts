/**
 * Tema renkleri — JS tarafında gereken yerler için (grafik kütüphaneleri vb.).
 *
 * NEDEN: Recharts, rengi SVG *sunum özniteliği* olarak yazar
 * (fill="var(--accent)"). CSS değişkenleri sunum özniteliğinde çözümlenmez,
 * bu yüzden grafikler görünmez olur. Burada somut renk değerleri tutulur ve
 * tema değişince JS tarafı da doğru rengi alır.
 *
 * index.css içindeki tokenlarla birebir aynı olmalıdır.
 */

import type { Role } from "../services/types";

export interface ChartColors {
  accent: string;
  accentHover: string;
  grid: string;
  axis: string;
  muted: string;
  surface: string;
  border: string;
  ink: string;
  brand: string;
}

const ADMIN_COLORS: ChartColors = {
  accent: "#FB7036",
  accentHover: "#EF5F27",
  grid: "#F0E2C0",
  axis: "#F0E2C0",
  muted: "#8A7C6A",
  surface: "#FFFFFF",
  border: "#F0E2C0",
  ink: "#1F1B18",
  brand: "#BF3C26",
};

const GUEST_COLORS: ChartColors = {
  accent: "#3E9E5B",
  accentHover: "#348A4E",
  grid: "#D3E8D8",
  axis: "#D3E8D8",
  muted: "#6B8574",
  surface: "#FFFFFF",
  border: "#D3E8D8",
  ink: "#16311F",
  brand: "#2F7D4F",
};

export function chartColors(role: Role | undefined): ChartColors {
  return role === "guest" ? GUEST_COLORS : ADMIN_COLORS;
}
