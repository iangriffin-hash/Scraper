import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { ChevronDown, ChevronUp, ExternalLink, Trash2, TrendingUp, TrendingDown, Minus, Clock } from "lucide-react";
import type { MarketWithContracts, Contract } from "@shared/schema";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { formatDistanceToNow } from "date-fns";

interface MarketCardProps {
  market: MarketWithContracts;
}

function PriceDisplay({ contract, showYesOnly }: { contract: Contract; showYesOnly: boolean }) {
  const yesPercent = Math.round(contract.yesPrice * 100);
  const noPercent = Math.round(contract.noPrice * 100);
  const previousProbability = contract.previousYesPrice ? Math.round(contract.previousYesPrice * 100) : null;
  const change = previousProbability !== null ? yesPercent - previousProbability : 0;

  return (
    <div className="flex items-center gap-1.5">
      <span 
        className="font-mono text-xs font-medium text-chart-2"
        data-testid={`badge-yes-${contract.ticker}`}
      >
        {yesPercent}¢
      </span>
      {!showYesOnly && (
        <span 
          className="font-mono text-xs text-muted-foreground"
          data-testid={`badge-no-${contract.ticker}`}
        >
          / {noPercent}¢
        </span>
      )}
      {change !== 0 && (
        <span className={`flex items-center text-xs ${change > 0 ? "text-chart-2" : "text-destructive"}`} data-testid={`text-change-${contract.ticker}`}>
          {change > 0 ? <TrendingUp className="h-2.5 w-2.5" /> : <TrendingDown className="h-2.5 w-2.5" />}
          {change > 0 ? "+" : ""}{change}
        </span>
      )}
    </div>
  );
}

function ContractRow({ contract, showYesOnly }: { contract: Contract; showYesOnly: boolean }) {
  return (
    <div 
      className="flex items-center justify-between py-1.5 px-2 bg-background rounded border border-card-border"
      data-testid={`row-contract-${contract.ticker}`}
    >
      <span className="text-sm truncate flex-1 mr-2" data-testid={`text-contract-title-${contract.ticker}`}>
        {contract.title}
      </span>
      <PriceDisplay contract={contract} showYesOnly={showYesOnly} />
    </div>
  );
}

export function MarketCard({ market }: MarketCardProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [showYesOnly, setShowYesOnly] = useState(true);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const deleteMarketMutation = useMutation({
    mutationFn: async () => {
      await apiRequest("DELETE", `/api/markets/${market.id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/markets"] });
      toast({
        title: "Market removed",
        description: "The market is no longer being monitored.",
      });
    },
    onError: () => {
      toast({
        title: "Failed to remove market",
        description: "Please try again.",
        variant: "destructive",
      });
    },
  });

  const statusColor = market.status === "active" 
    ? "bg-chart-2/20 text-chart-2" 
    : "bg-muted text-muted-foreground";

  const sourceColor = market.source === "polymarket" 
    ? "bg-purple-500/20 text-purple-600 dark:text-purple-400" 
    : "bg-blue-500/20 text-blue-600 dark:text-blue-400";

  const sourceUrl = market.sourceUrl || (market as any).kalshiUrl;

  return (
    <Card data-testid={`card-market-${market.eventTicker}`}>
      <Collapsible open={isOpen} onOpenChange={setIsOpen}>
        <CardHeader className="py-2 px-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <Badge className={`text-xs py-0 ${sourceColor}`} data-testid={`badge-source-${market.eventTicker}`}>
                  {market.source === "polymarket" ? "PM" : "K"}
                </Badge>
                <span className="font-medium text-sm truncate" data-testid={`text-market-title-${market.eventTicker}`}>
                  {market.customName || market.title}
                </span>
                {market.alertThreshold && (
                  <Badge variant="outline" className="text-xs py-0">
                    {market.alertThreshold}%
                  </Badge>
                )}
                <span className="text-xs text-muted-foreground">
                  ({market.contracts.length})
                </span>
              </div>
            </div>
            <div className="flex items-center gap-0.5">
              <Button
                size="icon"
                variant="ghost"
                className="h-7 w-7"
                onClick={() => window.open(sourceUrl, "_blank")}
                data-testid={`button-open-source-${market.eventTicker}`}
              >
                <ExternalLink className="h-3.5 w-3.5" />
              </Button>
              <Button
                size="icon"
                variant="ghost"
                className="h-7 w-7"
                onClick={() => deleteMarketMutation.mutate()}
                disabled={deleteMarketMutation.isPending}
                data-testid={`button-delete-market-${market.eventTicker}`}
              >
                <Trash2 className="h-3.5 w-3.5 text-destructive" />
              </Button>
              <CollapsibleTrigger asChild>
                <Button size="icon" variant="ghost" className="h-7 w-7" data-testid={`button-toggle-contracts-${market.eventTicker}`}>
                  {isOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                </Button>
              </CollapsibleTrigger>
            </div>
          </div>
        </CardHeader>
        <CollapsibleContent>
          <CardContent className="pt-0 pb-2 px-3">
            <div className="flex items-center justify-end mb-2 gap-2">
              <Switch
                id={`yes-only-${market.id}`}
                checked={showYesOnly}
                onCheckedChange={setShowYesOnly}
                className="h-4 w-7"
                data-testid={`switch-yes-only-${market.eventTicker}`}
              />
              <Label htmlFor={`yes-only-${market.id}`} className="text-xs text-muted-foreground cursor-pointer">
                Yes only
              </Label>
            </div>
            <div className="space-y-1">
              {market.contracts.length > 0 ? (
                market.contracts.map((contract) => (
                  <ContractRow key={contract.id} contract={contract} showYesOnly={showYesOnly} />
                ))
              ) : (
                <p className="text-center py-2 text-sm text-muted-foreground">No contracts yet</p>
              )}
            </div>
          </CardContent>
        </CollapsibleContent>
      </Collapsible>
    </Card>
  );
}
