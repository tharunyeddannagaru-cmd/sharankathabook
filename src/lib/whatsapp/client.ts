/**
 * Server-only Meta WhatsApp Business Cloud API client.
 * NEVER import this module in client components.
 */

export interface WhatsAppTemplateSendInput {
  toPhoneE164: string;
  templateName: string;
  languageCode?: string;
  bodyParameters: string[];
}

export interface WhatsAppSendResult {
  ok: boolean;
  providerMessageId?: string;
  errorMessage?: string;
  statusCode?: number;
}

export function isWhatsAppApiConfigured(): boolean {
  if (typeof window !== "undefined") return false;
  return Boolean(
    process.env.WHATSAPP_PHONE_NUMBER_ID && process.env.WHATSAPP_ACCESS_TOKEN
  );
}

export function getWhatsAppTemplateConfig() {
  return {
    languageCode: process.env.WHATSAPP_TEMPLATE_LANG || "en_US",
    newAssignmentTemplate:
      process.env.WHATSAPP_TEMPLATE_NEW_ASSIGNMENT || "worker_new_assignment",
    nextAssignmentTemplate:
      process.env.WHATSAPP_TEMPLATE_NEXT_ASSIGNMENT || "worker_next_assignment",
    adminCompletionTemplate:
      process.env.WHATSAPP_TEMPLATE_ADMIN_COMPLETION ||
      "admin_completion_update",
  };
}

function normalizeRecipientDigits(phoneE164: string): string {
  return phoneE164.replace(/[^\d]/g, "");
}

export async function sendWhatsAppTemplateMessage(
  input: WhatsAppTemplateSendInput
): Promise<WhatsAppSendResult> {
  if (typeof window !== "undefined") {
    throw new Error("sendWhatsAppTemplateMessage must run on the server.");
  }

  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN;
  const apiVersion = process.env.WHATSAPP_API_VERSION || "v21.0";

  if (!phoneNumberId || !accessToken) {
    return {
      ok: false,
      errorMessage:
        "WhatsApp Business Cloud API credentials are not configured.",
    };
  }

  const toDigits = normalizeRecipientDigits(input.toPhoneE164);
  if (!toDigits) {
    return {
      ok: false,
      errorMessage: "Invalid recipient phone number.",
    };
  }

  const endpoint = `https://graph.facebook.com/${apiVersion}/${phoneNumberId}/messages`;

  const payload = {
    messaging_product: "whatsapp",
    recipient_type: "individual",
    to: toDigits,
    type: "template",
    template: {
      name: input.templateName,
      language: {
        code: input.languageCode || getWhatsAppTemplateConfig().languageCode,
      },
      components:
        input.bodyParameters.length > 0
          ? [
              {
                type: "body",
                parameters: input.bodyParameters.map((text) => ({
                  type: "text",
                  text,
                })),
              },
            ]
          : undefined,
    },
  };

  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    const json = (await response.json()) as {
      messages?: Array<{ id?: string }>;
      error?: { message?: string; code?: number };
    };

    if (!response.ok) {
      return {
        ok: false,
        statusCode: response.status,
        errorMessage:
          json.error?.message ||
          `Meta Graph API returned HTTP ${response.status}.`,
      };
    }

    const messageId = json.messages?.[0]?.id;
    return {
      ok: true,
      statusCode: response.status,
      providerMessageId: messageId,
    };
  } catch (err) {
    return {
      ok: false,
      errorMessage:
        err instanceof Error
          ? err.message
          : "Network error contacting Meta WhatsApp Cloud API.",
    };
  }
}
