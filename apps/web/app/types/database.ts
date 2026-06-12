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
      templates: {
        Row: {
          id: string
          user_id: string
          title: string
          default_locale: string
          theme: Json | null
          payload_schema: Json
          created_at: string | null
          updated_at: string | null
        }
        Insert: {
          id?: string
          user_id: string
          title: string
          default_locale?: string
          theme?: Json | null
          payload_schema?: Json
          created_at?: string | null
          updated_at?: string | null
        }
        Update: {
          id?: string
          user_id?: string
          title?: string
          default_locale?: string
          theme?: Json | null
          payload_schema?: Json
          created_at?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "templates_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          }
        ]
      }
      template_variants: {
        Row: {
          id: string
          template_id: string
          locale: string
          subject: string | null
          content: Json
          preview_text: string | null
          scene_datasets: Json
          plain_text_strategy: Json | null
          published_content: Json | null
          published_at: string | null
          created_at: string | null
          updated_at: string | null
        }
        Insert: {
          id?: string
          template_id: string
          locale: string
          subject?: string | null
          content?: Json
          preview_text?: string | null
          scene_datasets?: Json
          plain_text_strategy?: Json | null
          published_content?: Json | null
          published_at?: string | null
          created_at?: string | null
          updated_at?: string | null
        }
        Update: {
          id?: string
          template_id?: string
          locale?: string
          subject?: string | null
          content?: Json
          preview_text?: string | null
          scene_datasets?: Json
          plain_text_strategy?: Json | null
          published_content?: Json | null
          published_at?: string | null
          created_at?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "template_variants_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "templates"
            referencedColumns: ["id"]
          }
        ]
      }
      template_variant_versions: {
        Row: {
          id: string
          variant_id: string
          version: number
          content: Json
          preview_text: string | null
          subject: string | null
          scene_datasets: Json | null
          plain_text_strategy: Json | null
          change_summary: string | null
          created_at: string | null
        }
        Insert: {
          id?: string
          variant_id: string
          version?: number
          content: Json
          preview_text?: string | null
          subject?: string | null
          scene_datasets?: Json | null
          plain_text_strategy?: Json | null
          change_summary?: string | null
          created_at?: string | null
        }
        Update: {
          id?: string
          variant_id?: string
          version?: number
          content?: Json
          preview_text?: string | null
          subject?: string | null
          scene_datasets?: Json | null
          plain_text_strategy?: Json | null
          change_summary?: string | null
          created_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "template_variant_versions_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "template_variants"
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
