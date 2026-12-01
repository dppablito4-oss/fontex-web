export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type ClassroomRole = "teacher" | "student";
export type MembershipStatus = "active" | "removed";
export type DocumentStatus = "pending" | "uploading" | "ready" | "failed";
export type DocumentShareScope = "group" | "classroom";
export type DocumentProcessingStatus = "pending" | "processing" | "ready" | "failed";
export type DocumentProcessingPhase = "extracting" | "embedding" | "complete";
export type TutorMode = "strict" | "comparative";
export type TutorRole = "user" | "assistant";

type Relationship = {
  foreignKeyName: string;
  columns: string[];
  isOneToOne: boolean;
  referencedRelation: string;
  referencedColumns: string[];
};

export type Database = {
  public: {
    Tables: {
      canvas_public_shares: {
        Row: { token: string; user_id: string; scene_id: string; scene: Json; updated_at: string };
        Insert: { user_id: string; scene_id: string; scene: Json };
        Update: { scene?: Json };
        Relationships: [];
      };
      visual_scenes: {
        Row: { user_id: string; id: string; scene: Json; revision: number; updated_at: string; scene_title: string | null; scene_bytes: number };
        Insert: { user_id: string; id: string; scene: Json; revision: number };
        Update: { scene?: Json; revision?: number };
        Relationships: [];
      };
      studio_workspaces: {
        Row: { user_id: string; state: Json; revision: number; updated_at: string };
        Insert: { user_id: string; state: Json; revision: number; updated_at?: string };
        Update: { state?: Json; revision?: number };
        Relationships: [];
      };
      profiles: {
        Row: { id: string; display_name: string; created_at: string; updated_at: string };
        Insert: { id: string; display_name: string; created_at?: string; updated_at?: string };
        Update: { display_name?: string; updated_at?: string };
        Relationships: [];
      };
      organizations: {
        Row: {
          id: string;
          name: string;
          created_by: string;
          status: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          created_by?: string;
          status?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: { name?: string; updated_at?: string };
        Relationships: Relationship[];
      };
      classrooms: {
        Row: {
          id: string;
          organization_id: string;
          title: string;
          term: string | null;
          owner_id: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          organization_id: string;
          title: string;
          term?: string | null;
          owner_id?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: { title?: string; term?: string | null; updated_at?: string };
        Relationships: Relationship[];
      };
      class_members: {
        Row: {
          classroom_id: string;
          user_id: string;
          role: ClassroomRole;
          status: MembershipStatus;
          invited_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          classroom_id: string;
          user_id: string;
          role?: ClassroomRole;
          status?: MembershipStatus;
          invited_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          role?: ClassroomRole;
          status?: MembershipStatus;
          invited_by?: string | null;
          updated_at?: string;
        };
        Relationships: Relationship[];
      };
      classroom_invitations: {
        Row: {
          id: string;
          classroom_id: string;
          invited_email: string;
          role: ClassroomRole;
          token_hash: string;
          created_by: string;
          expires_at: string;
          accepted_at: string | null;
          accepted_by: string | null;
          revoked_at: string | null;
          created_at: string;
        };
        Insert: never;
        Update: never;
        Relationships: Relationship[];
      };
      study_groups: {
        Row: {
          id: string;
          classroom_id: string;
          name: string;
          created_by: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          classroom_id: string;
          name: string;
          created_by?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: { name?: string; updated_at?: string };
        Relationships: Relationship[];
      };
      group_members: {
        Row: { group_id: string; user_id: string; added_by: string; created_at: string };
        Insert: { group_id: string; user_id: string; added_by?: string; created_at?: string };
        Update: never;
        Relationships: Relationship[];
      };
      document_limits: {
        Row: {
          id: number;
          max_file_bytes: number;
          max_pages: number;
          max_documents_per_user: number;
          max_bytes_per_user: number;
          max_bytes_per_classroom: number;
          max_bytes_global: number;
          updated_at: string;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      documents: {
        Row: {
          id: string;
          owner_id: string;
          classroom_id: string;
          title: string;
          original_filename: string;
          mime_type: string;
          size_bytes: number;
          page_count: number;
          content_sha256: string;
          storage_path: string;
          status: DocumentStatus;
          failure_code: string | null;
          upload_expires_at: string;
          created_at: string;
          updated_at: string;
        };
        Insert: never;
        Update: never;
        Relationships: Relationship[];
      };
      document_shares: {
        Row: {
          id: string;
          document_id: string;
          scope_type: DocumentShareScope;
          classroom_id: string | null;
          group_id: string | null;
          granted_by: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          document_id: string;
          scope_type: DocumentShareScope;
          classroom_id?: string | null;
          group_id?: string | null;
          granted_by?: string;
          created_at?: string;
        };
        Update: never;
        Relationships: Relationship[];
      };
      rag_limits: {
        Row: {
          id: number;
          max_extracted_characters: number;
          max_chunks_per_document: number;
          max_embedding_tokens_per_document: number;
          target_chunk_tokens: number;
          chunk_overlap_tokens: number;
          embedding_batch_size: number;
          max_concurrent_jobs_per_user: number;
          max_processing_failures: number;
          processing_lease_seconds: number;
          max_search_results: number;
          max_searches_per_hour: number;
          updated_at: string;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      document_processing_jobs: {
        Row: {
          id: string;
          document_id: string;
          owner_id: string;
          status: DocumentProcessingStatus;
          phase: DocumentProcessingPhase;
          embedding_model: string;
          embedding_dimensions: number;
          chunk_version: string;
          extracted_pages: number;
          extracted_characters: number;
          chunk_count: number;
          embedded_chunk_count: number;
          embedding_tokens: number;
          attempt_count: number;
          failure_count: number;
          failure_code: string | null;
          failure_detail: string | null;
          lease_token: string | null;
          locked_until: string | null;
          started_at: string | null;
          completed_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: never;
        Update: never;
        Relationships: Relationship[];
      };
      document_chunks: {
        Row: {
          id: number;
          document_id: string;
          job_id: string;
          chunk_index: number;
          page_start: number;
          page_end: number;
          content: string;
          content_sha256: string;
          estimated_tokens: number;
          embedding: string | null;
          embedding_model: string;
          chunk_version: string;
          search_vector: unknown;
          created_at: string;
          embedded_at: string | null;
        };
        Insert: never;
        Update: never;
        Relationships: Relationship[];
      };
      rag_search_events: {
        Row: {
          id: string;
          user_id: string;
          scope: string;
          query_characters: number;
          embedding_model: string;
          embedding_tokens: number;
          result_count: number;
          latency_ms: number | null;
          completed_at: string | null;
          created_at: string;
        };
        Insert: never;
        Update: never;
        Relationships: Relationship[];
      };
      tutor_limits: {
        Row: {
          id: number;
          is_enabled: boolean;
          max_queries_per_user_per_hour: number;
          max_queries_per_user_per_day: number;
          max_global_queries_per_day: number;
          max_retrieved_chunks: number;
          max_input_tokens: number;
          max_output_tokens: number;
          max_concurrent_requests_per_user: number;
          default_model: string;
          reasoning_effort: string;
          created_at: string;
          updated_at: string;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      tutor_conversations: {
        Row: {
          id: string;
          user_id: string;
          classroom_id: string;
          title: string;
          mode: TutorMode;
          guided: boolean;
          selected_document_ids: string[];
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          classroom_id: string;
          title: string;
          mode?: TutorMode;
          guided?: boolean;
          selected_document_ids?: string[];
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          title?: string;
          mode?: TutorMode;
          guided?: boolean;
          selected_document_ids?: string[];
          updated_at?: string;
        };
        Relationships: Relationship[];
      };
      tutor_messages: {
        Row: {
          id: string;
          conversation_id: string;
          user_id: string;
          role: TutorRole;
          content: string;
          model: string | null;
          metadata: Json;
          order_index: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          conversation_id: string;
          user_id?: string;
          role: TutorRole;
          content: string;
          model?: string | null;
          metadata?: Json;
          order_index?: number;
          created_at?: string;
        };
        Update: never;
        Relationships: Relationship[];
      };
      tutor_message_citations: {
        Row: {
          id: string;
          message_id: string;
          document_id: string;
          chunk_id: number;
          citation_index: number;
          page_start: number;
          page_end: number;
          document_title: string;
          document_version: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          message_id: string;
          document_id: string;
          chunk_id: number;
          citation_index?: number;
          page_start: number;
          page_end: number;
          document_title: string;
          document_version?: string | null;
          created_at?: string;
        };
        Update: never;
        Relationships: Relationship[];
      };
      tutor_usage_events: {
        Row: {
          id: string;
          user_id: string;
          classroom_id: string;
          conversation_id: string | null;
          mode: TutorMode;
          guided: boolean;
          query_characters: number;
          retrieved_chunks_count: number;
          prompt_tokens: number;
          completion_tokens: number;
          reasoning_tokens: number;
          total_tokens: number;
          latency_ms: number | null;
          status: string;
          error_code: string | null;
          idempotency_key: string | null;
          created_at: string;
          completed_at: string | null;
        };
        Insert: never;
        Update: never;
        Relationships: Relationship[];
      };
    };
    Views: Record<string, never>;
    Functions: {
      admin_create_assessment: {
        Args: { p_request: string; p_title: string; p_kind: string; p_description: string; p_questions: Json; p_code_count: number };
        Returns: string;
      };
      admin_list_assessments: { Args: { p_offset: number }; Returns: Json };
      admin_get_university_pretest: { Args: never; Returns: Json };
      admin_get_tics_pretest: { Args: never; Returns: Json };
      admin_assessment_pair: { Args: { p_posttest: string; p_pretest: string | null; p_save: boolean }; Returns: string | null };
      admin_get_assessment: { Args: { p_form: string }; Returns: Json };
      admin_set_assessment_open: { Args: { p_form: string; p_open: boolean }; Returns: boolean };
      admin_assessment_answers: { Args: { p_form: string; p_codes: string[] }; Returns: Json };
      admin_delete_assessment: { Args: { p_form: string }; Returns: undefined };
      admin_delete_assessment_question: { Args: { p_form: string; p_position: number }; Returns: undefined };
      admin_get_class_assessment: { Args: { p_topic: string; p_phase: string }; Returns: Json };
      submit_timed_browser_assessment: {
        Args: { p_token: string; p_browser: string; p_name: string; p_question_version: number; p_answers: Json; p_durations_ms: Json };
        Returns: string;
      };
      get_browser_assessment: { Args: { p_token: string; p_browser: string }; Returns: Json };
      submit_browser_assessment: {
        Args: { p_token: string; p_browser: string; p_name: string; p_question_version: number; p_answers: Json };
        Returns: string;
      };
      get_public_assessment: { Args: { p_token: string }; Returns: Json };
      submit_public_assessment: {
        Args: { p_token: string; p_code: string; p_name: string; p_request: string; p_answers: Json };
        Returns: boolean;
      };
      teacher_classrooms: { Args: Record<string, never>; Returns: Json };
      publish_class_lesson: { Args: {p_classroom:string;p_scene_id:string;p_title:string;p_topic:string;p_date:string;p_week:number;p_instructions:string;p_due:string|null;p_attachments:Json}; Returns: string };
      list_class_lessons: { Args: {p_classroom:string;p_guest?:string|null}; Returns: Json };
      get_class_lesson: { Args: {p_id:string;p_guest?:string|null}; Returns: Json };
      class_lesson_submissions: { Args: {p_id:string}; Returns: Json };
      review_class_attempt: { Args: {p_submission:string;p_feedback:string}; Returns: undefined };
      get_guest_ai_status: { Args: {p_token:string}; Returns: Json };
      guest_canvas_receipts: { Args: {p_token:string;p_scene?:string;p_request?:string;p_ack?:boolean}; Returns: Json };

      create_classroom_join_link: { Args: { p_classroom_id: string }; Returns: Json };
      revoke_classroom_join_link: { Args: { p_classroom_id: string }; Returns: undefined };
      get_classroom_join_info: { Args: { p_invite: string }; Returns: Json };
      start_classroom_guest: { Args: { p_invite: string; p_name: string }; Returns: Json };
      get_classroom_guest: { Args: { p_token: string }; Returns: Json };
      join_classroom_by_invite: { Args: { p_invite: string }; Returns: string };
      complete_classroom_guest: { Args: { p_token: string }; Returns: string };
      list_classroom_guests: { Args: { p_classroom_id: string }; Returns: Json };
      publish_canvas: { Args: { p_scene_id: string }; Returns: string };
      read_public_canvas: { Args: { p_token: string }; Returns: Json };
      get_canvas_build: { Args: {p_request_id:string}; Returns: Json };
      list_canvas_builds: { Args: {p_scene_id:string}; Returns: Json };
      ack_canvas_build: { Args: {p_request_id:string}; Returns: undefined };
      admin_canvas_diagnostics: { Args: Record<string,never>; Returns: Json };
      get_beta_access_status: { Args: Record<string,never>; Returns: Json };
      admin_invite_beta: { Args: {p_email:string}; Returns: Json };
      admin_revoke_beta: { Args: {p_user_id:string}; Returns: undefined };
      admin_beta_overview: { Args: Record<string,never>; Returns: Json };
      admin_set_beta_ai_enabled: { Args: {p_enabled:boolean}; Returns: undefined };
      get_ai_credit_status: { Args: Record<string,never>; Returns: Json };
      admin_account_access: { Args: {p_user_id:string;p_action:string;p_hours:number;p_reason:string;p_request_id:string}; Returns: Json };
      admin_account_history: { Args: {p_user_id:string}; Returns: Json };
      admin_prepare_account_deletion: { Args: {p_user_id:string;p_confirm:string;p_reason:string;p_request_id:string}; Returns: Json };
      admin_finish_account_deletion: { Args: {p_user_id:string;p_request_id:string;p_actor:string}; Returns: Json };
      admin_list_ai_accounts: { Args: {p_search?:string;p_limit?:number;p_offset?:number}; Returns: Json };
      admin_grant_ai_credits: { Args: {p_user_id:string;p_amount:number;p_reason:string;p_request_id:string}; Returns: Json };
      admin_ai_credit_history: { Args: {p_user_id:string}; Returns: Json };

      create_workspace: {
        Args: {
          organization_name: string;
          classroom_title: string;
          classroom_term?: string | null;
        };
        Returns: string;
      };
      accept_classroom_invitation: {
        Args: { invitation_token: string };
        Returns: string;
      };
      create_classroom_invitation: {
        Args: {
          target_classroom_id: string;
          target_email: string;
          target_role?: ClassroomRole;
          valid_for?: string;
        };
        Returns: Json;
      };
      remove_classroom_member: {
        Args: { target_classroom_id: string; target_user_id: string };
        Returns: undefined;
      };
      revoke_classroom_invitation: {
        Args: { target_invitation_id: string };
        Returns: undefined;
      };
      set_classroom_member_role: {
        Args: {
          target_classroom_id: string;
          target_user_id: string;
          target_role: ClassroomRole;
        };
        Returns: undefined;
      };
      reserve_document_upload: {
        Args: {
          target_classroom_id: string;
          document_title: string;
          source_filename: string;
          source_mime_type: string;
          source_size_bytes: number;
          source_page_count: number;
          source_sha256: string;
        };
        Returns: Json;
      };
      claim_document_processing: {
        Args: { target_document_id: string };
        Returns: Json;
      };
      internal_begin_tutor_request: {
        Args: {
          requesting_user_id: string;
          target_classroom_id: string;
          target_conversation_id: string;
          requested_mode: string;
          requested_guided: boolean;
          query_characters: number;
          request_idempotency_key?: string | null;
        };
        Returns: Json;
      };
      internal_complete_tutor_request: {
        Args: {
          target_event_id: string;
          requesting_user_id: string;
          result_status: string;
          retrieved_chunks?: number;
          prompt_tokens_used?: number;
          completion_tokens_used?: number;
          reasoning_tokens_used?: number;
          latency_ms_used?: number | null;
          result_error_code?: string | null;
        };
        Returns: undefined;
      };
      internal_store_tutor_exchange: {
        Args: {
          requesting_user_id: string;
          target_conversation_id: string;
          question: string;
          answer: string;
          response_model: string;
          response_metadata?: Json;
          cited_chunk_ids?: number[];
        };
        Returns: Json;
      };
      internal_search_tutor_chunks: {
        Args: {
          requesting_user_id: string;
          target_classroom_id: string;
          search_query: string;
          query_embedding: string;
          selected_document_ids?: string[] | null;
          requested_scope?: string;
          requested_match_count?: number;
          requested_embedding_model?: string;
        };
        Returns: Array<{
          chunk_id: number;
          document_id: string;
          document_title: string;
          page_start: number;
          page_end: number;
          content: string;
          semantic_similarity: number;
          lexical_rank: number;
          combined_score: number;
          chunk_version: string;
        }>;
      };
    };
    Enums: {
      classroom_role: ClassroomRole;
      membership_status: MembershipStatus;
      document_status: DocumentStatus;
      document_share_scope: DocumentShareScope;
      document_processing_status: DocumentProcessingStatus;
      document_processing_phase: DocumentProcessingPhase;
      tutor_mode: TutorMode;
      tutor_role: TutorRole;
    };
    CompositeTypes: Record<string, never>;
  };
};
