import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import * as z from "zod";

const updateDocumentSchema = z.object({
  title: z.string().optional(),
  content: z.string().optional(),
});

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return new NextResponse("Unauthorized", { status: 401 });
    }

    const { id } = await params;

    const document = await prisma.document.findUnique({
      where: { id },
      include: {
        collaborators: true,
      },
    });

    if (!document) {
      return new NextResponse("Not Found", { status: 404 });
    }

    if (document.ownerId !== session.user.id && !document.collaborators.find(c => c.userId === session.user.id)) {
      return new NextResponse("Unauthorized", { status: 401 });
    }

    return NextResponse.json(document);
  } catch {
    return new NextResponse("Internal Error", { status: 500 });
  }
}

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return new NextResponse("Unauthorized", { status: 401 });
    }

    const { id } = await params;
    const json = await req.json();
    const body = updateDocumentSchema.parse(json);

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

    const updatedDocument = await prisma.document.update({
      where: { id },
      data: {
        title: body.title,
        content: body.content,
      },
    });

    return NextResponse.json(updatedDocument);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return new NextResponse(JSON.stringify(error.issues), { status: 422 });
    }
    return new NextResponse("Internal Error", { status: 500 });
  }
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return new NextResponse("Unauthorized", { status: 401 });
    }

    const { id } = await params;

    const document = await prisma.document.findUnique({
      where: { id },
    });

    if (!document) {
      return new NextResponse("Not Found", { status: 404 });
    }

    if (document.ownerId !== session.user.id) {
      return new NextResponse("Unauthorized", { status: 401 });
    }

    await prisma.document.delete({
      where: { id },
    });

    return new NextResponse(null, { status: 204 });
  } catch {
    return new NextResponse("Internal Error", { status: 500 });
  }
}
