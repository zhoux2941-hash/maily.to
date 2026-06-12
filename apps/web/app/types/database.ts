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
      mail_versions: {
        Row: {
          id: string
          mail_id: string
          user_id: string
          version: number
          title: string
          preview_text: string | null
          content: Json
          theme: Json | null
          created_at: string | null
        }
        Insert: {
          id?: string
          mail_id: string
          user_id: string
          version: number
          title: string
          preview_text?: string | null
          content: Json
          theme?: Json | null
          created_at?: string | null
        }
        Update: {
          id?: string
          mail_id?: string
          user_id?: string
          version?: number
          title?: string
          preview_text?: string | null
          content?: Json
          theme?: Json | null
          created_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "mail_versions_mail_id_fkey"
            columns: ["mail_id"]
            isOneToOne: false
            referencedRelation: "mails"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mail_versions_user_id_fkey"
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
