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
      test_send_snapshots: {
        Row: {
          id: string
          user_id: string
          template_id: string
          template_content: Json
          template_title: string
          template_preview_text: string | null
          payload_values: Json
          subject: string
          plain_text_strategy: string
          rendered_html: string
          rendered_plain_text: string
          send_to: string[]
          send_from: string
          send_reply_to: string | null
          send_status: string
          send_error: string | null
          created_at: string
        }
        Insert: {
          id?: string
          user_id: string
          template_id: string
          template_content: Json
          template_title: string
          template_preview_text?: string | null
          payload_values?: Json
          subject: string
          plain_text_strategy?: string
          rendered_html: string
          rendered_plain_text?: string
          send_to: string[]
          send_from: string
          send_reply_to?: string | null
          send_status?: string
          send_error?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          template_id?: string
          template_content?: Json
          template_title?: string
          template_preview_text?: string | null
          payload_values?: Json
          subject?: string
          plain_text_strategy?: string
          rendered_html?: string
          rendered_plain_text?: string
          send_to?: string[]
          send_from?: string
          send_reply_to?: string | null
          send_status?: string
          send_error?: string | null
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "test_send_snapshots_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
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
