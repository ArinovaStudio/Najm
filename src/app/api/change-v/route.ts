import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function PUT() {
  try {
    const result = await prisma.listing.updateMany({
      where: {
        price: BigInt(0),
      },
      data: {
        status: "PAUSED",
      },
    });

    return NextResponse.json({
      success: true,
      message: "Zero-price properties hidden successfully.",
      updatedCount: result.count,
    });
  } catch (error) {
    console.error("Hide zero-price listings error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to update properties.",
      },
      { status: 500 }
    );
  }
}