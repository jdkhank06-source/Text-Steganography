import { NextResponse } from "next/server";
import { extract } from "@/lib/pipeline";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const form = await request.formData();
    const file = form.get("pdf");
    const password = form.get("password");

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "A PDF file is required." }, { status: 400 });
    }
    if (typeof password !== "string") {
      return NextResponse.json({ error: "A password is required." }, { status: 400 });
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    return NextResponse.json(await extract(bytes, password));
  } catch (error) {
    return NextResponse.json({ error: (error as Error).message }, { status: 400 });
  }
}
