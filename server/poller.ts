import { storage } from "./storage";
import { fetchEventData, type ContractData } from "./kalshi";
import { fetchPolymarketMarket, fetchPolymarketEvent, type PolymarketContractData } from "./polymarket";
import { sendSlackWebhook, formatAlertMessage } from "./slack";

let pollingInterval: NodeJS.Timeout | null = null;
let isPolling = false;

export async function startPolling(): Promise<void> {
  if (pollingInterval) {
    stopPolling();
  }

  const settings = await storage.getSettings();
  if (!settings?.isPollingEnabled) {
    console.log("Polling is disabled");
    return;
  }

  const intervalMs = (settings.pollingIntervalSeconds || 60) * 1000;
  
  console.log(`Starting polling every ${settings.pollingIntervalSeconds} seconds`);
  
  await pollAllMarkets();

  pollingInterval = setInterval(async () => {
    await pollAllMarkets();
  }, intervalMs);
}

export function stopPolling(): void {
  if (pollingInterval) {
    clearInterval(pollingInterval);
    pollingInterval = null;
    console.log("Polling stopped");
  }
}

export async function restartPolling(): Promise<void> {
  stopPolling();
  await startPolling();
}

async function pollAllMarkets(): Promise<void> {
  if (isPolling) {
    console.log("Already polling, skipping...");
    return;
  }

  isPolling = true;
  console.log("Polling all markets...");

  try {
    const markets = await storage.getMarkets();
    const settings = await storage.getSettings();
    const threshold = settings?.alertThreshold || 10;
    const webhookUrl = settings?.slackWebhookUrl;

    for (const market of markets) {
      try {
        const marketThreshold = market.alertThreshold ?? threshold;
        
        if (market.source === "polymarket") {
          const slug = market.eventTicker.replace(/^PM-/, "");
          let eventData = await fetchPolymarketMarket(slug);
          if (!eventData) {
            eventData = await fetchPolymarketEvent(slug);
          }
          
          if (!eventData) {
            console.log(`No data for Polymarket event ${market.eventTicker}`);
            continue;
          }

          await storage.updateMarket(market.id, {
            title: eventData.title,
            category: eventData.category,
            lastPolledAt: new Date(),
          } as any);

          const apiTickers = new Set(eventData.contracts.map((c) => c.ticker));
          const existingContracts = await storage.getContracts(market.id);
          
          for (const existingContract of existingContracts) {
            if (!apiTickers.has(existingContract.ticker)) {
              console.log(`Removing stale contract: ${existingContract.ticker}`);
              await storage.deleteContract(existingContract.id);
            }
          }

          for (const contractData of eventData.contracts) {
            await processPolymarketContract(market.id, contractData, marketThreshold, webhookUrl);
          }
        } else {
          const eventData = await fetchEventData(market.eventTicker);
          
          if (!eventData) {
            console.log(`No data for Kalshi event ${market.eventTicker}`);
            continue;
          }

          await storage.updateMarket(market.id, {
            title: eventData.title,
            category: eventData.category,
            lastPolledAt: new Date(),
          } as any);

          const apiTickers = new Set(eventData.contracts.map((c) => c.ticker));
          const existingContracts = await storage.getContracts(market.id);
          
          for (const existingContract of existingContracts) {
            if (!apiTickers.has(existingContract.ticker)) {
              console.log(`Removing stale contract: ${existingContract.ticker}`);
              await storage.deleteContract(existingContract.id);
            }
          }

          for (const contractData of eventData.contracts) {
            await processContract(market.id, contractData, marketThreshold, webhookUrl);
          }
        }
      } catch (error) {
        console.error(`Error polling market ${market.eventTicker}:`, error);
      }
    }
  } catch (error) {
    console.error("Error during polling:", error);
  } finally {
    isPolling = false;
  }
}

