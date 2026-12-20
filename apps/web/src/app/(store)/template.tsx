import type { ReactNode } from "react";

export default function StoreRouteTemplate({ children }: { children: ReactNode }) {
  return <div className="store-route-enter">{children}</div>;
}
