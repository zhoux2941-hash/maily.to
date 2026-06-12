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
      mail_snapshots: {
        Row: {
          content: Json | null
          created_at: string | null
          from_email: string | null
          html: string
          id: string
          locale: Json | null
          payload_profile: Json | null
          preview_text: string | null
          reply_to: string | null
          subject: string
          template_id: string | null
          text: string | null
          theme: Json | null
          to_emails: string[]
          user_id: string
        }
        Insert: {
          content?: Json | null
          created_at?: string | null
          from_email?: string | null
          html: string
          id?: string
          locale?: Json | null
          payload_profile?: Json | null
          preview_text?: string | null
          reply_to?: string | null
          subject: string
          template_id?: string | null
          text?: string | null
          theme?: Json | null
          to_emails: string[]
          user_id: string
        }
        Update: {
          content?: Json | null
          created_at?: string | null
          from_email?: string | null
          html?: string
          id?: string
          locale?: Json | null
          payload_profile?: Json | null
          preview_text?: string | null
          reply_to?: string | null
          subject?: string
          template_id?: string | null
          text?: string | null
          theme?: Json | null
          to_emails?: string[]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mail_snapshots_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mail_snapshots_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "mails"
            referencedColumns: ["id"]
          }
        ]
      }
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
