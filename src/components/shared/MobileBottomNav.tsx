"use client";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { primaryTabs } from "@/components/student/navigation";
export function StudentTabs({
  locale,
  mobile = false,
}: {
  locale: string;
  mobile?: boolean;
}) {
  const pathname = usePathname();
  return (
    <nav
      className={
        mobile
          ? "student-bottom-nav fixed z-40 lg:hidden"
          : "student-tabs hidden lg:flex"
      }
      aria-label={
        locale === "en-US" ? "Main navigation" : "Navegação principal"
      }
    >
      {primaryTabs.map(({ path, icon: Icon, pt, en }) => {
        const href = "/" + locale + "/" + path;
        return (
          <Link
            key={path}
            href={href}
            aria-current={
              pathname === href || pathname.startsWith(href + "/")
                ? "page"
                : undefined
            }
          >
            {mobile && <Icon size={21} strokeWidth={1.6} />}
            {locale === "en-US" ? en : pt}
          </Link>
        );
      })}
    </nav>
  );
}
export function MobileBottomNav({ locale }: { locale: string }) {
  return <StudentTabs locale={locale} mobile />;
}
