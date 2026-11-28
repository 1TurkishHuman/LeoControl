/**
 * Uygulama alt bilgisi (footer).
 *
 * Her sayfada tutarlı görünmesi için tek ortak bileşen.
 * Yalnızca "LeoControl" ve "1TurkishHuman" kalın; geri kalan normal ağırlıkta.
 */
export function Footer() {
  return (
    <footer data-app-footer className="flex-none border-t border-line/60 px-3 py-1.5">
      <p className="truncate text-center text-[10.5px] leading-tight text-muted">
        © 2026 <strong className="font-bold text-ink">LeoControl</strong>
        <span className="mx-1 text-border">|</span>
        Developed by{" "}
        <strong className="font-bold text-ink">1TurkishHuman</strong>
      </p>
    </footer>
  );
}
