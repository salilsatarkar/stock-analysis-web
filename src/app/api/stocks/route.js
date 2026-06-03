import { getServerSession } from "next-auth/next";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import { NextResponse } from "next/server";
import { listStockFolders } from "@/services/driveService";

export async function GET() {
  const session = await getServerSession(authOptions);
  
  // Dev mode bypass: allow access if in development and Google OAuth is not set up yet
  const isDevBypass = process.env.NODE_ENV === "development" && !process.env.GOOGLE_CLIENT_ID;
  
  if (!session && !isDevBypass) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const folders = await listStockFolders();
    // Return all folders found
    return NextResponse.json(folders);
  } catch (error) {
    console.error("API error listing stocks:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
