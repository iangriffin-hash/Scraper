import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Plus, Link2, Loader2 } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";

interface AddMarketDialogProps {
  testId?: string;
}

export function AddMarketDialog({ testId = "button-add-market" }: AddMarketDialogProps) {
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState("");
  const [extractedTicker, setExtractedTicker] = useState<string | null>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const extractTicker = (inputUrl: string): string | null => {
    try {
      const urlPatterns = [
        /kalshi\.com\/markets\/([^\/\?#]+)/i,
        /kalshi\.com\/events\/([^\/\?#]+)/i,
        /\/markets\/([^\/\?#]+)/i,
        /\/events\/([^\/\?#]+)/i,
      ];
      
      for (const pattern of urlPatterns) {
        const match = inputUrl.match(pattern);
        if (match && match[1]) {
          return match[1].toUpperCase();
        }
      }
      
      const cleanInput = inputUrl.trim().toUpperCase();
      if (/^[A-Z0-9_-]+$/.test(cleanInput)) {
        return cleanInput;
      }
      
      return null;
    } catch {
      return null;
    }
  };

  const handleUrlChange = (value: string) => {
    setUrl(value);
    const ticker = extractTicker(value);
    setExtractedTicker(ticker);
  };

  const addMarketMutation = useMutation({
    mutationFn: async (eventTicker: string) => {
      const response = await apiRequest("POST", "/api/markets", { eventTicker, kalshiUrl: url });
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
      setExtractedTicker(null);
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
    if (extractedTicker) {
      addMarketMutation.mutate(extractedTicker);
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
          <DialogTitle>Add Kalshi Market</DialogTitle>
          <DialogDescription>
            Paste a Kalshi URL or enter an event ticker to start monitoring.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="kalshi-url">Kalshi URL or Event Ticker</Label>
            <div className="relative">
              <Link2 className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                id="kalshi-url"
                placeholder="https://kalshi.com/markets/KXBTC... or KXBTC"
                value={url}
                onChange={(e) => handleUrlChange(e.target.value)}
                className="pl-10"
                data-testid="input-market-url"
              />
            </div>
          </div>
          
          {extractedTicker && (
            <div className="p-3 bg-accent rounded-md">
              <p className="text-sm text-muted-foreground">Extracted Ticker:</p>
              <p className="font-mono font-semibold" data-testid="text-extracted-ticker">
                {extractedTicker}
              </p>
            </div>
          )}
          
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
              disabled={!extractedTicker || addMarketMutation.isPending}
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
