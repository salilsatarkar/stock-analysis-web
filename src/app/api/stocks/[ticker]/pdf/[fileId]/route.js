import { getServerSession } from "next-auth/next";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import { NextResponse } from "next/server";
import { getFileStream } from "@/services/driveService";

export async function GET(request, { params }) {
  const session = await getServerSession(authOptions);
  
  // Dev mode bypass: allow access if in development and Google OAuth is not set up yet
  const isDevBypass = process.env.NODE_ENV === "development" && !process.env.GOOGLE_CLIENT_ID;
  
  if (!session && !isDevBypass) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { ticker, fileId } = await params;

  try {
    const stream = await getFileStream(fileId, ticker);

    // Set appropriate headers for PDF viewing in-browser
    const headers = new Headers();
    headers.set("Content-Type", "application/pdf");
    headers.set("Content-Disposition", `inline; filename="${fileId}"`);

    return new Response(stream, { headers });
  } catch (error) {
    console.error(`PDF stream error for ${ticker}/${fileId}:`, error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
