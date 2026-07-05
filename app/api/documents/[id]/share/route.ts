import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return new NextResponse("Unauthorized", { status: 401 });
    }

    const { id } = await params;
    const { email, role } = await req.json();

    const document = await prisma.document.findUnique({
      where: { id },
    });

    if (!document || document.ownerId !== session.user.id) {
      return new NextResponse("Unauthorized", { status: 401 });
    }

    const userToShareWith = await prisma.user.findUnique({
      where: { email }
    });

    if (!userToShareWith) {
      return new NextResponse("User not found", { status: 404 });
    }

    await prisma.collaborator.upsert({
      where: {
        documentId_userId: {
          documentId: id,
          userId: userToShareWith.id
        }
      },
      update: { role },
      create: {
        documentId: id,
        userId: userToShareWith.id,
        role
      }
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error(error);
    return new NextResponse("Internal Error", { status: 500 });
  }
}
