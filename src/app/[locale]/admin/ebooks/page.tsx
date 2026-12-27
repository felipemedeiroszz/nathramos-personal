import { PrivateEbooks } from "@/components/admin/content/PrivateEbooks";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { getAdminDataPage } from "@/lib/admin/data-page";
import { AdminDataControls } from "@/components/admin/AdminDataControls";
import type { Metadata } from "next";
import { setRequestLocale, getTranslations } from "next-intl/server";
import { locales } from "@/i18n/config";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth/access";
import { EbookService } from "@/services/EbookService";
import type { EbookRow } from "@/types";
import { AdminEbooksClient } from "./AdminEbooksClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Admin | Ebooks",
};

async function safe(t: any, key: string, fb: string) {
  try {
    if (t && t.has && t.has(key)) return t(key);
  } catch {}
  return fb;
}

export default async function AdminEbooksPage(
  props: {
    params: Promise<{ locale: (typeof locales)[number] }>;
    searchParams?: Promise<{
      page?: string;
      q?: string;
      published?: string;
      free?: string;
      language?: string;
    }>;
  }
) {
  const searchParams = (await props.searchParams) ?? {};
  const params = await props.params;

  const {
    locale
  } = params;

  if (!locales.includes(locale)) notFound();
  setRequestLocale(locale);
  const tAdmin = await getTranslations("admin");
  const tAdminNav = await getTranslations("adminNav");
  const tCommon = await getTranslations("common");
  const { userId } = await requireRole(["admin"], "/dashboard");

  const title = await safe(tAdminNav, "ebooks", "E-books");
  const subtitle = await safe(
    tAdmin,
    "ebooks.subtitle",
    "Gerencie a biblioteca de e-books",
  );

  const q = searchParams?.q ?? "";
  const publishedParam = searchParams?.published;
  const freeParam = searchParams?.free;
  const languageParam = searchParams?.language;

  const filters: {
    search?: string;
    is_published?: boolean;
    is_free?: boolean;
    language?: any;
    limit?: number;
  } = { limit: 50 };

  if (q && q.trim().length > 0) filters.search = q.trim();
  if (publishedParam === "1") filters.is_published = true;
  if (publishedParam === "0") filters.is_published = false;
  if (freeParam === "1") filters.is_free = true;
  if (freeParam === "0") filters.is_free = false;
  if (
    languageParam &&
    (languageParam === "pt-BR" || languageParam === "en-US")
  ) {
    filters.language = languageParam;
  }

  const pageParams = searchParams || {};
  const dataPage = await getAdminDataPage("ebooks", pageParams);
  const ebooks = dataPage.rows;

  return (
    <div className="space-y-6 w-full">
      <AdminPageHeader locale={locale} section="content">
        <h1 className="text-2xl md:text-3xl font-bold text-text">{title}</h1>
        <p className="text-sm md:text-base text-text-secondary">{subtitle}</p>
      </AdminPageHeader>

      <PrivateEbooks locale={locale} />
      <AdminDataControls
        params={pageParams}
        total={dataPage.total}
        page={dataPage.page}
        size={dataPage.size}
        locale={locale}
      />
      <AdminEbooksClient
        locale={locale}
        userId={userId}
        title={title}
        ebooks={ebooks}
        searchValue={q}
      />
    </div>
  );
}
