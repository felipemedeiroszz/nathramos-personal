"use client";
import { useState } from "react";
import { LockKeyhole } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Card, CardContent } from "@/components/ui/Card";

type Student = { id: string; full_name: string; email?: string };
type Book = { id: string; title: string };
export function PrivateEbooks({ locale }: { locale: string }) {
  const l = (pt: string, en: string) => (locale === "pt-BR" ? pt : en);
  const [students, setStudents] = useState<Student[]>([]);
  const [student, setStudent] = useState<Student>();
  const [books, setBooks] = useState<Book[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);
  async function request(
    action: string,
    data = new FormData(),
    target = student,
  ) {
    data.set("action", action);
    if (target) data.set("student", target.id);
    const res = await fetch("/api/admin/ebook-grants", {
      method: "POST",
      body: data,
      headers: { "x-ebook-request": "admin" },
    });
    const body = await res.json();
    if (!res.ok)
      throw new Error(body.error || l("Falha na operação.", "Request failed."));
    return body;
  }
  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setMessage("");
    setError("");
    try {
      await fn();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : l("Tente novamente.", "Try again."),
      );
    } finally {
      setBusy(false);
    }
  }
  async function search(data = new FormData()) {
    setStudent(undefined);
    setBooks([]);
    setStudents([]);
    const { students } = await request("search", data);
    setStudents(students);
    if (!students.length)
      setMessage(l("Nenhum aluno encontrado.", "No students found."));
  }
  return (
    <Card>
      <CardContent className="space-y-4 pt-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-semibold text-text">
              <LockKeyhole size={18} />
              {l("E-books privados", "Private e-books")}
            </h2>
            <p className="text-sm text-text-secondary">
              {l(
                "Libere um PDF só para o aluno escolhido, sem publicar no catálogo.",
                "Share a PDF with one student without publishing it in the catalog.",
              )}
            </p>
          </div>
          <Button
            disabled={busy}
            onClick={() => {
              setOpen(!open);
              if (!open) void run(() => search());
            }}
          >
            {open
              ? l("Fechar", "Close")
              : l("Gerenciar acessos", "Manage access")}
          </Button>
        </div>
        {open && (
          <fieldset disabled={busy} className="min-w-0 space-y-4">
            <form
              className="flex flex-wrap gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                const data = new FormData(e.currentTarget);
                void run(() => search(data));
              }}
            >
              <div className="min-w-0 flex-1">
                <Input
                  name="search"
                  aria-label={l("Buscar aluno", "Search students")}
                  placeholder={l("Nome ou e-mail", "Name or email")}
                />
              </div>
              <Button type="submit" variant="secondary">
                {l("Buscar aluno", "Find student")}
              </Button>
            </form>
            {students.length > 0 && (
              <label className="block text-sm text-text">
                {l("Aluno", "Student")}
                <select
                  aria-label={l("Destinatário", "Recipient")}
                  className="mt-1 block w-full rounded-xl border border-border bg-surface px-3 py-3 text-text"
                  value={student?.id || ""}
                  onChange={(e) => {
                    const target = students.find(
                      (s) => s.id === e.target.value,
                    );
                    setStudent(target);
                    setBooks([]);
                    setMessage("");
                    setError("");
                    if (target)
                      void run(async () =>
                        setBooks(
                          (await request("list", new FormData(), target)).books,
                        ),
                      );
                  }}
                >
                  <option value="">
                    {l("Selecione um aluno", "Select a student")}
                  </option>
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.full_name} · {s.email || s.id}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {student && (
              <div key={student.id} className="space-y-4">
                <form
                  className="grid gap-3 rounded-xl border border-border p-4"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const form = e.currentTarget;
                    const data = new FormData(form);
                    void run(async () => {
                      const pdf = data.get("pdf") as File;
                      if (pdf.size > 4000000)
                        throw new Error(
                          l("O limite é 4 MB.", "Maximum size is 4 MB."),
                        );
                      const { id } = await request("grant", data);
                      setBooks([
                        ...books,
                        { id, title: String(data.get("title")).trim() },
                      ]);
                      form.reset();
                      setMessage(
                        l("PDF liberado para ", "PDF shared with ") +
                          student.full_name,
                      );
                    });
                  }}
                >
                  <label className="text-sm text-text">
                    {l("Título do e-book", "E-book title")}
                    <Input
                      name="title"
                      required
                      maxLength={100}
                      pattern=".*\S.*"
                    />
                  </label>
                  <label className="text-sm text-text">
                    {l("Arquivo PDF (até 4 MB)", "PDF file (up to 4 MB)")}
                    <input
                      className="mt-2 block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-primary/10 file:px-3 file:py-2 file:text-text"
                      type="file"
                      name="pdf"
                      accept="application/pdf,.pdf"
                      required
                    />
                  </label>
                  <Button type="submit" className="justify-self-start">
                    {l("Liberar PDF", "Share PDF")}
                  </Button>
                </form>
                <h3 className="text-sm font-semibold text-text">
                  {l("PDFs liberados", "Shared PDFs")} ({books.length})
                </h3>
                {books.map((book) => (
                  <div
                    key={book.id}
                    className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-sm text-text"
                  >
                    <span className="break-all">{book.title}</span>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        if (
                          !confirm(
                            l(
                              "Revogar o acesso a este PDF?",
                              "Revoke access to this PDF?",
                            ),
                          )
                        )
                          return;
                        void run(async () => {
                          const data = new FormData();
                          data.set("book", book.id);
                          await request("revoke", data);
                          setBooks(books.filter((b) => b.id !== book.id));
                          setMessage(l("Acesso revogado.", "Access revoked."));
                        });
                      }}
                    >
                      {l("Revogar acesso", "Revoke access")}
                    </Button>
                  </div>
                ))}
              </div>
            )}
            {error && (
              <p role="alert" className="text-sm text-red-500">
                {error}
              </p>
            )}
            <p role="status" className="text-sm text-text">
              {busy ? l("Aguarde…", "Please wait…") : message}
            </p>
          </fieldset>
        )}
      </CardContent>
    </Card>
  );
}
