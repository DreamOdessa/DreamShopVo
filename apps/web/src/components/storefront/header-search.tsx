"use client";

import { Search, X } from "lucide-react";
import { flushSync } from "react-dom";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";

import { CatalogSearchInput } from "./catalog-search-input";

export function HeaderSearch() {
  const id = useId();
  const pathname = usePathname();
  const query = useSearchParams().toString();
  const routeKey = pathname + "?" + query;
  const [openedOn, setOpenedOn] = useState<string | null>(null);
  const open = openedOn === routeKey;
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (!open) return;
    function outside(event: PointerEvent) {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setOpenedOn(null);
    }
    document.addEventListener("pointerdown", outside);
    return () => {
      document.removeEventListener("pointerdown", outside);
    };
  }, [open]);

  function close() {
    setOpenedOn(null);
    trigger.current?.focus({ preventScroll: true });
  }

  return (
    <div className="header-search" ref={root} onKeyDown={(event) => {
      if (event.key === "Escape" && open) { event.preventDefault(); close(); }
    }}>
      <button type="button" className="icon-button header-search-toggle" ref={trigger}
        aria-label={open ? "Закрити пошук" : "Відкрити пошук"} aria-expanded={open} aria-controls={id}
        onClick={() => {
          if (open) { close(); return; }
          flushSync(() => setOpenedOn(routeKey));
          panel.current?.querySelector("input")?.focus({ preventScroll: true });
        }}>
        {open ? <X aria-hidden size={21} /> : <Search aria-hidden size={21} />}
      </button>
      <form id={id} ref={panel} className="header-search-panel" data-open={open}
        inert={!open} aria-hidden={!open} role="search" aria-label="Пошук у шапці" action="/catalog"
        onClick={(event) => {
          if (event.target instanceof Element && event.target.closest("a[href]")) setOpenedOn(null);
        }}>
        <CatalogSearchInput id={id + "-query"} label="Назва товару" placeholder="Наприклад, манго" />
        <button type="submit" aria-label="Шукати в каталозі"><Search aria-hidden size={18} /></button>
      </form>
    </div>
  );
}
