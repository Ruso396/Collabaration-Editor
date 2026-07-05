"use client";

import { useEffect, useState, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { History, RotateCcw, Eye } from "lucide-react";

interface Version {
  id: string;
  version: number;
  createdAt: string;
  preview: string;
}

export function VersionHistory({ documentId, readOnly }: { documentId: string, readOnly: boolean }) {
  const [versions, setVersions] = useState<Version[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [previewVersion, setPreviewVersion] = useState<number | null>(null);

  const fetchVersions = useCallback(() => {
    fetch(`/api/documents/${documentId}/versions`)
      .then(res => res.ok ? res.json() : [])
      .then(setVersions)
      .catch(console.error);
  }, [documentId]);

  useEffect(() => {
    if (isOpen) {
      fetchVersions();
    }
  }, [isOpen, fetchVersions]);

  const handlePreview = (versionNum: number) => {
    setPreviewVersion(versionNum);
  };

  const handleRestore = async (versionId: string) => {
    if (readOnly) return;
    if (!confirm("Are you sure you want to restore this version? Unsaved changes will be lost.")) return;
    
    setIsLoading(true);
    try {
      const res = await fetch(`/api/documents/${documentId}/versions/${versionId}`, {
        method: "POST"
      });
      if (res.ok) {
        window.location.reload();
      } else {
        alert("Failed to restore version.");
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="relative">
      <Button variant="outline" size="sm" onClick={() => setIsOpen(!isOpen)}>
        <History className="h-4 w-4 mr-2" />
        History
      </Button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-80 bg-white border rounded-md shadow-lg z-50 p-4">
          <h3 className="font-semibold mb-3">Version History</h3>
          <div className="space-y-3 max-h-60 overflow-y-auto">
            {versions.length === 0 ? (
              <p className="text-sm text-gray-500">No versions found.</p>
            ) : (
              versions.map(v => (
                <div key={v.id} className="flex flex-col border-b pb-2">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium">Version {v.version}</p>
                      <p className="text-xs text-gray-500">{new Date(v.createdAt).toLocaleString()}</p>
                    </div>
                    <div className="flex gap-1">
                      <Button 
                        variant="ghost" 
                        size="sm" 
                        onClick={() => handlePreview(v.version)}
                        title="Preview"
                      >
                        <Eye className="h-3 w-3" />
                      </Button>
                      {!readOnly && (
                        <Button 
                          variant="ghost" 
                          size="sm" 
                          onClick={() => handleRestore(v.id)}
                          disabled={isLoading}
                          title="Restore"
                        >
                          <RotateCcw className="h-3 w-3" />
                        </Button>
                      )}
                    </div>
                  </div>
                  {previewVersion === v.version && (
                    <p className="text-xs text-gray-600 mt-1 p-1 bg-gray-50 rounded truncate">{v.preview}</p>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}