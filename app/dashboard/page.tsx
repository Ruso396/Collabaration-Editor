import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import Link from "next/link";
import { FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { CreateDocumentButton } from "@/components/dashboard/CreateDocumentButton";
import { DocumentMenu } from "@/components/dashboard/DocumentMenu";

export default async function DashboardPage() {
  const session = await getServerSession(authOptions);

  if (!session?.user?.id) {
    return null;
  }

  const userId = session.user.id;

  const documents = await prisma.document.findMany({
    where: {
      OR: [
        { ownerId: userId },
        {
          collaborators: {
            some: {
              userId: userId,
            },
          },
        },
      ],
    },
    orderBy: {
      updatedAt: "desc",
    },
  });

  return (
    <div className="container mx-auto px-4 py-8 max-w-5xl">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Your Documents</h1>
          <p className="text-muted-foreground mt-1">Manage and collaborate on your files.</p>
        </div>
        <CreateDocumentButton />
      </div>

      {documents.length === 0 ? (
        <div className="text-center py-20 border rounded-lg bg-background shadow-sm">
          <div className="mx-auto h-12 w-12 text-muted-foreground/50 mb-4">
            <FileText className="h-full w-full" />
          </div>
          <h3 className="text-lg font-medium">No documents yet</h3>
          <p className="text-sm text-muted-foreground mt-1 mb-4">
            Create a new document to get started.
          </p>
          <CreateDocumentButton variant="outline" />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {documents.map((doc) => (
            <Card key={doc.id} className="flex flex-col hover:border-primary/50 transition-colors">
              <CardHeader className="pb-3 flex flex-row items-start justify-between space-y-0">
                <div>
                  <CardTitle className="text-lg flex items-start gap-2">
                    <FileText className="h-5 w-5 text-primary shrink-0 mt-0.5" />
                    <span className="truncate">{doc.title}</span>
                  </CardTitle>
                  <CardDescription className="mt-1.5">
                    Last updated {new Date(doc.updatedAt).toLocaleDateString()}
                  </CardDescription>
                </div>
                <DocumentMenu docId={doc.id} title={doc.title} isOwner={doc.ownerId === userId} />
              </CardHeader>
              <CardContent className="flex-1">
                <p className="text-sm text-muted-foreground line-clamp-3">
                  {doc.content ? doc.content.replace(/<[^>]*>?/gm, "").substring(0, 100) : "Empty document"}
                </p>
              </CardContent>
              <CardFooter className="pt-3 border-t">
                <Button asChild variant="secondary" className="w-full">
                  <Link href={`/documents/${doc.id}`}>Open Document</Link>
                </Button>
              </CardFooter>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
