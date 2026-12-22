"use client";

import { useState } from "react";
import { ReviewForm } from "@/components/remedy/ReviewForm";
import { ReviewsList } from "@/components/remedy/ReviewsList";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface ReviewsSectionProps {
  remedyId: string;
  remedyName: string;
}

export function ReviewsSection({ remedyId, remedyName }: ReviewsSectionProps) {
  const [showReviewForm, setShowReviewForm] = useState(false);
  const [reviewRefreshTrigger, setReviewRefreshTrigger] = useState(0);

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between space-y-0 pb-4">
        <CardTitle className="text-2xl font-extrabold">Reviews</CardTitle>
        {!showReviewForm && (
          <Button
            size="sm"
            variant="outline"
            onClick={() => setShowReviewForm(true)}
            className="gap-1.5"
          >
            Write a Review
          </Button>
        )}
      </CardHeader>
      <CardContent>
        {showReviewForm && (
          <div className="mb-6">
            <ReviewForm
              remedyId={remedyId}
              remedyName={remedyName}
              onReviewSubmitted={() => {
                setShowReviewForm(false);
                setReviewRefreshTrigger((prev) => prev + 1);
              }}
              onCancel={() => setShowReviewForm(false)}
            />
          </div>
        )}

        <ReviewsList
          remedyId={remedyId}
          refreshTrigger={reviewRefreshTrigger}
        />
      </CardContent>
    </Card>
  );
}
