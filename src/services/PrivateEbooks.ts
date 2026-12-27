import "server-only";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { createServiceClientSSR } from "@/lib/supabase/server";
import { AccessError } from "@/lib/auth/platform";

// The non-UUID root is outside every user's owner-writable Storage prefix.
// Each object is one independent grant. Its name preserves the display title.
const folder = (student: string) =>
  "student-library/" + z.string().uuid().parse(student);
export const maxPdf = 4_000_000;
const storage = async () =>
  (await createServiceClientSSR()).storage.from("ebook-files");

export async function privateBooks(student: string) {
  const bucket = await storage();
  const books: { id: string; title: string }[] = [];
  for (let offset = 0; ; offset += 100) {
    const { data, error } = await bucket.list(folder(student), {
      limit: 100,
      offset,
      sortBy: { column: "name", order: "asc" },
    });
    if (error) throw error;
    for (const file of data) {
      const match = /^([a-f0-9-]{36})_([A-Za-z0-9_-]+)\.pdf$/.exec(file.name);
      if (match && file.id)
        books.push({
          id: match[1],
          title: Buffer.from(match[2], "base64url").toString("utf8"),
        });
    }
    if (data.length < 100) return books;
  }
}
function path(student: string, book: { id: string; title: string }) {
  return (
    folder(student) +
    "/" +
    book.id +
    "_" +
    Buffer.from(book.title).toString("base64url") +
    ".pdf"
  );
}
async function resolveBook(student: string, id: string) {
  const book = (await privateBooks(student)).find((b) => b.id === id);
  if (!book) throw new AccessError("PDF indisponível.", 404);
  return path(student, book);
}
export async function grantPdf(student: string, title: string, file: File) {
  if (file.size > maxPdf || file.type !== "application/pdf")
    throw new AccessError("Selecione um PDF de até 4 MB.", 400);
  const bytes = Buffer.from(await file.arrayBuffer());
  if (
    bytes.toString("ascii", 0, 5) !== "%PDF-" ||
    !bytes.subarray(-1024).includes("%%EOF")
  )
    throw new AccessError("Arquivo PDF inválido.", 400);
  const book = {
    id: randomUUID(),
    title: z.string().trim().min(1).max(100).parse(title),
  };
  const { error } = await (
    await storage()
  ).upload(path(student, book), bytes, {
    contentType: "application/pdf",
    cacheControl: "0",
    upsert: false,
  });
  if (error) throw error;
  return book;
}
export async function revokePdf(student: string, id: string) {
  const key = await resolveBook(student, id);
  const { error } = await (await storage()).move(key, "archived-" + key);
  if (error) throw error;
}
export async function downloadPdf(student: string, id: string) {
  const key = await resolveBook(student, id);
  const { data, error } = await (await storage()).download(key);
  if (error || !data) throw new AccessError("Arquivo indisponível.", 404);
  return data;
}
