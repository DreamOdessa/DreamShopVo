import { ArrowLeft } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";

import { AdminNavigation } from "./admin-navigation";

export function AdminWorkspace({ active, title, children }: {
  active: "catalog" | "customers";
  title: string;
  children: ReactNode;
}) {
  return (
    <main className="admin-page">
      <header className="admin-header">
        <Image className="admin-logo" src="/logo-name.PNG" alt="DreamShop" width={180} height={144} />
        <div className="admin-header-title"><span>Адмін-панель</span><strong>{title}</strong></div>
        <Link className="icon-button" href="/account" aria-label="До акаунта">
          <ArrowLeft aria-hidden size={20} />
        </Link>
      </header>
      <div className="admin-layout">
        <AdminNavigation active={active} />
        <div className="admin-content admin-settings">{children}</div>
      </div>
    </main>
  );
}
