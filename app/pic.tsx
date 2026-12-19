export function Pic({ src, label }: { src: string; label: string }) {
  return src.length === 1 ? (
    <span
      role="img"
      aria-label={label}
      className="sample"
      style={{
        backgroundPosition:
          ((2 + (Number(src) % 2)) * 100) / 3 +
          "% " +
          (Math.floor(+src / 2) * 100) / 3 +
          "%",
      }}
    />
  ) : (
    <img src={src} alt={label} />
  );
}
