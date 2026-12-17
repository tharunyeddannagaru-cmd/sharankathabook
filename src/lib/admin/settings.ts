import {
  createServerSupabaseClient,
  isSupabaseServerConfigured,
} from "@/lib/supabase/server";

export interface AdminSettingsSnapshot {
  configured: boolean;
  settings: {
    id: string | null;
    globalAutoAssignEnabled: boolean;
    whatsappEnabled: boolean;
    maxWhatsappRetries: number;
    requirePhotoBeforeDone: boolean;
    updatedAt: string | null;
  };
  environmentChecklist: Array<{
    key: string;
    label: string;
    configured: boolean;
    scope: "Public" | "Server Secret";
  }>;
}

export async function getAdminSettingsSnapshot(): Promise<AdminSettingsSnapshot> {
  const configured = isSupabaseServerConfigured();

  const environmentChecklist: AdminSettingsSnapshot["environmentChecklist"] = [
    {
      key: "NEXT_PUBLIC_SUPABASE_URL",
      label: "Supabase Project URL",
      configured: Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL),
      scope: "Public",
    },
    {
      key: "NEXT_PUBLIC_SUPABASE_ANON_KEY",
      label: "Supabase Anon Key",
      configured: Boolean(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
      scope: "Public",
    },
    {
      key: "SUPABASE_SERVICE_ROLE_KEY",
      label: "Supabase Service Role Key",
      configured: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY),
      scope: "Server Secret",
    },
    {
      key: "WHATSAPP_PHONE_NUMBER_ID",
      label: "Meta WhatsApp Phone Number ID",
      configured: Boolean(process.env.WHATSAPP_PHONE_NUMBER_ID),
      scope: "Server Secret",
    },
    {
      key: "WHATSAPP_ACCESS_TOKEN",
      label: "Meta WhatsApp Access Token",
      configured: Boolean(process.env.WHATSAPP_ACCESS_TOKEN),
      scope: "Server Secret",
    },
    {
      key: "WHATSAPP_WEBHOOK_VERIFY_TOKEN",
      label: "Meta Webhook Verify Token",
      configured: Boolean(process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN),
      scope: "Server Secret",
    },
    {
      key: "WHATSAPP_APP_SECRET",
      label: "Meta App Secret (HMAC Webhook Signature)",
      configured: Boolean(process.env.WHATSAPP_APP_SECRET),
      scope: "Server Secret",
    },
  ];

  const defaultSettings: AdminSettingsSnapshot["settings"] = {
    id: null,
    globalAutoAssignEnabled: true,
    whatsappEnabled: false,
    maxWhatsappRetries: 3,
    requirePhotoBeforeDone: true,
    updatedAt: null,
  };

  if (!configured) {
    return {
      configured: false,
      settings: defaultSettings,
      environmentChecklist,
    };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return {
      configured: false,
      settings: defaultSettings,
      environmentChecklist,
    };
  }

  const { data } = await supabase
    .from("admin_settings")
    .select(
      "id, global_auto_assign_enabled, whatsapp_enabled, max_whatsapp_retries, require_photo_before_done, updated_at"
    )
    .limit(1)
    .maybeSingle();

  if (!data) {
    return {
      configured: true,
      settings: defaultSettings,
      environmentChecklist,
    };
  }

  return {
    configured: true,
    settings: {
      id: String(data.id),
      globalAutoAssignEnabled: Boolean(data.global_auto_assign_enabled),
      whatsappEnabled: Boolean(data.whatsapp_enabled),
      maxWhatsappRetries: Number(data.max_whatsapp_retries ?? 3),
      requirePhotoBeforeDone: Boolean(data.require_photo_before_done),
      updatedAt: data.updated_at ? String(data.updated_at) : null,
    },
    environmentChecklist,
  };
}
