import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Settings, Bell, Clock, Link2 } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import type { Settings as SettingsType } from "@shared/schema";

export function SettingsPanel() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const [slackWebhookUrl, setSlackWebhookUrl] = useState("");
  const [alertThreshold, setAlertThreshold] = useState(10);
  const [pollingInterval, setPollingInterval] = useState(60);
  const [isPollingEnabled, setIsPollingEnabled] = useState(true);

  const { data: settings, isLoading } = useQuery<SettingsType>({
    queryKey: ["/api/settings"],
  });

  useEffect(() => {
    if (settings) {
      setSlackWebhookUrl(settings.slackWebhookUrl || "");
      setAlertThreshold(settings.alertThreshold);
      setPollingInterval(settings.pollingIntervalSeconds);
      setIsPollingEnabled(settings.isPollingEnabled);
    }
  }, [settings]);

  const updateSettingsMutation = useMutation({
    mutationFn: async (data: Partial<SettingsType>) => {
      return await apiRequest("PUT", "/api/settings", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/settings"] });
      toast({
        title: "Settings updated",
        description: "Your monitoring preferences have been saved.",
      });
    },
    onError: () => {
      toast({
        title: "Failed to update settings",
        description: "Please try again.",
        variant: "destructive",
      });
    },
  });

  const testWebhookMutation = useMutation({
    mutationFn: async () => {
      return await apiRequest("POST", "/api/settings/test-webhook");
    },
    onSuccess: () => {
      toast({
        title: "Test message sent",
        description: "Check your Slack channel for the test alert.",
      });
    },
    onError: () => {
      toast({
        title: "Failed to send test message",
        description: "Please check your webhook URL and try again.",
        variant: "destructive",
      });
    },
  });

  const handleSave = () => {
    updateSettingsMutation.mutate({
      slackWebhookUrl: slackWebhookUrl || null,
      alertThreshold,
      pollingIntervalSeconds: pollingInterval,
      isPollingEnabled,
    });
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card data-testid="card-settings">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Settings className="h-5 w-5" />
          Monitoring Settings
        </CardTitle>
        <CardDescription>
          Configure how the monitor tracks markets and sends alerts.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label className="flex items-center gap-2">
                <Clock className="h-4 w-4" />
                Polling Enabled
              </Label>
              <p className="text-sm text-muted-foreground">
                Automatically fetch market updates
              </p>
            </div>
            <Switch
              checked={isPollingEnabled}
              onCheckedChange={setIsPollingEnabled}
              data-testid="switch-polling-enabled"
            />
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Label className="flex items-center gap-2">
                <Clock className="h-4 w-4" />
                Polling Interval
              </Label>
              <span className="text-sm font-mono text-muted-foreground">
                {pollingInterval}s
              </span>
            </div>
            <Slider
              value={[pollingInterval]}
              onValueChange={([value]) => setPollingInterval(value)}
              min={30}
              max={300}
              step={10}
              disabled={!isPollingEnabled}
              data-testid="slider-polling-interval"
            />
            <p className="text-xs text-muted-foreground">
              How often to check for market updates (30-300 seconds)
            </p>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Label className="flex items-center gap-2">
                <Bell className="h-4 w-4" />
                Alert Threshold
              </Label>
              <span className="text-sm font-mono text-muted-foreground">
                {alertThreshold}%
              </span>
            </div>
            <Slider
              value={[alertThreshold]}
              onValueChange={([value]) => setAlertThreshold(value)}
              min={1}
              max={50}
              step={1}
              data-testid="slider-alert-threshold"
            />
            <p className="text-xs text-muted-foreground">
              Send alerts when probability changes by this amount or more
            </p>
          </div>

          <div className="space-y-2">
            <Label className="flex items-center gap-2">
              <Link2 className="h-4 w-4" />
              Slack Webhook URL
            </Label>
            <Input
              type="url"
              placeholder="https://hooks.slack.com/services/..."
              value={slackWebhookUrl}
              onChange={(e) => setSlackWebhookUrl(e.target.value)}
              data-testid="input-slack-webhook"
            />
            <p className="text-xs text-muted-foreground">
              Alerts will be sent to this Slack webhook when thresholds are crossed
            </p>
          </div>
        </div>

        <div className="flex justify-between gap-2 pt-4 border-t">
          <Button
            variant="outline"
            onClick={() => testWebhookMutation.mutate()}
            disabled={!slackWebhookUrl || testWebhookMutation.isPending}
            data-testid="button-test-webhook"
          >
            {testWebhookMutation.isPending ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Sending...
              </>
            ) : (
              "Test Webhook"
            )}
          </Button>
          <Button
            onClick={handleSave}
            disabled={updateSettingsMutation.isPending}
            data-testid="button-save-settings"
          >
            {updateSettingsMutation.isPending ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Saving...
              </>
            ) : (
              "Save Settings"
            )}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
