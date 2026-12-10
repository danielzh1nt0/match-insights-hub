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
    PostgrestVersion: "14.17"
  }
  public: {
    Tables: {
      club_settings: {
        Row: {
          block_ceiling_min: number
          club_name: string
          country: string
          created_at: string
          crest_initial: string
          owner_id: string
          press_within_2s: number
          regain_within_5s: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          block_ceiling_min?: number
          club_name?: string
          country?: string
          created_at?: string
          crest_initial?: string
          owner_id: string
          press_within_2s?: number
          regain_within_5s?: number
          updated_at?: string
        }
        Update: {
          block_ceiling_min?: number
          club_name?: string
          country?: string
          created_at?: string
          crest_initial?: string
          owner_id?: string
          press_within_2s?: number
          regain_within_5s?: number
          updated_at?: string
        }
        Relationships: []
      }
      event_reviews: {
        Row: {
          created_at: string
          event_id: string
          id: string
          match_id: string
          note: string | null
          reviewed_by: string
          t_corrected: number | null
          team_corrected: string | null
          updated_at: string
          verdict: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_id: string
          id?: string
          match_id: string
          note?: string | null
          reviewed_by: string
          t_corrected?: number | null
          team_corrected?: string | null
          updated_at?: string
          verdict: string
        }
        Update: {
          created_at?: string
          event_id?: string
          id?: string
          match_id?: string
          note?: string | null
          reviewed_by?: string
          t_corrected?: number | null
          team_corrected?: string | null
          updated_at?: string
          verdict?: string
        }
        Relationships: []
      }
      finding_uses: {
        Row: {
          created_at: string
          finding_id: string
          headline: string | null
          id: string
          kind: string
          match_id: string
          owner_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          finding_id: string
          headline?: string | null
          id?: string
          kind: string
          match_id: string
          owner_id: string
        }
        Update: {
          created_at?: string
          finding_id?: string
          headline?: string | null
          id?: string
          kind?: string
          match_id?: string
          owner_id?: string
        }
        Relationships: []
      }
      match_corrections: {
        Row: {
          created_at: string
          field: string
          id: string
          match_id: string
          note: string | null
          owner_id: string
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          field: string
          id?: string
          match_id: string
          note?: string | null
          owner_id: string
          value: NonNullable<Json>
        }
        Update: {
          created_at?: string
          field?: string
          id?: string
          match_id?: string
          note?: string | null
          owner_id?: string
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      match_lineups: {
        Row: {
          created_at: string
          id: string
          match_id: string
          minute_off: number | null
          minute_on: number
          note: string | null
          owner_id: string
          player_id: string
          shirt: number | null
          started: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          match_id: string
          minute_off?: number | null
          minute_on?: number
          note?: string | null
          owner_id: string
          player_id: string
          shirt?: number | null
          started?: boolean
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          match_id?: string
          minute_off?: number | null
          minute_on?: number
          note?: string | null
          owner_id?: string
          player_id?: string
          shirt?: number | null
          started?: boolean
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "match_lineups_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
        ]
      }
      players: {
        Row: {
          active: boolean
          birth_year: number | null
          consent_at: string | null
          consent_note: string | null
          consent_status: string
          created_at: string
          full_name: string
          id: string
          owner_id: string
          position: string
          shirt: number | null
          team_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          birth_year?: number | null
          consent_at?: string | null
          consent_note?: string | null
          consent_status?: string
          created_at?: string
          full_name: string
          id?: string
          owner_id: string
          position?: string
          shirt?: number | null
          team_id?: string | null
          updated_at?: string
        }
        Update: {
          active?: boolean
          birth_year?: number | null
          consent_at?: string | null
          consent_note?: string | null
          consent_status?: string
          created_at?: string
          full_name?: string
          id?: string
          owner_id?: string
          position?: string
          shirt?: number | null
          team_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "players_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_path: string | null
          club_name: string
          created_at: string
          full_name: string
          id: string
          onboarded: boolean
          role: string
          updated_at: string
          username: string | null
        }
        ComputedFields: never
        Insert: {
          avatar_path?: string | null
          club_name?: string
          created_at?: string
          full_name?: string
          id: string
          onboarded?: boolean
          role?: string
          updated_at?: string
          username?: string | null
        }
        Update: {
          avatar_path?: string | null
          club_name?: string
          created_at?: string
          full_name?: string
          id?: string
          onboarded?: boolean
          role?: string
          updated_at?: string
          username?: string | null
        }
        Relationships: []
      }
      teams: {
        Row: {
          age_group: string
          color_a: string
          color_b: string
          created_at: string
          id: string
          name: string
          owner_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          age_group?: string
          color_a?: string
          color_b?: string
          created_at?: string
          id?: string
          name?: string
          owner_id: string
          updated_at?: string
        }
        Update: {
          age_group?: string
          color_a?: string
          color_b?: string
          created_at?: string
          id?: string
          name?: string
          owner_id?: string
          updated_at?: string
        }
        Relationships: []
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
