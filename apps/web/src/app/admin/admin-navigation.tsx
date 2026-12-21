import {
  LayoutDashboard,
  PackageOpen,
  ShoppingBag,
  UsersRound,
} from "lucide-react";
import Link from "next/link";
import styles from "./operations.module.css";

type AdminNavigationProps = {
  active: "catalog" | "customers" | "dashboard" | "orders";
};

export function AdminNavigation({ active }: AdminNavigationProps) {
  return (
    <nav aria-label="Адміністративна навігація" className={`admin-nav ${styles.navigation}`}>
      <Link
        aria-current={active === "dashboard" ? "page" : undefined}
        href="/admin/dashboard"
      >
        <LayoutDashboard aria-hidden size={18} strokeWidth={1.8} />
        Огляд
      </Link>
      <Link aria-current={active === "catalog" ? "page" : undefined} href="/admin">
        <PackageOpen aria-hidden size={18} strokeWidth={1.8} />
        Каталог
      </Link>
      <Link
        aria-current={active === "orders" ? "page" : undefined}
        href="/admin/orders"
      >
        <ShoppingBag aria-hidden size={18} strokeWidth={1.8} />
        Замовлення
      </Link>
      <Link
        aria-current={active === "customers" ? "page" : undefined}
        href="/admin/customers"
      >
        <UsersRound aria-hidden size={18} strokeWidth={1.8} />
        Клієнти
      </Link>
    </nav>
  );
}
