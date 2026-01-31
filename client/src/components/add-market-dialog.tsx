import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Plus, Loader2 } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";

interface AddMarketDialogProps {
  testId?: string;
}

export function AddMarketDialog({ testId = "button-add-market" }: AddMarketDialogProps) {
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState("");
  const [label, setLabel] = useState("");
  const [category, setCategory] = useState("");
  const [displayMode, setDisplayMode] = useState("both");
  const [alertThreshold, setAlertThreshold] = useState("");
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const addMarketMutation = useMutation({
    mutationFn: async () => {
      const payload: { url: string; customName?: string; alertThreshold?: number; showYesOnly?: boolean } = { url };
      if (label.trim()) {
        payload.customName = label.trim();
      }
      if (alertThreshold.trim()) {
        const threshold = parseFloat(alertThreshold);
        if (!isNaN(threshold) && threshold >= 1 && threshold <= 50) {
          payload.alertThreshold = threshold;
        }
      }
      payload.showYesOnly = displayMode === "yes-only";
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
      setLabel("");
      setCategory("");
      setDisplayMode("both");
      setAlertThreshold("");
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
          <DialogTitle>Add New Market</DialogTitle>
          <DialogDescription>
            Enter a Kalshi or Polymarket URL to start tracking a prediction market.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="market-url">Market URL</Label>
            <Input
              id="market-url"
              placeholder="https://kalshi.com/markets/kxpresperson/pres-person/kxpresper"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              data-testid="input-market-url"
            />
          </div>
          
          <div className="space-y-2">
            <Label htmlFor="label">Label</Label>
            <Input
              id="label"
              placeholder="Friday Bitcoin Markets"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              data-testid="input-label"
            />
          </div>
          
          <div className="space-y-2">
            <Label htmlFor="category">Category</Label>
            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger id="category" data-testid="select-category">
                <SelectValue placeholder="Select category" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="sports">Sports</SelectItem>
                <SelectItem value="politics">Politics</SelectItem>
                <SelectItem value="crypto">Crypto</SelectItem>
                <SelectItem value="finance">Finance</SelectItem>
                <SelectItem value="entertainment">Entertainment</SelectItem>
                <SelectItem value="other">Other</SelectItem>
              </SelectContent>
            </Select>
          </div>
          
          <div className="space-y-2">
            <Label htmlFor="display-mode">Display Mode</Label>
            <Select value={displayMode} onValueChange={setDisplayMode}>
              <SelectTrigger id="display-mode" data-testid="select-display-mode">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="both">Both Yes and No (side by side)</SelectItem>
                <SelectItem value="yes-only">Yes only</SelectItem>
              </SelectContent>
            </Select>
          </div>
          
          <div className="space-y-2">
            <Label htmlFor="alert-threshold">Alert Threshold (%)</Label>
            <Input
              id="alert-threshold"
              type="number"
              min="1"
              max="50"
              placeholder="5"
              value={alertThreshold}
              onChange={(e) => setAlertThreshold(e.target.value)}
              data-testid="input-alert-threshold"
            />
          </div>
          
          <div className="flex justify-end gap-2 pt-2">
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
                <>
                  <Plus className="h-4 w-4 mr-2" />
                  Add Market
                </>
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
