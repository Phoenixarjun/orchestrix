import { Loader2 } from "lucide-react";

export default function Loading() {
  return (
    <div className="flex h-[50vh] w-full flex-col items-center justify-center space-y-4">
      <Loader2 className="h-10 w-10 animate-spin text-primary" />
      <h2 className="text-xl font-medium tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-primary to-secondary animate-pulse">
        Initializing Orchestrix...
      </h2>
      <p className="text-sm text-muted-foreground">Contacting distributed gateway</p>
    </div>
  );
}
