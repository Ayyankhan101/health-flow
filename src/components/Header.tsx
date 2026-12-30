"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { Role } from "@/db/schema";
import { LANGUAGE_NAMES, translator, type CopyKey } from "@/i18n/app";
import type { Theme } from "@/lib/theme";
import { LOCALES, type Locale } from "@/packages/clinical-protocol";
import Avatar from "./Avatar";
import Icon from "./Icon";
import Logo from "./Logo";
import Menu from "./Menu";
import { send } from "./request";

export interface Notice {
  id: string;
  text: string;
  unread: boolean;
  /** The page it leads to, or null when it is only to be read. */
  href: string | null;
}

/** One notice: a link when its page can be opened, so the keyboard reaches it too. */
export function NoticeLine({ notice }: { notice: Notice }) {
  const className = "notify small inset";
  return notice.href ? (
    <Link className={className} href={notice.href}>
      {notice.text}
    </Link>
  ) : (
    <p className={className}>{notice.text}</p>
  );
}

type NavItem = { href: string; label: string };

export default function Header({
  locale,
  theme,
  user,
  notices,
}: {
  locale: Locale;
  theme: Theme;
  user: { name: string; role: Role; photo: string | null } | null;
  notices: Notice[];
}) {
  const t = translator(locale);
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  // By id: the header stays on screen while new notices, or another person, come in.
  const [seen, setSeen] = useState<string[]>([]);
  useEffect(() => setOpen(false), [pathname]);

  const patientNav: [string, CopyKey][] = [
    ["/", "navHome"],
    ["/doctors", "navDoctors"],
    ["/appointments", "navAppointments"],
    ["/records", "navRecords"],
  ];
  // A doctor's profile is in the account menu: a sixth item does not fit in the bar.
  const nav: NavItem[] =
    user?.role === "doctor"
      ? [
          { href: "/dashboard", label: "Dashboard" },
          { href: "/appointments", label: "Appointments" },
          { href: "/patients", label: "Patients" },
          { href: "/availability", label: "Availability" },
          { href: "/questions", label: "My questions" },
        ]
      : user?.role === "admin"
        ? [
            { href: "/admin", label: "Overview" },
            { href: "/admin/doctors", label: "Doctors" },
            { href: "/admin/patients", label: "Patients" },
            { href: "/admin/appointments", label: "Appointments" },
          ]
        : patientNav.map(([href, key]) => ({ href, label: t(key) }));

  const active = (href: string) =>
    href === "/" || href === "/admin" ? pathname === href : pathname.startsWith(href);

  async function choose(next: Locale) {
    await send("/api/locale", { locale: next });
    router.refresh();
  }

  async function toggleTheme() {
    await send("/api/theme", { theme: theme === "dark" ? "light" : "dark" });
    router.refresh();
  }

  async function signOut() {
    await send("/api/auth/logout", {});
    router.push("/");
    router.refresh();
  }

  const unread = notices.some((notice) => notice.unread && !seen.includes(notice.id));

  return (
    <header className="bar noprint">
      <div className={nav.length > 4 ? "wrap top full" : "wrap top"}>
        <button
          type="button"
          className="phone-menu"
          aria-label={t("menu")}
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          <Icon name="menu" />
        </button>
        <Link className="logo" href="/">
          <Logo />
        </Link>
        <nav className={open ? "open" : ""}>
          {nav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={active(item.href) ? "active" : ""}
              aria-current={active(item.href) ? "page" : undefined}
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="row user">
          <button
            type="button"
            className="circle-btn theme-toggle"
            aria-label={t(theme === "dark" ? "lightMode" : "darkMode")}
            title={t(theme === "dark" ? "lightMode" : "darkMode")}
            onClick={toggleTheme}
          >
            <Icon name={theme === "dark" ? "sun" : "moon"} />
          </button>
          <Menu
            className="language"
            label={t("language")}
            trigger={
              <>
                <Icon name="globe" />
                <span>{LANGUAGE_NAMES[locale]}</span>
                <Icon name="down" className="chev" />
              </>
            }
          >
            {LOCALES.map((entry) => (
              <button
                key={entry}
                type="button"
                className={entry === locale ? "choice" : ""}
                onClick={() => choose(entry)}
              >
                {LANGUAGE_NAMES[entry]}
                {entry === locale && <Icon name="check" />}
              </button>
            ))}
          </Menu>
          <span className="sep" />
          {user && (
            <Menu
              className="bell"
              label={t("notifications")}
              onOpen={() => {
                const shown = notices.map((notice) => notice.id);
                setSeen(shown);
                void send("/api/notifications", { shown });
              }}
              trigger={
                <>
                  <Icon name="bell" />
                  {unread && <span className="dot" />}
                </>
              }
            >
              {notices.length === 0 && (
                <p className="notify small muted">{t("noNotifications")}</p>
              )}
              {notices.map((notice) => (
                <NoticeLine key={notice.id} notice={notice} />
              ))}
            </Menu>
          )}
          {user ? (
            <Menu
              id="account"
              label={t("account")}
              trigger={
                <>
                  <Avatar name={user.name} photo={user.photo} />
                  <Icon name="down" className="chev profile-chevron" />
                </>
              }
            >
              <div className="who">
                <b>{user.name}</b>
              </div>
              {user.role !== "admin" && (
                <Link className="option" href="/profile">
                  <Icon name="profile" />
                  {t("navProfile")}
                </Link>
              )}
              <button type="button" onClick={signOut}>
                <Icon name="exit" />
                {t("signOut")}
              </button>
            </Menu>
          ) : (
            <Link className="btn mini" href="/signin">
              {t("signIn")}
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
