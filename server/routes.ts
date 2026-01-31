import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { fetchEventData, validateEventTicker, extractKalshiTicker } from "./kalshi";
import { fetchPolymarketMarket, fetchPolymarketEvent, validatePolymarketSlug, extractPolymarketSlug, extractPolymarketInfo } from "./polymarket";
import { sendSlackWebhook, formatTestMessage } from "./slack";
import { startPolling, restartPolling, pollSingleMarket } from "./poller";
import { z } from "zod";
import { fromError } from "zod-validation-error";
import type { MarketSource } from "@shared/schema";

const addMarketSchema = z.object({
  url: z.string().min(1, "URL or ticker is required"),
  customName: z.string().optional(),
  alertThreshold: z.number().min(1).max(50).optional(),
  showYesOnly: z.boolean().optional(),
});

function detectSource(input: string): { source: MarketSource; identifier: string; url: string; polymarketType?: "event" | "market" } | null {
  const lowerInput = input.toLowerCase();
  
  if (lowerInput.includes("polymarket.com")) {
    const polymarketInfo = extractPolymarketInfo(input);
    if (polymarketInfo) {
      return {
        source: "polymarket",
        identifier: polymarketInfo.slug,
        url: input,
        polymarketType: polymarketInfo.type,
      };
    }
    return null;
  }
  
  if (lowerInput.includes("kalshi.com")) {
    const kalshiTicker = extractKalshiTicker(input);
    if (kalshiTicker) {
      return {
        source: "kalshi",
        identifier: kalshiTicker.toUpperCase(),
        url: input,
      };
    }
    return null;
  }
  
  if (/^[A-Za-z0-9_-]+$/.test(input.trim())) {
    return {
      source: "kalshi",
      identifier: input.trim().toUpperCase(),
      url: `https://kalshi.com/markets/${input.trim()}`,
    };
  }
  
  return null;
}

