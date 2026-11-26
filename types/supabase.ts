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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      clients: {
        Row: {
          created_at: string
          id: string
          name: string
          notes: string | null
          updated_at: string
          user_id: string
          whatsapp: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          name: string
          notes?: string | null
          updated_at?: string
          user_id: string
          whatsapp?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          notes?: string | null
          updated_at?: string
          user_id?: string
          whatsapp?: string | null
        }
        Relationships: []
      }
      companies: {
        Row: {
          address: string | null
          bank_account: string | null
          created_at: string
          default_template_id: string | null
          id: string
          invoice_prefix: string
          layout_config: Json
          logo_path: string | null
          name: string
          next_number: number
          npwp: string | null
          qris_path: string | null
          signature_path: string | null
          social_handles: Json
          updated_at: string
          user_id: string
          wa_template: string | null
        }
        Insert: {
          address?: string | null
          bank_account?: string | null
          created_at?: string
          default_template_id?: string | null
          id?: string
          invoice_prefix?: string
          layout_config?: Json
          logo_path?: string | null
          name: string
          next_number?: number
          npwp?: string | null
          qris_path?: string | null
          signature_path?: string | null
          social_handles?: Json
          updated_at?: string
          user_id: string
          wa_template?: string | null
        }
        Update: {
          address?: string | null
          bank_account?: string | null
          created_at?: string
          default_template_id?: string | null
          id?: string
          invoice_prefix?: string
          layout_config?: Json
          logo_path?: string | null
          name?: string
          next_number?: number
          npwp?: string | null
          qris_path?: string | null
          signature_path?: string | null
          social_handles?: Json
          updated_at?: string
          user_id?: string
          wa_template?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "companies_default_template_id_fkey"
            columns: ["default_template_id"]
            isOneToOne: false
            referencedRelation: "invoice_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      invoice_exports: {
        Row: {
          created_at: string
          id: string
          invoice_id: string
          kind: Database["public"]["Enums"]["export_kind"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          invoice_id: string
          kind: Database["public"]["Enums"]["export_kind"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          invoice_id?: string
          kind?: Database["public"]["Enums"]["export_kind"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "invoice_exports_invoice_fk"
            columns: ["invoice_id", "user_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      invoice_items: {
        Row: {
          created_at: string
          discount_value: number
          id: string
          invoice_id: string
          name: string
          platform: string | null
          position: number
          quantity: number
          unit_price: number
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          discount_value?: number
          id?: string
          invoice_id: string
          name: string
          platform?: string | null
          position?: number
          quantity?: number
          unit_price?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          discount_value?: number
          id?: string
          invoice_id?: string
          name?: string
          platform?: string | null
          position?: number
          quantity?: number
          unit_price?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "invoice_items_invoice_fk"
            columns: ["invoice_id", "user_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      invoice_template_versions: {
        Row: {
          config_schema: Json
          created_at: string
          css: string
          default_config: Json
          html: string
          id: string
          is_published: boolean
          schema_version: number
          template_id: string
          version: number
        }
        Insert: {
          config_schema?: Json
          created_at?: string
          css?: string
          default_config?: Json
          html: string
          id?: string
          is_published?: boolean
          schema_version?: number
          template_id: string
          version: number
        }
        Update: {
          config_schema?: Json
          created_at?: string
          css?: string
          default_config?: Json
          html?: string
          id?: string
          is_published?: boolean
          schema_version?: number
          template_id?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "invoice_template_versions_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "invoice_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      invoice_templates: {
        Row: {
          created_at: string
          description: string | null
          id: string
          is_active: boolean
          name: string
          slug: string
          sort_order: number
          thumbnail_path: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          name: string
          slug: string
          sort_order?: number
          thumbnail_path?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          name?: string
          slug?: string
          sort_order?: number
          thumbnail_path?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      invoices: {
        Row: {
          client_id: string
          company_id: string
          company_snapshot: Json | null
          created_at: string
          discount_amount: number
          discount_type: Database["public"]["Enums"]["discount_type"] | null
          discount_value: number
          dp_percent: number
          due_date: string | null
          finalized_at: string | null
          id: string
          issue_date: string
          layout_config: Json
          notes: string | null
          number: string | null
          paid_at: string | null
          payment_terms: string | null
          revision_of: string | null
          status: Database["public"]["Enums"]["invoice_status"]
          status_changed_at: string
          subtotal: number
          tax_amount: number
          tax_enabled: boolean
          tax_rate: number
          template_version_id: string | null
          total: number
          updated_at: string
          user_id: string
        }
        Insert: {
          client_id: string
          company_id: string
          company_snapshot?: Json | null
          created_at?: string
          discount_amount?: number
          discount_type?: Database["public"]["Enums"]["discount_type"] | null
          discount_value?: number
          dp_percent?: number
          due_date?: string | null
          finalized_at?: string | null
          id?: string
          issue_date?: string
          layout_config?: Json
          notes?: string | null
          number?: string | null
          paid_at?: string | null
          payment_terms?: string | null
          revision_of?: string | null
          status?: Database["public"]["Enums"]["invoice_status"]
          status_changed_at?: string
          subtotal?: number
          tax_amount?: number
          tax_enabled?: boolean
          tax_rate?: number
          template_version_id?: string | null
          total?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          client_id?: string
          company_id?: string
          company_snapshot?: Json | null
          created_at?: string
          discount_amount?: number
          discount_type?: Database["public"]["Enums"]["discount_type"] | null
          discount_value?: number
          dp_percent?: number
          due_date?: string | null
          finalized_at?: string | null
          id?: string
          issue_date?: string
          layout_config?: Json
          notes?: string | null
          number?: string | null
          paid_at?: string | null
          payment_terms?: string | null
          revision_of?: string | null
          status?: Database["public"]["Enums"]["invoice_status"]
          status_changed_at?: string
          subtotal?: number
          tax_amount?: number
          tax_enabled?: boolean
          tax_rate?: number
          template_version_id?: string | null
          total?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "invoices_client_fk"
            columns: ["client_id", "user_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "invoices_company_fk"
            columns: ["company_id", "user_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "invoices_revision_of_fkey"
            columns: ["revision_of"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_template_version_id_fkey"
            columns: ["template_version_id"]
            isOneToOne: false
            referencedRelation: "invoice_template_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          display_name: string | null
          id: string
          is_admin: boolean
          updated_at: string
        }
        Insert: {
          created_at?: string
          display_name?: string | null
          id: string
          is_admin?: boolean
          updated_at?: string
        }
        Update: {
          created_at?: string
          display_name?: string | null
          id?: string
          is_admin?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      rate_card_items: {
        Row: {
          created_at: string
          default_price: number
          id: string
          name: string
          platform: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          default_price?: number
          id?: string
          name: string
          platform: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          default_price?: number
          id?: string
          name?: string
          platform?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      subscription_payments: {
        Row: {
          amount: number
          created_at: string
          feature_key: string
          id: string
          proof_path: string | null
          status: Database["public"]["Enums"]["payment_status"]
          updated_at: string
          user_id: string
          verified_at: string | null
          verified_by: string | null
        }
        Insert: {
          amount: number
          created_at?: string
          feature_key?: string
          id?: string
          proof_path?: string | null
          status?: Database["public"]["Enums"]["payment_status"]
          updated_at?: string
          user_id: string
          verified_at?: string | null
          verified_by?: string | null
        }
        Update: {
          amount?: number
          created_at?: string
          feature_key?: string
          id?: string
          proof_path?: string | null
          status?: Database["public"]["Enums"]["payment_status"]
          updated_at?: string
          user_id?: string
          verified_at?: string | null
          verified_by?: string | null
        }
        Relationships: []
      }
      subscriptions: {
        Row: {
          created_at: string
          ends_at: string
          feature_key: string
          id: string
          starts_at: string
          status: Database["public"]["Enums"]["subscription_status"]
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          ends_at: string
          feature_key?: string
          id?: string
          starts_at?: string
          status?: Database["public"]["Enums"]["subscription_status"]
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          ends_at?: string
          feature_key?: string
          id?: string
          starts_at?: string
          status?: Database["public"]["Enums"]["subscription_status"]
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      get_invoice_quota: { Args: never; Returns: Json }
      is_admin: { Args: never; Returns: boolean }
      record_invoice_export: {
        Args: {
          p_invoice_id: string
          p_kind: Database["public"]["Enums"]["export_kind"]
        }
        Returns: Json
      }
    }
    Enums: {
      discount_type: "percent" | "amount"
      export_kind: "share" | "download" | "preview_final"
      invoice_status: "draft" | "sent" | "paid"
      payment_status: "pending" | "verified" | "rejected"
      subscription_status: "active" | "expired" | "cancelled"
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
    Enums: {
      discount_type: ["percent", "amount"],
      export_kind: ["share", "download", "preview_final"],
      invoice_status: ["draft", "sent", "paid"],
      payment_status: ["pending", "verified", "rejected"],
      subscription_status: ["active", "expired", "cancelled"],
    },
  },
} as const

