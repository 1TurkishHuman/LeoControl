import { BRAND } from "../services/brand";

interface LogoProps {
  /** Daire çapı (CSS ölçüsü) */
  size?: number | string;
  /** Beyaz daire zemini göster */
  withCircle?: boolean;
  className?: string;
}

/**
 * Marka logosu — tek kaynak: assets/logo/leo-lion.png.
 * Beyaz daire CSS ile çizilir; logonun kendisinde zemin yoktur.
 */
export function Logo({ size = 200, withCircle = true, className = "" }: LogoProps) {
  const dimension = typeof size === "number" ? `${size}px` : size;

  return (
    <div
      className={[
        "flex items-center justify-center overflow-hidden",
        withCircle ? "rounded-full bg-white" : "",
        className,
      ].join(" ")}
      style={{
        width: dimension,
        height: dimension,
        padding: withCircle ? "8%" : 0,
        boxShadow: withCircle ? "0 10px 30px rgba(31,27,24,.12)" : undefined,
      }}
    >
      <img
        src={BRAND.logo}
        alt={BRAND.logoAlt}
        className="h-full w-full object-contain select-none"
        draggable={false}
      />
    </div>
  );
}
