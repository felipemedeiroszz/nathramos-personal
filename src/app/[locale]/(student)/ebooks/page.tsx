import { privateBooks } from "@/services/PrivateEbooks";
import type { Metadata } from "next";
import { setRequestLocale, getTranslations } from "next-intl/server";
import { locales } from "@/i18n/config";
import { notFound } from "next/navigation";
import { requireStudentPage } from "@/lib/auth/platform";
import { EbookService } from "@/services/EbookService";
import { EbookLibraryClient } from "./EbookLibraryClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Biblioteca Digital",
};

export default async function EbooksPage(props: {
  params: Promise<{ locale: (typeof locales)[number] }>;
  searchParams: Promise<{ purchase?: string }>;
}) {
  const searchParams = (await props.searchParams) ?? {};
  const params = await props.params;

  const { locale } = params;

  if (!locales.includes(locale)) notFound();
  setRequestLocale(locale);
  await getTranslations("studentPages");

  const userId = await requireStudentPage();

  const [ebooks, privateList] = await Promise.all([
    EbookService.studentLibrary(),
    privateBooks(userId).catch(() => null),
  ]);
  for (const book of privateList ?? []) {
    ebooks.unshift({
      id: book.id,
      title_pt: book.title,
      title_en: book.title,
      slug: book.id,
      language: "pt-BR",
      categories_pt: ["PDF"],
      categories_en: ["PDF"],
      is_free: true,
      price_cents: 0,
      currency: "BRL",
      accessible: true,
      has_content: true,
      privatePdf: true,
    });
  }
  const paidIds = await EbookService.getPaidEbookIds(userId);

  return (
    <>
      {!privateList && (
        <p role="alert">
          {locale === "pt-BR"
            ? "Não foi possível carregar os PDFs privados. Atualize a página."
            : "Could not load private PDFs. Refresh the page."}
        </p>
      )}
      <EbookLibraryClient
        locale={locale as "pt-BR" | "en-US"}
        ebooks={ebooks}
        paidIds={paidIds}
        purchaseStatus={searchParams?.purchase ?? null}
      />
    </>
  );
}