const updateSettingsSchema = z.object({
  slackWebhookUrl: z.string().url().nullable().optional(),
  alertThreshold: z.number().min(1).max(50).optional(),
  pollingIntervalSeconds: z.number().min(30).max(300).optional(),
  isPollingEnabled: z.boolean().optional(),
});

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  
  await initializeSettings();
  
  setTimeout(() => {
    startPolling().catch(console.error);
  }, 5000);

  app.get("/api/markets", async (req, res) => {
    try {
      const markets = await storage.getMarkets();
      res.json(markets);
    } catch (error) {
      console.error("Error fetching markets:", error);
      res.status(500).json({ message: "Failed to fetch markets" });
    }
  });

  app.get("/api/markets/:id", async (req, res) => {
    try {
      const market = await storage.getMarket(req.params.id);
      if (!market) {
        return res.status(404).json({ message: "Market not found" });
      }
      const contracts = await storage.getContracts(market.id);
      res.json({ ...market, contracts });
    } catch (error) {
      console.error("Error fetching market:", error);
      res.status(500).json({ message: "Failed to fetch market" });
    }
  });

  app.post("/api/markets", async (req, res) => {
    try {
      const parseResult = addMarketSchema.safeParse(req.body);
      if (!parseResult.success) {
        return res.status(400).json({ message: fromError(parseResult.error).toString() });
      }
      
      const { url, customName, alertThreshold, showYesOnly } = parseResult.data;
      const detected = detectSource(url);
      
      if (!detected) {
        return res.status(400).json({ message: "Could not detect market source from URL" });
      }

      const { source, identifier, url: sourceUrl, polymarketType } = detected;

      if (source === "polymarket") {
        let eventData = null;
        
        if (polymarketType === "event") {
          eventData = await fetchPolymarketEvent(identifier);
          if (!eventData) {
            eventData = await fetchPolymarketMarket(identifier);
          }
        } else {
          eventData = await fetchPolymarketMarket(identifier);
          if (!eventData) {
            eventData = await fetchPolymarketEvent(identifier);
          }
        }
        
        if (!eventData) {
          return res.status(400).json({ message: "Could not find this market on Polymarket. Please check the URL." });
        }

        const existing = await storage.getMarketByTicker(`PM-${eventData.slug}`);
        if (existing) {
          return res.status(400).json({ message: "This market is already being monitored" });
        }

        const market = await storage.createMarket({
          eventTicker: `PM-${eventData.slug}`,
          title: eventData.title,
          customName: customName || null,
          category: eventData.category,
          status: "active",
          source: "polymarket",
          sourceUrl,
          alertThreshold: alertThreshold || null,
          showYesOnly: showYesOnly || false,
        });

        for (const contractData of eventData.contracts) {
          await storage.createContract({
            marketId: market.id,
            ticker: contractData.ticker,
            title: contractData.title,
            subtitle: contractData.subtitle,
            yesPrice: contractData.yesPrice,
            noPrice: contractData.noPrice,
            previousYesPrice: null,
            volume: Math.round(contractData.volume),
            openInterest: contractData.openInterest,
            status: contractData.status,
          });
        }

        const contracts = await storage.getContracts(market.id);
        res.status(201).json({ ...market, contracts });
      } else {
        const existing = await storage.getMarketByTicker(identifier);
        if (existing) {
          return res.status(400).json({ message: "This market is already being monitored" });
        }

        const isValid = await validateEventTicker(identifier);
        if (!isValid) {
          return res.status(400).json({ message: "Invalid event ticker. Could not find this event on Kalshi." });
        }

        const eventData = await fetchEventData(identifier);
        if (!eventData) {
          return res.status(400).json({ message: "Could not fetch event data from Kalshi" });
        }

        const market = await storage.createMarket({
          eventTicker: eventData.eventTicker,
          title: eventData.title,
          customName: customName || null,
          category: eventData.category,
          status: "active",
          source: "kalshi",
          sourceUrl,
          alertThreshold: alertThreshold || null,
          showYesOnly: showYesOnly || false,
        });

        for (const contractData of eventData.contracts) {
          await storage.createContract({
            marketId: market.id,
            ticker: contractData.ticker,
            title: contractData.title,
            subtitle: contractData.subtitle,
            yesPrice: contractData.yesPrice,
            noPrice: contractData.noPrice,
            previousYesPrice: null,
            volume: contractData.volume,
            openInterest: contractData.openInterest,
            status: contractData.status,
          });
        }

        const contracts = await storage.getContracts(market.id);
        res.status(201).json({ ...market, contracts });
      }
    } catch (error) {
      console.error("Error creating market:", error);
      res.status(500).json({ message: "Failed to add market" });
    }
  });

  app.delete("/api/markets/:id", async (req, res) => {
    try {
      const market = await storage.getMarket(req.params.id);
      if (!market) {
        return res.status(404).json({ message: "Market not found" });
      }

      await storage.deleteMarket(req.params.id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting market:", error);
      res.status(500).json({ message: "Failed to delete market" });
    }
  });

  app.post("/api/markets/:id/poll", async (req, res) => {
    try {
      const market = await storage.getMarket(req.params.id);
      if (!market) {
        return res.status(404).json({ message: "Market not found" });
      }

      await pollSingleMarket(req.params.id);
      
      const updatedMarket = await storage.getMarket(req.params.id);
      const contracts = await storage.getContracts(req.params.id);
      res.json({ ...updatedMarket, contracts });
    } catch (error) {
      console.error("Error polling market:", error);
      res.status(500).json({ message: "Failed to poll market" });
    }
  });

  app.get("/api/alerts", async (req, res) => {
    try {
      const limit = parseInt(req.query.limit as string) || 50;
      const alerts = await storage.getAlerts(limit);
      res.json(alerts);
    } catch (error) {
      console.error("Error fetching alerts:", error);
      res.status(500).json({ message: "Failed to fetch alerts" });
    }
  });

  app.get("/api/settings", async (req, res) => {
    try {
      let settings = await storage.getSettings();
      if (!settings) {
        settings = await storage.createSettings({
          slackWebhookUrl: null,
          alertThreshold: 10,
          pollingIntervalSeconds: 60,
          isPollingEnabled: true,
        });
      }
      res.json(settings);
    } catch (error) {
      console.error("Error fetching settings:", error);
      res.status(500).json({ message: "Failed to fetch settings" });
    }
  });

  app.put("/api/settings", async (req, res) => {
    try {
      const parseResult = updateSettingsSchema.safeParse(req.body);
      if (!parseResult.success) {
        return res.status(400).json({ message: fromError(parseResult.error).toString() });
      }
      
      const validatedData = parseResult.data;
      let settings = await storage.getSettings();
      
      if (!settings) {
        settings = await storage.createSettings({
          slackWebhookUrl: validatedData.slackWebhookUrl ?? null,
          alertThreshold: validatedData.alertThreshold ?? 10,
          pollingIntervalSeconds: validatedData.pollingIntervalSeconds ?? 60,
          isPollingEnabled: validatedData.isPollingEnabled ?? true,
        });
      } else {
        settings = await storage.updateSettings(settings.id, {
          slackWebhookUrl: validatedData.slackWebhookUrl,
          alertThreshold: validatedData.alertThreshold,
          pollingIntervalSeconds: validatedData.pollingIntervalSeconds,
          isPollingEnabled: validatedData.isPollingEnabled,
        });
      }

      await restartPolling();
      res.json(settings);
    } catch (error) {
      console.error("Error updating settings:", error);
      res.status(500).json({ message: "Failed to update settings" });
    }
  });

  app.post("/api/settings/test-webhook", async (req, res) => {
    try {
      const settings = await storage.getSettings();
      
      if (!settings?.slackWebhookUrl) {
        return res.status(400).json({ message: "No Slack webhook URL configured" });
      }

      const success = await sendSlackWebhook(settings.slackWebhookUrl, formatTestMessage());
      
      if (success) {
        res.json({ message: "Test message sent successfully" });
      } else {
        res.status(500).json({ message: "Failed to send test message" });
      }
    } catch (error) {
      console.error("Error testing webhook:", error);
      res.status(500).json({ message: "Failed to test webhook" });
    }
  });

  app.get("/api/contracts/:id/history", async (req, res) => {
    try {
      const limit = parseInt(req.query.limit as string) || 100;
      const history = await storage.getProbabilityHistory(req.params.id, limit);
      res.json(history);
    } catch (error) {
      console.error("Error fetching history:", error);
      res.status(500).json({ message: "Failed to fetch probability history" });
    }
  });

  return httpServer;
}

async function initializeSettings(): Promise<void> {
  try {
    const settings = await storage.getSettings();
    if (!settings) {
      await storage.createSettings({
        slackWebhookUrl: null,
        alertThreshold: 10,
        pollingIntervalSeconds: 60,
        isPollingEnabled: true,
      });
      console.log("Initialized default settings");
    }
  } catch (error) {
    console.error("Error initializing settings:", error);
  }
}
