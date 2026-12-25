"use client";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { Menu, Sun, Moon, Globe2, ChevronDown } from "lucide-react";
import { useState, useEffect } from "react";
import { MaisDrawer } from "./MaisDrawer";
import { StudentTabs } from "./MobileBottomNav";
import { MentorshipUnreadBadge } from "./MentorshipUnreadBadge";
import { NotificationBell } from "./NotificationBell";
import { Avatar } from "@/components/ui/Avatar";
import type { StudentTheme } from "./StudentLayoutClient";
export function StudentHeader({
  theme,
  onThemeChange,
  locale,
  firstName,
  photoUrl,
}: {
  theme: StudentTheme;
  onThemeChange: (theme: StudentTheme) => void;
  locale: string;
  firstName?: string | null;
  photoUrl?: string | null;
}) {
  const pathname = usePathname(),
    router = useRouter(),
    en = locale === "en-US";
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [pathname]);
  return (
    <>
      <header className="student-topbar relative z-30 flex items-center justify-between gap-2">
        <StudentTabs locale={locale} />
        <Link
          href={`/${locale}/dashboard`}
          className="flex min-w-0 items-center gap-2 text-sm font-medium lg:hidden"
        >
          <Image
            src="/logo.png"
            alt=""
            width={48}
            height={40}
            className="h-10 w-12 object-contain grayscale"
            priority
          />
          <span className="truncate">Nath Ramos</span>
        </Link>
        <div className="student-tools flex shrink-0 items-center gap-2">
          <div
            className="student-theme"
            role="group"
            aria-label={en ? "App theme" : "Tema do app"}
          >
            <button
              type="button"
              aria-label={en ? "Dark theme" : "Tema escuro"}
              aria-pressed={theme === "dark"}
              onClick={() => onThemeChange("dark")}
            >
              <Moon size={19} />
            </button>
            <button
              type="button"
              aria-label={en ? "Light theme" : "Tema claro"}
              aria-pressed={theme === "light"}
              onClick={() => onThemeChange("light")}
            >
              <Sun size={19} />
            </button>
          </div>
          <label className="hidden items-center gap-1.5 text-zinc-500 xl:flex">
            <Globe2 size={14} />
            <select
              value={locale}
              aria-label={en ? "Language" : "Idioma"}
              onChange={(e) => {
                const parts = pathname.split("/").filter(Boolean);
                parts[0] = e.target.value;
                router.push("/" + parts.join("/") + window.location.search);
              }}
              className="max-w-16 bg-transparent text-[10px] outline-none"
            >
              <option value="pt-BR" className="bg-surface">
                PT-BR
              </option>
              <option value="en-US" className="bg-surface">
                EN-US
              </option>
            </select>
          </label>
          <NotificationBell
            locale={locale}
            namespace="studentNotifications"
            viewAllHref={`/${locale}/notificacoes`}
          />
          <Link
            href={`/${locale}/account`}
            aria-label={en ? "Open my profile" : "Abrir meu perfil"}
            className="hidden lg:flex items-center gap-2 border-l border-white/10 pl-3"
          >
            <Avatar
              src={photoUrl || undefined}
              alt={firstName || (en ? "Profile" : "Perfil")}
              fallback={firstName?.[0] || "N"}
              size="sm"
            />
            <ChevronDown size={16} className="hidden lg:block" />
          </Link>
          <button
            className="relative grid h-10 w-10 place-items-center rounded-full border lg:hidden"
            aria-expanded={open}
            aria-label={en ? "More options" : "Mais opções"}
            onClick={() => setOpen(true)}
          >
            <Menu size={18} />
            <span className="absolute -right-1 -top-1">
              <MentorshipUnreadBadge side="student" locale={locale} />
            </span>
          </button>
        </div>
      </header>
      <MaisDrawer
        locale={locale}
        isOpen={open}
        onClose={() => setOpen(false)}
      />
    </>
  );
}
