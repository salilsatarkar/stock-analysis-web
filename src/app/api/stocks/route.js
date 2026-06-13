import { getServerSession } from "next-auth/next";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import { NextResponse } from "next/server";
import { listStockFolders, getMocContent } from "@/services/driveService";
import { parseMocFile } from "@/services/parserService";

export async function GET() {
  const session = await getServerSession(authOptions);
  
  // Dev mode bypass: allow access if in development and Google OAuth is not set up yet
  const isDevBypass = process.env.NODE_ENV === "development" && !process.env.GOOGLE_CLIENT_ID;
  
  if (!session && !isDevBypass) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const mocText = await getMocContent();
    const categories = parseMocFile(mocText);
    
    if (categories && categories.length > 0) {
      return NextResponse.json({ isCategorized: true, categories });
    }

    // Fallback if MOC doesn't exist or has no stocks
    const folders = await listStockFolders();
    return NextResponse.json({ isCategorized: false, stocks: folders });
  } catch (error) {
    console.error("API error listing stocks:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

