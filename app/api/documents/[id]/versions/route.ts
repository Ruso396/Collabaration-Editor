import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return new NextResponse("Unauthorized", { status: 401 });
    }

    const { id } = await params;

    const document = await prisma.document.findUnique({
      where: { id },
      include: { collaborators: true },
    });

    if (!document) {
      return new NextResponse("Not Found", { status: 404 });
    }

    const isOwner = document.ownerId === session.user.id;
    const isCollaborator = document.collaborators.some(c => c.userId === session.user.id);

    if (!isOwner && !isCollaborator) {
      return new NextResponse("Unauthorized", { status: 401 });
    }

    const versions = await prisma.documentVersion.findMany({
      where: { documentId: id },
      orderBy: { version: "desc" },
      select: {
        id: true,
        version: true,
        createdAt: true,
        content: true,
      }
    });

    const versionsWithPreview = versions.map(v => ({
      ...v,
      preview: v.content.replace(/<[^>]*>?/gm, "").substring(0, 100)
    }));

    return NextResponse.json(versionsWithPreview);
  } catch {
    return new NextResponse("Internal Error", { status: 500 });
  }
}