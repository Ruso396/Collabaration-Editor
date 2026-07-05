import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

interface SyncOperation {
  content?: string;
  timestamp?: number;
}

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return new NextResponse("Unauthorized", { status: 401 });
    }

    const { id } = await params;
    const { operations } = await req.json();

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

    const sortedOps = (operations as SyncOperation[])
      .filter((op): op is SyncOperation => op && (op.content !== undefined || op.timestamp !== undefined))
      .sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));

    const latestOp = sortedOps[sortedOps.length - 1];
    const mergedContent = latestOp?.content ?? document.content ?? "";
    const newVersion = document.version + 1;

    for (const op of operations) {
      await prisma.syncQueue.create({
        data: {
          documentId: id,
          userId: session.user.id,
          operation: JSON.stringify(op),
          version: newVersion
        }
      });
    }

    await prisma.document.update({
      where: { id },
      data: {
        content: mergedContent,
        version: newVersion,
      }
    });

    await prisma.documentVersion.create({
      data: {
        documentId: id,
        content: mergedContent,
        version: newVersion,
      }
    });

    return NextResponse.json({ success: true, version: newVersion, content: mergedContent });
  } catch (error) {
    console.error("Sync error:", error);
    return new NextResponse("Internal Error", { status: 500 });
  }
}

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return new NextResponse("Unauthorized", { status: 401 });
    }

    const { id } = await params;
    const url = new URL(req.url);
    const clientVersion = parseInt(url.searchParams.get("version") || "0");

    const document = await prisma.document.findUnique({
      where: { id },
    });

    if (!document) {
      return new NextResponse("Not Found", { status: 404 });
    }

    if (document.version > clientVersion) {
      return NextResponse.json({
        needsUpdate: true,
        content: document.content,
        version: document.version
      });
    }

    return NextResponse.json({ needsUpdate: false });
  } catch {
    return new NextResponse("Internal Error", { status: 500 });
  }
}