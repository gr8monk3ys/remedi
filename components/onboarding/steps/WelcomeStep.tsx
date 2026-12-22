import { CircleSlash, Shield, Users, Zap } from "lucide-react";

interface WelcomeStepProps {}

export function WelcomeStep(_props: WelcomeStepProps): React.ReactNode {
  return (
    <div className="space-y-6">
      <p className="text-base leading-relaxed text-muted-foreground">
        Learn how natural remedies relate to pharmaceuticals: what they are used
        for, how strong the evidence is, and known interactions. Remedi is
        information, not medical advice.
      </p>

      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-md border border-border bg-background p-4">
          <Shield className="mb-3 h-5 w-5 text-primary" />
          <h3 className="text-xl font-bold leading-tight text-foreground">
            Evidence Levels
          </h3>
          <p className="text-sm text-muted-foreground">
            Each remedy shows its evidence level
          </p>
        </div>
        <div className="rounded-md border border-border bg-background p-4">
          <CircleSlash className="mb-3 h-5 w-5 text-primary" />
          <h3 className="text-xl font-bold leading-tight text-foreground">
            Deliberate Gaps
          </h3>
          <p className="text-sm text-muted-foreground">
            Some drugs show no remedies on purpose. The page says why.
          </p>
        </div>
        <div className="rounded-md border border-border bg-background p-4">
          <Users className="mb-3 h-5 w-5 text-primary" />
          <h3 className="text-xl font-bold leading-tight text-foreground">
            Community
          </h3>
          <p className="text-sm text-muted-foreground">
            Share reviews and submit remedies
          </p>
        </div>
        <div className="rounded-md border border-border bg-background p-4">
          <Zap className="mb-3 h-5 w-5 text-primary" />
          <h3 className="text-xl font-bold leading-tight text-foreground">
            Instant Results
          </h3>
          <p className="text-sm text-muted-foreground">
            Look things up in seconds
          </p>
        </div>
      </div>
    </div>
  );
}
