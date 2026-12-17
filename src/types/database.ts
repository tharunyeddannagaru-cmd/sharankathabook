import type {
  AdditionalThreadColour,
  AssignmentStatus,
  DeliveryStatus,
  NotificationType,
  QueueState,
  UserRole,
} from "@/types/domain";

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          role: UserRole;
          full_name: string;
          username: string;
          avatar_url: string | null;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
      };
      workers: {
        Row: {
          id: string;
          profile_id: string;
          worker_code: string;
          loom_number: string;
          phone_e164: string | null;
          whatsapp_opt_in: boolean;
          whatsapp_opt_in_at: string | null;
          is_active: boolean;
          is_queue_paused: boolean;
          last_activity_at: string | null;
          created_at: string;
          updated_at: string;
        };
      };
      colour_combinations: {
        Row: {
          id: string;
          combination_code: string;
          name: string;
          body_colour_name: string;
          body_colour_hex: string;
          border_colour_name: string;
          border_colour_hex: string;
          pallu_colour_name: string;
          pallu_colour_hex: string;
          additional_threads: AdditionalThreadColour[];
          weaving_instructions: string;
          production_notes: string | null;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
      };
      saree_designs: {
        Row: {
          id: string;
          design_code: string;
          saree_name: string;
          default_combination_id: string | null;
          border_design: string | null;
          pallu_design: string | null;
          thread_details: string | null;
          weaving_instructions: string;
          production_notes: string | null;
          is_active: boolean;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
      };
      saree_reference_images: {
        Row: {
          id: string;
          combination_id: string | null;
          design_id: string | null;
          storage_path: string;
          caption: string | null;
          sort_order: number;
          created_at: string;
        };
      };
      assignments: {
        Row: {
          id: string;
          assignment_code: string;
          worker_id: string;
          design_id: string;
          combination_id: string;
          weaving_instructions_snapshot: string;
          status: AssignmentStatus;
          assigned_at: string | null;
          accepted_at: string | null;
          started_at: string | null;
          submitted_at: string | null;
          verified_at: string | null;
          verified_by: string | null;
          rejection_reason: string | null;
          production_duration_seconds: number | null;
          submission_idempotency_key: string | null;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
      };
      worker_assignment_queues: {
        Row: {
          id: string;
          worker_id: string;
          assignment_id: string;
          queue_sequence: number;
          queue_state: QueueState;
          created_at: string;
          updated_at: string;
        };
      };
      production_logs: {
        Row: {
          id: string;
          assignment_id: string;
          worker_id: string;
          from_status: AssignmentStatus | null;
          to_status: AssignmentStatus;
          actor_id: string | null;
          notes: string | null;
          logged_at: string;
        };
      };
      completion_photos: {
        Row: {
          id: string;
          assignment_id: string;
          worker_id: string;
          storage_bucket: string;
          storage_path: string;
          mime_type: string;
          file_size_bytes: number;
          uploaded_by: string | null;
          uploaded_at: string;
        };
      };
      notifications: {
        Row: {
          id: string;
          recipient_profile_id: string;
          assignment_id: string | null;
          type: NotificationType;
          title: string;
          message: string;
          is_read: boolean;
          created_at: string;
        };
      };
      notification_logs: {
        Row: {
          id: string;
          notification_id: string | null;
          worker_id: string | null;
          assignment_id: string | null;
          channel: string;
          template_name: string;
          recipient_phone: string;
          provider_message_id: string | null;
          delivery_status: DeliveryStatus;
          attempt_count: number;
          next_retry_at: string | null;
          error_message: string | null;
          payload: Json;
          created_at: string;
          updated_at: string;
        };
      };
      production_history: {
        Row: {
          id: string;
          assignment_id: string;
          worker_id: string;
          worker_name_snapshot: string;
          loom_number_snapshot: string;
          design_name_snapshot: string;
          combination_summary_snapshot: string;
          started_at: string | null;
          completed_at: string;
          duration_seconds: number | null;
          verification_status: AssignmentStatus;
          completion_photo_path: string | null;
          created_at: string;
        };
      };
      admin_settings: {
        Row: {
          id: string;
          global_auto_assign_enabled: boolean;
          whatsapp_enabled: boolean;
          max_whatsapp_retries: number;
          require_photo_before_done: boolean;
          updated_by: string | null;
          updated_at: string;
        };
      };
      audit_logs: {
        Row: {
          id: string;
          actor_id: string | null;
          actor_role: string;
          action: string;
          entity_type: string;
          entity_id: string | null;
          metadata: Json;
          ip_address: string | null;
          created_at: string;
        };
      };
    };
  };
}
