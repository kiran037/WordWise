"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Loader2, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createQuizAction } from "@/app/actions/student";

export function RetryIncorrectButton({ sourceAttemptId }: { sourceAttemptId: string }) {
  const router = useRouter();
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function onRetry() {
    setLoading(true);
    setError(null);
    const res = await createQuizAction({
      source: "retry_incorrect",
      sourceAttemptId,
      difficulty: "Mixed",
      questionCount: 20,
      questionTypes: ["meaning", "word", "sentence"]
    });
    setLoading(false);
    if (!res.ok || !res.data) {
      setError(res.error ?? "Unable to start retry quiz.");
      return;
    }
    router.push(`/quiz/${res.data.attemptId}`);
  }

  return (
    <div>
      <Button variant="outline" onClick={onRetry} disabled={loading}>
        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RotateCcw className="h-4 w-4" />}
        Retry Incorrect Questions
      </Button>
      {error ? <p className="mt-1 text-xs text-destructive">{error}</p> : null}
    </div>
  );
}
