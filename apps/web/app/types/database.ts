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
      email_test_snapshots: {
        Row: {
          created_at: string | null
          error_message: string | null
          from_email: string
          html: string
          id: string
          locale: string | null
          payload: Json | null
          preview_text: string | null
          profile_name: string | null
          provider: string | null
          reply_to: string | null
          status: string
          subject: string
          template_id: string | null
          template_title: string | null
          text: string | null
          theme: Json | null
          to_email: string
          user_id: string
        }
        Insert: {
          created_at?: string | null
          error_message?: string | null
          from_email: string
          html: string
          id?: string
          locale?: string | null
          payload?: Json | null
          preview_text?: string | null
          profile_name?: string | null
          provider?: string | null
          reply_to?: string | null
          status?: string
          subject: string
          template_id?: string | null
          template_title?: string | null
          text?: string | null
          theme?: Json | null
          to_email: string
          user_id: string
        }
        Update: {
          created_at?: string | null
          error_message?: string | null
          from_email?: string
          html?: string
          id?: string
          locale?: string | null
          payload?: Json | null
          preview_text?: string | null
          profile_name?: string | null
          provider?: string | null
          reply_to?: string | null
          status?: string
          subject?: string
          template_id?: string | null
          template_title?: string | null
          text?: string | null
          theme?: Json | null
          to_email?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "email_test_snapshots_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "mails"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "email_test_snapshots_user_id_fkey"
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
