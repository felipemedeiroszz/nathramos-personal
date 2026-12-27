import { z } from "zod";
import {
  requirePlatformUser,
  requireManagedStudent,
  AccessError,
} from "@/lib/auth/platform";
import { StudentService } from "@/services/StudentService";
import { AuditLogService } from "@/services/AuditLogService";
import {
  grantPdf,
  privateBooks,
  revokePdf,
  maxPdf,
} from "@/services/PrivateEbooks";

export async function POST(req: Request) {
  try {
    const actor = await requirePlatformUser();
    if (actor.role !== "admin") throw new AccessError("Acesso negado.");
    if (req.headers.get("x-ebook-request") !== "admin")
      throw new AccessError("Origem inválida.");
    if (Number(req.headers.get("content-length")) > maxPdf + 50000)
      throw new AccessError("PDF acima de 4 MB.", 413);
    const form = await req.formData();
    const action = z
      .enum(["search", "list", "grant", "revoke"])
      .parse(form.get("action"));
    if (action === "search") {
      const { students } = await StudentService.listStudents({
        search: String(form.get("search") || ""),
        limit: 30,
      });
      return Response.json({
        students: students.map(({ id, full_name, email }) => ({
          id,
          full_name,
          email,
        })),
      });
    }
    const student = z.string().uuid().parse(form.get("student"));
    await requireManagedStudent(student);
    if (action === "list")
      return Response.json({ books: await privateBooks(student) });
    let id: string;
    if (action === "grant") {
      const pdf = form.get("pdf");
      if (!pdf || typeof pdf === "string")
        throw new AccessError("Selecione o PDF.", 400);
      id = (await grantPdf(student, String(form.get("title") || ""), pdf)).id;
    } else {
      id = z.string().uuid().parse(form.get("book"));
      await revokePdf(student, id);
    }
    await AuditLogService.log({
      adminId: actor.userId,
      action: "ebook." + action,
      entity_type: "ebooks",
      entity_id: id,
      details: { student_id: student },
    });
    return Response.json({ id });
  } catch (e) {
    if (e instanceof AccessError)
      return Response.json({ error: e.message }, { status: e.status });
    if (e instanceof z.ZodError)
      return Response.json({ error: "Confira os campos." }, { status: 400 });
    console.error(
      "ebook grant",
      e instanceof Error ? e.message : "storage error",
    );
    return Response.json(
      {
        error:
          "Não foi possível acessar os PDFs. Confira a biblioteca antes de repetir.",
      },
      { status: 500 },
    );
  }
}
