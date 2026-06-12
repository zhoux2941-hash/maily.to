export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export interface Database {
  public: {
    Tables: {
      mails: {
        Row: {
          content: Json
          created_at: string | null
          id: string
          preview_text: string | null
          title: string
          updated_at: string | null
          user_id: string
        }
        Insert: {
          content: Json
          created_at?: string | null
          id?: string
          preview_text?: string | null
          title: string
          updated_at?: string | null
          user_id: string
        }
        Update: {
          content?: Json
          created_at?: string | null
          id?: string
          preview_text?: string | null
          title?: string
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mails_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          }
        ]
      }
      mail_test_sends: {
        Row: {
          created_at: string
          dataset: Json
          error_message: string | null
          from_email: string
          id: string
          plain_text_strategy: string
          preview_text: string | null
          provider: string
          provider_message_id: string | null
          rendered_html: string
          rendered_text: string | null
          reply_to: string | null
          resent_from_id: string | null
          source: string
          status: string
          subject: string
          template_content: Json
          template_fingerprint: string
          template_id: string | null
          template_title: string | null
          to_emails: string[]
          user_id: string
        }
        Insert: {
          created_at?: string
          dataset?: Json
          error_message?: string | null
          from_email: string
          id?: string
          plain_text_strategy?: string
          preview_text?: string | null
          provider?: string
          provider_message_id?: string | null
          rendered_html: string
          rendered_text?: string | null
          reply_to?: string | null
          resent_from_id?: string | null
          source?: string
          status: string
          subject: string
          template_content: Json
          template_fingerprint: string
          template_id?: string | null
          template_title?: string | null
          to_emails: string[]
          user_id: string
        }
        Update: {
          created_at?: string
          dataset?: Json
          error_message?: string | null
          from_email?: string
          id?: string
          plain_text_strategy?: string
          preview_text?: string | null
          provider?: string
          provider_message_id?: string | null
          rendered_html?: string
          rendered_text?: string | null
          reply_to?: string | null
          resent_from_id?: string | null
          source?: string
          status?: string
          subject?: string
          template_content?: Json
          template_fingerprint?: string
          template_id?: string | null
          template_title?: string | null
          to_emails?: string[]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mail_test_sends_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mail_test_sends_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "mails"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mail_test_sends_resent_from_id_fkey"
            columns: ["resent_from_id"]
            isOneToOne: false
            referencedRelation: "mail_test_sends"
            referencedColumns: ["id"]
          }
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}
