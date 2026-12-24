// GENERATED from the linked Supabase project by `npm run gen:types`
// (scripts/generate-supabase-types.mjs). Do not edit by hand: change the
// schema with a migration, then regenerate. Function arguments are widened
// to accept null; see the script for why.
export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.4"
  }
  public: {
    Tables: {
      account_deletion_log: {
        Row: {
          account_created_at: string | null
          deleted_at: string
          deletion_type: string
          email: string | null
          had_client_profile: boolean
          had_provider_profile: boolean
          id: string
          provider_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          account_created_at?: string | null
          deleted_at?: string
          deletion_type: string
          email?: string | null
          had_client_profile: boolean
          had_provider_profile: boolean
          id?: string
          provider_id?: string | null
          user_id: string
        }
        Update: {
          account_created_at?: string | null
          deleted_at?: string
          deletion_type?: string
          email?: string | null
          had_client_profile?: boolean
          had_provider_profile?: boolean
          id?: string
          provider_id?: string | null
          user_id?: string
        }
        Relationships: []
      }
      admin_actions: {
        Row: {
          action: string
          admin_user_id: string | null
          created_at: string
          detail: NonNullable<Json>
          id: string
          target_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          admin_user_id?: string | null
          created_at?: string
          detail?: NonNullable<Json>
          id?: string
          target_id: string
        }
        Update: {
          action?: string
          admin_user_id?: string | null
          created_at?: string
          detail?: NonNullable<Json>
          id?: string
          target_id?: string
        }
        Relationships: []
      }
      admin_users: {
        Row: {
          added_at: string
          note: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          added_at?: string
          note?: string | null
          user_id: string
        }
        Update: {
          added_at?: string
          note?: string | null
          user_id?: string
        }
        Relationships: []
      }
      becca_chat_messages: {
        Row: {
          content: string
          created_at: string | null
          id: string
          image_uri: string | null
          metadata: Json | null
          role: string
          session_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string | null
          id: string
          image_uri?: string | null
          metadata?: Json | null
          role: string
          session_id: string
        }
        Update: {
          content?: string
          created_at?: string | null
          id?: string
          image_uri?: string | null
          metadata?: Json | null
          role?: string
          session_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "becca_chat_messages_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "becca_chat_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      becca_chat_sessions: {
        Row: {
          created_at: string | null
          hat: string
          id: string
          preview: string | null
          title: string
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          hat?: string
          id?: string
          preview?: string | null
          title?: string
          updated_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          hat?: string
          id?: string
          preview?: string | null
          title?: string
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "becca_chat_sessions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      becca_misses: {
        Row: {
          created_at: string
          hat: string
          id: number
          message: string
          resolved_by: string | null
          resolved_capability_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          hat: string
          id?: never
          message: string
          resolved_by?: string | null
          resolved_capability_id?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          hat?: string
          id?: never
          message?: string
          resolved_by?: string | null
          resolved_capability_id?: string | null
          user_id?: string
        }
        Relationships: []
      }
      blocked_terms: {
        Row: {
          created_at: string
          note: string
          pattern: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          note: string
          pattern: string
        }
        Update: {
          created_at?: string
          note?: string
          pattern?: string
        }
        Relationships: []
      }
      booking_add_ons: {
        Row: {
          add_on_id: string | null
          booking_id: string
          id: string
          name_snapshot: string
          price_snapshot: number
        }
        ComputedFields: never
        Insert: {
          add_on_id?: string | null
          booking_id: string
          id?: string
          name_snapshot: string
          price_snapshot: number
        }
        Update: {
          add_on_id?: string | null
          booking_id?: string
          id?: string
          name_snapshot?: string
          price_snapshot?: number
        }
        Relationships: [
          {
            foreignKeyName: "booking_add_ons_add_on_id_fkey"
            columns: ["add_on_id"]
            isOneToOne: false
            referencedRelation: "service_add_ons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_add_ons_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_add_ons_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "client_bookings"
            referencedColumns: ["id"]
          },
        ]
      }
      booking_client_addresses: {
        Row: {
          address: string
          booking_id: string
          created_at: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address: string
          booking_id: string
          created_at?: string
          updated_at?: string
        }
        Update: {
          address?: string
          booking_id?: string
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "booking_client_addresses_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: true
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_client_addresses_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: true
            referencedRelation: "client_bookings"
            referencedColumns: ["id"]
          },
        ]
      }
      booking_fee_charges: {
        Row: {
          amount_pence: number
          booking_id: string
          charged_at: string | null
          client_user_id: string
          created_at: string
          currency: string
          deducted_pence: number
          dispute_outcome: string | null
          dispute_reason: string | null
          dispute_resolved_at: string | null
          dispute_response: string | null
          disputed_at: string | null
          failure_reason: string | null
          fee_consent_record_id: string | null
          id: string
          kind: string
          next_retry_at: string | null
          pay_by: string | null
          payment_intent_id: string | null
          payout_failure_reason: string | null
          payout_pence: number | null
          payout_status: string
          provider_id: string
          release_after: string | null
          release_claimed_at: string | null
          retry_count: number
          retry_payment_method_id: string | null
          status: string
          stripe_account_id: string | null
          stripe_fee_pence: number | null
          stripe_invoice_id: string | null
          stripe_refund_id: string | null
          stripe_transfer_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_pence: number
          booking_id: string
          charged_at?: string | null
          client_user_id: string
          created_at?: string
          currency?: string
          deducted_pence?: number
          dispute_outcome?: string | null
          dispute_reason?: string | null
          dispute_resolved_at?: string | null
          dispute_response?: string | null
          disputed_at?: string | null
          failure_reason?: string | null
          fee_consent_record_id?: string | null
          id?: string
          kind: string
          next_retry_at?: string | null
          pay_by?: string | null
          payment_intent_id?: string | null
          payout_failure_reason?: string | null
          payout_pence?: number | null
          payout_status?: string
          provider_id: string
          release_after?: string | null
          release_claimed_at?: string | null
          retry_count?: number
          retry_payment_method_id?: string | null
          status?: string
          stripe_account_id?: string | null
          stripe_fee_pence?: number | null
          stripe_invoice_id?: string | null
          stripe_refund_id?: string | null
          stripe_transfer_id?: string | null
          updated_at?: string
        }
        Update: {
          amount_pence?: number
          booking_id?: string
          charged_at?: string | null
          client_user_id?: string
          created_at?: string
          currency?: string
          deducted_pence?: number
          dispute_outcome?: string | null
          dispute_reason?: string | null
          dispute_resolved_at?: string | null
          dispute_response?: string | null
          disputed_at?: string | null
          failure_reason?: string | null
          fee_consent_record_id?: string | null
          id?: string
          kind?: string
          next_retry_at?: string | null
          pay_by?: string | null
          payment_intent_id?: string | null
          payout_failure_reason?: string | null
          payout_pence?: number | null
          payout_status?: string
          provider_id?: string
          release_after?: string | null
          release_claimed_at?: string | null
          retry_count?: number
          retry_payment_method_id?: string | null
          status?: string
          stripe_account_id?: string | null
          stripe_fee_pence?: number | null
          stripe_invoice_id?: string | null
          stripe_refund_id?: string | null
          stripe_transfer_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "booking_fee_charges_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_fee_charges_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "client_bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_fee_charges_fee_consent_record_id_fkey"
            columns: ["fee_consent_record_id"]
            isOneToOne: false
            referencedRelation: "fee_consent_records"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_fee_charges_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "providers"
            referencedColumns: ["id"]
          },
        ]
      }
      booking_info_packs: {
        Row: {
          booking_id: string
          client_user_id: string
          content: string
          created_at: string
          emailed_at: string | null
          id: string
          info_pack_id: string | null
          provider_id: string
          service: string | null
          title: string
          viewed_at: string | null
        }
        ComputedFields: never
        Insert: {
          booking_id: string
          client_user_id: string
          content: string
          created_at?: string
          emailed_at?: string | null
          id?: string
          info_pack_id?: string | null
          provider_id: string
          service?: string | null
          title: string
          viewed_at?: string | null
        }
        Update: {
          booking_id?: string
          client_user_id?: string
          content?: string
          created_at?: string
          emailed_at?: string | null
          id?: string
          info_pack_id?: string | null
          provider_id?: string
          service?: string | null
          title?: string
          viewed_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "booking_info_packs_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_info_packs_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "client_bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_info_packs_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "providers"
            referencedColumns: ["id"]
          },
        ]
      }
      booking_intake_forms: {
        Row: {
          answers: Json | null
          answers_consent_at: string | null
          asked_before_booking: boolean
          booking_id: string
          client_signature: string | null
          client_user_id: string
          completed_at: string | null
          created_at: string | null
          due_at: string | null
          emailed_at: string | null
          id: string
          library_form_id: string | null
          provider_id: string
          questions: NonNullable<Json>
          requires_signature: boolean
          sent_at: string | null
          status: string
          title: string
        }
        ComputedFields: never
        Insert: {
          answers?: Json | null
          answers_consent_at?: string | null
          asked_before_booking?: boolean
          booking_id: string
          client_signature?: string | null
          client_user_id: string
          completed_at?: string | null
          created_at?: string | null
          due_at?: string | null
          emailed_at?: string | null
          id?: string
          library_form_id?: string | null
          provider_id: string
          questions?: NonNullable<Json>
          requires_signature?: boolean
          sent_at?: string | null
          status?: string
          title: string
        }
        Update: {
          answers?: Json | null
          answers_consent_at?: string | null
          asked_before_booking?: boolean
          booking_id?: string
          client_signature?: string | null
          client_user_id?: string
          completed_at?: string | null
          created_at?: string | null
          due_at?: string | null
          emailed_at?: string | null
          id?: string
          library_form_id?: string | null
          provider_id?: string
          questions?: NonNullable<Json>
          requires_signature?: boolean
          sent_at?: string | null
          status?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "booking_intake_forms_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_intake_forms_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "client_bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_intake_forms_client_user_id_fkey"
            columns: ["client_user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_intake_forms_library_form_id_fkey"
            columns: ["library_form_id"]
            isOneToOne: false
            referencedRelation: "provider_form_library"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_intake_forms_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "providers"
            referencedColumns: ["id"]
          },
        ]
      }
      booking_messages: {
        Row: {
          booking_id: string
          content: string
          created_at: string
          id: string
          sender_id: string
          sender_role: string
        }
        ComputedFields: never
        Insert: {
          booking_id: string
          content: string
          created_at?: string
          id?: string
          sender_id: string
          sender_role: string
        }
        Update: {
          booking_id?: string
          content?: string
          created_at?: string
          id?: string
          sender_id?: string
          sender_role?: string
        }
        Relationships: [
          {
            foreignKeyName: "booking_messages_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_messages_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "client_bookings"
            referencedColumns: ["id"]
          },
        ]
      }
      booking_refunds: {
        Row: {
          amount_pence: number
          booking_id: string
          created_at: string
          kind: string
          payout_adjust_pence: number
          payout_applied: boolean
          provider_kept_pence: number | null
          reason: string | null
          stripe_refund_id: string
        }
        ComputedFields: never
        Insert: {
          amount_pence: number
          booking_id: string
          created_at?: string
          kind: string
          payout_adjust_pence?: number
          payout_applied?: boolean
          provider_kept_pence?: number | null
          reason?: string | null
          stripe_refund_id: string
        }
        Update: {
          amount_pence?: number
          booking_id?: string
          created_at?: string
          kind?: string
          payout_adjust_pence?: number
          payout_applied?: boolean
          provider_kept_pence?: number | null
          reason?: string | null
          stripe_refund_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "booking_refunds_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_refunds_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "client_bookings"
            referencedColumns: ["id"]
          },
        ]
      }
      booking_reschedule_requests: {
        Row: {
          booking_id: string
          cancel_if_declined: boolean
          created_at: string | null
          group_reschedule_batch_id: string | null
          id: string
          original_date: string
          original_time: string
          provider_available_slots: Json | null
          requested_by: string
          requested_dates: string[] | null
          requested_inside_cancel_window: boolean
          requested_times: string[] | null
          reschedule_count: number | null
          response_note: string | null
          status: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          booking_id: string
          cancel_if_declined?: boolean
          created_at?: string | null
          group_reschedule_batch_id?: string | null
          id?: string
          original_date: string
          original_time: string
          provider_available_slots?: Json | null
          requested_by: string
          requested_dates?: string[] | null
          requested_inside_cancel_window?: boolean
          requested_times?: string[] | null
          reschedule_count?: number | null
          response_note?: string | null
          status?: string
          updated_at?: string | null
        }
        Update: {
          booking_id?: string
          cancel_if_declined?: boolean
          created_at?: string | null
          group_reschedule_batch_id?: string | null
          id?: string
          original_date?: string
          original_time?: string
          provider_available_slots?: Json | null
          requested_by?: string
          requested_dates?: string[] | null
          requested_inside_cancel_window?: boolean
          requested_times?: string[] | null
          reschedule_count?: number | null
          response_note?: string | null
          status?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "booking_reschedule_requests_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: true
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_reschedule_requests_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: true
            referencedRelation: "client_bookings"
            referencedColumns: ["id"]
          },
        ]
      }
      booking_tips: {
        Row: {
          amount_pence: number
          booking_id: string
          client_user_id: string
          created_at: string
          currency: string
          failure_reason: string | null
          id: string
          paid_at: string | null
          payment_intent_id: string | null
          payout_pence: number | null
          payout_status: string
          provider_id: string
          release_after: string | null
          status: string
          stripe_fee_pence: number | null
          stripe_refund_id: string | null
          stripe_transfer_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_pence: number
          booking_id: string
          client_user_id: string
          created_at?: string
          currency?: string
          failure_reason?: string | null
          id?: string
          paid_at?: string | null
          payment_intent_id?: string | null
          payout_pence?: number | null
          payout_status?: string
          provider_id: string
          release_after?: string | null
          status?: string
          stripe_fee_pence?: number | null
          stripe_refund_id?: string | null
          stripe_transfer_id?: string | null
          updated_at?: string
        }
        Update: {
          amount_pence?: number
          booking_id?: string
          client_user_id?: string
          created_at?: string
          currency?: string
          failure_reason?: string | null
          id?: string
          paid_at?: string | null
          payment_intent_id?: string | null
          payout_pence?: number | null
          payout_status?: string
          provider_id?: string
          release_after?: string | null
          status?: string
          stripe_fee_pence?: number | null
          stripe_refund_id?: string | null
          stripe_transfer_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "booking_tips_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: true
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_tips_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: true
            referencedRelation: "client_bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_tips_client_user_id_fkey"
            columns: ["client_user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_tips_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "providers"
            referencedColumns: ["id"]
          },
        ]
      }
      booking_venue_details: {
        Row: {
          address: string | null
          booking_id: string
          coordinates: Json | null
          created_at: string
          directions: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          booking_id: string
          coordinates?: Json | null
          created_at?: string
          directions?: string | null
        }
        Update: {
          address?: string | null
          booking_id?: string
          coordinates?: Json | null
          created_at?: string
          directions?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "booking_venue_details_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: true
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_venue_details_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: true
            referencedRelation: "client_bookings"
            referencedColumns: ["id"]
          },
        ]
      }
      bookings: {
        Row: {
          add_ons_total: number | null
          added_by_provider: boolean
          address_released_at: string | null
          amount_paid: number
          base_price: number
          booking_date: string
          booking_instructions: string | null
          booking_ref: string
          booking_time: string
          cancel_notice_hours: number | null
          cancelled_at: string | null
          cancelled_by: string | null
          card_brand: string | null
          card_last4: string | null
          client_address: string | null
          client_area: string | null
          confirmation_email_attempts: number | null
          confirmation_email_error: string | null
          confirmation_email_queued_at: string | null
          confirmation_email_sent_at: string | null
          confirmed_at: string | null
          created_at: string | null
          customer_email: string | null
          customer_name: string | null
          customer_phone: string | null
          declined_at: string | null
          deposit_amount: number | null
          effective_end: string | null
          effective_start: string | null
          emergency_ack_at: string | null
          end_time: string | null
          group_booking_count: number | null
          group_booking_id: string | null
          hold_batch_id: string | null
          hold_expires_at: string | null
          id: string
          is_emergency_request: boolean
          is_group_booking: boolean | null
          last_rescheduled_at: string | null
          late_cancel_fee_pence: number | null
          late_fee_pence: number | null
          late_reschedule_from: string | null
          loyalty_discount: number
          loyalty_reward_id: string | null
          no_show_counted_at: string | null
          no_show_dispute_reason: string | null
          no_show_disputed_at: string | null
          no_show_fee_pence: number | null
          no_show_marked_at: string | null
          notes: string | null
          occasion_type: string | null
          payment_intent_id: string | null
          payment_method: string | null
          payment_status: string
          payment_type: string
          policy_accepted_at: string | null
          policy_retained_amount: number | null
          policy_snapshot: Json | null
          promo_discount: number
          promotion_id: string | null
          provider_id: string
          provider_logo_snapshot: string | null
          provider_name_snapshot: string
          provider_phone_snapshot: string | null
          reference_image_url: string | null
          refunded_amount: number | null
          refunded_at: string | null
          remaining_balance: number | null
          reschedule_count: number
          reschedule_hold_for: string | null
          safety_ack_at: string | null
          safety_ack_required: boolean
          service_category_snapshot: string | null
          service_charge: number | null
          service_id: string | null
          service_name_snapshot: string
          status: string
          stripe_refund_id: string | null
          style_request: string | null
          updated_at: string | null
          user_id: string
          waitlist_entry_id: string | null
        }
        ComputedFields: never
        Insert: {
          add_ons_total?: number | null
          added_by_provider?: boolean
          address_released_at?: string | null
          amount_paid: number
          base_price: number
          booking_date: string
          booking_instructions?: string | null
          booking_ref: string
          booking_time: string
          cancel_notice_hours?: number | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          card_brand?: string | null
          card_last4?: string | null
          client_address?: string | null
          client_area?: string | null
          confirmation_email_attempts?: number | null
          confirmation_email_error?: string | null
          confirmation_email_queued_at?: string | null
          confirmation_email_sent_at?: string | null
          confirmed_at?: string | null
          created_at?: string | null
          customer_email?: string | null
          customer_name?: string | null
          customer_phone?: string | null
          declined_at?: string | null
          deposit_amount?: number | null
          effective_end?: string | null
          effective_start?: string | null
          emergency_ack_at?: string | null
          end_time?: string | null
          group_booking_count?: number | null
          group_booking_id?: string | null
          hold_batch_id?: string | null
          hold_expires_at?: string | null
          id?: string
          is_emergency_request?: boolean
          is_group_booking?: boolean | null
          last_rescheduled_at?: string | null
          late_cancel_fee_pence?: number | null
          late_fee_pence?: number | null
          late_reschedule_from?: string | null
          loyalty_discount?: number
          loyalty_reward_id?: string | null
          no_show_counted_at?: string | null
          no_show_dispute_reason?: string | null
          no_show_disputed_at?: string | null
          no_show_fee_pence?: number | null
          no_show_marked_at?: string | null
          notes?: string | null
          occasion_type?: string | null
          payment_intent_id?: string | null
          payment_method?: string | null
          payment_status?: string
          payment_type: string
          policy_accepted_at?: string | null
          policy_retained_amount?: number | null
          policy_snapshot?: Json | null
          promo_discount?: number
          promotion_id?: string | null
          provider_id: string
          provider_logo_snapshot?: string | null
          provider_name_snapshot: string
          provider_phone_snapshot?: string | null
          reference_image_url?: string | null
          refunded_amount?: number | null
          refunded_at?: string | null
          remaining_balance?: number | null
          reschedule_count?: number
          reschedule_hold_for?: string | null
          safety_ack_at?: string | null
          safety_ack_required?: boolean
          service_category_snapshot?: string | null
          service_charge?: number | null
          service_id?: string | null
          service_name_snapshot: string
          status?: string
          stripe_refund_id?: string | null
          style_request?: string | null
          updated_at?: string | null
          user_id: string
          waitlist_entry_id?: string | null
        }
        Update: {
          add_ons_total?: number | null
          added_by_provider?: boolean
          address_released_at?: string | null
          amount_paid?: number
          base_price?: number
          booking_date?: string
          booking_instructions?: string | null
          booking_ref?: string
          booking_time?: string
          cancel_notice_hours?: number | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          card_brand?: string | null
          card_last4?: string | null
          client_address?: string | null
          client_area?: string | null
          confirmation_email_attempts?: number | null
          confirmation_email_error?: string | null
          confirmation_email_queued_at?: string | null
          confirmation_email_sent_at?: string | null
          confirmed_at?: string | null
          created_at?: string | null
          customer_email?: string | null
          customer_name?: string | null
          customer_phone?: string | null
          declined_at?: string | null
          deposit_amount?: number | null
          effective_end?: string | null
          effective_start?: string | null
          emergency_ack_at?: string | null
          end_time?: string | null
          group_booking_count?: number | null
          group_booking_id?: string | null
          hold_batch_id?: string | null
          hold_expires_at?: string | null
          id?: string
          is_emergency_request?: boolean
          is_group_booking?: boolean | null
          last_rescheduled_at?: string | null
          late_cancel_fee_pence?: number | null
          late_fee_pence?: number | null
          late_reschedule_from?: string | null
          loyalty_discount?: number
          loyalty_reward_id?: string | null
          no_show_counted_at?: string | null
          no_show_dispute_reason?: string | null
          no_show_disputed_at?: string | null
          no_show_fee_pence?: number | null
          no_show_marked_at?: string | null
          notes?: string | null
          occasion_type?: string | null
          payment_intent_id?: string | null
          payment_method?: string | null
          payment_status?: string
          payment_type?: string
          policy_accepted_at?: string | null
          policy_retained_amount?: number | null
          policy_snapshot?: Json | null
          promo_discount?: number
          promotion_id?: string | null
          provider_id?: string
          provider_logo_snapshot?: string | null
          provider_name_snapshot?: string
          provider_phone_snapshot?: string | null
          reference_image_url?: string | null
          refunded_amount?: number | null
          refunded_at?: string | null
          remaining_balance?: number | null
          reschedule_count?: number
          reschedule_hold_for?: string | null
          safety_ack_at?: string | null
          safety_ack_required?: boolean
          service_category_snapshot?: string | null
          service_charge?: number | null
          service_id?: string | null
          service_name_snapshot?: string
          status?: string
          stripe_refund_id?: string | null
          style_request?: string | null
          updated_at?: string | null
          user_id?: string
          waitlist_entry_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "bookings_loyalty_reward_id_fkey"
            columns: ["loyalty_reward_id"]
            isOneToOne: false
            referencedRelation: "loyalty_rewards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bookings_promotion_id_fkey"
            columns: ["promotion_id"]
            isOneToOne: false
            referencedRelation: "promotions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bookings_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "providers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bookings_reschedule_hold_for_fkey"
            columns: ["reschedule_hold_for"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bookings_reschedule_hold_for_fkey"
            columns: ["reschedule_hold_for"]
            isOneToOne: false
            referencedRelation: "client_bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bookings_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bookings_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bookings_waitlist_entry_id_fkey"
            columns: ["waitlist_entry_id"]
            isOneToOne: false
            referencedRelation: "provider_waitlist"
            referencedColumns: ["id"]
          },
        ]
      }
      bookmarks: {
        Row: {
          created_at: string | null
          id: string
          provider_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          provider_id: string
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          provider_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "bookmarks_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "providers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bookmarks_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      checkout_batch_items: {
        Row: {
          add_on_ids: NonNullable<Json>
          booking_id: string
          checkout_batch_id: string
        }
        ComputedFields: never
        Insert: {
          add_on_ids?: NonNullable<Json>
          booking_id: string
          checkout_batch_id: string
        }
        Update: {
          add_on_ids?: NonNullable<Json>
          booking_id?: string
          checkout_batch_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "checkout_batch_items_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "checkout_batch_items_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "client_bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "checkout_batch_items_checkout_batch_id_fkey"
            columns: ["checkout_batch_id"]
            isOneToOne: false
            referencedRelation: "checkout_batches"
            referencedColumns: ["id"]
          },
        ]
      }
      checkout_batches: {
        Row: {
          amount_due: number
          created_at: string
          currency: string
          expires_at: string
          fee_consent_at: string | null
          finalised_at: string | null
          id: string
          loyalty_discount: number
          outcome: string | null
          payment_intent_id: string | null
          platform_fee: number
          sheet_amount_pence: number | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_due: number
          created_at?: string
          currency?: string
          expires_at?: string
          fee_consent_at?: string | null
          finalised_at?: string | null
          id?: string
          loyalty_discount?: number
          outcome?: string | null
          payment_intent_id?: string | null
          platform_fee?: number
          sheet_amount_pence?: number | null
          status?: string
          user_id: string
        }
        Update: {
          amount_due?: number
          created_at?: string
          currency?: string
          expires_at?: string
          fee_consent_at?: string | null
          finalised_at?: string | null
          id?: string
          loyalty_discount?: number
          outcome?: string | null
          payment_intent_id?: string | null
          platform_fee?: number
          sheet_amount_pence?: number | null
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "checkout_batches_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      client_blocks: {
        Row: {
          blocked_id: string
          blocker_id: string
          created_at: string
        }
        ComputedFields: never
        Insert: {
          blocked_id: string
          blocker_id: string
          created_at?: string
        }
        Update: {
          blocked_id?: string
          blocker_id?: string
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_blocks_blocked_id_fkey"
            columns: ["blocked_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_blocks_blocker_id_fkey"
            columns: ["blocker_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      client_external_bookings: {
        Row: {
          booking_date: string
          client_id: string
          created_at: string
          id: string
          provider_id: string
          service_label: string
          start_time: string
        }
        ComputedFields: never
        Insert: {
          booking_date: string
          client_id?: string
          created_at?: string
          id?: string
          provider_id: string
          service_label: string
          start_time: string
        }
        Update: {
          booking_date?: string
          client_id?: string
          created_at?: string
          id?: string
          provider_id?: string
          service_label?: string
          start_time?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_external_bookings_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "providers"
            referencedColumns: ["id"]
          },
        ]
      }
      client_follows: {
        Row: {
          created_at: string
          followee_id: string
          follower_id: string
          responded_at: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          followee_id: string
          follower_id: string
          responded_at?: string | null
          status: string
        }
        Update: {
          created_at?: string
          followee_id?: string
          follower_id?: string
          responded_at?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_follows_followee_id_fkey"
            columns: ["followee_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_follows_follower_id_fkey"
            columns: ["follower_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      client_hidden_providers: {
        Row: {
          client_id: string
          created_at: string
          provider_id: string
        }
        ComputedFields: never
        Insert: {
          client_id: string
          created_at?: string
          provider_id: string
        }
        Update: {
          client_id?: string
          created_at?: string
          provider_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_hidden_providers_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_hidden_providers_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "providers"
            referencedColumns: ["id"]
          },
        ]
      }
      client_phone_index: {
        Row: {
          phone_hash: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          phone_hash: string
          user_id: string
        }
        Update: {
          phone_hash?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_phone_index_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      client_points_ledger: {
        Row: {
          booking_id: string | null
          client_id: string
          created_at: string
          delta: number
          id: string
          provider_id: string | null
          reason: string
          review_id: string | null
        }
        ComputedFields: never
        Insert: {
          booking_id?: string | null
          client_id: string
          created_at?: string
          delta: number
          id?: string
          provider_id?: string | null
          reason: string
          review_id?: string | null
        }
        Update: {
          booking_id?: string | null
          client_id?: string
          created_at?: string
          delta?: number
          id?: string
          provider_id?: string | null
          reason?: string
          review_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "client_points_ledger_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_points_ledger_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "client_bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_points_ledger_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_points_ledger_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "providers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_points_ledger_review_id_fkey"
            columns: ["review_id"]
            isOneToOne: false
            referencedRelation: "reviews"
            referencedColumns: ["id"]
          },
        ]
      }
      client_provider_reliability: {
        Row: {
          client_user_id: string
          late_cancel_count: number
          no_show_count: number
          provider_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          client_user_id: string
          late_cancel_count?: number
          no_show_count?: number
          provider_id: string
          updated_at?: string
        }
        Update: {
          client_user_id?: string
          late_cancel_count?: number
          no_show_count?: number
          provider_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_provider_reliability_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "providers"
            referencedColumns: ["id"]
          },
        ]
      }
      client_social_settings: {
        Row: {
          findable_by_phone: boolean
          is_private: boolean
          show_where_i_go: boolean | null
          updated_at: string
          user_id: string
          where_i_go_notice_seen_at: string | null
        }
        ComputedFields: never
        Insert: {
          findable_by_phone?: boolean
          is_private?: boolean
          show_where_i_go?: boolean | null
          updated_at?: string
          user_id: string
          where_i_go_notice_seen_at?: string | null
        }
        Update: {
          findable_by_phone?: boolean
          is_private?: boolean
          show_where_i_go?: boolean | null
          updated_at?: string
          user_id?: string
          where_i_go_notice_seen_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "client_social_settings_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      client_stripe_customers: {
        Row: {
          created_at: string
          stripe_customer_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          stripe_customer_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          stripe_customer_id?: string
          user_id?: string
        }
        Relationships: []
      }
      event_checklist_items: {
        Row: {
          category: string | null
          event_plan_id: string
          id: string
          is_completed: boolean | null
          sort_order: number | null
          text: string
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          event_plan_id: string
          id?: string
          is_completed?: boolean | null
          sort_order?: number | null
          text: string
        }
        Update: {
          category?: string | null
          event_plan_id?: string
          id?: string
          is_completed?: boolean | null
          sort_order?: number | null
          text?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_checklist_items_event_plan_id_fkey"
            columns: ["event_plan_id"]
            isOneToOne: false
            referencedRelation: "event_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      event_plans: {
        Row: {
          created_at: string | null
          event_date: string
          goal_portfolio_item_id: string | null
          id: string
          is_active: boolean | null
          name: string
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          event_date: string
          goal_portfolio_item_id?: string | null
          id?: string
          is_active?: boolean | null
          name: string
          updated_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          event_date?: string
          goal_portfolio_item_id?: string | null
          id?: string
          is_active?: boolean | null
          name?: string
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_plans_goal_portfolio_item_id_fkey"
            columns: ["goal_portfolio_item_id"]
            isOneToOne: false
            referencedRelation: "portfolio_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_plans_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      event_tasks: {
        Row: {
          category: string | null
          event_plan_id: string
          id: string
          portfolio_item_id: string | null
          provider_id: string | null
          provider_name: string | null
          scheduled_date: string | null
          service_id: string | null
          service_name: string | null
          sort_order: number | null
          status: string | null
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          event_plan_id: string
          id?: string
          portfolio_item_id?: string | null
          provider_id?: string | null
          provider_name?: string | null
          scheduled_date?: string | null
          service_id?: string | null
          service_name?: string | null
          sort_order?: number | null
          status?: string | null
        }
        Update: {
          category?: string | null
          event_plan_id?: string
          id?: string
          portfolio_item_id?: string | null
          provider_id?: string | null
          provider_name?: string | null
          scheduled_date?: string | null
          service_id?: string | null
          service_name?: string | null
          sort_order?: number | null
          status?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "event_tasks_event_plan_id_fkey"
            columns: ["event_plan_id"]
            isOneToOne: false
            referencedRelation: "event_plans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_tasks_portfolio_item_id_fkey"
            columns: ["portfolio_item_id"]
            isOneToOne: false
            referencedRelation: "portfolio_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_tasks_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "providers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_tasks_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id"]
          },
        ]
      }
      explore_collection_items: {
        Row: {
          added_at: string
          collection_id: string
          item_id: string
        }
        ComputedFields: never
        Insert: {
          added_at?: string
          collection_id: string
          item_id: string
        }
        Update: {
          added_at?: string
          collection_id?: string
          item_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "explore_collection_items_collection_id_fkey"
            columns: ["collection_id"]
            isOneToOne: false
            referencedRelation: "explore_collections"
            referencedColumns: ["id"]
          },
        ]
      }
      explore_collections: {
        Row: {
          color: string
          created_at: string
          id: string
          name: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          color?: string
          created_at?: string
          id?: string
          name: string
          updated_at?: string
          user_id: string
        }
        Update: {
          color?: string
          created_at?: string
          id?: string
          name?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "explore_collections_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      fee_consent_records: {
        Row: {
          app_platform: string | null
          app_version: string | null
          checkout_batch_id: string
          consented_at: string
          fees: NonNullable<Json>
          id: string
          terms_sha256: string
          terms_version: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          app_platform?: string | null
          app_version?: string | null
          checkout_batch_id: string
          consented_at?: string
          fees: NonNullable<Json>
          id?: string
          terms_sha256: string
          terms_version: string
          user_id: string
        }
        Update: {
          app_platform?: string | null
          app_version?: string | null
          checkout_batch_id?: string
          consented_at?: string
          fees?: NonNullable<Json>
          id?: string
          terms_sha256?: string
          terms_version?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fee_consent_records_terms_version_fkey"
            columns: ["terms_version"]
            isOneToOne: false
            referencedRelation: "fee_terms_versions"
            referencedColumns: ["version"]
          },
        ]
      }
      fee_terms_versions: {
        Row: {
          body: string
          consent_line: string
          heading: string
          late_cancel_line: string | null
          published_at: string
          sha256: string
          version: string
        }
        ComputedFields: never
        Insert: {
          body: string
          consent_line: string
          heading: string
          late_cancel_line?: string | null
          published_at?: string
          sha256: string
          version: string
        }
        Update: {
          body?: string
          consent_line?: string
          heading?: string
          late_cancel_line?: string | null
          published_at?: string
          sha256?: string
          version?: string
        }
        Relationships: []
      }
      info_packs: {
        Row: {
          content: string
          created_at: string
          id: string
          provider_id: string
          send_to_upcoming: boolean
          service: string
          service_names: string[]
          title: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          provider_id: string
          send_to_upcoming?: boolean
          service?: string
          service_names?: string[]
          title: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          provider_id?: string
          send_to_upcoming?: boolean
          service?: string
          service_names?: string[]
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "info_packs_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      listing_details: {
        Row: {
          hair_types: string | null
          opening_hours: string[]
          postcode_district: string | null
          provider_id: string
          slot_release: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          hair_types?: string | null
          opening_hours?: string[]
          postcode_district?: string | null
          provider_id: string
          slot_release?: string | null
          updated_at?: string
        }
        Update: {
          hair_types?: string | null
          opening_hours?: string[]
          postcode_district?: string | null
          provider_id?: string
          slot_release?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "listing_details_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: true
            referencedRelation: "providers"
            referencedColumns: ["id"]
          },
        ]
      }
      listing_menus: {
        Row: {
          about: string | null
          add_ons: NonNullable<Json>
          currency: string
          opening_hours: string[]
          price_max: number | null
          price_min: number | null
          provider_id: string
          read_at: string
          service_count: number
          source_system: string
          source_url: string
        }
        ComputedFields: never
        Insert: {
          about?: string | null
          add_ons?: NonNullable<Json>
          currency?: string
          opening_hours?: string[]
          price_max?: number | null
          price_min?: number | null
          provider_id: string
          read_at: string
          service_count: number
          source_system: string
          source_url: string
        }
        Update: {
          about?: string | null
          add_ons?: NonNullable<Json>
          currency?: string
          opening_hours?: string[]
          price_max?: number | null
          price_min?: number | null
          provider_id?: string
          read_at?: string
          service_count?: number
          source_system?: string
          source_url?: string
        }
        Relationships: [
          {
            foreignKeyName: "listing_menus_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: true
            referencedRelation: "providers"
            referencedColumns: ["id"]
          },
        ]
      }
      listing_services: {
        Row: {
          deposit: number | null
          description: string | null
          duration_min: number | null
          id: number
          name: string
          position: number
          price: number | null
          price_from: boolean
          price_text: string | null
          provider_id: string
          section: string | null
        }
        ComputedFields: never
        Insert: {
          deposit?: number | null
          description?: string | null
          duration_min?: number | null
          id?: never
          name: string
          position: number
          price?: number | null
          price_from?: boolean
          price_text?: string | null
          provider_id: string
          section?: string | null
        }
        Update: {
          deposit?: number | null
          description?: string | null
          duration_min?: number | null
          id?: never
          name?: string
          position?: number
          price?: number | null
          price_from?: boolean
          price_text?: string | null
          provider_id?: string
          section?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "listing_services_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "listing_menus"
            referencedColumns: ["provider_id"]
          },
        ]
      }
      loyalty_cards: {
        Row: {
          created_at: string
          is_active: boolean
          look: string
          provider_id: string
          reward_cap: number | null
          reward_type: string
          reward_value: number
          service_ids: string[]
          stamping: string
          updated_at: string
          visits_required: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          is_active?: boolean
          look?: string
          provider_id: string
          reward_cap?: number | null
          reward_type: string
          reward_value: number
          service_ids?: string[]
          stamping?: string
          updated_at?: string
          visits_required: number
        }
        Update: {
          created_at?: string
          is_active?: boolean
          look?: string
          provider_id?: string
          reward_cap?: number | null
          reward_type?: string
          reward_value?: number
          service_ids?: string[]
          stamping?: string
          updated_at?: string
          visits_required?: number
        }
        Relationships: [
          {
            foreignKeyName: "loyalty_cards_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: true
            referencedRelation: "providers"
            referencedColumns: ["id"]
          },
        ]
      }
      loyalty_memberships: {
        Row: {
          client_id: string
          created_at: string
          id: string
          provider_id: string
          reward_cap: number | null
          reward_type: string
          reward_value: number
          service_ids: string[]
          updated_at: string
          visits_required: number
        }
        ComputedFields: never
        Insert: {
          client_id: string
          created_at?: string
          id?: string
          provider_id: string
          reward_cap?: number | null
          reward_type: string
          reward_value: number
          service_ids?: string[]
          updated_at?: string
          visits_required: number
        }
        Update: {
          client_id?: string
          created_at?: string
          id?: string
          provider_id?: string
          reward_cap?: number | null
          reward_type?: string
          reward_value?: number
          service_ids?: string[]
          updated_at?: string
          visits_required?: number
        }
        Relationships: [
          {
            foreignKeyName: "loyalty_memberships_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "loyalty_memberships_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "providers"
            referencedColumns: ["id"]
          },
        ]
      }
      loyalty_rewards: {
        Row: {
          client_id: string
          earned_at: string
          given_by: string | null
          given_in_person_at: string | null
          id: string
          membership_id: string
          provider_id: string
          reward_cap: number | null
          reward_type: string
          reward_value: number
          service_ids: string[]
        }
        ComputedFields: never
        Insert: {
          client_id: string
          earned_at?: string
          given_by?: string | null
          given_in_person_at?: string | null
          id?: string
          membership_id: string
          provider_id: string
          reward_cap?: number | null
          reward_type: string
          reward_value: number
          service_ids?: string[]
        }
        Update: {
          client_id?: string
          earned_at?: string
          given_by?: string | null
          given_in_person_at?: string | null
          id?: string
          membership_id?: string
          provider_id?: string
          reward_cap?: number | null
          reward_type?: string
          reward_value?: number
          service_ids?: string[]
        }
        Relationships: [
          {
            foreignKeyName: "loyalty_rewards_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "loyalty_rewards_given_by_fkey"
            columns: ["given_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "loyalty_rewards_membership_id_fkey"
            columns: ["membership_id"]
            isOneToOne: false
            referencedRelation: "loyalty_memberships"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "loyalty_rewards_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "providers"
            referencedColumns: ["id"]
          },
        ]
      }
      loyalty_stamps: {
        Row: {
          added_by: string | null
          booking_id: string | null
          created_at: string
          id: string
          membership_id: string
          reward_id: string | null
          source: string
          stamped_on: string
        }
        ComputedFields: never
        Insert: {
          added_by?: string | null
          booking_id?: string | null
          created_at?: string
          id?: string
          membership_id: string
          reward_id?: string | null
          source: string
          stamped_on: string
        }
        Update: {
          added_by?: string | null
          booking_id?: string | null
          created_at?: string
          id?: string
          membership_id?: string
          reward_id?: string | null
          source?: string
          stamped_on?: string
        }
        Relationships: [
          {
            foreignKeyName: "loyalty_stamps_added_by_fkey"
            columns: ["added_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "loyalty_stamps_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: true
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "loyalty_stamps_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: true
            referencedRelation: "client_bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "loyalty_stamps_membership_id_fkey"
            columns: ["membership_id"]
            isOneToOne: false
            referencedRelation: "loyalty_memberships"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "loyalty_stamps_reward_id_fkey"
            columns: ["reward_id"]
            isOneToOne: false
            referencedRelation: "loyalty_rewards"
            referencedColumns: ["id"]
          },
        ]
      }
      maintenance_items: {
        Row: {
          ask_pushed_on: string | null
          created_at: string
          due_on: string
          due_push_count: number
          event_on: string | null
          id: string
          interval_edited: boolean
          interval_source: string
          kind: string
          last_done_on: string | null
          last_pushed_on: string | null
          learned_days: number | null
          learned_from: number | null
          note: string | null
          origin: string
          paused: boolean
          pending_since: string | null
          provider_id: string | null
          provider_name: string | null
          repeat_weeks: number | null
          service_id: string | null
          source_booking_id: string | null
          title: string
          type_key: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          ask_pushed_on?: string | null
          created_at?: string
          due_on: string
          due_push_count?: number
          event_on?: string | null
          id?: string
          interval_edited?: boolean
          interval_source?: string
          kind: string
          last_done_on?: string | null
          last_pushed_on?: string | null
          learned_days?: number | null
          learned_from?: number | null
          note?: string | null
          origin: string
          paused?: boolean
          pending_since?: string | null
          provider_id?: string | null
          provider_name?: string | null
          repeat_weeks?: number | null
          service_id?: string | null
          source_booking_id?: string | null
          title: string
          type_key?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          ask_pushed_on?: string | null
          created_at?: string
          due_on?: string
          due_push_count?: number
          event_on?: string | null
          id?: string
          interval_edited?: boolean
          interval_source?: string
          kind?: string
          last_done_on?: string | null
          last_pushed_on?: string | null
          learned_days?: number | null
          learned_from?: number | null
          note?: string | null
          origin?: string
          paused?: boolean
          pending_since?: string | null
          provider_id?: string | null
          provider_name?: string | null
          repeat_weeks?: number | null
          service_id?: string | null
          source_booking_id?: string | null
          title?: string
          type_key?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "maintenance_items_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "providers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "maintenance_items_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "maintenance_items_source_booking_id_fkey"
            columns: ["source_booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "maintenance_items_source_booking_id_fkey"
            columns: ["source_booking_id"]
            isOneToOne: false
            referencedRelation: "client_bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "maintenance_items_type_key_fkey"
            columns: ["type_key"]
            isOneToOne: false
            referencedRelation: "maintenance_service_types"
            referencedColumns: ["key"]
          },
          {
            foreignKeyName: "maintenance_items_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      maintenance_service_types: {
        Row: {
          default_weeks: number
          key: string
          keywords: string[]
          search_category: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          default_weeks: number
          key: string
          keywords?: string[]
          search_category: string
          sort_order: number
        }
        Update: {
          default_weeks?: number
          key?: string
          keywords?: string[]
          search_category?: string
          sort_order?: number
        }
        Relationships: []
      }
      maintenance_settings: {
        Row: {
          created_at: string
          last_patch_test_on: string | null
          protective_style: string | null
          protective_wear_weeks: number | null
          setup_completed_at: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          last_patch_test_on?: string | null
          protective_style?: string | null
          protective_wear_weeks?: number | null
          setup_completed_at?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          last_patch_test_on?: string | null
          protective_style?: string | null
          protective_wear_weeks?: number | null
          setup_completed_at?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "maintenance_settings_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          booking_id: string | null
          created_at: string | null
          id: string
          is_actionable: boolean | null
          is_read: boolean | null
          message: string
          metadata: Json | null
          priority: string
          provider_id: string | null
          push_delivery_claimed_at: string | null
          recipient_role: string
          target_role: string
          title: string
          type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          booking_id?: string | null
          created_at?: string | null
          id?: string
          is_actionable?: boolean | null
          is_read?: boolean | null
          message: string
          metadata?: Json | null
          priority?: string
          provider_id?: string | null
          push_delivery_claimed_at?: string | null
          recipient_role?: string
          target_role?: string
          title: string
          type: string
          user_id: string
        }
        Update: {
          booking_id?: string | null
          created_at?: string | null
          id?: string
          is_actionable?: boolean | null
          is_read?: boolean | null
          message?: string
          metadata?: Json | null
          priority?: string
          provider_id?: string | null
          push_delivery_claimed_at?: string | null
          recipient_role?: string
          target_role?: string
          title?: string
          type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "client_bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "providers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_dispute_bookings: {
        Row: {
          booking_id: string
          dispute_id: string
          paid_back_pence: number
          paid_back_transfer_id: string | null
          role: string
          taken_back_at: string | null
        }
        ComputedFields: never
        Insert: {
          booking_id: string
          dispute_id: string
          paid_back_pence?: number
          paid_back_transfer_id?: string | null
          role: string
          taken_back_at?: string | null
        }
        Update: {
          booking_id?: string
          dispute_id?: string
          paid_back_pence?: number
          paid_back_transfer_id?: string | null
          role?: string
          taken_back_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payment_dispute_bookings_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_dispute_bookings_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "client_bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_dispute_bookings_dispute_id_fkey"
            columns: ["dispute_id"]
            isOneToOne: false
            referencedRelation: "payment_disputes"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_disputes: {
        Row: {
          amount_pence: number
          attributed_at: string | null
          attributed_by: string | null
          attribution: string
          charge_id: string
          closed_at: string | null
          id: string
          opened_at: string
          outcome: string | null
          payment_intent_id: string
          reason: string | null
          stripe_dispute_id: string
          stripe_status: string
        }
        ComputedFields: never
        Insert: {
          amount_pence: number
          attributed_at?: string | null
          attributed_by?: string | null
          attribution: string
          charge_id: string
          closed_at?: string | null
          id?: string
          opened_at?: string
          outcome?: string | null
          payment_intent_id: string
          reason?: string | null
          stripe_dispute_id: string
          stripe_status: string
        }
        Update: {
          amount_pence?: number
          attributed_at?: string | null
          attributed_by?: string | null
          attribution?: string
          charge_id?: string
          closed_at?: string | null
          id?: string
          opened_at?: string
          outcome?: string | null
          payment_intent_id?: string
          reason?: string | null
          stripe_dispute_id?: string
          stripe_status?: string
        }
        Relationships: []
      }
      payment_methods: {
        Row: {
          card_brand: string | null
          created_at: string | null
          exp_month: number | null
          exp_year: number | null
          id: string
          is_default: boolean | null
          last_four: string | null
          stripe_payment_method_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          card_brand?: string | null
          created_at?: string | null
          exp_month?: number | null
          exp_year?: number | null
          id?: string
          is_default?: boolean | null
          last_four?: string | null
          stripe_payment_method_id: string
          user_id: string
        }
        Update: {
          card_brand?: string | null
          created_at?: string | null
          exp_month?: number | null
          exp_year?: number | null
          id?: string
          is_default?: boolean | null
          last_four?: string | null
          stripe_payment_method_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_methods_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      portfolio_items: {
        Row: {
          aspect_ratio: number | null
          caption: string | null
          category: string | null
          created_at: string | null
          hair_type_shown: string | null
          hero_frame: Json | null
          hero_order: number | null
          id: string
          image_url: string
          is_featured: boolean | null
          in_portfolio: boolean
          occasion_tags: string[] | null
          price: number | null
          provider_id: string
          service_id: string | null
          skin_tone_shown: string | null
          tags: string[] | null
          trend_names: string[] | null
          vibe_tags: string[] | null
        }
        ComputedFields: never
        Insert: {
          aspect_ratio?: number | null
          caption?: string | null
          category?: string | null
          created_at?: string | null
          hair_type_shown?: string | null
          hero_frame?: Json | null
          hero_order?: number | null
          id?: string
          image_url: string
          is_featured?: boolean | null
          in_portfolio?: boolean
          occasion_tags?: string[] | null
          price?: number | null
          provider_id: string
          service_id?: string | null
          skin_tone_shown?: string | null
          tags?: string[] | null
          trend_names?: string[] | null
          vibe_tags?: string[] | null
        }
        Update: {
          aspect_ratio?: number | null
          caption?: string | null
          category?: string | null
          created_at?: string | null
          hair_type_shown?: string | null
          hero_frame?: Json | null
          hero_order?: number | null
          id?: string
          image_url?: string
          is_featured?: boolean | null
          in_portfolio?: boolean
          occasion_tags?: string[] | null
          price?: number | null
          provider_id?: string
          service_id?: string | null
          skin_tone_shown?: string | null
          tags?: string[] | null
          trend_names?: string[] | null
          vibe_tags?: string[] | null
        }
        Relationships: [
          {
            foreignKeyName: "portfolio_items_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "providers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "portfolio_items_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id"]
          },
        ]
      }
      promotions: {
        Row: {
          created_at: string | null
          description: string | null
          discount_amount: number | null
          discount_percent: number | null
          discount_text: string | null
          id: string
          image_url: string | null
          is_active: boolean | null
          notify_sent_at: string | null
          promo_code: string | null
          provider_id: string
          scheduled_notify_at: string | null
          service_category: string | null
          service_ids: string[] | null
          title: string
          valid_from: string
          valid_until: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          description?: string | null
          discount_amount?: number | null
          discount_percent?: number | null
          discount_text?: string | null
          id?: string
          image_url?: string | null
          is_active?: boolean | null
          notify_sent_at?: string | null
          promo_code?: string | null
          provider_id: string
          scheduled_notify_at?: string | null
          service_category?: string | null
          service_ids?: string[] | null
          title: string
          valid_from?: string
          valid_until: string
        }
        Update: {
          created_at?: string | null
          description?: string | null
          discount_amount?: number | null
          discount_percent?: number | null
          discount_text?: string | null
          id?: string
          image_url?: string | null
          is_active?: boolean | null
          notify_sent_at?: string | null
          promo_code?: string | null
          provider_id?: string
          scheduled_notify_at?: string | null
          service_category?: string | null
          service_ids?: string[] | null
          title?: string
          valid_from?: string
          valid_until?: string
        }
        Relationships: [
          {
            foreignKeyName: "promotions_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "providers"
            referencedColumns: ["id"]
          },
        ]
      }
      provider_achievements: {
        Row: {
          achievement_key: string
          created_at: string
          earned_on: string
          provider_id: string
        }
        ComputedFields: never
        Insert: {
          achievement_key: string
          created_at?: string
          earned_on: string
          provider_id: string
        }
        Update: {
          achievement_key?: string
          created_at?: string
          earned_on?: string
          provider_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "provider_achievements_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "providers"
            referencedColumns: ["id"]
          },
        ]
      }
      provider_add_ons: {
        Row: {
          applies_to: string
          category_names: string[]
          created_at: string
          description: string | null
          excluded_service_ids: string[]
          extra_minutes: number
          id: string
          included_service_ids: string[]
          is_active: boolean
          name: string
          price: number
          provider_id: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          applies_to?: string
          category_names?: string[]
          created_at?: string
          description?: string | null
          excluded_service_ids?: string[]
          extra_minutes?: number
          id?: string
          included_service_ids?: string[]
          is_active?: boolean
          name: string
          price: number
          provider_id: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          applies_to?: string
          category_names?: string[]
          created_at?: string
          description?: string | null
          excluded_service_ids?: string[]
          extra_minutes?: number
          id?: string
          included_service_ids?: string[]
          is_active?: boolean
          name?: string
          price?: number
          provider_id?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "provider_add_ons_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "providers"
            referencedColumns: ["id"]
          },
        ]
      }
      provider_availability: {
        Row: {
          close_time: string
          day_of_week: number
          id: string
          is_closed: boolean | null
          open_time: string
          provider_id: string
        }
        ComputedFields: never
        Insert: {
          close_time: string
          day_of_week: number
          id?: string
          is_closed?: boolean | null
          open_time: string
          provider_id: string
        }
        Update: {
          close_time?: string
          day_of_week?: number
          id?: string
          is_closed?: boolean | null
          open_time?: string
          provider_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "provider_availability_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "providers"
            referencedColumns: ["id"]
          },
        ]
      }
      provider_availability_overrides: {
        Row: {
          availability_date: string
          created_at: string
          end_time: string | null
          id: string
          is_closed: boolean
          provider_id: string
          reason: string | null
          start_time: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          availability_date: string
          created_at?: string
          end_time?: string | null
          id?: string
          is_closed?: boolean
          provider_id: string
          reason?: string | null
          start_time?: string | null
          updated_at?: string
        }
        Update: {
          availability_date?: string
          created_at?: string
          end_time?: string | null
          id?: string
          is_closed?: boolean
          provider_id?: string
          reason?: string | null
          start_time?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "provider_availability_overrides_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "providers"
            referencedColumns: ["id"]
          },
        ]
      }
      provider_availability_windows: {
        Row: {
          created_at: string
          day_of_week: number
          end_time: string
          id: string
          provider_id: string
          start_time: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          day_of_week: number
          end_time: string
          id?: string
          provider_id: string
          start_time: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          day_of_week?: number
          end_time?: string
          id?: string
          provider_id?: string
          start_time?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "provider_availability_windows_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "providers"
            referencedColumns: ["id"]
          },
        ]
      }
      provider_blocked_dates: {
        Row: {
          blocked_date: string
          id: string
          provider_id: string
          reason: string | null
        }
        ComputedFields: never
        Insert: {
          blocked_date: string
          id?: string
          provider_id: string
          reason?: string | null
        }
        Update: {
          blocked_date?: string
          id?: string
          provider_id?: string
          reason?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "provider_blocked_dates_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "providers"
            referencedColumns: ["id"]
          },
        ]
      }
      provider_booked_contact: {
        Row: {
          email: string | null
          phone: string | null
          provider_id: string
          updated_at: string
          whatsapp_number: string | null
        }
        ComputedFields: never
        Insert: {
          email?: string | null
          phone?: string | null
          provider_id: string
          updated_at?: string
          whatsapp_number?: string | null
        }
        Update: {
          email?: string | null
          phone?: string | null
          provider_id?: string
          updated_at?: string
          whatsapp_number?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "provider_booked_contact_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: true
            referencedRelation: "providers"
            referencedColumns: ["id"]
          },
        ]
      }
      provider_calendar_busy_blocks: {
        Row: {
          block_date: string
          end_time: string
          id: number
          provider_id: string
          start_time: string
        }
        ComputedFields: never
        Insert: {
          block_date: string
          end_time: string
          id?: never
          provider_id: string
          start_time: string
        }
        Update: {
          block_date?: string
          end_time?: string
          id?: never
          provider_id?: string
          start_time?: string
        }
        Relationships: [
          {
            foreignKeyName: "provider_calendar_busy_blocks_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "providers"
            referencedColumns: ["id"]
          },
        ]
      }
      provider_calendar_sync: {
        Row: {
          block_count: number
          provider_id: string
          synced_at: string
          synced_through: string
        }
        ComputedFields: never
        Insert: {
          block_count?: number
          provider_id: string
          synced_at?: string
          synced_through: string
        }
        Update: {
          block_count?: number
          provider_id?: string
          synced_at?: string
          synced_through?: string
        }
        Relationships: [
          {
            foreignKeyName: "provider_calendar_sync_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: true
            referencedRelation: "providers"
            referencedColumns: ["id"]
          },
        ]
      }
      provider_claim_requests: {
        Row: {
          bio_code: string
          created_at: string
          decided_at: string | null
          id: string
          instagram_handle: string
          listing_name: string
          provider_id: string | null
          review_note: string | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          bio_code: string
          created_at?: string
          decided_at?: string | null
          id?: string
          instagram_handle: string
          listing_name: string
          provider_id?: string | null
          review_note?: string | null
          status?: string
          user_id: string
        }
        Update: {
          bio_code?: string
          created_at?: string
          decided_at?: string | null
          id?: string
          instagram_handle?: string
          listing_name?: string
          provider_id?: string | null
          review_note?: string | null
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "provider_claim_requests_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "providers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "provider_claim_requests_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      provider_claim_verifications: {
        Row: {
          attempts: number
          code_hash: string
          expires_at: string
          last_sent_at: string
          provider_id: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          code_hash: string
          expires_at: string
          last_sent_at: string
          provider_id: string
        }
        Update: {
          attempts?: number
          code_hash?: string
          expires_at?: string
          last_sent_at?: string
          provider_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "provider_claim_verifications_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: true
            referencedRelation: "providers"
            referencedColumns: ["id"]
          },
        ]
      }
      provider_client_notes: {
        Row: {
          client_id: string
          note: string
          provider_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          client_id: string
          note: string
          provider_id: string
          updated_at?: string
        }
        Update: {
          client_id?: string
          note?: string
          provider_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "provider_client_notes_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "provider_client_notes_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "providers"
            referencedColumns: ["id"]
          },
        ]
      }
      provider_conversations: {
        Row: {
          created_at: string | null
          id: string
          last_message: string | null
          last_message_at: string | null
          provider_id: string
          unread_count_provider: number
          unread_count_user: number
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          last_message?: string | null
          last_message_at?: string | null
          provider_id: string
          unread_count_provider?: number
          unread_count_user?: number
          updated_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          last_message?: string | null
          last_message_at?: string | null
          provider_id?: string
          unread_count_provider?: number
          unread_count_user?: number
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "provider_conversations_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "providers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "provider_conversations_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      provider_daily_stats: {
        Row: {
          book_taps: number
          day: string
          instagram_taps: number
          join_nudges: number
          profile_views: number
          provider_id: string
          search_appearances: number
        }
        ComputedFields: never
        Insert: {
          book_taps?: number
          day: string
          instagram_taps?: number
          join_nudges?: number
          profile_views?: number
          provider_id: string
          search_appearances?: number
        }
        Update: {
          book_taps?: number
          day?: string
          instagram_taps?: number
          join_nudges?: number
          profile_views?: number
          provider_id?: string
          search_appearances?: number
        }
        Relationships: [
          {
            foreignKeyName: "provider_daily_stats_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "providers"
            referencedColumns: ["id"]
          },
        ]
      }
      provider_follow_openings_state: {
        Row: {
          checked_at: string
          is_fully_booked: boolean
          last_alert_at: string | null
          provider_id: string
        }
        ComputedFields: never
        Insert: {
          checked_at?: string
          is_fully_booked: boolean
          last_alert_at?: string | null
          provider_id: string
        }
        Update: {
          checked_at?: string
          is_fully_booked?: boolean
          last_alert_at?: string | null
          provider_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "provider_follow_openings_state_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: true
            referencedRelation: "providers"
            referencedColumns: ["id"]
          },
        ]
      }
      provider_follows: {
        Row: {
          created_at: string
          id: string
          last_notified_at: string | null
          notify_enabled: boolean
          provider_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          last_notified_at?: string | null
          notify_enabled?: boolean
          provider_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          last_notified_at?: string | null
          notify_enabled?: boolean
          provider_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "provider_follows_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "providers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "provider_follows_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      provider_form_library: {
        Row: {
          ask_before_booking: boolean
          auto_send: boolean
          created_at: string | null
          deadline_hours: number | null
          id: string
          is_terms: boolean
          provider_id: string
          questions: NonNullable<Json>
          requires_signature: boolean
          sent_count: number
          service_names: string[] | null
          title: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          ask_before_booking?: boolean
          auto_send?: boolean
          created_at?: string | null
          deadline_hours?: number | null
          id?: string
          is_terms?: boolean
          provider_id: string
          questions?: NonNullable<Json>
          requires_signature?: boolean
          sent_count?: number
          service_names?: string[] | null
          title: string
          updated_at?: string | null
        }
        Update: {
          ask_before_booking?: boolean
          auto_send?: boolean
          created_at?: string | null
          deadline_hours?: number | null
          id?: string
          is_terms?: boolean
          provider_id?: string
          questions?: NonNullable<Json>
          requires_signature?: boolean
          sent_count?: number
          service_names?: string[] | null
          title?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "provider_form_library_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "providers"
            referencedColumns: ["id"]
          },
        ]
      }
      provider_fully_booked_fills: {
        Row: {
          certificate_month: string | null
          filled_at: string
          id: string
          provider_id: string
          seen_at: string | null
          through_date: string
        }
        ComputedFields: never
        Insert: {
          certificate_month?: string | null
          filled_at?: string
          id?: string
          provider_id: string
          seen_at?: string | null
          through_date: string
        }
        Update: {
          certificate_month?: string | null
          filled_at?: string
          id?: string
          provider_id?: string
          seen_at?: string | null
          through_date?: string
        }
        Relationships: [
          {
            foreignKeyName: "provider_fully_booked_fills_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "providers"
            referencedColumns: ["id"]
          },
        ]
      }
      provider_fully_booked_state: {
        Row: {
          checked_at: string
          is_full: boolean
          open_since: string | null
          provider_id: string
        }
        ComputedFields: never
        Insert: {
          checked_at?: string
          is_full: boolean
          open_since?: string | null
          provider_id: string
        }
        Update: {
          checked_at?: string
          is_full?: boolean
          open_since?: string | null
          provider_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "provider_fully_booked_state_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: true
            referencedRelation: "providers"
            referencedColumns: ["id"]
          },
        ]
      }
      provider_message_templates: {
        Row: {
          content: string
          created_at: string
          id: string
          label: string
          provider_id: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          label: string
          provider_id: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          label?: string
          provider_id?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "provider_message_templates_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "providers"
            referencedColumns: ["id"]
          },
        ]
      }
      provider_messages: {
        Row: {
          content: string
          conversation_id: string
          created_at: string | null
          hearted_at: string | null
          id: string
          kind: string
          note: string | null
          read_at: string | null
          ref_id: string | null
          sender_id: string
          sender_type: string
        }
        ComputedFields: never
        Insert: {
          content: string
          conversation_id: string
          created_at?: string | null
          hearted_at?: string | null
          id?: string
          kind?: string
          note?: string | null
          read_at?: string | null
          ref_id?: string | null
          sender_id: string
          sender_type: string
        }
        Update: {
          content?: string
          conversation_id?: string
          created_at?: string | null
          hearted_at?: string | null
          id?: string
          kind?: string
          note?: string | null
          read_at?: string | null
          ref_id?: string | null
          sender_id?: string
          sender_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "provider_messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "provider_conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      provider_outreach_suppressions: {
        Row: {
          email: string
          suppressed_at: string
        }
        ComputedFields: never
        Insert: {
          email: string
          suppressed_at?: string
        }
        Update: {
          email?: string
          suppressed_at?: string
        }
        Relationships: []
      }
      provider_payouts: {
        Row: {
          attempt_count: number
          booking_id: string
          created_at: string
          currency: string
          deducted_pence: number
          failure_cause: string | null
          failure_reason: string | null
          gross_amount: number
          id: string
          last_failed_at: string | null
          payout_amount: number
          platform_fee: number
          provider_id: string
          release_after: string
          release_claimed_at: string | null
          status: string
          stripe_account_id: string
          stripe_reversal_id: string | null
          stripe_transfer_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attempt_count?: number
          booking_id: string
          created_at?: string
          currency?: string
          deducted_pence?: number
          failure_cause?: string | null
          failure_reason?: string | null
          gross_amount: number
          id?: string
          last_failed_at?: string | null
          payout_amount: number
          platform_fee: number
          provider_id: string
          release_after: string
          release_claimed_at?: string | null
          status?: string
          stripe_account_id: string
          stripe_reversal_id?: string | null
          stripe_transfer_id?: string | null
          updated_at?: string
        }
        Update: {
          attempt_count?: number
          booking_id?: string
          created_at?: string
          currency?: string
          deducted_pence?: number
          failure_cause?: string | null
          failure_reason?: string | null
          gross_amount?: number
          id?: string
          last_failed_at?: string | null
          payout_amount?: number
          platform_fee?: number
          provider_id?: string
          release_after?: string
          release_claimed_at?: string | null
          status?: string
          stripe_account_id?: string
          stripe_reversal_id?: string | null
          stripe_transfer_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "provider_payouts_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "provider_payouts_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "client_bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "provider_payouts_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "providers"
            referencedColumns: ["id"]
          },
        ]
      }
      provider_private_details: {
        Row: {
          full_address: string | null
          how_to_get_there: string | null
          latitude: number | null
          longitude: number | null
          provider_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          full_address?: string | null
          how_to_get_there?: string | null
          latitude?: number | null
          longitude?: number | null
          provider_id: string
          updated_at?: string
        }
        Update: {
          full_address?: string | null
          how_to_get_there?: string | null
          latitude?: number | null
          longitude?: number | null
          provider_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "provider_private_details_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: true
            referencedRelation: "providers"
            referencedColumns: ["id"]
          },
        ]
      }
      provider_recommendations: {
        Row: {
          client_id: string
          created_at: string
          provider_id: string
        }
        ComputedFields: never
        Insert: {
          client_id: string
          created_at?: string
          provider_id: string
        }
        Update: {
          client_id?: string
          created_at?: string
          provider_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "provider_recommendations_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "provider_recommendations_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "providers"
            referencedColumns: ["id"]
          },
        ]
      }
      provider_saver_digest_counted: {
        Row: {
          counted_at: string
          provider_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          counted_at?: string
          provider_id: string
          user_id: string
        }
        Update: {
          counted_at?: string
          provider_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "provider_saver_digest_counted_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "providers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "provider_saver_digest_counted_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      provider_schedule_closures: {
        Row: {
          auto_closed: boolean
          closed_at: string
          provider_id: string
          reason: string | null
          reopens_on: string | null
          show_reason: boolean
        }
        ComputedFields: never
        Insert: {
          auto_closed?: boolean
          closed_at?: string
          provider_id: string
          reason?: string | null
          reopens_on?: string | null
          show_reason?: boolean
        }
        Update: {
          auto_closed?: boolean
          closed_at?: string
          provider_id?: string
          reason?: string | null
          reopens_on?: string | null
          show_reason?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "provider_schedule_closures_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: true
            referencedRelation: "providers"
            referencedColumns: ["id"]
          },
        ]
      }
      provider_scrape_jobs: {
        Row: {
          created_at: string
          created_count: number
          failed_count: number
          finished_at: string | null
          id: string
          processed: number
          skipped_dupes: number
          source_site: string
          started_at: string | null
          status: string
          total_sources: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_count?: number
          failed_count?: number
          finished_at?: string | null
          id?: string
          processed?: number
          skipped_dupes?: number
          source_site: string
          started_at?: string | null
          status?: string
          total_sources?: number
        }
        Update: {
          created_at?: string
          created_count?: number
          failed_count?: number
          finished_at?: string | null
          id?: string
          processed?: number
          skipped_dupes?: number
          source_site?: string
          started_at?: string | null
          status?: string
          total_sources?: number
        }
        Relationships: []
      }
      provider_scrape_sources: {
        Row: {
          created_at: string
          error: string | null
          id: string
          job_id: string
          provider_id: string | null
          source_url: string
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error?: string | null
          id?: string
          job_id: string
          provider_id?: string | null
          source_url: string
          status?: string
        }
        Update: {
          created_at?: string
          error?: string | null
          id?: string
          job_id?: string
          provider_id?: string | null
          source_url?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "provider_scrape_sources_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "provider_scrape_jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "provider_scrape_sources_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "providers"
            referencedColumns: ["id"]
          },
        ]
      }
      provider_shortfall_recoveries: {
        Row: {
          amount_pence: number
          created_at: string
          fee_charge_id: string | null
          id: string
          payout_id: string | null
          shortfall_id: string
        }
        ComputedFields: never
        Insert: {
          amount_pence: number
          created_at?: string
          fee_charge_id?: string | null
          id?: string
          payout_id?: string | null
          shortfall_id: string
        }
        Update: {
          amount_pence?: number
          created_at?: string
          fee_charge_id?: string | null
          id?: string
          payout_id?: string | null
          shortfall_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "provider_shortfall_recoveries_fee_charge_id_fkey"
            columns: ["fee_charge_id"]
            isOneToOne: false
            referencedRelation: "booking_fee_charges"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "provider_shortfall_recoveries_payout_id_fkey"
            columns: ["payout_id"]
            isOneToOne: false
            referencedRelation: "provider_payouts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "provider_shortfall_recoveries_shortfall_id_fkey"
            columns: ["shortfall_id"]
            isOneToOne: false
            referencedRelation: "provider_shortfalls"
            referencedColumns: ["id"]
          },
        ]
      }
      provider_shortfalls: {
        Row: {
          amount_pence: number
          booking_id: string | null
          created_at: string
          id: string
          provider_id: string
          recovered_pence: number
          settled_at: string | null
          source: string
          source_key: string
          stripe_transfer_id: string | null
          unreversed_pence: number
        }
        ComputedFields: never
        Insert: {
          amount_pence: number
          booking_id?: string | null
          created_at?: string
          id?: string
          provider_id: string
          recovered_pence?: number
          settled_at?: string | null
          source: string
          source_key: string
          stripe_transfer_id?: string | null
          unreversed_pence?: number
        }
        Update: {
          amount_pence?: number
          booking_id?: string | null
          created_at?: string
          id?: string
          provider_id?: string
          recovered_pence?: number
          settled_at?: string | null
          source?: string
          source_key?: string
          stripe_transfer_id?: string | null
          unreversed_pence?: number
        }
        Relationships: [
          {
            foreignKeyName: "provider_shortfalls_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "provider_shortfalls_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "client_bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "provider_shortfalls_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "providers"
            referencedColumns: ["id"]
          },
        ]
      }
      provider_specialties: {
        Row: {
          id: string
          provider_id: string
          specialty: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          provider_id: string
          specialty: string
        }
        Update: {
          id?: string
          provider_id?: string
          specialty?: string
        }
        Relationships: [
          {
            foreignKeyName: "provider_specialties_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "providers"
            referencedColumns: ["id"]
          },
        ]
      }
      provider_stat_viewers: {
        Row: {
          day: string
          kind: string
          provider_id: string
          viewer_id: string
        }
        ComputedFields: never
        Insert: {
          day: string
          kind: string
          provider_id: string
          viewer_id: string
        }
        Update: {
          day?: string
          kind?: string
          provider_id?: string
          viewer_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "provider_stat_viewers_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "providers"
            referencedColumns: ["id"]
          },
        ]
      }
      provider_waitlist: {
        Row: {
          created_at: string | null
          id: string
          notes: string | null
          notified_at: string | null
          offer_ended_at: string | null
          offer_expires_at: string | null
          offered_booking_id: string | null
          offered_date: string | null
          offered_time: string | null
          position: number
          preferred_dates: string[] | null
          provider_id: string
          provider_name_snapshot: string
          service_id: string | null
          service_name_snapshot: string
          status: string
          user_id: string
          user_name_snapshot: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          notes?: string | null
          notified_at?: string | null
          offer_ended_at?: string | null
          offer_expires_at?: string | null
          offered_booking_id?: string | null
          offered_date?: string | null
          offered_time?: string | null
          position: number
          preferred_dates?: string[] | null
          provider_id: string
          provider_name_snapshot: string
          service_id?: string | null
          service_name_snapshot: string
          status?: string
          user_id: string
          user_name_snapshot?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          notes?: string | null
          notified_at?: string | null
          offer_ended_at?: string | null
          offer_expires_at?: string | null
          offered_booking_id?: string | null
          offered_date?: string | null
          offered_time?: string | null
          position?: number
          preferred_dates?: string[] | null
          provider_id?: string
          provider_name_snapshot?: string
          service_id?: string | null
          service_name_snapshot?: string
          status?: string
          user_id?: string
          user_name_snapshot?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "provider_waitlist_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "providers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "provider_waitlist_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id"]
          },
        ]
      }
      manual_booking_collection: {
        Row: { booking_id: string; collection: string }
        Insert: { booking_id: string; collection: string }
        Update: { booking_id?: string; collection?: string }
        Relationships: [{
          foreignKeyName: "manual_booking_collection_booking_id_fkey"
          columns: ["booking_id"]
          isOneToOne: true
          referencedRelation: "bookings"
          referencedColumns: ["id"]
        }]
      }
      provider_client_contacts: {
        Row: { provider_id: string; name: string; email: string; phone: string }
        Insert: { provider_id: string; name: string; email: string; phone: string }
        Update: { provider_id?: string; name?: string; email?: string; phone?: string }
        Relationships: [{
          foreignKeyName: "provider_client_contacts_provider_id_fkey"
          columns: ["provider_id"]
          isOneToOne: false
          referencedRelation: "providers"
          referencedColumns: ["id"]
        }]
      }
      providers: {
        Row: {
          about_text: string | null
          accent_color: string | null
          accepts_new_clients: string | null
          accessibility_notes: string | null
          address_release_policy: string | null
          allow_beyond_window_requests: boolean
          allow_blocked_date_requests: boolean
          allow_out_of_hours_requests: boolean
          allow_short_notice_requests: boolean
          auto_accept_bookings: boolean
          automation_settings: Json | null
          availability_windows: string[] | null
          background_image_url: string | null
          booking_mode: string
          booking_policies: Json | null
          booking_window_days: number | null
          brand_font: string | null
          buffer_mins: number | null
          business_type: string | null
          cancellation_notice_hours: number
          claimed_at: string | null
          clientele: string[] | null
          consultation_required_new_clients: boolean
          created_at: string | null
          custom_service_type: string | null
          dbs_checked_self_declared: boolean
          display_name: string
          display_name_changed_at: string | null
          email: string | null
          expertise_tags: string[] | null
          external_booking_url: string | null
          full_member_free_from: string | null
          full_member_since: string | null
          gradient: string[] | null
          group_bookings_available: boolean
          hair_types_catered: string[] | null
          has_gone_live: boolean
          id: string
          inclusive_flags: string[] | null
          instagram: string | null
          is_active: boolean | null
          is_claimed: boolean
          is_featured: boolean | null
          is_insured_self_declared: boolean
          is_verified: boolean | null
          languages_spoken: string[] | null
          latitude: number | null
          location_text: string | null
          logo_framing: Json | null
          logo_url: string | null
          longitude: number | null
          max_bookings_per_day: number
          min_booking_notice_hrs: number | null
          occasion_tags: string[] | null
          online_consultations_available: boolean
          patch_test_policy: string | null
          phone: string | null
          portrait_url: string | null
          cutout_url: string | null
          preferred_contact_methods: string[] | null
          preferred_payment_methods: string[] | null
          price_bands: string[]
          price_tier: string | null
          products_used: string | null
          profile_sections: NonNullable<Json>
          profile_theme: string | null
          public_directions: string | null
          qualifications: string | null
          rating: number | null
          reminder_notifications_enabled: boolean
          request_window_after_mins: number | null
          request_window_before_mins: number | null
          review_count: number | null
          scraped_at: string | null
          scraped_fields: string[]
          search_vector: unknown
          section_order: string[] | null
          section_titles: Json | null
          page_photo_picks: Json | null
          service_categories: string[]
          service_category: string
          service_category_changed_at: string | null
          service_locations: string[] | null
          service_setting: string | null
          skin_tones_catered: string[] | null
          slot_interval_mins: number | null
          slots_text: string | null
          slug: string
          source: string
          source_site: string | null
          source_url: string | null
          stripe_account_id: string | null
          stripe_charges_enabled: boolean
          stripe_details_submitted: boolean
          stripe_payout_schedule_set_at: string | null
          stripe_payouts_enabled: boolean
          style_tags: string[] | null
          team_size: string | null
          technique_tags: string[] | null
          terms_accepted_at: string | null
          tiktok: string | null
          travel_radius: string | null
          updated_at: string | null
          user_id: string | null
          vegan_cruelty_free: boolean
          walk_ins_welcome: boolean
          went_live_at: string | null
          website: string | null
          whatsapp_number: string | null
          years_experience: number | null
        }
        ComputedFields: never
        Insert: {
          about_text?: string | null
          accent_color?: string | null
          accepts_new_clients?: string | null
          accessibility_notes?: string | null
          address_release_policy?: string | null
          allow_beyond_window_requests?: boolean
          allow_blocked_date_requests?: boolean
          allow_out_of_hours_requests?: boolean
          allow_short_notice_requests?: boolean
          auto_accept_bookings?: boolean
          automation_settings?: Json | null
          availability_windows?: string[] | null
          background_image_url?: string | null
          booking_mode?: string
          booking_policies?: Json | null
          booking_window_days?: number | null
          brand_font?: string | null
          buffer_mins?: number | null
          business_type?: string | null
          cancellation_notice_hours?: number
          claimed_at?: string | null
          clientele?: string[] | null
          consultation_required_new_clients?: boolean
          created_at?: string | null
          custom_service_type?: string | null
          dbs_checked_self_declared?: boolean
          display_name: string
          display_name_changed_at?: string | null
          email?: string | null
          expertise_tags?: string[] | null
          external_booking_url?: string | null
          full_member_free_from?: string | null
          full_member_since?: string | null
          gradient?: string[] | null
          group_bookings_available?: boolean
          hair_types_catered?: string[] | null
          has_gone_live?: boolean
          id?: string
          inclusive_flags?: string[] | null
          instagram?: string | null
          is_active?: boolean | null
          is_claimed?: boolean
          is_featured?: boolean | null
          is_insured_self_declared?: boolean
          is_verified?: boolean | null
          languages_spoken?: string[] | null
          latitude?: number | null
          location_text?: string | null
          logo_framing?: Json | null
          logo_url?: string | null
          longitude?: number | null
          max_bookings_per_day?: number
          min_booking_notice_hrs?: number | null
          occasion_tags?: string[] | null
          online_consultations_available?: boolean
          patch_test_policy?: string | null
          phone?: string | null
          portrait_url?: string | null
          cutout_url?: string | null
          preferred_contact_methods?: string[] | null
          preferred_payment_methods?: string[] | null
          price_bands?: string[]
          price_tier?: string | null
          products_used?: string | null
          profile_sections?: NonNullable<Json>
          profile_theme?: string | null
          public_directions?: string | null
          qualifications?: string | null
          rating?: number | null
          reminder_notifications_enabled?: boolean
          request_window_after_mins?: number | null
          request_window_before_mins?: number | null
          review_count?: number | null
          scraped_at?: string | null
          scraped_fields?: string[]
          search_vector?: unknown
          section_order?: string[] | null
          section_titles?: Json | null
          page_photo_picks?: Json | null
          service_categories?: string[]
          service_category: string
          service_category_changed_at?: string | null
          service_locations?: string[] | null
          service_setting?: string | null
          skin_tones_catered?: string[] | null
          slot_interval_mins?: number | null
          slots_text?: string | null
          slug: string
          source?: string
          source_site?: string | null
          source_url?: string | null
          stripe_account_id?: string | null
          stripe_charges_enabled?: boolean
          stripe_details_submitted?: boolean
          stripe_payout_schedule_set_at?: string | null
          stripe_payouts_enabled?: boolean
          style_tags?: string[] | null
          team_size?: string | null
          technique_tags?: string[] | null
          terms_accepted_at?: string | null
          tiktok?: string | null
          travel_radius?: string | null
          updated_at?: string | null
          user_id?: string | null
          vegan_cruelty_free?: boolean
          walk_ins_welcome?: boolean
          went_live_at?: string | null
          website?: string | null
          whatsapp_number?: string | null
          years_experience?: number | null
        }
        Update: {
          about_text?: string | null
          accent_color?: string | null
          accepts_new_clients?: string | null
          accessibility_notes?: string | null
          address_release_policy?: string | null
          allow_beyond_window_requests?: boolean
          allow_blocked_date_requests?: boolean
          allow_out_of_hours_requests?: boolean
          allow_short_notice_requests?: boolean
          auto_accept_bookings?: boolean
          automation_settings?: Json | null
          availability_windows?: string[] | null
          background_image_url?: string | null
          booking_mode?: string
          booking_policies?: Json | null
          booking_window_days?: number | null
          brand_font?: string | null
          buffer_mins?: number | null
          business_type?: string | null
          cancellation_notice_hours?: number
          claimed_at?: string | null
          clientele?: string[] | null
          consultation_required_new_clients?: boolean
          created_at?: string | null
          custom_service_type?: string | null
          dbs_checked_self_declared?: boolean
          display_name?: string
          display_name_changed_at?: string | null
          email?: string | null
          expertise_tags?: string[] | null
          external_booking_url?: string | null
          full_member_free_from?: string | null
          full_member_since?: string | null
          gradient?: string[] | null
          group_bookings_available?: boolean
          hair_types_catered?: string[] | null
          has_gone_live?: boolean
          id?: string
          inclusive_flags?: string[] | null
          instagram?: string | null
          is_active?: boolean | null
          is_claimed?: boolean
          is_featured?: boolean | null
          is_insured_self_declared?: boolean
          is_verified?: boolean | null
          languages_spoken?: string[] | null
          latitude?: number | null
          location_text?: string | null
          logo_framing?: Json | null
          logo_url?: string | null
          longitude?: number | null
          max_bookings_per_day?: number
          min_booking_notice_hrs?: number | null
          occasion_tags?: string[] | null
          online_consultations_available?: boolean
          patch_test_policy?: string | null
          phone?: string | null
          portrait_url?: string | null
          cutout_url?: string | null
          preferred_contact_methods?: string[] | null
          preferred_payment_methods?: string[] | null
          price_bands?: string[]
          price_tier?: string | null
          products_used?: string | null
          profile_sections?: NonNullable<Json>
          profile_theme?: string | null
          public_directions?: string | null
          qualifications?: string | null
          rating?: number | null
          reminder_notifications_enabled?: boolean
          request_window_after_mins?: number | null
          request_window_before_mins?: number | null
          review_count?: number | null
          scraped_at?: string | null
          scraped_fields?: string[]
          search_vector?: unknown
          section_order?: string[] | null
          section_titles?: Json | null
          page_photo_picks?: Json | null
          service_categories?: string[]
          service_category?: string
          service_category_changed_at?: string | null
          service_locations?: string[] | null
          service_setting?: string | null
          skin_tones_catered?: string[] | null
          slot_interval_mins?: number | null
          slots_text?: string | null
          slug?: string
          source?: string
          source_site?: string | null
          source_url?: string | null
          stripe_account_id?: string | null
          stripe_charges_enabled?: boolean
          stripe_details_submitted?: boolean
          stripe_payout_schedule_set_at?: string | null
          stripe_payouts_enabled?: boolean
          style_tags?: string[] | null
          team_size?: string | null
          technique_tags?: string[] | null
          terms_accepted_at?: string | null
          tiktok?: string | null
          travel_radius?: string | null
          updated_at?: string | null
          user_id?: string | null
          vegan_cruelty_free?: boolean
          walk_ins_welcome?: boolean
          went_live_at?: string | null
          website?: string | null
          whatsapp_number?: string | null
          years_experience?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "providers_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      refund_requests: {
        Row: {
          booking_id: string
          client_id: string
          created_at: string
          id: string
          message: string | null
          outcome_note: string | null
          passed_automatically: boolean
          passed_to_cerviced_at: string | null
          provider_id: string | null
          provider_note: string | null
          provider_reminded_at: string | null
          reason: string
          refunded_amount: number | null
          resolved_at: string | null
          status: string
          support_request_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          booking_id: string
          client_id: string
          created_at?: string
          id?: string
          message?: string | null
          outcome_note?: string | null
          passed_automatically?: boolean
          passed_to_cerviced_at?: string | null
          provider_id?: string | null
          provider_note?: string | null
          provider_reminded_at?: string | null
          reason: string
          refunded_amount?: number | null
          resolved_at?: string | null
          status?: string
          support_request_id?: string | null
          updated_at?: string
        }
        Update: {
          booking_id?: string
          client_id?: string
          created_at?: string
          id?: string
          message?: string | null
          outcome_note?: string | null
          passed_automatically?: boolean
          passed_to_cerviced_at?: string | null
          provider_id?: string | null
          provider_note?: string | null
          provider_reminded_at?: string | null
          reason?: string
          refunded_amount?: number | null
          resolved_at?: string | null
          status?: string
          support_request_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "refund_requests_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "refund_requests_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "client_bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "refund_requests_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "refund_requests_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "providers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "refund_requests_support_request_id_fkey"
            columns: ["support_request_id"]
            isOneToOne: false
            referencedRelation: "support_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      request_card_holds: {
        Row: {
          action_deadline: string | null
          alerted_at: string | null
          amount_pence: number
          booking_id: string | null
          captured_pence: number | null
          checkout_batch_id: string
          created_at: string
          currency: string
          id: string
          on_sheet: boolean
          payment_intent_id: string | null
          provider_name: string | null
          service_name: string
          settle_action: string | null
          state: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action_deadline?: string | null
          alerted_at?: string | null
          amount_pence: number
          booking_id?: string | null
          captured_pence?: number | null
          checkout_batch_id: string
          created_at?: string
          currency: string
          id?: string
          on_sheet?: boolean
          payment_intent_id?: string | null
          provider_name?: string | null
          service_name: string
          settle_action?: string | null
          state?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          action_deadline?: string | null
          alerted_at?: string | null
          amount_pence?: number
          booking_id?: string | null
          captured_pence?: number | null
          checkout_batch_id?: string
          created_at?: string
          currency?: string
          id?: string
          on_sheet?: boolean
          payment_intent_id?: string | null
          provider_name?: string | null
          service_name?: string
          settle_action?: string | null
          state?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "request_card_holds_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: true
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "request_card_holds_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: true
            referencedRelation: "client_bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "request_card_holds_checkout_batch_id_fkey"
            columns: ["checkout_batch_id"]
            isOneToOne: false
            referencedRelation: "checkout_batches"
            referencedColumns: ["id"]
          },
        ]
      }
      reviews: {
        Row: {
          booking_id: string | null
          comment: string | null
          created_at: string | null
          id: string
          is_anonymous: boolean
          provider_id: string
          rating: number
          service_id: string | null
          tip_amount: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          booking_id?: string | null
          comment?: string | null
          created_at?: string | null
          id?: string
          is_anonymous?: boolean
          provider_id: string
          rating: number
          service_id?: string | null
          tip_amount?: number | null
          user_id: string
        }
        Update: {
          booking_id?: string | null
          comment?: string | null
          created_at?: string | null
          id?: string
          is_anonymous?: boolean
          provider_id?: string
          rating?: number
          service_id?: string | null
          tip_amount?: number | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reviews_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: true
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: true
            referencedRelation: "client_bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "providers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      scheduled_announcements: {
        Row: {
          body: string
          created_at: string
          id: string
          provider_id: string
          recipient_ids: string[]
          scheduled_for: string
          sent_at: string | null
          title: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          id?: string
          provider_id: string
          recipient_ids: string[]
          scheduled_for: string
          sent_at?: string | null
          title: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          provider_id?: string
          recipient_ids?: string[]
          scheduled_for?: string
          sent_at?: string | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "scheduled_announcements_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "providers"
            referencedColumns: ["id"]
          },
        ]
      }
      discovery_actions: {
        Row: { id: number; actor: string; term: string; provider_id: string | null; revised_to: string | null; happened_at: string }
        Insert: { term: string; provider_id?: string; revised_to?: string }
        Update: never
        Relationships: []
      }
      search_events: {
        Row: {
          category_filter: string | null
          created_at: string | null
          id: string
          query: string
          results_count: number | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          category_filter?: string | null
          created_at?: string | null
          id?: string
          query: string
          results_count?: number | null
          user_id?: string | null
        }
        Update: {
          category_filter?: string | null
          created_at?: string | null
          id?: string
          query?: string
          results_count?: number | null
          user_id?: string | null
        }
        Relationships: []
      }
      service_add_ons: {
        Row: {
          description: string | null
          extra_minutes: number
          id: string
          is_active: boolean | null
          name: string
          price: number
          provider_add_on_id: string | null
          service_id: string
        }
        ComputedFields: never
        Insert: {
          description?: string | null
          extra_minutes?: number
          id?: string
          is_active?: boolean | null
          name: string
          price: number
          provider_add_on_id?: string | null
          service_id: string
        }
        Update: {
          description?: string | null
          extra_minutes?: number
          id?: string
          is_active?: boolean | null
          name?: string
          price?: number
          provider_add_on_id?: string | null
          service_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "service_add_ons_provider_add_on_id_fkey"
            columns: ["provider_add_on_id"]
            isOneToOne: false
            referencedRelation: "provider_add_ons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_add_ons_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id"]
          },
        ]
      }
      service_description_history: {
        Row: {
          created_at: string
          description: string
          draft_key: string | null
          id: string
          provider_id: string
          service_id: string | null
          service_name: string
          source: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description: string
          draft_key?: string | null
          id?: string
          provider_id: string
          service_id?: string | null
          service_name: string
          source: string
        }
        Update: {
          created_at?: string
          description?: string
          draft_key?: string | null
          id?: string
          provider_id?: string
          service_id?: string | null
          service_name?: string
          source?: string
        }
        Relationships: [
          {
            foreignKeyName: "service_description_history_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "providers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_description_history_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id"]
          },
        ]
      }
      service_images: {
        Row: {
          aspect_ratio: number | null
          fit: string
          id: string
          service_id: string
          sort_order: number | null
          url: string
        }
        ComputedFields: never
        Insert: {
          aspect_ratio?: number | null
          fit?: string
          id?: string
          service_id: string
          sort_order?: number | null
          url: string
        }
        Update: {
          aspect_ratio?: number | null
          fit?: string
          id?: string
          service_id?: string
          sort_order?: number | null
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "service_images_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id"]
          },
        ]
      }
      services: {
        Row: {
          aftercare_notes: string | null
          audience: string | null
          audiences: string[] | null
          buffer_after_mins: number | null
          buffer_before_mins: number | null
          category_description: string | null
          category_name: string
          contraindications: string[] | null
          created_at: string | null
          description: string | null
          duration_minutes: number
          hair_types_suitable: string[] | null
          id: string
          is_active: boolean | null
          is_pregnancy_safe: boolean | null
          latest_start_time: string | null
          needs_attention: boolean
          min_age: number | null
          name: string
          occasion_tags: string[] | null
          outcome_tags: string[] | null
          patch_test_required: boolean | null
          price: number
          price_max: number | null
          provider_id: string
          search_vector: unknown
          service_category: string | null
          service_type: string | null
          skin_tones_suitable: string[] | null
          sort_order: number | null
          tags: string[] | null
          technique_tags: string[] | null
          trend_names: string[] | null
        }
        ComputedFields: never
        Insert: {
          aftercare_notes?: string | null
          audience?: string | null
          audiences?: string[] | null
          buffer_after_mins?: number | null
          buffer_before_mins?: number | null
          category_description?: string | null
          category_name: string
          contraindications?: string[] | null
          created_at?: string | null
          description?: string | null
          duration_minutes?: number
          hair_types_suitable?: string[] | null
          id?: string
          is_active?: boolean | null
          is_pregnancy_safe?: boolean | null
          latest_start_time?: string | null
          needs_attention?: boolean
          min_age?: number | null
          name: string
          occasion_tags?: string[] | null
          outcome_tags?: string[] | null
          patch_test_required?: boolean | null
          price: number
          price_max?: number | null
          provider_id: string
          search_vector?: unknown
          service_category?: string | null
          service_type?: string | null
          skin_tones_suitable?: string[] | null
          sort_order?: number | null
          tags?: string[] | null
          technique_tags?: string[] | null
          trend_names?: string[] | null
        }
        Update: {
          aftercare_notes?: string | null
          audience?: string | null
          audiences?: string[] | null
          buffer_after_mins?: number | null
          buffer_before_mins?: number | null
          category_description?: string | null
          category_name?: string
          contraindications?: string[] | null
          created_at?: string | null
          description?: string | null
          duration_minutes?: number
          hair_types_suitable?: string[] | null
          id?: string
          is_active?: boolean | null
          is_pregnancy_safe?: boolean | null
          latest_start_time?: string | null
          needs_attention?: boolean
          min_age?: number | null
          name?: string
          occasion_tags?: string[] | null
          outcome_tags?: string[] | null
          patch_test_required?: boolean | null
          price?: number
          price_max?: number | null
          provider_id?: string
          search_vector?: unknown
          service_category?: string | null
          service_type?: string | null
          skin_tones_suitable?: string[] | null
          sort_order?: number | null
          tags?: string[] | null
          technique_tags?: string[] | null
          trend_names?: string[] | null
        }
        Relationships: [
          {
            foreignKeyName: "services_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "providers"
            referencedColumns: ["id"]
          },
        ]
      }
      social_rate_limits: {
        Row: {
          bucket: string
          used: number
          user_id: string
          window_start: string
        }
        ComputedFields: never
        Insert: {
          bucket: string
          used?: number
          user_id: string
          window_start: string
        }
        Update: {
          bucket?: string
          used?: number
          user_id?: string
          window_start?: string
        }
        Relationships: [
          {
            foreignKeyName: "social_rate_limits_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      support_requests: {
        Row: {
          account_holds: string | null
          app_version: string | null
          business_name: string | null
          category: string
          created_at: string
          description: string
          id: string
          notified_at: string | null
          notify_error: string | null
          platform: string | null
          provider_id: string | null
          reported_as: string | null
          reported_id: string | null
          reported_kind: string | null
          reported_user_id: string | null
          reporter_email: string | null
          resolved_at: string | null
          sender_key: string | null
          sender_name: string | null
          source: string
          status: string
          ticket_number: number
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          account_holds?: string | null
          app_version?: string | null
          business_name?: string | null
          category: string
          created_at?: string
          description: string
          id?: string
          notified_at?: string | null
          notify_error?: string | null
          platform?: string | null
          provider_id?: string | null
          reported_as?: string | null
          reported_id?: string | null
          reported_kind?: string | null
          reported_user_id?: string | null
          reporter_email?: string | null
          resolved_at?: string | null
          sender_key?: string | null
          sender_name?: string | null
          source?: string
          status?: string
          ticket_number?: never
          user_id?: string | null
        }
        Update: {
          account_holds?: string | null
          app_version?: string | null
          business_name?: string | null
          category?: string
          created_at?: string
          description?: string
          id?: string
          notified_at?: string | null
          notify_error?: string | null
          platform?: string | null
          provider_id?: string | null
          reported_as?: string | null
          reported_id?: string | null
          reported_kind?: string | null
          reported_user_id?: string | null
          reporter_email?: string | null
          resolved_at?: string | null
          sender_key?: string | null
          sender_name?: string | null
          source?: string
          status?: string
          ticket_number?: never
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "support_requests_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "providers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "support_requests_reported_user_id_fkey"
            columns: ["reported_user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "support_requests_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      transactions: {
        Row: {
          amount: number
          booking_id: string | null
          created_at: string | null
          currency: string | null
          id: string
          provider_id: string | null
          status: string
          stripe_payment_intent_id: string | null
          type: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          booking_id?: string | null
          created_at?: string | null
          currency?: string | null
          id?: string
          provider_id?: string | null
          status: string
          stripe_payment_intent_id?: string | null
          type: string
          user_id?: string | null
        }
        Update: {
          amount?: number
          booking_id?: string | null
          created_at?: string | null
          currency?: string | null
          id?: string
          provider_id?: string | null
          status?: string
          stripe_payment_intent_id?: string | null
          type?: string
          user_id?: string | null
        }
        Relationships: []
      }
      unsent_refund_retries: {
        Row: {
          attempts: number
          booking_id: string
          last_attempt_at: string | null
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          booking_id: string
          last_attempt_at?: string | null
        }
        Update: {
          attempts?: number
          booking_id?: string
          last_attempt_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "unsent_refund_retries_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: true
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unsent_refund_retries_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: true
            referencedRelation: "client_bookings"
            referencedColumns: ["id"]
          },
        ]
      }
      user_interactions: {
        Row: {
          created_at: string
          duration_seconds: number | null
          id: string
          provider_id: string | null
          service_category: string | null
          type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          duration_seconds?: number | null
          id?: string
          provider_id?: string | null
          service_category?: string | null
          type: string
          user_id: string
        }
        Update: {
          created_at?: string
          duration_seconds?: number | null
          id?: string
          provider_id?: string | null
          service_category?: string | null
          type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_interactions_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "providers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_interactions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      users: {
        Row: {
          accessibility_notes: string | null
          allergies: string[] | null
          avatar_url: string | null
          appointment_chat: string | null
          appointment_drink: string[]
          appointment_listening: string[]
          appointment_snack: string[]
          beauty_era: string | null
          beauty_meaning: string[]
          birth_year: number | null
          blush_style: string[] | null
          brow_condition: string[] | null
          brow_style: string[] | null
          business_email: string | null
          business_name: string | null
          business_phone: string | null
          business_type: string | null
          client_address: string | null
          client_area: string | null
          created_at: string | null
          deletion_requested_at: string | null
          dob: string | null
          email: string
          expo_push_token: string | null
          external_booking_url: string | null
          eye_colour: string | null
          eye_shape: string[] | null
          face_shape: string | null
          gender: string | null
          hair_goals: string[] | null
          hair_porosity: string | null
          hair_thickness: string | null
          hair_type: string[] | null
          has_client_profile: boolean
          has_kids: boolean | null
          id: string
          instagram: string | null
          languages_spoken: string[] | null
          lash_curl: string | null
          lash_map: number[] | null
          lash_status: string | null
          lash_style: string[] | null
          link_only_live_email_sent_at: string | null
          link_only_reminder_sent_at: string | null
          location_text: string | null
          login_method: string | null
          maintenance_frequency: string | null
          makeup_coverage: string[] | null
          makeup_eyes: string[] | null
          makeup_finish: string[] | null
          makeup_lips: string[] | null
          medical_notes: string | null
          music_taste: string[]
          nail_colours: string[] | null
          nail_condition: string[] | null
          nail_length: string[] | null
          nail_service: string[] | null
          nail_shape: string[] | null
          nail_style: string[] | null
          name: string
          notification_preferences: NonNullable<Json>
          pending_warning_enabled: boolean
          personality_type: string | null
          phone: string | null
          photography_consent: boolean | null
          preferred_contact_methods: string[] | null
          preferred_payment_methods: string[] | null
          price_bands: string[]
          price_range: string | null
          push_token: string | null
          referral_source: string | null
          reminder_enabled: boolean
          role: string
          saved_portfolio: NonNullable<Json>
          scalp_condition: string[] | null
          seen_tours: NonNullable<Json>
          sensitive_areas: string[] | null
          service_interests: string[] | null
          service_locations: string[] | null
          skin_concerns: string[] | null
          skin_tone: string | null
          skin_type: string[] | null
          skin_undertone: string | null
          specialties: string[] | null
          stripe_customer_id: string | null
          style_aesthetics: string[] | null
          style_occasions: string[] | null
          style_routine: string | null
          style_vibe: string[] | null
          team_size: string | null
          tiktok: string | null
          treatment_history: string[] | null
          updated_at: string | null
          website: string | null
          years_experience: number | null
        }
        ComputedFields: never
        Insert: {
          accessibility_notes?: string | null
          allergies?: string[] | null
          avatar_url?: string | null
          appointment_chat?: string | null
          appointment_drink?: string[]
          appointment_listening?: string[]
          appointment_snack?: string[]
          beauty_era?: string | null
          beauty_meaning?: string[]
          birth_year?: number | null
          blush_style?: string[] | null
          brow_condition?: string[] | null
          brow_style?: string[] | null
          business_email?: string | null
          business_name?: string | null
          business_phone?: string | null
          business_type?: string | null
          client_address?: string | null
          client_area?: string | null
          created_at?: string | null
          deletion_requested_at?: string | null
          dob?: string | null
          email: string
          expo_push_token?: string | null
          external_booking_url?: string | null
          eye_colour?: string | null
          eye_shape?: string[] | null
          face_shape?: string | null
          gender?: string | null
          hair_goals?: string[] | null
          hair_porosity?: string | null
          hair_thickness?: string | null
          hair_type?: string[] | null
          has_client_profile?: boolean
          has_kids?: boolean | null
          id: string
          instagram?: string | null
          languages_spoken?: string[] | null
          lash_curl?: string | null
          lash_map?: number[] | null
          lash_status?: string | null
          lash_style?: string[] | null
          link_only_live_email_sent_at?: string | null
          link_only_reminder_sent_at?: string | null
          location_text?: string | null
          login_method?: string | null
          maintenance_frequency?: string | null
          makeup_coverage?: string[] | null
          makeup_eyes?: string[] | null
          makeup_finish?: string[] | null
          makeup_lips?: string[] | null
          medical_notes?: string | null
          music_taste?: string[]
          nail_colours?: string[] | null
          nail_condition?: string[] | null
          nail_length?: string[] | null
          nail_service?: string[] | null
          nail_shape?: string[] | null
          nail_style?: string[] | null
          name: string
          notification_preferences?: NonNullable<Json>
          pending_warning_enabled?: boolean
          personality_type?: string | null
          phone?: string | null
          photography_consent?: boolean | null
          preferred_contact_methods?: string[] | null
          preferred_payment_methods?: string[] | null
          price_bands?: string[]
          price_range?: string | null
          push_token?: string | null
          referral_source?: string | null
          reminder_enabled?: boolean
          role?: string
          saved_portfolio?: NonNullable<Json>
          scalp_condition?: string[] | null
          seen_tours?: NonNullable<Json>
          sensitive_areas?: string[] | null
          service_interests?: string[] | null
          service_locations?: string[] | null
          skin_concerns?: string[] | null
          skin_tone?: string | null
          skin_type?: string[] | null
          skin_undertone?: string | null
          specialties?: string[] | null
          stripe_customer_id?: string | null
          style_aesthetics?: string[] | null
          style_occasions?: string[] | null
          style_routine?: string | null
          style_vibe?: string[] | null
          team_size?: string | null
          tiktok?: string | null
          treatment_history?: string[] | null
          updated_at?: string | null
          website?: string | null
          years_experience?: number | null
        }
        Update: {
          accessibility_notes?: string | null
          allergies?: string[] | null
          avatar_url?: string | null
          appointment_chat?: string | null
          appointment_drink?: string[]
          appointment_listening?: string[]
          appointment_snack?: string[]
          beauty_era?: string | null
          beauty_meaning?: string[]
          birth_year?: number | null
          blush_style?: string[] | null
          brow_condition?: string[] | null
          brow_style?: string[] | null
          business_email?: string | null
          business_name?: string | null
          business_phone?: string | null
          business_type?: string | null
          client_address?: string | null
          client_area?: string | null
          created_at?: string | null
          deletion_requested_at?: string | null
          dob?: string | null
          email?: string
          expo_push_token?: string | null
          external_booking_url?: string | null
          eye_colour?: string | null
          eye_shape?: string[] | null
          face_shape?: string | null
          gender?: string | null
          hair_goals?: string[] | null
          hair_porosity?: string | null
          hair_thickness?: string | null
          hair_type?: string[] | null
          has_client_profile?: boolean
          has_kids?: boolean | null
          id?: string
          instagram?: string | null
          languages_spoken?: string[] | null
          lash_curl?: string | null
          lash_map?: number[] | null
          lash_status?: string | null
          lash_style?: string[] | null
          link_only_live_email_sent_at?: string | null
          link_only_reminder_sent_at?: string | null
          location_text?: string | null
          login_method?: string | null
          maintenance_frequency?: string | null
          makeup_coverage?: string[] | null
          makeup_eyes?: string[] | null
          makeup_finish?: string[] | null
          makeup_lips?: string[] | null
          medical_notes?: string | null
          music_taste?: string[]
          nail_colours?: string[] | null
          nail_condition?: string[] | null
          nail_length?: string[] | null
          nail_service?: string[] | null
          nail_shape?: string[] | null
          nail_style?: string[] | null
          name?: string
          notification_preferences?: NonNullable<Json>
          pending_warning_enabled?: boolean
          personality_type?: string | null
          phone?: string | null
          photography_consent?: boolean | null
          preferred_contact_methods?: string[] | null
          preferred_payment_methods?: string[] | null
          price_bands?: string[]
          price_range?: string | null
          push_token?: string | null
          referral_source?: string | null
          reminder_enabled?: boolean
          role?: string
          saved_portfolio?: NonNullable<Json>
          scalp_condition?: string[] | null
          seen_tours?: NonNullable<Json>
          sensitive_areas?: string[] | null
          service_interests?: string[] | null
          service_locations?: string[] | null
          skin_concerns?: string[] | null
          skin_tone?: string | null
          skin_type?: string[] | null
          skin_undertone?: string | null
          specialties?: string[] | null
          stripe_customer_id?: string | null
          style_aesthetics?: string[] | null
          style_occasions?: string[] | null
          style_routine?: string | null
          style_vibe?: string[] | null
          team_size?: string | null
          tiktok?: string | null
          treatment_history?: string[] | null
          updated_at?: string | null
          website?: string | null
          years_experience?: number | null
        }
        Relationships: []
      }
      waitlist_released_slots: {
        Row: {
          booking_date: string
          booking_time: string
          created_at: string
          end_time: string | null
          id: string
          provider_id: string
          reason: string
          released_by_name: string | null
          resolved_at: string | null
          service_id: string | null
          service_name_snapshot: string
        }
        ComputedFields: never
        Insert: {
          booking_date: string
          booking_time: string
          created_at?: string
          end_time?: string | null
          id?: string
          provider_id: string
          reason: string
          released_by_name?: string | null
          resolved_at?: string | null
          service_id?: string | null
          service_name_snapshot: string
        }
        Update: {
          booking_date?: string
          booking_time?: string
          created_at?: string
          end_time?: string | null
          id?: string
          provider_id?: string
          reason?: string
          released_by_name?: string | null
          resolved_at?: string | null
          service_id?: string | null
          service_name_snapshot?: string
        }
        Relationships: [
          {
            foreignKeyName: "waitlist_released_slots_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "providers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "waitlist_released_slots_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id"]
          },
        ]
      }
      waitlist_signups: {
        Row: {
          books_most: string | null
          business_name: string | null
          consented_at: string
          created_at: string
          current_tool: string | null
          email: string
          id: string
          postcode_area: string
          role: string
          services: string | null
        }
        ComputedFields: never
        Insert: {
          books_most?: string | null
          business_name?: string | null
          consented_at: string
          created_at?: string
          current_tool?: string | null
          email: string
          id?: string
          postcode_area: string
          role: string
          services?: string | null
        }
        Update: {
          books_most?: string | null
          business_name?: string | null
          consented_at?: string
          created_at?: string
          current_tool?: string | null
          email?: string
          id?: string
          postcode_area?: string
          role?: string
          services?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      client_bookings: {
        Row: {
          add_ons: Json | null
          add_ons_total: number | null
          address_released_at: string | null
          amount_paid: number | null
          base_price: number | null
          booking_date: string | null
          booking_instructions: string | null
          booking_ref: string | null
          booking_time: string | null
          cancelled_by: string | null
          card_brand: string | null
          card_last4: string | null
          client_address: string | null
          confirmed_at: string | null
          created_at: string | null
          customer_email: string | null
          customer_name: string | null
          customer_phone: string | null
          declined_at: string | null
          deposit_amount: number | null
          emergency_ack_at: string | null
          end_time: string | null
          group_booking_count: number | null
          group_booking_id: string | null
          id: string | null
          is_emergency_request: boolean | null
          is_group_booking: boolean | null
          late_reschedule_from: string | null
          late_reschedule_rule_applies: boolean | null
          loyalty_discount: number | null
          no_show_counted_at: string | null
          no_show_dispute_reason: string | null
          no_show_disputed_at: string | null
          no_show_marked_at: string | null
          notes: string | null
          occasion_type: string | null
          payment_intent_id: string | null
          payment_method: string | null
          payment_status: string | null
          payment_type: string | null
          policy_accepted_at: string | null
          policy_retained_amount: number | null
          policy_snapshot: Json | null
          promo_discount: number | null
          provider: Json | null
          provider_address_snapshot: string | null
          provider_business_type: string | null
          provider_coordinates: Json | null
          provider_directions_snapshot: string | null
          provider_id: string | null
          provider_logo_snapshot: string | null
          provider_name_snapshot: string | null
          provider_phone_snapshot: string | null
          reference_image_url: string | null
          refund_request_window_applies: boolean | null
          refunded_amount: number | null
          remaining_balance: number | null
          service_category_snapshot: string | null
          service_charge: number | null
          service_id: string | null
          service_name_snapshot: string | null
          status: string | null
          style_request: string | null
          updated_at: string | null
          user_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "bookings_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "providers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bookings_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bookings_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      accept_checkout_fees: {
        Args: {
          p_app_platform?: string | null
          p_app_version?: string | null
          p_checkout_batch_id: string | null
          p_terms_sha256: string | null
          p_terms_version: string | null
        }
        Returns: string
      }
      account_deletion_blockers: {
        Args: { p_side: string | null; p_user_id: string | null }
        Returns: Json
      }
      add_loyalty_stamp_by_hand: {
        Args: { p_client_id: string | null }
        Returns: undefined
      }
      add_loyalty_stamp_for_booking: {
        Args: { p_booking_id: string | null }
        Returns: undefined
      }
      admin_add_directory_listing_portfolio: {
        Args: {
          p_aspect_ratio: number | null
          p_image_url: string | null
          p_provider_id: string | null
        }
        Returns: string
      }
      admin_bank_disputes: { Args: Record<PropertyKey, never>; Returns: Json }
      admin_created_accounts: { Args: { p_limit?: number | null }; Returns: Json }
      admin_dashboard_overview: { Args: { p_days?: number | null }; Returns: Json }
      admin_decline_refund_request: {
        Args: { p_note: string | null; p_request_id: string | null }
        Returns: undefined
      }
      admin_delete_directory_listing: {
        Args: { p_id: string | null }
        Returns: undefined
      }
      admin_delete_directory_listing_portfolio: {
        Args: { p_id: string | null }
        Returns: undefined
      }
      admin_dev_reset: { Args: { p_kind: string | null }; Returns: Json }
      admin_directory_listing_portfolio: {
        Args: { p_provider_id: string | null }
        Returns: {
          aspect_ratio: number
          created_at: string
          id: string
          image_url: string
          provider_id: string
        }[]
      }
      admin_directory_listings: {
        Args: Record<PropertyKey, never>
        Returns: {
          created_at: string
          display_name: string
          external_booking_url: string
          id: string
          instagram: string
          is_active: boolean
          location_text: string
          logo_framing: Json
          logo_url: string
          service_category: string
          slug: string
          website: string
        }[]
      }
      admin_listing_nudges: { Args: { p_limit?: number | null }; Returns: Json }
      admin_live: {
        Args: { p_days?: number | null; p_limit?: number | null }
        Returns: Json
      }
      admin_money_overview: { Args: Record<PropertyKey, never>; Returns: Json }
      admin_retry_payout: { Args: { p_payout_id: string | null }; Returns: undefined }
      admin_set_directory_listing_visibility: {
        Args: { p_id: string | null; p_visible: boolean | null }
        Returns: undefined
      }
      admin_upsert_directory_listing: {
        Args: {
          p_display_name: string | null
          p_external_booking_url: string | null
          p_id: string | null
          p_instagram?: string | null
          p_location_text: string | null
          p_logo_framing?: Json | null
          p_logo_url?: string | null
          p_service_category: string | null
          p_website?: string | null
        }
        Returns: string
      }
      append_saved_portfolio_item: {
        Args: { p_item_id: string | null; p_user_id: string | null }
        Returns: undefined
      }
      apply_fee_payout_shortfalls: {
        Args: { p_fee_id: string | null }
        Returns: number
      }
      apply_provider_shortfalls: {
        Args: { p_payout_id: string | null }
        Returns: number
      }
      assign_bank_dispute: {
        Args: {
          p_admin_user_id: string | null
          p_booking_ids: string[] | null
          p_dispute_id: string | null
        }
        Returns: undefined
      }
      attach_info_pack_to_booking: {
        Args: { p_booking_id: string | null; p_info_pack_id: string | null }
        Returns: undefined
      }
      beauty_profile_fields_for_category: {
        Args: { p_category: string | null }
        Returns: string[]
      }
      becca_mentions_sensitive: { Args: { p_text: string | null }; Returns: boolean }
      become_full_member: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      begin_request_hold_settlement: {
        Args: { p_hold_id: string | null }
        Returns: {
          action: string
          amount_pence: number
          payment_intent_id: string
        }[]
      }
      block_person: { Args: { p_target: string | null }; Returns: undefined }
      book_checkout_booking: {
        Args: {
          p_booking_id: string | null
          p_checkout_batch_id: string | null
          p_client_user_id: string | null
          p_payment_intent_id: string | null
          p_request: boolean | null
        }
        Returns: undefined
      }
      booking_fee_pence: {
        Args: { p_base_price: number | null; p_policy_value: string | null }
        Returns: number
      }
      booking_half_price_balance_pence: {
        Args: {
          p_add_ons_total: number | null
          p_base_price: number | null
          p_deposit: number | null
          p_payment_type: string | null
        }
        Returns: number
      }
      booking_late_cancel_fee_pence: {
        Args: {
          p_add_ons_total: number | null
          p_base_price: number | null
          p_cancel_penalty: string | null
          p_deposit: number | null
          p_notice_hours: number | null
          p_payment_type: string | null
        }
        Returns: number
      }
      booking_released_venue: {
        Args: { p_booking_id: string | null }
        Returns: {
          address: string
          coordinates: Json
          directions: string
        }[]
      }
      booking_request_answer_note: {
        Args: { p_booking_id: string | null }
        Returns: string
      }
      booking_request_deadline: {
        Args: {
          p_booking_date: string | null
          p_booking_time: string | null
          p_created_at: string | null
        }
        Returns: string
      }
      booking_request_title: {
        Args: { p_booking_id: string | null; p_title: string | null }
        Returns: string
      }
      bookings_owed_a_refund: {
        Args: Record<PropertyKey, never>
        Returns: {
          amount_pence: number
          booking_id: string
          cancelled_at: string
          cause: string
          client_name: string
          provider_name: string
          service_name: string
        }[]
      }
      calculate_platform_fee: {
        Args: { p_full_payment_subtotal: number | null }
        Returns: number
      }
      cancel_account_deletion: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      cancel_checkout: {
        Args: { p_checkout_batch_id: string | null }
        Returns: undefined
      }
      cancel_notice_choice: { Args: { p_hours: number | null }; Returns: string }
      cancel_notice_hours: {
        Args: { p_booking_policies: Json | null; p_cancellation_notice_hours: number | null }
        Returns: number
      }
      cancel_own_booking: { Args: { p_booking_id: string | null }; Returns: undefined }
      cancel_own_booking_as_client: {
        Args: { p_booking_id: string | null; p_user_id: string | null }
        Returns: undefined
      }
      cancel_scheduled_announcement: {
        Args: { p_id: string | null }
        Returns: boolean
      }
      check_and_set_provider_live: {
        Args: { p_provider_id: string | null }
        Returns: undefined
      }
      checkout_request_bookings: {
        Args: { p_checkout_batch_id: string | null }
        Returns: {
          amount_pence: number
          booking_date: string
          booking_id: string
          booking_time: string
        }[]
      }
      claim_notification_push: {
        Args: { p_notification_id: string | null }
        Returns: boolean
      }
      claim_provider_profile: {
        Args: { p_claim_token: string | null; p_provider_id: string | null }
        Returns: string
      }
      claim_push_token: { Args: { p_token?: string | null }; Returns: boolean }
      clear_my_calendar_busy_blocks: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      client_booking_venue: {
        Args: { p_booking_id: string | null }
        Returns: {
          address: string
          coordinates: Json
          directions: string
        }[]
      }
      client_mark_provider_no_show: {
        Args: { p_booking_id: string | null }
        Returns: undefined
      }
      close_bank_dispute: {
        Args: {
          p_outcome: string | null
          p_stripe_dispute_id: string | null
          p_stripe_status: string | null
        }
        Returns: Json
      }
      close_my_schedule: {
        Args: {
          p_reason?: string | null
          p_reopens_on?: string | null
          p_show_reason?: boolean | null
        }
        Returns: undefined
      }
      close_orphaned_reschedule_request: {
        Args: { p_booking_id: string | null }
        Returns: undefined
      }
      coarse_area_from_address: { Args: { p_address: string | null }; Returns: string }
      complete_request_hold_settlement: {
        Args: { p_captured_pence: number | null; p_hold_id: string | null }
        Returns: undefined
      }
      confirm_group_reschedule: {
        Args: { p_group_booking_id: string | null; p_selections: Json | null }
        Returns: {
          booking_id: string
        }[]
      }
      confirm_reschedule_as_client: {
        Args: {
          p_booking_id: string | null
          p_new_date: string | null
          p_new_end_time: string | null
          p_new_time: string | null
          p_user_id: string | null
        }
        Returns: undefined
      }
      confirm_reschedule_own_booking: {
        Args: {
          p_booking_id: string | null
          p_new_date: string | null
          p_new_end_time: string | null
          p_new_time: string | null
        }
        Returns: undefined
      }
      contains_blocked_language: { Args: { p_text: string | null }; Returns: boolean }
      conversation_other_person: {
        Args: { p_conversation_id: string | null }
        Returns: string
      }
      create_booking_atomic: {
        Args: {
          p_booking_date: string | null
          p_booking_time: string | null
          p_end_time: string | null
          p_provider_id: string | null
        }
        Returns: undefined
      }
      decline_group_reschedule_offer: {
        Args: { p_group_booking_id: string | null }
        Returns: {
          booking_id: string
        }[]
      }
      decline_reschedule_offer: {
        Args: { p_booking_id: string | null }
        Returns: undefined
      }
      decline_reschedule_offer_as_client: {
        Args: { p_booking_id: string | null; p_user_id: string | null }
        Returns: undefined
      }
      decline_waitlist_hold: {
        Args: { p_booking_id: string | null }
        Returns: undefined
      }
      delete_client_profile: { Args: Record<PropertyKey, never>; Returns: Json }
      delete_own_notification: {
        Args: { p_notification_id: string | null }
        Returns: undefined
      }
      delete_provider_profile: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      dev_reset_client: { Args: Record<PropertyKey, never>; Returns: Json }
      dev_reset_provider: { Args: Record<PropertyKey, never>; Returns: Json }
      dev_reset_provider_bookings_only: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      dismiss_released_waitlist_slot: {
        Args: { p_slot_id: string | null }
        Returns: undefined
      }
      dispute_booking_fee: {
        Args: { p_charge_id: string | null; p_reason: string | null }
        Returns: undefined
      }
      dispute_no_show: {
        Args: { p_booking_id: string | null; p_reason: string | null }
        Returns: undefined
      }
      end_waitlist_hold: {
        Args: {
          p_booking_id: string | null
          p_missed: boolean | null
          p_tell_client: boolean | null
        }
        Returns: undefined
      }
      expire_cart_holds: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      expire_waitlist_holds: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      finalize_checkout: {
        Args: { p_checkout_batch_id: string | null; p_payment_intent_id: string | null }
        Returns: {
          booking_id: string
        }[]
      }
      format_notification_date: { Args: { p_date: string | null }; Returns: string }
      format_notification_time: { Args: { p_time: string | null }; Returns: string }
      format_pounds: { Args: { p_pence: number | null }; Returns: string }
      format_request_answer_by: {
        Args: { p_answer_by: string | null; p_from: string | null }
        Returns: string
      }
      generate_booking_ref: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      get_booked_client_contact: {
        Args: { p_booking_id: string | null }
        Returns: {
          email: string
          phone: string
          preferred_contact_methods: string[]
          whatsapp_number: string
        }[]
      }
      get_before_booking_forms: {
        Args: { p_provider_ids: string[] }
        Returns: {
          id: string
          provider_id: string
          questions: Json
          service_names: string[]
          title: string
        }[]
      }
      get_booking_loyalty: {
        Args: { p_booking_id: string | null }
        Returns: {
          service_counts: boolean
          stamped: boolean
          stamping: string
          stamps: number
          visits_required: number
        }[]
      }
      get_checkout_fees: {
        Args: { p_checkout_batch_id: string | null }
        Returns: {
          cancel_notice_hours: number
          grace_minutes: number
          late_cancel_deposit_pence: number
          late_cancel_fee_pence: number
          late_fee_pence: number
          no_show_fee_pence: number
          provider_id: string
          provider_name: string
        }[]
      }
      get_checkout_hold_plan: {
        Args: { p_checkout_batch_id: string | null }
        Returns: {
          booking_count: number
          charge_now_pence: number
          held_pence: number
          request_count: number
        }[]
      }
      get_circle_for_providers: {
        Args: { p_provider_ids: string[] | null }
        Returns: {
          avatar_url: string
          name: string
          person_id: string
          provider_id: string
          recommends: boolean
          visits: number
        }[]
      }
      get_client_beauty_profile_for_booking: {
        Args: { p_booking_id: string | null }
        Returns: {
          allergies: string[]
          appointment_chat: string
          appointment_drink: string[]
          appointment_listening: string[]
          appointment_snack: string[]
          blush_style: string[]
          brow_condition: string[]
          brow_style: string[]
          eye_colour: string
          eye_shape: string[]
          face_shape: string
          hair_goals: string[]
          hair_porosity: string
          hair_thickness: string
          hair_type: string[]
          lash_curl: string
          lash_map: number[]
          lash_status: string
          lash_style: string[]
          makeup_coverage: string[]
          makeup_eyes: string[]
          makeup_finish: string[]
          makeup_lips: string[]
          medical_notes: string
          nail_colours: string[]
          nail_condition: string[]
          nail_length: string[]
          nail_service: string[]
          nail_shape: string[]
          nail_style: string[]
          photography_consent: boolean
          scalp_condition: string[]
          sensitive_areas: string[]
          service_category: string
          skin_concerns: string[]
          skin_tone: string
          skin_type: string[]
          skin_undertone: string
          style_vibe: string[]
          treatment_history: string[]
        }[]
      }
      get_client_beauty_profile_for_provider: {
        Args: { p_client_id: string | null }
        Returns: {
          allergies: string[]
          appointment_chat: string
          appointment_drink: string[]
          appointment_listening: string[]
          appointment_snack: string[]
          blush_style: string[]
          brow_condition: string[]
          brow_style: string[]
          eye_colour: string
          eye_shape: string[]
          face_shape: string
          hair_goals: string[]
          hair_porosity: string
          hair_thickness: string
          hair_type: string[]
          lash_curl: string
          lash_map: number[]
          lash_status: string
          lash_style: string[]
          makeup_coverage: string[]
          makeup_eyes: string[]
          makeup_finish: string[]
          makeup_lips: string[]
          medical_notes: string
          nail_colours: string[]
          nail_condition: string[]
          nail_length: string[]
          nail_service: string[]
          nail_shape: string[]
          nail_style: string[]
          photography_consent: boolean
          scalp_condition: string[]
          sensitive_areas: string[]
          service_categories: string[]
          skin_concerns: string[]
          skin_tone: string
          skin_type: string[]
          skin_undertone: string
          style_vibe: string[]
          treatment_history: string[]
        }[]
      }
      get_client_points_balance: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      get_client_points_history: {
        Args: { p_limit?: number | null }
        Returns: {
          created_at: string
          delta: number
          id: string
          reason: string
        }[]
      }
      get_conversation_block_state: {
        Args: { p_conversation_id: string | null }
        Returns: boolean
      }
      get_conversation_cards: {
        Args: { p_conversation_id: string | null; p_message_ids: string[] | null }
        Returns: {
          available: boolean
          booking_date: string
          booking_status: string
          booking_time: string
          duration_minutes: number
          kind: string
          message_id: string
          price: number
          price_max: number
          ref_id: string
          title: string
        }[]
      }
      get_loyalty_cards: {
        Args: { p_client_id?: string | null; p_provider_id?: string | null }
        Returns: {
          accent_color: string
          card_active: boolean
          last_stamp_source: string
          last_stamped_on: string
          look: string
          membership_id: string
          next_reward_cap: number
          next_reward_service_ids: string[]
          next_reward_type: string
          next_reward_value: number
          profile_theme: string
          provider_id: string
          provider_logo_url: string
          provider_name: string
          provider_slug: string
          ready_reward_ids: string[]
          reward_cap: number
          reward_type: string
          reward_value: number
          service_ids: string[]
          stamps: number
          visits_required: number
        }[]
      }
      get_my_announcement_followers: {
        Args: Record<PropertyKey, never>
        Returns: {
          bell: boolean
          saved: boolean
          user_id: string
        }[]
      }
      get_my_calendar_sync_status: {
        Args: Record<PropertyKey, never>
        Returns: {
          block_count: number
          synced_at: string
          synced_through: string
        }[]
      }
      get_my_client_note: {
        Args: { p_client_id: string | null }
        Returns: {
          note: string
          updated_at: string
        }[]
      }
      get_my_link_only_dashboard_extras: {
        Args: Record<PropertyKey, never>
        Returns: {
          new_savers_week: number
          said_booked_last_week: number
          said_booked_week: number
          top_photo_id: string
          top_photo_label: string
          top_photo_saves: number
          top_photo_url: string
        }[]
      }
      get_my_people: {
        Args: { p_kind: string | null }
        Returns: {
          avatar_url: string
          name: string
          since: string
          status: string
          user_id: string
        }[]
      }
      get_my_provider_achievements: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_my_provider_daily_stats: {
        Args: { p_days: number | null }
        Returns: {
          book_taps: number
          day: string
          instagram_taps: number
          join_nudges: number
          profile_views: number
          search_appearances: number
        }[]
      }
      get_my_provider_reviews: {
        Args: { p_limit?: number | null }
        Returns: {
          booking_id: string
          comment: string
          created_at: string
          id: string
          is_anonymous: boolean
          provider_id: string
          rating: number
          reviewer_avatar_url: string
          reviewer_id: string
          reviewer_name: string
          service_id: string
          tip_amount: number
        }[]
      }
      get_my_provider_saver_count: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      get_my_provider_sharing: { Args: { p_provider: string | null }; Returns: Json }
      get_my_recommended_providers: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_my_request_card_holds: {
        Args: { p_checkout_batch_id: string | null }
        Returns: {
          action_deadline: string
          amount_pence: number
          booking_id: string
          hold_id: string
          provider_name: string
          service_name: string
          state: string
        }[]
      }
      get_my_schedule_closure: {
        Args: Record<PropertyKey, never>
        Returns: {
          auto_closed: boolean
          is_closed: boolean
          next_release_at: string
          reason: string
          reopens_on: string
          show_reason: boolean
        }[]
      }
      get_my_social_settings: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_my_unseen_fully_booked: {
        Args: Record<PropertyKey, never>
        Returns: {
          fill_id: string
          filled_at: string
          through_date: string
        }[]
      }
      get_my_waitlist: {
        Args: Record<PropertyKey, never>
        Returns: {
          created_at: string
          hold_booking_id: string
          id: string
          notes: string
          offer_ended_at: string
          offer_expires_at: string
          offered_booking_id: string
          offered_date: string
          offered_time: string
          place_in_line: number
          preferred_dates: string[]
          provider_id: string
          provider_name_snapshot: string
          service_id: string
          service_name_snapshot: string
          status: string
        }[]
      }
      get_or_create_provider_conversation: {
        Args: { p_provider_id: string | null; p_user_id?: string | null }
        Returns: string
      }
      get_promotion_audience: {
        Args: { p_promotion_id: string | null }
        Returns: {
          user_id: string
        }[]
      }
      get_provider_busy_spans: {
        Args: { p_from_date: string | null; p_provider_id: string | null; p_to_date: string | null }
        Returns: {
          booking_date: string
          busy_end: string
          busy_start: string
        }[]
      }
      get_provider_closure_reason: {
        Args: { p_provider_id: string | null }
        Returns: string
      }
      get_provider_released_waitlist_slots: {
        Args: { p_provider_id: string | null }
        Returns: {
          booking_date: string
          booking_time: string
          created_at: string
          end_time: string | null
          id: string
          provider_id: string
          reason: string
          released_by_name: string | null
          resolved_at: string | null
          service_id: string | null
          service_name_snapshot: string
        }[]
        SetofOptions: {
          from: "*"
          to: "waitlist_released_slots"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      get_provider_reviews: {
        Args: { p_limit?: number | null; p_provider_id: string | null }
        Returns: {
          comment: string
          created_at: string
          id: string
          is_anonymous: boolean
          provider_id: string
          rating: number
          reviewer_avatar_url: string
          reviewer_id: string
          reviewer_name: string
        }[]
      }
      get_provider_terms: {
        Args: { p_provider_id: string | null }
        Returns: {
          body: string
          title: string
        }[]
      }
      get_providers_availability: {
        Args: { p_hair_type?: string | null; p_slugs: string[] | null }
        Returns: {
          available_this_week: boolean
          available_today: boolean
          available_tomorrow: boolean
          hair_match: boolean
          slug: string
          status: string
        }[]
      }
      get_public_provider_address: {
        Args: { p_provider_id: string | null }
        Returns: {
          full_address: string
          latitude: number
          longitude: number
        }[]
      }
      get_services_availability: {
        Args: { p_service_ids: string[] | null }
        Returns: {
          has_slot: boolean
          next_available: string
          service_id: string
        }[]
      }
      get_services_open_within: {
        Args: { p_service_ids: string[] | null; p_within_days: number | null }
        Returns: {
          has_slot: boolean
          next_available: string
          service_id: string
        }[]
      }
      get_trending_providers: {
        Args: { p_limit?: number | null }
        Returns: {
          booking_count_7d: number
          provider_id: string
        }[]
      }
      get_user_public_profiles: {
        Args: { p_user_ids: string[] | null }
        Returns: {
          avatar_url: string
          id: string
          name: string
        }[]
      }
      hair_type_family: { Args: { p_type: string | null }; Returns: string }
      hair_type_matches: {
        Args: { p_list: string[] | null; p_requested: string | null }
        Returns: boolean
      }
      invite_next_waitlist_entry: {
        Args: {
          p_add_ons_total?: number | null
          p_base_price?: number | null
          p_booking_date?: string | null
          p_booking_time?: string | null
          p_end_time?: string | null
          p_provider_id: string | null
          p_service_category_snapshot?: string | null
          p_service_charge?: number | null
          p_service_id: string | null
        }
        Returns: boolean
      }
      is_address_released: {
        Args: {
          p_booking_date: string | null
          p_booking_time: string | null
          p_policy: string | null
          p_released_at: string | null
          p_status: string | null
        }
        Returns: boolean
      }
      is_cerviced_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      issue_provider_claim_code: {
        Args: { p_code_hash: string | null; p_provider_id: string | null }
        Returns: boolean
      }
      keep_disputed_booking_fee: {
        Args: { p_charge_id: string | null; p_response: string | null }
        Returns: undefined
      }
      keep_loyalty_card: { Args: { p_provider_id: string | null }; Returns: undefined }
      late_reschedule_rule_starts_at: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      search_service_counts: {
        Args: { p_phrases: Json; p_ceiling?: number | null }
        Returns: Json
      }
      listing_ids_matching_menu: {
        Args: { p_phrases?: Json | null; p_price_max?: number | null; p_price_min?: number | null }
        Returns: string[]
      }
      listing_nudge_count: { Args: { p_provider_id: string | null }; Returns: number }
      loyalty_add_stamp: {
        Args: {
          p_added_by: string | null
          p_booking_id: string | null
          p_client_id: string | null
          p_on: string | null
          p_provider_id: string | null
          p_source: string | null
        }
        Returns: boolean
      }
      loyalty_check_in_line: {
        Args: { p_client_id: string | null; p_name: string | null; p_provider_id: string | null }
        Returns: string
      }
      loyalty_money: { Args: { p_value: number | null }; Returns: string }
      loyalty_reward_in_use: { Args: { p_reward_id: string | null }; Returns: boolean }
      loyalty_reward_phrase: {
        Args: { p_cap: number | null; p_type: string | null; p_value: number | null }
        Returns: string
      }
      maintenance_learned_gap: {
        Args: { p_type: string | null; p_user: string | null }
        Returns: {
          learned_days: number
          learned_from: number
        }[]
      }
      maintenance_notification_copy: {
        Args: { p_type: string | null }
        Returns: {
          message: string
          title: string
        }[]
      }
      maintenance_type_for: {
        Args: { p_category: string | null; p_title: string | null }
        Returns: string
      }
      mark_all_notifications_read: {
        Args: { p_role?: string | null }
        Returns: undefined
      }
      mark_conversation_read_by_provider: {
        Args: { p_conversation_id: string | null }
        Returns: undefined
      }
      mark_conversation_read_by_user: {
        Args: { p_conversation_id: string | null }
        Returns: undefined
      }
      mark_fully_booked_seen: {
        Args: { p_fill_id: string | null }
        Returns: undefined
      }
      mark_loyalty_reward_given: {
        Args: { p_reward_id: string | null }
        Returns: undefined
      }
      mark_notification_read: {
        Args: { p_notification_id: string | null }
        Returns: undefined
      }
      mark_tour_seen: {
        Args: { p_key: string | null; p_version: number | null }
        Returns: undefined
      }
      mark_where_i_go_notice_seen: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      match_contact_hashes: {
        Args: { p_hashes: string[] | null }
        Returns: {
          avatar_url: string
          follows_me: string
          my_status: string
          name: string
          phone_hash: string
          user_id: string
        }[]
      }
      merge_provider_automation_settings: {
        Args: { p_provider_id: string | null; p_remove?: string[] | null; p_set: Json | null }
        Returns: undefined
      }
      merge_provider_booking_policies: {
        Args: { p_patch: Json | null }
        Returns: boolean
      }
      money_needing_attention: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      my_calendar_sync_provider_id: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      my_provider_id_for_client: {
        Args: { p_client_id: string | null }
        Returns: string
      }
      notify_address_released: {
        Args: { p_booking_id: string | null }
        Returns: undefined
      }
      notify_provider_debt_recovered: {
        Args: {
          p_booking_id: string | null
          p_gross: number | null
          p_label: string | null
          p_provider_id: string | null
          p_taken: number | null
        }
        Returns: undefined
      }
      notify_request_card_held: {
        Args: { p_hold_id: string | null }
        Returns: undefined
      }
      offer_waitlist_slot: {
        Args: {
          p_booking_date: string | null
          p_booking_time: string | null
          p_end_time?: string | null
          p_entry_id: string | null
          p_service_id: string | null
        }
        Returns: string
      }
      pass_refund_request_to_cerviced: {
        Args: { p_note: string | null; p_request_id: string | null }
        Returns: undefined
      }
      place_reschedule_hold: {
        Args: {
          p_booking_id: string | null
          p_date: string | null
          p_end_time: string | null
          p_time: string | null
        }
        Returns: string
      }
      place_reschedule_holds_from_slots: {
        Args: { p_booking_id: string | null; p_slots: Json | null }
        Returns: number
      }
      plan_checkout_holds: {
        Args: { p_checkout_batch_id: string | null }
        Returns: number
      }
      prepare_checkout: {
        Args: { p_items: Json | null }
        Returns: {
          amount_due: number
          checkout_batch_id: string
          expires_at: string
        }[]
      }
      process_address_release_notifications: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      process_address_release_reminders: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      process_auto_complete_bookings: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      process_birthday_greetings: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      process_cancel_window_closing_warnings: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      process_client_appointment_reminders: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      process_due_payouts: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      process_expire_stale_pending_bookings: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      process_expire_stale_reschedule_requests: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      process_follow_openings_alerts: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      process_follow_schedule_release_nudges: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      process_maintenance_reminders: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      process_money_daily_summary: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      process_pending_booking_warnings: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      process_pending_scrape_jobs: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      process_post_appt_check_ins: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      process_provider_24hr_reminders: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      process_provider_daily_recap: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      process_provider_fully_booked_alerts: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      process_provider_intake_form_reminders: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      process_provider_saved_digest: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      process_provider_unaccepted_booking_reminders: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      process_provider_unread_message_reminders: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      process_rebooking_nudges: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      process_refund_request_deadlines: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      process_request_card_holds: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      process_schedule_reopen_alerts: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      process_scheduled_account_deletions: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      process_scheduled_announcements: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      process_scheduled_promotion_notifications: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      process_stale_checkouts: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      process_unsent_refunds: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      provider_add_on_applies: {
        Args: {
          pa: Omit<
            Database["public"]["Tables"]["provider_add_ons"]["Row"],
            Database["public"]["Tables"]["provider_add_ons"]["ComputedFields"]
          > | null
          s: Omit<
            Database["public"]["Tables"]["services"]["Row"],
            Database["public"]["Tables"]["services"]["ComputedFields"]
          > | null
        }
        Returns: boolean
      }
      provider_bank_dispute_states: {
        Args: { p_booking_ids: string[] | null }
        Returns: {
          booking_id: string
          closed: boolean
          fee_charge_id: string
          outcome: string
          paid_back_pence: number
          role: string
        }[]
      }
      provider_cancel_group_booking: {
        Args: { p_group_booking_id: string | null }
        Returns: {
          booking_id: string
        }[]
      }
      provider_cancel_own_booking: {
        Args: { p_booking_id: string | null }
        Returns: undefined
      }
      provider_book_with_collection: {
        Args: {
          p_collection: string
          p_add_on_ids: string[] | null
          p_booking_date: string | null
          p_booking_time: string | null
          p_client_user_id: string | null
          p_extra_minutes: number | null
          p_notes: string | null
          p_override_scheduling: boolean | null
          p_safety_ack: boolean | null
          p_service_id: string | null
        }
        Returns: string
      }
      provider_create_manual_booking: {
        Args: {
          p_add_on_ids?: string[] | null
          p_booking_date: string | null
          p_booking_time: string | null
          p_client_user_id: string | null
          p_extra_minutes?: number | null
          p_notes?: string | null
          p_override_scheduling?: boolean | null
          p_safety_ack?: boolean | null
          p_service_id: string | null
        }
        Returns: string
      }
      provider_initiate_group_reschedule: {
        Args: { p_group_booking_id: string | null; p_proposals: Json | null }
        Returns: {
          booking_id: string
        }[]
      }
      provider_initiate_reschedule: {
        Args: { p_booking_id: string | null; p_proposed_slots: Json | null }
        Returns: undefined
      }
      provider_initiate_reschedule_with_note: {
        Args: {
          p_booking_id: string | null
          p_cancel_if_declined: boolean | null
          p_note: string | null
          p_proposed_slots: Json | null
        }
        Returns: undefined
      }
      provider_initiate_reschedule_with_policy: {
        Args: {
          p_booking_id: string | null
          p_cancel_if_declined: boolean | null
          p_proposed_slots: Json | null
        }
        Returns: undefined
      }
      provider_is_taking_bookings: {
        Args: { p_provider_id: string | null }
        Returns: boolean
      }
      provider_last_bookable_date: {
        Args: { p_provider_id: string | null }
        Returns: string
      }
      provider_next_release_after: {
        Args: { p_after: string | null; p_provider_id: string | null }
        Returns: string
      }
      provider_offer_released_waitlist_slot: {
        Args: { p_entry_id?: string | null; p_slot_id: string | null }
        Returns: undefined
      }
      provider_offer_reschedule_outside_hours: {
        Args: {
          p_answering_request: boolean | null
          p_booking_id: string | null
          p_cancel_if_declined: boolean | null
          p_note: string | null
          p_slots: Json | null
        }
        Returns: undefined
      }
      provider_offer_waitlist_slot: {
        Args: {
          p_booking_date: string | null
          p_booking_time: string | null
          p_entry_id: string | null
          p_outside_hours?: boolean | null
        }
        Returns: string
      }
      provider_owed_pence: { Args: { p_provider_id: string | null }; Returns: number }
      provider_release_booking_address: {
        Args: { p_booking_id: string | null }
        Returns: undefined
      }
      provider_release_time: {
        Args: { p_automation_settings: Json | null }
        Returns: string
      }
      provider_remove_waitlist_entry: {
        Args: { p_entry_id: string | null }
        Returns: undefined
      }
      provider_schedule_closed_to_waitlist: {
        Args: { p_provider_id: string | null }
        Returns: boolean
      }
      provider_schedule_is_closed: {
        Args: { p_provider_id: string | null }
        Returns: boolean
      }
      provider_update_booking_status: {
        Args: { p_booking_id: string | null; p_status: string | null }
        Returns: undefined
      }
      provider_update_group_booking_status: {
        Args: { p_group_booking_id: string | null; p_status: string | null }
        Returns: {
          booking_id: string
          new_status: string
        }[]
      }
      queue_scheduled_announcement: {
        Args: {
          p_body: string | null
          p_recipient_ids: string[] | null
          p_scheduled_for: string | null
          p_title: string | null
        }
        Returns: string
      }
      record_bank_dispute: {
        Args: {
          p_amount_pence: number | null
          p_attribution: string | null
          p_charge_id: string | null
          p_links: Json | null
          p_payment_intent_id: string | null
          p_reason: string | null
          p_stripe_dispute_id: string | null
          p_stripe_status: string | null
        }
        Returns: string
      }
      record_becca_miss: {
        Args: {
          p_hat: string | null
          p_message: string | null
          p_resolved_by?: string | null
          p_resolved_capability_id?: string | null
        }
        Returns: undefined
      }
      record_checkout_outcome: {
        Args: { p_checkout_batch_id: string | null; p_outcome: string | null }
        Returns: boolean
      }
      record_provider_stat: {
        Args: { p_kind: string | null; p_provider_ids: string[] | null }
        Returns: undefined
      }
      refund_booking_async: {
        Args: { p_booking_id: string | null; p_reason?: string | null }
        Returns: undefined
      }
      refund_request_window_starts_at: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      reject_reschedule_request: {
        Args: { p_booking_id: string | null; p_response_note?: string | null }
        Returns: undefined
      }
      release_fee_payout_shortfalls: {
        Args: { p_fee_id: string | null }
        Returns: undefined
      }
      release_provider_shortfalls: {
        Args: { p_payout_id: string | null }
        Returns: undefined
      }
      release_reschedule_holds: {
        Args: { p_booking_id: string | null }
        Returns: number
      }
      remove_follower: { Args: { p_follower: string | null }; Returns: undefined }
      remove_saved_portfolio_item: {
        Args: { p_item_id: string | null; p_user_id: string | null }
        Returns: undefined
      }
      reopen_my_schedule: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      replace_my_provider_message_templates: {
        Args: { p_templates: Json | null }
        Returns: undefined
      }
      replace_my_provider_specialties: {
        Args: { p_specialties: string[] | null }
        Returns: undefined
      }
      replace_provider_add_ons: {
        Args: { p_add_ons: Json | null; p_provider_id: string | null }
        Returns: {
          add_on_id: string
          client_key: string
        }[]
      }
      replace_provider_services: {
        Args: { p_loaded_ids?: string[] | null; p_provider_id: string | null; p_services: Json | null }
        Returns: number
      }
      replace_provider_weekly_schedule: {
        Args: { p_days: Json | null; p_provider_id: string | null; p_windows: Json | null }
        Returns: undefined
      }
      request_booking_confirmation_email: {
        Args: { p_booking_id: string | null }
        Returns: boolean
      }
      request_booking_refund: {
        Args: { p_booking_id: string | null; p_message: string | null; p_reason: string | null }
        Returns: string
      }
      request_follow: { Args: { p_target: string | null }; Returns: string }
      request_hold_placed: {
        Args: {
          p_hold_id: string | null
          p_outcome: string | null
          p_payment_intent_id: string | null
        }
        Returns: string
      }
      request_link_only_email: {
        Args: { p_kind: string | null; p_user_id: string | null }
        Returns: boolean
      }
      request_provider_claim: {
        Args: { p_provider_id: string | null }
        Returns: {
          bio_code: string
          created_at: string
          decided_at: string | null
          id: string
          instagram_handle: string
          listing_name: string
          provider_id: string | null
          review_note: string | null
          status: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "provider_claim_requests"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      request_reschedule_as_client: {
        Args: {
          p_booking_id: string | null
          p_preferred_dates: string[] | null
          p_user_id: string | null
        }
        Returns: undefined
      }
      request_reschedule_own_booking: {
        Args: { p_booking_id: string | null; p_preferred_dates: string[] | null }
        Returns: undefined
      }
      reschedule_reply_window: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      respond_follow_request: {
        Args: { p_accept: boolean | null; p_follower: string | null }
        Returns: undefined
      }
      respond_to_reschedule_request: {
        Args: {
          p_available_slots: Json | null
          p_booking_id: string | null
          p_response_note?: string | null
        }
        Returns: undefined
      }
      respond_to_reschedule_request_with_policy: {
        Args: {
          p_available_slots: Json | null
          p_booking_id: string | null
          p_cancel_if_declined: boolean | null
          p_response_note: string | null
        }
        Returns: undefined
      }
      retry_unsent_booking_confirmations: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      review_provider_claim: {
        Args: { p_approve: boolean | null; p_note?: string | null; p_request_id: string | null }
        Returns: string
      }
      save_provider_service: {
        Args: { p_provider_id: string; p_service: Json }
        Returns: string
      }
      save_before_booking_answers: {
        Args: {
          p_answers: Json
          p_checkout_batch_id: string
          p_consent: boolean
        }
        Returns: undefined
      }
      save_my_client_note: {
        Args: { p_client_id: string | null; p_note: string | null }
        Returns: string
      }
      search_audience_words: {
        Args: { p_audience: string | null; p_heading: string | null; p_name: string | null }
        Returns: string
      }
      search_category_words: { Args: { p_category: string | null }; Returns: string }
      search_clean_query: { Args: { p_query: string | null }; Returns: string }
      search_edit_distance: { Args: { a: string | null; b: string | null }; Returns: number }
      search_providers_ranked: {
        Args: {
          p_boost_tags?: string[] | null
          p_category?: string | null
          p_limit?: number | null
          p_location?: string | null
          p_query: string | null
          p_synonyms?: string[] | null
        }
        Returns: {
          provider_id: string
          rank: number
        }[]
      }
      search_rewrite_query: { Args: { p_query: string | null }; Returns: string[] }
      search_discovery: {
        Args: { p_terms: string[]; p_locations: string[]; p_category: string | null; p_ceiling: number | null }
        Returns: { provider_id: string; match_kind: string; match_label: string | null; amount: number | null; boost: boolean }[]
      }
      search_services_ranked: {
        Args: {
          p_category?: string | null
          p_limit?: number | null
          p_locations?: string[] | null
          p_max_price?: number | null
          p_query: string | null
        }
        Returns: {
          booking_mode: string
          corrected_query: string
          duration_minutes: number
          menu_heading: string
          price: number
          price_max: number
          provider_id: string
          provider_location: string
          provider_logo_url: string
          provider_name: string
          provider_slug: string
          rank: number
          service_category: string
          service_description: string
          service_id: string
          service_name: string
        }[]
      }
      search_synonym_map: {
        Args: Record<PropertyKey, never>
        Returns: {
          expansions: string[]
          trigger: string
        }[]
      }
      send_announcement_to_my_savers: {
        Args: { p_message: string | null; p_title: string | null }
        Returns: number
      }
      send_client_provider_booking_notification: {
        Args: {
          p_booking_id: string | null
          p_is_actionable?: boolean | null
          p_message: string | null
          p_metadata?: Json | null
          p_priority?: string | null
          p_title: string | null
          p_type: string | null
        }
        Returns: undefined
      }
      send_link_only_go_live_reminders: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      send_provider_client_notifications: {
        Args: {
          p_booking_id?: string | null
          p_is_actionable?: boolean | null
          p_message: string | null
          p_metadata?: Json | null
          p_priority?: string | null
          p_recipient_user_ids: string[] | null
          p_title: string | null
          p_type: string | null
        }
        Returns: number
      }
      send_provider_conversation_card: {
        Args: {
          p_conversation_id: string | null
          p_kind: string | null
          p_note?: string | null
          p_ref_id: string | null
        }
        Returns: {
          content: string
          conversation_id: string
          created_at: string
          id: string
          kind: string
          note: string
          read_at: string
          ref_id: string
          sender_id: string
          sender_type: string
        }[]
      }
      send_provider_conversation_message: {
        Args: { p_content: string | null; p_conversation_id: string | null }
        Returns: {
          content: string
          conversation_id: string
          created_at: string
          id: string
          read_at: string
          sender_id: string
          sender_type: string
        }[]
      }
      send_terms_updated_notice: {
        Args: { p_summary: string | null; p_version: string | null }
        Returns: number
      }
      send_welcome_notification: {
        Args: { p_role: string | null; p_user_id: string | null }
        Returns: undefined
      }
      set_booking_client_address: {
        Args: { p_address: string | null; p_booking_id: string | null }
        Returns: undefined
      }
      set_conversation_block: {
        Args: { p_blocked: boolean | null; p_conversation_id: string | null }
        Returns: undefined
      }
      set_provider_hidden: {
        Args: { p_hidden: boolean | null; p_provider: string | null }
        Returns: undefined
      }
      set_provider_message_heart: {
        Args: { p_hearted: boolean | null; p_message_id: string | null }
        Returns: string
      }
      set_provider_recommendation: {
        Args: { p_on: boolean | null; p_provider: string | null }
        Returns: undefined
      }
      settle_no_show_reliability: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      settle_request_holds_async: {
        Args: { p_hold_id: string | null }
        Returns: undefined
      }
      social_blocked_either_way: {
        Args: { p_a: string | null; p_b: string | null }
        Returns: boolean
      }
      social_default_show_where_i_go: {
        Args: { p_user: string | null }
        Returns: boolean
      }
      social_effective_private: { Args: { p_user: string | null }; Returns: boolean }
      social_effective_show_where_i_go: {
        Args: { p_user: string | null }
        Returns: boolean
      }
      social_is_active_client: { Args: { p_user: string | null }; Returns: boolean }
      social_is_minor: { Args: { p_user: string | null }; Returns: boolean }
      social_is_minor_on: {
        Args: { p_day: string | null; p_user: string | null }
        Returns: boolean
      }
      social_normalise_phone: { Args: { p_phone: string | null }; Returns: string }
      social_phone_hash: { Args: { p_phone: string | null }; Returns: string }
      social_take_budget: {
        Args: {
          p_bucket: string | null
          p_cost: number | null
          p_limit: number | null
          p_user: string | null
          p_window: string | null
        }
        Returns: undefined
      }
      submit_intake_form: {
        Args: {
          p_answers: Json | null
          p_consent: boolean | null
          p_form_id: string | null
          p_signature: string | null
        }
        Returns: undefined
      }
      sync_my_calendar_busy_blocks: {
        Args: { p_blocks: Json | null; p_from: string | null; p_to: string | null }
        Returns: Json
      }
      sync_provider_add_on_links: {
        Args: { p_provider_id: string | null }
        Returns: undefined
      }
      take_provider_shortfalls: {
        Args: {
          p_available: number | null
          p_fee_charge_id: string | null
          p_payout_id: string | null
          p_provider_id: string | null
        }
        Returns: number
      }
      unblock_person: { Args: { p_target: string | null }; Returns: undefined }
      unfollow_person: { Args: { p_target: string | null }; Returns: undefined }
      update_conversation_last_message: {
        Args: { conv_id: string | null; msg_text: string | null; p_sender_type?: string | null }
        Returns: undefined
      }
      update_my_social_settings: {
        Args: {
          p_findable_by_phone?: boolean | null
          p_is_private?: boolean | null
          p_show_where_i_go?: boolean | null
        }
        Returns: Json
      }
      update_my_waitlist_dates: {
        Args: { p_entry_id: string | null; p_preferred_dates: string[] | null }
        Returns: undefined
      }
      waitlist_hold_duration: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      waitlist_slot_freed: {
        Args: {
          p_booking_date: string | null
          p_booking_time: string | null
          p_end_time: string | null
          p_freed_by: string | null
          p_provider_id: string | null
          p_service_id: string | null
        }
        Returns: undefined
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
