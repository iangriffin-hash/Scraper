import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { ChevronDown, ChevronUp, ExternalLink, Trash2, TrendingUp, TrendingDown, Minus, Clock } from "lucide-react";
import type { MarketWithContracts, Contract } from "@shared/schema";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { formatDistanceToNow } from "date-fns";

interface MarketCardProps {
  market: MarketWithContracts;
}

function ProbabilityBadge({ contract }: { contract: Contract }) {
  const probability = Math.round(contract.yesPrice * 100);
  const previousProbability = contract.previousYesPrice ? Math.round(contract.previousYesPrice * 100) : null;
  const change = previousProbability !== null ? probability - previousProbability : 0;
  
  let changeIcon = <Minus className="h-3 w-3" />;
  let changeColor = "text-muted-foreground";
  
  if (change > 0) {
    changeIcon = <TrendingUp className="h-3 w-3" />;
    changeColor = "text-chart-2";
  } else if (change < 0) {
    changeIcon = <TrendingDown className="h-3 w-3" />;
    changeColor = "text-destructive";
  }

  return (
    <div className="flex items-center gap-2">
      <Badge 
        variant="secondary" 
        className="font-mono text-sm px-2 py-1"
        data-testid={`badge-probability-${contract.ticker}`}
      >
        {probability}%
      </Badge>
      {previousProbability !== null && change !== 0 && (
        <span className={`flex items-center gap-1 text-xs ${changeColor}`} data-testid={`text-change-${contract.ticker}`}>
          {changeIcon}
          {change > 0 ? "+" : ""}{change}%
        </span>
      )}
    </div>
  );
}

function ContractRow({ contract }: { contract: Contract }) {
  return (
    <div 
      className="flex items-center justify-between py-3 px-4 bg-background rounded-md border border-card-border"
      data-testid={`row-contract-${contract.ticker}`}
    >
      <div className="flex-1 min-w-0">
        <p className="font-medium truncate" data-testid={`text-contract-title-${contract.ticker}`}>
          {contract.title}
        </p>
        {contract.subtitle && (
          <p className="text-sm text-muted-foreground truncate">
            {contract.subtitle}
          </p>
        )}
        <p className="text-xs font-mono text-muted-foreground mt-1">
          {contract.ticker}
        </p>
      </div>
      <div className="flex items-center gap-4 ml-4">
        <div className="text-right">
          <ProbabilityBadge contract={contract} />
          {contract.volume !== null && contract.volume > 0 && (
            <p className="text-xs text-muted-foreground mt-1">
              Vol: {contract.volume.toLocaleString()}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

export function MarketCard({ market }: MarketCardProps) {
  const [isOpen, setIsOpen] = useState(true);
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

  return (
    <Card data-testid={`card-market-${market.eventTicker}`}>
      <Collapsible open={isOpen} onOpenChange={setIsOpen}>
        <CardHeader className="pb-3">
          <div className="flex items-start justify-between gap-4">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1">
                <Badge variant="outline" className="font-mono text-xs">
                  {market.eventTicker}
                </Badge>
                <Badge className={`text-xs ${statusColor}`}>
                  {market.status}
                </Badge>
                {market.category && (
                  <Badge variant="secondary" className="text-xs">
                    {market.category}
                  </Badge>
                )}
              </div>
              <CardTitle className="text-lg leading-tight" data-testid={`text-market-title-${market.eventTicker}`}>
                {market.title}
              </CardTitle>
              {market.lastPolledAt && (
                <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
                  <Clock className="h-3 w-3" />
                  Updated {formatDistanceToNow(new Date(market.lastPolledAt), { addSuffix: true })}
                </p>
              )}
            </div>
            <div className="flex items-center gap-1">
              <Button
                size="icon"
                variant="ghost"
                onClick={() => window.open(market.kalshiUrl, "_blank")}
                data-testid={`button-open-kalshi-${market.eventTicker}`}
              >
                <ExternalLink className="h-4 w-4" />
              </Button>
              <Button
                size="icon"
                variant="ghost"
                onClick={() => deleteMarketMutation.mutate()}
                disabled={deleteMarketMutation.isPending}
                data-testid={`button-delete-market-${market.eventTicker}`}
              >
                <Trash2 className="h-4 w-4 text-destructive" />
              </Button>
              <CollapsibleTrigger asChild>
                <Button size="icon" variant="ghost" data-testid={`button-toggle-contracts-${market.eventTicker}`}>
                  {isOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                </Button>
              </CollapsibleTrigger>
            </div>
          </div>
        </CardHeader>
        <CollapsibleContent>
          <CardContent className="pt-0">
            <div className="flex items-center justify-between mb-3">
              <p className="text-sm text-muted-foreground">
                {market.contracts.length} contract{market.contracts.length !== 1 ? "s" : ""}
              </p>
            </div>
            <div className="space-y-2">
              {market.contracts.length > 0 ? (
                market.contracts.map((contract) => (
                  <ContractRow key={contract.id} contract={contract} />
                ))
              ) : (
                <div className="text-center py-6 text-muted-foreground">
                  <p>No contracts found for this market.</p>
                  <p className="text-sm">Contracts will appear after the next poll.</p>
                </div>
              )}
            </div>
          </CardContent>
        </CollapsibleContent>
      </Collapsible>
    </Card>
  );
}
