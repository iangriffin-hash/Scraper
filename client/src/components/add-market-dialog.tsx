import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { Plus, Link2, Loader2 } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";

interface AddMarketDialogProps {
  testId?: string;
}

type DetectedSource = {
  source: "kalshi" | "polymarket";
  identifier: string;
} | null;

export function AddMarketDialog({ testId = "button-add-market" }: AddMarketDialogProps) {
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState("");
  const [customName, setCustomName] = useState("");
  const [alertThreshold, setAlertThreshold] = useState("");
  const [showYesOnly, setShowYesOnly] = useState(false);
  const [detected, setDetected] = useState<DetectedSource>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const detectSource = (input: string): DetectedSource => {
    if (!input.trim()) return null;
    
    const polymarketPatterns = [
      /polymarket\.com\/event\/([^/?#]+)/i,
      /polymarket\.com\/markets\/([^/?#]+)/i,
      /polymarket\.com\/market\/([^/?#]+)/i,
    ];
    
    for (const pattern of polymarketPatterns) {
      const match = input.match(pattern);
      if (match) {
        return { source: "polymarket", identifier: match[1] };
      }
    }
    
    if (input.toLowerCase().includes("polymarket")) {
      const slug = input.replace(/^https?:\/\/(www\.)?polymarket\.com\/?/i, "").split("/").pop() || input;
      if (slug) {
        return { source: "polymarket", identifier: slug };
      }
    }
    
    // For full Kalshi URLs like: kalshi.com/markets/kxgramsoty/grammy-for-song-of-the-year/kxgramsoty-68
    // The event ticker is the last path segment
    const fullKalshiPattern = /kalshi\.com\/markets\/[^/]+\/[^/]+\/([A-Za-z0-9_-]+)/i;
    const fullKalshiMatch = input.match(fullKalshiPattern);
    if (fullKalshiMatch) {
      return { source: "kalshi", identifier: fullKalshiMatch[1].toUpperCase() };
    }
    
    // For simpler Kalshi URLs
    const kalshiPatterns = [
      /kalshi\.com\/markets\/([^/?#]+)(?:\/|$)/i,
      /kalshi\.com\/events\/([^/?#]+)(?:\/|$)/i,
      /kalshi\.com\/trade\/([^/?#]+)(?:\/|$)/i,
    ];
    
    for (const pattern of kalshiPatterns) {
      const match = input.match(pattern);
      if (match) {
        return { source: "kalshi", identifier: match[1].toUpperCase() };
      }
    }
    
    const cleanInput = input.trim();
    if (/^[A-Za-z0-9_-]+$/.test(cleanInput)) {
      return { source: "kalshi", identifier: cleanInput.toUpperCase() };
    }
    
    return null;
  };

  const handleUrlChange = (value: string) => {
    setUrl(value);
    setDetected(detectSource(value));
  };

  const addMarketMutation = useMutation({
    mutationFn: async () => {
      const payload: { url: string; customName?: string; alertThreshold?: number; showYesOnly?: boolean } = { url };
      if (customName.trim()) {
        payload.customName = customName.trim();
      }
      if (alertThreshold.trim()) {
        const threshold = parseFloat(alertThreshold);
        if (!isNaN(threshold) && threshold >= 1 && threshold <= 50) {
          payload.alertThreshold = threshold;
        }
      }
      payload.showYesOnly = showYesOnly;
      const response = await apiRequest("POST", "/api/markets", payload);
      return response;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/markets"] });
      toast({
        title: "Market added",
        description: "The market is now being monitored for probability changes.",
      });
      setOpen(false);
      setUrl("");
      setCustomName("");
      setAlertThreshold("");
      setShowYesOnly(false);
      setDetected(null);
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to add market",
        description: error.message || "Please check the URL and try again.",
        variant: "destructive",
      });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (url.trim()) {
      addMarketMutation.mutate();
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button data-testid={testId}>
          <Plus className="h-4 w-4 mr-2" />
          Add Market
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Add Market</DialogTitle>
          <DialogDescription>
            Paste a Kalshi or Polymarket URL to start monitoring.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="market-url">Market URL or Ticker</Label>
            <div className="relative">
              <Link2 className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                id="market-url"
                placeholder="https://kalshi.com/... or https://polymarket.com/..."
                value={url}
                onChange={(e) => handleUrlChange(e.target.value)}
                className="pl-10"
                data-testid="input-market-url"
              />
            </div>
          </div>
          
          {detected && (
            <div className="p-3 bg-accent rounded-md space-y-2">
              <div className="flex items-center gap-2">
                <p className="text-sm text-muted-foreground">Detected:</p>
                <Badge 
                  variant={detected.source === "polymarket" ? "default" : "secondary"}
                  className="text-xs"
                  data-testid="badge-detected-source"
                >
                  {detected.source === "polymarket" ? "Polymarket" : "Kalshi"}
                </Badge>
              </div>
              <p className="font-mono text-sm font-semibold truncate" data-testid="text-extracted-ticker">
                {detected.identifier}
              </p>
            </div>
          )}
          
          <div className="space-y-2">
            <Label htmlFor="custom-name">Market Name (optional)</Label>
            <Input
              id="custom-name"
              placeholder="e.g., Bitcoin Price Watch"
              value={customName}
              onChange={(e) => setCustomName(e.target.value)}
              data-testid="input-custom-name"
            />
            <p className="text-xs text-muted-foreground">
              Give this market a custom name for easy identification
            </p>
          </div>
          
          <div className="space-y-2">
            <Label htmlFor="alert-threshold">Alert Threshold (%)</Label>
            <Input
              id="alert-threshold"
              type="number"
              min="1"
              max="50"
              placeholder="10"
              value={alertThreshold}
              onChange={(e) => setAlertThreshold(e.target.value)}
              data-testid="input-alert-threshold"
            />
            <p className="text-xs text-muted-foreground">
              Get notified when probability changes by this percentage (1-50%). Leave empty for global default.
            </p>
          </div>
          
          <div className="flex items-center justify-between space-x-2 py-2">
            <div className="space-y-0.5">
              <Label htmlFor="show-yes-only">Display Mode</Label>
              <p className="text-xs text-muted-foreground">
                {showYesOnly ? "Show Yes price only" : "Show both Yes and No prices"}
              </p>
            </div>
            <Switch
              id="show-yes-only"
              checked={showYesOnly}
              onCheckedChange={setShowYesOnly}
              data-testid="switch-show-yes-only"
            />
          </div>
          
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              data-testid="button-cancel-add-market"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={!url.trim() || addMarketMutation.isPending}
              data-testid="button-submit-add-market"
            >
              {addMarketMutation.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Adding...
                </>
              ) : (
                "Add Market"
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
