import { displayedPrice } from "../../lib/account-pricing";

const formatPrice = new Intl.NumberFormat("uk-UA", {
  currency: "UAH",
  maximumFractionDigits: 2,
  style: "currency",
});

export function ProductPrice({ price, originalPrice, percent, excluded }: {
  price: number;
  originalPrice: number | null;
  percent: number;
  excluded: boolean;
}) {
  const { current, previous } = displayedPrice(price, originalPrice, percent, excluded);
  return <>
    <strong><span className="sr-only">{previous === null ? "Ціна: " : "Нова ціна: "}</span>{formatPrice.format(current)}</strong>
    {previous === null ? null : <del><span className="sr-only">Попередня ціна: </span>{formatPrice.format(previous)}</del>}
  </>;
}
