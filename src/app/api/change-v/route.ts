import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function PUT() {
  try {
    const updatedCount = await prisma.$executeRaw`
      UPDATE "Listing"
      SET
        "details" = COALESCE(
          CASE WHEN jsonb_typeof("details") = 'object' THEN "details" ELSE '{}'::jsonb END,
          '{}'::jsonb
        ) || jsonb_build_object(
          'priceOnCall', true,
          'priceLabel', COALESCE(
            NULLIF(btrim(CASE WHEN jsonb_typeof("details") = 'object' THEN "details"->>'priceLabel' ELSE NULL END), ''),
            'Get price on call'
          )
        ),
        "updatedAt" = NOW()
      WHERE "price" = 0
    `;

    return NextResponse.json({
      success: true,
      message:
        updatedCount === 0
          ? "No zero-price properties found."
          : 'Zero-price properties updated to "Get price on call".',
      updatedCount: Number(updatedCount),
    });
  } catch (error) {
    console.error("Update zero-price listings error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to update properties.",
      },
      { status: 500 },
    );
  }
}
