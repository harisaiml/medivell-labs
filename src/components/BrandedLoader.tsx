type BrandedLoaderProps = {
  message: string;
  compact?: boolean;
};

export function BrandedLoader({ message, compact = false }: BrandedLoaderProps) {
  return (
    <div className={`branded-loader${compact ? " branded-loader-compact" : ""}`} role="status" aria-live="polite" aria-atomic="true">
      <svg className="branded-loader-mark" viewBox="0 0 120 64" aria-hidden="true" focusable="false">
        <path d="M60 32C48 18 38 10 26 10a22 22 0 1 0 0 44c12 0 22-8 34-22Zm0 0c12 14 22 22 34 22a22 22 0 1 0 0-44c-12 0-22 8-34 22Z" />
      </svg>
      {!compact && <span className="branded-loader-kicker">MEDIVELL LABS / AGENCYOS</span>}
      <span className="branded-loader-message">{message}</span>
      {!compact && <span className="branded-loader-track" aria-hidden="true"><span /></span>}
    </div>
  );
}
