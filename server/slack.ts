export async function sendSlackWebhook(
  webhookUrl: string,
  message: SlackMessage
): Promise<boolean> {
  try {
    const response = await fetch(webhookUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(message),
    });
    return response.ok;
  } catch (error) {
    console.error("Failed to send Slack webhook:", error);
    return false;
  }
}

interface SlackMessage {
  text?: string;
  blocks?: SlackBlock[];
  attachments?: SlackAttachment[];
}

interface SlackBlock {
  type: string;
  text?: {
    type: string;
    text: string;
    emoji?: boolean;
  };
  elements?: Array<{
    type: string;
    text?: string | { type: string; text: string };
    url?: string;
    action_id?: string;
  }>;
  accessory?: {
    type: string;
    text?: { type: string; text: string };
    url?: string;
  };
}

interface SlackAttachment {
  color?: string;
  blocks?: SlackBlock[];
}

export function formatAlertMessage(
  contractTitle: string,
  contractTicker: string,
  previousProbability: number,
  newProbability: number,
  changePercent: number
): SlackMessage {
  const isIncrease = changePercent > 0;
  const direction = isIncrease ? "UP" : "DOWN";
  const color = isIncrease ? "#22c55e" : "#ef4444";
  const changeText = isIncrease ? `+${changePercent.toFixed(1)}%` : `${changePercent.toFixed(1)}%`;

  return {
    blocks: [
      {
        type: "header",
        text: {
          type: "plain_text",
          text: `[${direction}] Kalshi Market Alert`,
          emoji: false,
        },
      },
      {
        type: "section",
        text: {
          type: "mrkdwn",
          text: `*${contractTitle}*\n\`${contractTicker}\``,
        },
      },
      {
        type: "section",
        text: {
          type: "mrkdwn",
          text: `*Probability Change:* ${Math.round(previousProbability * 100)}% → ${Math.round(newProbability * 100)}% (*${changeText}*)`,
        },
      },
      {
        type: "context",
        elements: [
          {
            type: "mrkdwn",
            text: `Sent from Kalshi Monitor`,
          },
        ],
      },
    ],
    attachments: [
      {
        color,
        blocks: [],
      },
    ],
  };
}

export function formatTestMessage(): SlackMessage {
  return {
    blocks: [
      {
        type: "header",
        text: {
          type: "plain_text",
          text: "[OK] Kalshi Monitor Connected",
          emoji: false,
        },
      },
      {
        type: "section",
        text: {
          type: "mrkdwn",
          text: "Your Slack webhook is configured correctly. You will receive alerts when monitored market probabilities change significantly.",
        },
      },
    ],
  };
}
