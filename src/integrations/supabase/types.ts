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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      api_logs: {
        Row: {
          created_at: string
          duration_ms: number | null
          error_message: string | null
          function_name: string
          id: string
          ip_address: string | null
          method: string
          request_body: Json | null
          response_body: Json | null
          status_code: number
          user_id: string
        }
        Insert: {
          created_at?: string
          duration_ms?: number | null
          error_message?: string | null
          function_name: string
          id?: string
          ip_address?: string | null
          method?: string
          request_body?: Json | null
          response_body?: Json | null
          status_code?: number
          user_id: string
        }
        Update: {
          created_at?: string
          duration_ms?: number | null
          error_message?: string | null
          function_name?: string
          id?: string
          ip_address?: string | null
          method?: string
          request_body?: Json | null
          response_body?: Json | null
          status_code?: number
          user_id?: string
        }
        Relationships: []
      }
      automation_rules: {
        Row: {
          button_url: string | null
          campaign_id: string
          check_follow_status: boolean
          created_at: string
          dm_template: string
          id: string
          is_active: boolean
          reply_template: string | null
          reply_text: string | null
          trigger_comment: string
          updated_at: string
        }
        Insert: {
          button_url?: string | null
          campaign_id: string
          check_follow_status?: boolean
          created_at?: string
          dm_template: string
          id?: string
          is_active?: boolean
          reply_template?: string | null
          reply_text?: string | null
          trigger_comment: string
          updated_at?: string
        }
        Update: {
          button_url?: string | null
          campaign_id?: string
          check_follow_status?: boolean
          created_at?: string
          dm_template?: string
          id?: string
          is_active?: boolean
          reply_template?: string | null
          reply_text?: string | null
          trigger_comment?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "automation_rules_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
        ]
      }
      campaigns: {
        Row: {
          campaign_type: string
          connected_account_id: string | null
          created_at: string
          id: string
          name: string
          platform: string
          post_id: string
          post_url: string
          status: string
          template: string
          updated_at: string
          user_id: string
        }
        Insert: {
          campaign_type?: string
          connected_account_id?: string | null
          created_at?: string
          id?: string
          name: string
          platform: string
          post_id: string
          post_url: string
          status?: string
          template: string
          updated_at?: string
          user_id: string
        }
        Update: {
          campaign_type?: string
          connected_account_id?: string | null
          created_at?: string
          id?: string
          name?: string
          platform?: string
          post_id?: string
          post_url?: string
          status?: string
          template?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "campaigns_connected_account_id_fkey"
            columns: ["connected_account_id"]
            isOneToOne: false
            referencedRelation: "connected_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      comments: {
        Row: {
          comment_text: string
          comment_timestamp: string | null
          created_at: string
          id: string
          instagram_comment_id: string
          post_id: string
          updated_at: string
          user_id: string
          username: string
        }
        Insert: {
          comment_text: string
          comment_timestamp?: string | null
          created_at?: string
          id?: string
          instagram_comment_id: string
          post_id: string
          updated_at?: string
          user_id: string
          username: string
        }
        Update: {
          comment_text?: string
          comment_timestamp?: string | null
          created_at?: string
          id?: string
          instagram_comment_id?: string
          post_id?: string
          updated_at?: string
          user_id?: string
          username?: string
        }
        Relationships: []
      }
      connected_accounts: {
        Row: {
          access_token: string
          account_id: string
          account_name: string
          created_at: string
          id: string
          is_active: boolean
          page_id: string | null
          platform: string
          updated_at: string
          user_id: string
        }
        Insert: {
          access_token: string
          account_id: string
          account_name: string
          created_at?: string
          id?: string
          is_active?: boolean
          page_id?: string | null
          platform: string
          updated_at?: string
          user_id: string
        }
        Update: {
          access_token?: string
          account_id?: string
          account_name?: string
          created_at?: string
          id?: string
          is_active?: boolean
          page_id?: string | null
          platform?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      events: {
        Row: {
          campaign_id: string
          comment_id: string
          comment_text: string
          commenter_id: string
          commenter_name: string
          created_at: string
          id: string
          post_id: string
          processed: boolean
        }
        Insert: {
          campaign_id: string
          comment_id: string
          comment_text: string
          commenter_id: string
          commenter_name: string
          created_at?: string
          id?: string
          post_id: string
          processed?: boolean
        }
        Update: {
          campaign_id?: string
          comment_id?: string
          comment_text?: string
          commenter_id?: string
          commenter_name?: string
          created_at?: string
          id?: string
          post_id?: string
          processed?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "events_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          campaign_id: string
          comment_id: string | null
          comment_text: string | null
          id: string
          message_text: string
          recipient_id: string
          recipient_name: string | null
          sent_at: string
          status: string
        }
        Insert: {
          campaign_id: string
          comment_id?: string | null
          comment_text?: string | null
          id?: string
          message_text: string
          recipient_id: string
          recipient_name?: string | null
          sent_at?: string
          status?: string
        }
        Update: {
          campaign_id?: string
          comment_id?: string | null
          comment_text?: string | null
          id?: string
          message_text?: string
          recipient_id?: string
          recipient_name?: string | null
          sent_at?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "messages_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          display_name: string | null
          facebook_access_token: string | null
          facebook_page_id: string | null
          id: string
          instagram_account_id: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          display_name?: string | null
          facebook_access_token?: string | null
          facebook_page_id?: string | null
          id?: string
          instagram_account_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          display_name?: string | null
          facebook_access_token?: string | null
          facebook_page_id?: string | null
          id?: string
          instagram_account_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      social_posts: {
        Row: {
          connected_account_id: string
          created_at: string
          fetched_at: string
          id: string
          platform: string
          post_content: string | null
          post_id: string
          post_image_url: string | null
          post_url: string
          user_id: string
        }
        Insert: {
          connected_account_id: string
          created_at?: string
          fetched_at?: string
          id?: string
          platform: string
          post_content?: string | null
          post_id: string
          post_image_url?: string | null
          post_url: string
          user_id: string
        }
        Update: {
          connected_account_id?: string
          created_at?: string
          fetched_at?: string
          id?: string
          platform?: string
          post_content?: string | null
          post_id?: string
          post_image_url?: string | null
          post_url?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "social_posts_connected_account_id_fkey"
            columns: ["connected_account_id"]
            isOneToOne: false
            referencedRelation: "connected_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      user_facebook_apps: {
        Row: {
          access_token: string
          app_id: string
          app_name: string | null
          app_secret: string
          created_at: string
          expired_page_app_tkoen: string | null
          id: string
          is_active: boolean
          page_app_token: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          access_token: string
          app_id: string
          app_name?: string | null
          app_secret: string
          created_at?: string
          expired_page_app_tkoen?: string | null
          id?: string
          is_active?: boolean
          page_app_token?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          access_token?: string
          app_id?: string
          app_name?: string | null
          app_secret?: string
          created_at?: string
          expired_page_app_tkoen?: string | null
          id?: string
          is_active?: boolean
          page_app_token?: string | null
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
      auto_sync_posts: { Args: never; Returns: undefined }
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
