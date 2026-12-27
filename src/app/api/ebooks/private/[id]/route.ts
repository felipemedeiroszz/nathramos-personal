import { requirePlatformUser, AccessError } from "@/lib/auth/platform";
import { downloadPdf } from "@/services/PrivateEbooks";
export const dynamic = "force-dynamic";
export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const headers = {
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
  };
  try {
    const actor = await requirePlatformUser();
    const { id } = await context.params;
    const pdf = await downloadPdf(actor.userId, id);
    return new Response(pdf, {
      headers: {
        ...headers,
        "Content-Type": "application/pdf",
        "Content-Disposition": 'attachment; filename="nath-' + id + '.pdf"',
        "Content-Length": String(pdf.size),
      },
    });
  } catch (e) {
    return Response.json(
      { error: "PDF indisponível." },
      { status: e instanceof AccessError ? e.status : 500, headers },
    );
  }
}
