import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function POST(req: Request, { params }: { params: Promise<{ id: string, versionId: string }> }) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return new NextResponse("Unauthorized", { status: 401 });
    }

    const { id, versionId } = await params;

    const document = await prisma.document.findUnique({
      where: { id },
      include: { collaborators: true },
    });

    if (!document) {
      return new NextResponse("Not Found", { status: 404 });
    }

    const isOwner = document.ownerId === session.user.id;
    const isEditor = document.collaborators.some(c => c.userId === session.user.id && (c.role === "EDITOR" || c.role === "OWNER"));

    if (!isOwner && !isEditor) {
      return new NextResponse("Unauthorized", { status: 401 });
    }

    const versionToRestore = await prisma.documentVersion.findUnique({
      where: { id: versionId },
    });

    if (!versionToRestore) {
      return new NextResponse("Version Not Found", { status: 404 });
    }

    const updatedDocument = await prisma.document.update({
      where: { id },
      data: {
        content: versionToRestore.content,
        version: document.version + 1,
      },
    });

    return NextResponse.json(updatedDocument);
  } catch {
    return new NextResponse("Internal Error", { status: 500 });
  }
}
