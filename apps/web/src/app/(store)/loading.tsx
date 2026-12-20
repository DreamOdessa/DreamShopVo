import Image from "next/image";

export default function StoreLoading() {
  return (
    <main aria-label="Завантаження сторінки" className="store-main route-loading">
      <p className="store-route-loading-status" role="status">
        <Image alt="" src="/favicon-48x48.png" width={26} height={26} />
        Завантажуємо сторінку…
      </p>
      <span aria-hidden className="store-route-loading-track" />
      <div aria-hidden className="route-loading-heading" />
      <div aria-hidden className="route-loading-grid">
        {Array.from({ length: 6 }, (_, index) => (
          <div className="route-loading-card" key={index} />
        ))}
      </div>
    </main>
  );
}
