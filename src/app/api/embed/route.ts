import { NextResponse } from "next/server";
import { embed } from "@/lib/pipeline";

export const runtime = "nodejs"; // node:crypto and node:zlib are not available on edge

export async function POST(request: Request) {
  try {
    const { message, password } = await request.json();

    if (typeof message !== "string" || typeof password !== "string") {
      return NextResponse.json({ error: "message and password are required." }, { status: 400 });
    }

    return NextResponse.json(await embed(message, password));
  } catch (error) {
    return NextResponse.json({ error: (error as Error).message }, { status: 400 });
  }
}
