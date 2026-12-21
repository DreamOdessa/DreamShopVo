export function TrackingLink({ number }: { number: string }) {
  return (
    <a
      href={`https://tracking.novaposhta.ua/#/uk/parcel=${encodeURIComponent(number)}`}
      target="_blank"
      rel="noopener noreferrer"
    >
      Відстежити ТТН {number} ↗
    </a>
  );
}
