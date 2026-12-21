"use client";

import {
  ArrowUp,
  BriefcaseBusiness,
  BookOpen,
  CircleUserRound,
  Heart,
  Home,
  LayoutGrid,
  Menu,
  X,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";

import { useWishlist } from "./wishlist-provider";
import { CartLink } from "./cart-link";
import { HeaderSearch } from "./header-search";

export function StoreHeaderShell() {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [isReady, setIsReady] = useState(false);
  const [showBackToTop, setShowBackToTop] = useState(false);
  const { ids } = useWishlist();
  const currentWishlistCount = ids?.size ?? 0;
  const menuToggleRef = useRef<HTMLButtonElement>(null);
  const mobileNavigationRef = useRef<HTMLElement>(null);
  const menuOverlayRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    setIsReady(true);
  }, []);

  useEffect(() => {
    if (!menuOpen) return;

    const previousOverflow = document.body.style.overflow;
    const page = mobileNavigationRef.current?.parentElement;
    const backgroundElements = page
      ? Array.from(page.children).filter(
          (element) =>
            element !== mobileNavigationRef.current &&
            element !== menuOverlayRef.current,
        )
      : [];
    const existingInertState = backgroundElements.map((element) => ({
      element,
      wasInert: element.hasAttribute("inert"),
    }));

    document.body.style.overflow = "hidden";
    backgroundElements.forEach((element) => element.setAttribute("inert", ""));

    const focusableMenuElements = () =>
      Array.from(
        mobileNavigationRef.current?.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ) ?? [],
      );

    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setMenuOpen(false);
        window.requestAnimationFrame(() => menuToggleRef.current?.focus());
        return;
      }

      if (event.key !== "Tab") return;

      const focusableElements = focusableMenuElements();
      const firstElement = focusableElements.at(0);
      const lastElement = focusableElements.at(-1);

      if (!firstElement || !lastElement) return;

      if (event.shiftKey && document.activeElement === firstElement) {
        event.preventDefault();
        lastElement.focus();
      } else if (!event.shiftKey && document.activeElement === lastElement) {
        event.preventDefault();
        firstElement.focus();
      }
    };

    window.addEventListener("keydown", closeOnEscape);
    const focusFrame = window.requestAnimationFrame(() => {
      focusableMenuElements().at(0)?.focus();
    });

    return () => {
      document.body.style.overflow = previousOverflow;
      existingInertState.forEach(({ element, wasInert }) => {
        if (!wasInert) element.removeAttribute("inert");
      });
      window.removeEventListener("keydown", closeOnEscape);
      window.cancelAnimationFrame(focusFrame);
    };
  }, [menuOpen]);

  useEffect(() => {
    let animationFrame = 0;

    const updateBackToTopVisibility = () => {
      window.cancelAnimationFrame(animationFrame);
      animationFrame = window.requestAnimationFrame(() => {
        setShowBackToTop(
          window.scrollY > Math.max(520, window.innerHeight * 0.65),
        );
      });
    };

    updateBackToTopVisibility();
    window.addEventListener("scroll", updateBackToTopVisibility, { passive: true });
    window.addEventListener("resize", updateBackToTopVisibility);

    return () => {
      window.cancelAnimationFrame(animationFrame);
      window.removeEventListener("scroll", updateBackToTopVisibility);
      window.removeEventListener("resize", updateBackToTopVisibility);
    };
  }, []);

  const closeMenu = useCallback(() => {
    setMenuOpen(false);
    window.requestAnimationFrame(() => menuToggleRef.current?.focus());
  }, []);

  const toggleMenu = useCallback(() => {
    if (menuOpen) {
      closeMenu();
      return;
    }

    setMenuOpen(true);
  }, [closeMenu, menuOpen]);

  return (
    <>
      <header className="store-header store-header-with-search">
        <div className="store-header-inner">
          <button
            aria-controls="store-mobile-navigation"
            aria-expanded={menuOpen}
            aria-label={menuOpen ? "Закрити меню" : "Відкрити меню"}
            className="store-menu-toggle"
            disabled={!isReady}
            onClick={toggleMenu}
            ref={menuToggleRef}
            type="button"
          >
            {menuOpen ? (
              <X aria-hidden size={23} />
            ) : (
              <Menu aria-hidden size={23} />
            )}
          </button>

          <Link
            className="store-logo-link"
            href="/#page-top"
            aria-label="DreamShop, головна"
          >
            <Image
              className="store-logo-icon"
              src="/small-icon.png"
              alt=""
              aria-hidden
              width={70}
              height={40}
              loading="eager"
              fetchPriority="low"
            />
            <span>DreamShop</span>
          </Link>

          <nav className="store-primary-nav" aria-label="Основна навігація">
            <Link aria-current={pathname === "/" ? "page" : undefined} href="/">
              Головна
            </Link>
            <Link
              aria-current={pathname.startsWith("/catalog") ? "page" : undefined}
              href="/catalog"
            >
              Каталог
            </Link>
            <Link aria-current={pathname.startsWith("/recipes") ? "page" : undefined} href="/recipes">
              Рецепти та ідеї подачі
            </Link>
            <Link aria-current={pathname === "/wholesale" ? "page" : undefined} href="/wholesale">
              Для бізнесу
            </Link>
          </nav>

          <div className="store-header-actions">
            <Suspense fallback={<span className="header-search-placeholder" aria-hidden />}>
              <HeaderSearch />
            </Suspense>
            <Link
              aria-label={
                currentWishlistCount
                  ? `Обране: ${currentWishlistCount} товарів`
                  : "Обране"
              }
              className="icon-button wishlist-link"
              href="/wishlist"
              title="Обране"
            >
              <Heart aria-hidden size={20} strokeWidth={1.8} />
              {currentWishlistCount ? (
                <span aria-hidden className="wishlist-count">
                  {currentWishlistCount > 99 ? "99+" : currentWishlistCount}
                </span>
              ) : null}
            </Link>
            <CartLink />
            <Link
              className="icon-button store-account-link"
              href="/account"
              title="Мій акаунт"
            >
              <CircleUserRound aria-hidden size={21} strokeWidth={1.8} />
              <span className="sr-only">Мій акаунт</span>
            </Link>
          </div>
        </div>
      </header>

      <a className="skip-link" href="#main-content">
        Перейти до основного вмісту
      </a>

      <a
        aria-hidden={!showBackToTop}
        aria-label="Повернутися на початок сторінки"
        className={`store-back-to-top${showBackToTop ? " is-visible" : ""}`}
        href="#page-top"
        onClick={(event) => {
          event.preventDefault();
          window.scrollTo({
            behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
              ? "auto"
              : "smooth",
            top: 0,
          });
        }}
        tabIndex={showBackToTop ? 0 : -1}
      >
        <ArrowUp aria-hidden size={21} strokeWidth={2} />
      </a>

      <button
        aria-label="Закрити меню"
        className={`store-menu-overlay${menuOpen ? " is-open" : ""}`}
        onClick={closeMenu}
        ref={menuOverlayRef}
        tabIndex={menuOpen ? 0 : -1}
        type="button"
      />
      <aside
        aria-hidden={!menuOpen}
        aria-labelledby="store-mobile-navigation-title"
        aria-modal="true"
        className={`store-mobile-nav${menuOpen ? " is-open" : ""}`}
        id="store-mobile-navigation"
        ref={mobileNavigationRef}
        role="dialog"
      >
        <div className="store-mobile-nav-brand">
          <Image
            src="/small-icon.png"
            alt=""
            aria-hidden
            width={70}
            height={40}
            loading="lazy"
            fetchPriority="low"
          />
          <strong id="store-mobile-navigation-title">DreamShop</strong>
          <button
            aria-label="Закрити меню"
            onClick={closeMenu}
            tabIndex={menuOpen ? 0 : -1}
            type="button"
          >
            <X aria-hidden size={22} />
          </button>
        </div>
        <Link
          aria-current={pathname === "/" ? "page" : undefined}
          href="/"
          onClick={closeMenu}
          tabIndex={menuOpen ? 0 : -1}
        >
          <Home aria-hidden size={19} />
          Головна
        </Link>
        <Link
          aria-current={pathname.startsWith("/catalog") ? "page" : undefined}
          href="/catalog"
          onClick={closeMenu}
          tabIndex={menuOpen ? 0 : -1}
        >
          <LayoutGrid aria-hidden size={19} />
          Каталог
        </Link>
        <Link href="/recipes" aria-current={pathname.startsWith("/recipes") ? "page" : undefined} onClick={closeMenu} tabIndex={menuOpen ? 0 : -1}>
          <BookOpen aria-hidden size={19} />
          Рецепти та ідеї подачі
        </Link>
        <Link href="/wholesale" aria-current={pathname === "/wholesale" ? "page" : undefined} onClick={closeMenu} tabIndex={menuOpen ? 0 : -1}>
          <BriefcaseBusiness aria-hidden size={19} />
          Для бізнесу
        </Link>
        <Link href="/wishlist" onClick={closeMenu} tabIndex={menuOpen ? 0 : -1}>
          <Heart aria-hidden size={19} />
          Обране
          {currentWishlistCount ? <span>{currentWishlistCount}</span> : null}
        </Link>
        <Link href="/account" onClick={closeMenu} tabIndex={menuOpen ? 0 : -1}>
          <CircleUserRound aria-hidden size={19} />
          Мій акаунт
        </Link>
      </aside>
    </>
  );
}