async function processContract(
  marketId: string,
  contractData: ContractData,
  threshold: number,
  webhookUrl: string | null | undefined
): Promise<void> {
  let existingContract = await storage.getContractByTicker(contractData.ticker);
  
  if (!existingContract) {
    existingContract = await storage.createContract({
      marketId,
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
    console.log(`Created new contract: ${contractData.ticker}`);
    return;
  }

  const previousPrice = existingContract.yesPrice;
  const newPrice = contractData.yesPrice;
  const changePercent = (newPrice - previousPrice) * 100;

  await storage.updateContract(existingContract.id, {
    title: contractData.title,
    subtitle: contractData.subtitle,
    yesPrice: contractData.yesPrice,
    noPrice: contractData.noPrice,
    previousYesPrice: previousPrice,
    volume: contractData.volume,
    openInterest: contractData.openInterest,
    status: contractData.status,
    lastUpdatedAt: new Date(),
  } as any);

  await storage.addProbabilityHistory({
    contractId: existingContract.id,
    yesPrice: contractData.yesPrice,
    noPrice: contractData.noPrice,
  });

  if (Math.abs(changePercent) >= threshold) {
    console.log(
      `Alert triggered for ${contractData.ticker}: ${(previousPrice * 100).toFixed(1)}% -> ${(newPrice * 100).toFixed(1)}% (${changePercent > 0 ? "+" : ""}${changePercent.toFixed(1)}%)`
    );

    let sentToSlack = false;

    if (webhookUrl) {
      const message = formatAlertMessage(
        contractData.title,
        contractData.ticker,
        previousPrice,
        newPrice,
        changePercent
      );
      sentToSlack = await sendSlackWebhook(webhookUrl, message);
    }

    await storage.createAlert({
      contractId: existingContract.id,
      contractTicker: contractData.ticker,
      contractTitle: contractData.title,
      previousProbability: previousPrice,
      newProbability: newPrice,
      changePercent,
      sentToSlack,
    });
  }
}

async function processPolymarketContract(
  marketId: string,
  contractData: PolymarketContractData,
  threshold: number,
  webhookUrl: string | null | undefined
): Promise<void> {
  let existingContract = await storage.getContractByTicker(contractData.ticker);
  
  if (!existingContract) {
    existingContract = await storage.createContract({
      marketId,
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
    console.log(`Created new Polymarket contract: ${contractData.ticker}`);
    return;
  }

  const previousPrice = existingContract.yesPrice;
  const newPrice = contractData.yesPrice;
  const changePercent = (newPrice - previousPrice) * 100;

  await storage.updateContract(existingContract.id, {
    title: contractData.title,
    subtitle: contractData.subtitle,
    yesPrice: contractData.yesPrice,
    noPrice: contractData.noPrice,
    previousYesPrice: previousPrice,
    volume: Math.round(contractData.volume),
    openInterest: contractData.openInterest,
    status: contractData.status,
    lastUpdatedAt: new Date(),
  } as any);

  await storage.addProbabilityHistory({
    contractId: existingContract.id,
    yesPrice: contractData.yesPrice,
    noPrice: contractData.noPrice,
  });

  if (Math.abs(changePercent) >= threshold) {
    console.log(
      `Alert triggered for ${contractData.ticker}: ${(previousPrice * 100).toFixed(1)}% -> ${(newPrice * 100).toFixed(1)}% (${changePercent > 0 ? "+" : ""}${changePercent.toFixed(1)}%)`
    );

    let sentToSlack = false;

    if (webhookUrl) {
      const message = formatAlertMessage(
        contractData.title,
        contractData.ticker,
        previousPrice,
        newPrice,
        changePercent
      );
      sentToSlack = await sendSlackWebhook(webhookUrl, message);
    }

    await storage.createAlert({
      contractId: existingContract.id,
      contractTicker: contractData.ticker,
      contractTitle: contractData.title,
      previousProbability: previousPrice,
      newProbability: newPrice,
      changePercent,
      sentToSlack,
    });
  }
}

export async function pollSingleMarket(marketId: string): Promise<void> {
  const market = await storage.getMarket(marketId);
  if (!market) return;

  const settings = await storage.getSettings();
  const globalThreshold = settings?.alertThreshold || 10;
  const marketThreshold = market.alertThreshold ?? globalThreshold;
  const webhookUrl = settings?.slackWebhookUrl;

  if (market.source === "polymarket") {
    const slug = market.eventTicker.replace(/^PM-/, "");
    let eventData = await fetchPolymarketMarket(slug);
    if (!eventData) {
      eventData = await fetchPolymarketEvent(slug);
    }
    if (!eventData) return;

    await storage.updateMarket(market.id, {
      title: eventData.title,
      category: eventData.category,
      lastPolledAt: new Date(),
    } as any);

    const apiTickers = new Set(eventData.contracts.map((c) => c.ticker));
    const existingContracts = await storage.getContracts(market.id);
    
    for (const existingContract of existingContracts) {
      if (!apiTickers.has(existingContract.ticker)) {
        console.log(`Removing stale contract: ${existingContract.ticker}`);
        await storage.deleteContract(existingContract.id);
      }
    }

    for (const contractData of eventData.contracts) {
      await processPolymarketContract(market.id, contractData, marketThreshold, webhookUrl);
    }
    return;
  }

  const eventData = await fetchEventData(market.eventTicker);
  if (!eventData) return;

  await storage.updateMarket(market.id, {
    title: eventData.title,
    category: eventData.category,
    lastPolledAt: new Date(),
  } as any);

  const apiTickers = new Set(eventData.contracts.map((c) => c.ticker));
  const existingContracts = await storage.getContracts(market.id);
  
  for (const existingContract of existingContracts) {
    if (!apiTickers.has(existingContract.ticker)) {
      console.log(`Removing stale contract: ${existingContract.ticker}`);
      await storage.deleteContract(existingContract.id);
    }
  }

  for (const contractData of eventData.contracts) {
    await processContract(market.id, contractData, marketThreshold, webhookUrl);
  }
}
