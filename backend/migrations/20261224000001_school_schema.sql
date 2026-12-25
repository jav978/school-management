-- Amplify Gen 3 Managed PostgreSQL Schema Migration (U.E. Colegio Santa Luisa)
CREATE EXTENSION IF NOT EXISTS "uuid-ossp" WITH SCHEMA extensions CASCADE;
CREATE EXTENSION IF NOT EXISTS "pgcrypto" WITH SCHEMA extensions CASCADE;
SET search_path TO school, public, extensions;

--
-- PostgreSQL database dump
--

-- Dumped from database version 16.4
-- Dumped by pg_dump version 16.4


--
-- Name: school; Type: SCHEMA; Schema: -; Owner: -
--

CREATE SCHEMA IF NOT EXISTS school;


--
-- Name: assignment_type; Type: TYPE; Schema: school; Owner: -
--

CREATE TYPE school.assignment_type AS ENUM (
    'homework',
    'project',
    'lab',
    'research',
    'presentation'
);


--
-- Name: attendance_status; Type: TYPE; Schema: school; Owner: -
--

CREATE TYPE school.attendance_status AS ENUM (
    'present',
    'absent',
    'late',
    'excused',
    'half_day'
);


--
-- Name: blood_type; Type: TYPE; Schema: school; Owner: -
--

CREATE TYPE school.blood_type AS ENUM (
    'A+',
    'A-',
    'B+',
    'B-',
    'AB+',
    'AB-',
    'O+',
    'O-',
    'unknown'
);


--
-- Name: day_of_week; Type: TYPE; Schema: school; Owner: -
--

CREATE TYPE school.day_of_week AS ENUM (
    'monday',
    'tuesday',
    'wednesday',
    'thursday',
    'friday',
    'saturday',
    'sunday'
);


--
-- Name: event_type; Type: TYPE; Schema: school; Owner: -
--

CREATE TYPE school.event_type AS ENUM (
    'academic',
    'cultural',
    'sports',
    'holiday',
    'meeting',
    'workshop',
    'other'
);


--
-- Name: exam_type; Type: TYPE; Schema: school; Owner: -
--

CREATE TYPE school.exam_type AS ENUM (
    'written',
    'oral',
    'practical',
    'online',
    'take_home'
);


--
-- Name: gender_type; Type: TYPE; Schema: school; Owner: -
--

CREATE TYPE school.gender_type AS ENUM (
    'male',
    'female',
    'other',
    'prefer_not_to_say'
);


--
-- Name: grade_system; Type: TYPE; Schema: school; Owner: -
--

CREATE TYPE school.grade_system AS ENUM (
    'numeric',
    'letter',
    'percentage',
    'pass_fail',
    'gpa'
);


--
-- Name: marital_status; Type: TYPE; Schema: school; Owner: -
--

CREATE TYPE school.marital_status AS ENUM (
    'single',
    'married',
    'divorced',
    'widowed',
    'other'
);


--
-- Name: message_status; Type: TYPE; Schema: school; Owner: -
--

CREATE TYPE school.message_status AS ENUM (
    'sent',
    'delivered',
    'read',
    'deleted',
    'archived'
);


--
-- Name: notif_priority; Type: TYPE; Schema: school; Owner: -
--

CREATE TYPE school.notif_priority AS ENUM (
    'low',
    'normal',
    'high',
    'urgent'
);


--
-- Name: submission_status; Type: TYPE; Schema: school; Owner: -
--

CREATE TYPE school.submission_status AS ENUM (
    'pending',
    'submitted',
    'late',
    'graded',
    'resubmit'
);


--
-- Name: term_type; Type: TYPE; Schema: school; Owner: -
--

CREATE TYPE school.term_type AS ENUM (
    'semester',
    'trimester',
    'quarter',
    'annual'
);


--
-- Name: user_role; Type: TYPE; Schema: school; Owner: -
--

CREATE TYPE school.user_role AS ENUM (
    'admin',
    'teacher',
    'student',
    'parent',
    'staff',
    'planner',
    'teacher_coordinator'
);


--
-- Name: user_status; Type: TYPE; Schema: school; Owner: -
--

CREATE TYPE school.user_status AS ENUM (
    'active',
    'inactive',
    'suspended',
    'pending',
    'graduated'
);


--
-- Name: fn_set_audit_updated(); Type: FUNCTION; Schema: school; Owner: -
--

CREATE FUNCTION school.fn_set_audit_updated() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
    NEW.updated_at := NOW();
    NEW.version    := OLD.version + 1;
    RETURN NEW;
END;
$$;




--
-- Name: academic_plannings; Type: TABLE; Schema: school; Owner: -
--

CREATE TABLE school.academic_plannings (
    id integer NOT NULL,
    uuid uuid DEFAULT gen_random_uuid() NOT NULL,
    institution_id integer DEFAULT 1,
    teacher_id integer,
    subject_id integer,
    academic_year character varying(50) DEFAULT '2025-2026'::character varying,
    period character varying(50) DEFAULT '1er lapso'::character varying,
    grade character varying(50),
    section character varying(20),
    group_schedule character varying(255),
    indispensable_theme text,
    project_theme text,
    general_objectives jsonb DEFAULT '[]'::jsonb,
    weekly_planning jsonb DEFAULT '[]'::jsonb,
    evaluation_plan jsonb DEFAULT '[]'::jsonb,
    status character varying(50) DEFAULT 'borrador'::character varying,
    is_deleted boolean DEFAULT false,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: academic_plannings_id_seq; Type: SEQUENCE; Schema: school; Owner: -
--

CREATE SEQUENCE school.academic_plannings_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: academic_plannings_id_seq; Type: SEQUENCE OWNED BY; Schema: school; Owner: -
--

ALTER SEQUENCE school.academic_plannings_id_seq OWNED BY school.academic_plannings.id;


--
-- Name: academic_years; Type: TABLE; Schema: school; Owner: -
--

CREATE TABLE school.academic_years (
    id integer NOT NULL,
    institution_id integer NOT NULL,
    name character varying(50) NOT NULL,
    start_date date NOT NULL,
    end_date date NOT NULL,
    is_current boolean DEFAULT false NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    created_by integer,
    updated_at timestamp with time zone,
    updated_by integer,
    deleted_at timestamp with time zone,
    deleted_by integer,
    is_deleted boolean DEFAULT false NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    ip_address inet,
    user_agent text,
    CONSTRAINT chk_academic_year_dates CHECK ((end_date > start_date))
);


--
-- Name: academic_years_id_seq; Type: SEQUENCE; Schema: school; Owner: -
--

CREATE SEQUENCE school.academic_years_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: academic_years_id_seq; Type: SEQUENCE OWNED BY; Schema: school; Owner: -
--

ALTER SEQUENCE school.academic_years_id_seq OWNED BY school.academic_years.id;


--
-- Name: announcement_reads; Type: TABLE; Schema: school; Owner: -
--

CREATE TABLE school.announcement_reads (
    id integer NOT NULL,
    announcement_id integer NOT NULL,
    user_id integer NOT NULL,
    read_at timestamp with time zone DEFAULT now() NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    created_by integer,
    updated_at timestamp with time zone,
    updated_by integer,
    deleted_at timestamp with time zone,
    deleted_by integer,
    is_deleted boolean DEFAULT false NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    ip_address inet,
    user_agent text
);


--
-- Name: announcement_reads_id_seq; Type: SEQUENCE; Schema: school; Owner: -
--

CREATE SEQUENCE school.announcement_reads_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: announcement_reads_id_seq; Type: SEQUENCE OWNED BY; Schema: school; Owner: -
--

ALTER SEQUENCE school.announcement_reads_id_seq OWNED BY school.announcement_reads.id;


--
-- Name: announcement_targets; Type: TABLE; Schema: school; Owner: -
--

CREATE TABLE school.announcement_targets (
    id integer NOT NULL,
    announcement_id integer NOT NULL,
    target_type character varying(30) NOT NULL,
    target_id integer,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    created_by integer,
    updated_at timestamp with time zone,
    updated_by integer,
    deleted_at timestamp with time zone,
    deleted_by integer,
    is_deleted boolean DEFAULT false NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    ip_address inet,
    user_agent text
);


--
-- Name: announcement_targets_id_seq; Type: SEQUENCE; Schema: school; Owner: -
--

CREATE SEQUENCE school.announcement_targets_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: announcement_targets_id_seq; Type: SEQUENCE OWNED BY; Schema: school; Owner: -
--

ALTER SEQUENCE school.announcement_targets_id_seq OWNED BY school.announcement_targets.id;


--
-- Name: announcements; Type: TABLE; Schema: school; Owner: -
--

CREATE TABLE school.announcements (
    id integer NOT NULL,
    uuid uuid DEFAULT gen_random_uuid() NOT NULL,
    institution_id integer NOT NULL,
    author_id integer NOT NULL,
    title character varying(300) NOT NULL,
    body text NOT NULL,
    body_html text,
    cover_image_url text,
    attachments jsonb DEFAULT '[]'::jsonb,
    priority school.notif_priority DEFAULT 'normal'::school.notif_priority NOT NULL,
    is_published boolean DEFAULT false NOT NULL,
    published_at timestamp with time zone,
    expires_at timestamp with time zone,
    is_pinned boolean DEFAULT false NOT NULL,
    send_push boolean DEFAULT false NOT NULL,
    send_email boolean DEFAULT false NOT NULL,
    send_sms boolean DEFAULT false NOT NULL,
    tags jsonb DEFAULT '[]'::jsonb,
    view_count integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    created_by integer,
    updated_at timestamp with time zone,
    updated_by integer,
    deleted_at timestamp with time zone,
    deleted_by integer,
    is_deleted boolean DEFAULT false NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    ip_address inet,
    user_agent text
);


--
-- Name: announcements_id_seq; Type: SEQUENCE; Schema: school; Owner: -
--

CREATE SEQUENCE school.announcements_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: announcements_id_seq; Type: SEQUENCE OWNED BY; Schema: school; Owner: -
--

ALTER SEQUENCE school.announcements_id_seq OWNED BY school.announcements.id;


--
-- Name: assignment_submissions; Type: TABLE; Schema: school; Owner: -
--

CREATE TABLE school.assignment_submissions (
    id integer NOT NULL,
    uuid uuid DEFAULT gen_random_uuid() NOT NULL,
    assignment_id integer NOT NULL,
    student_id integer NOT NULL,
    submitted_at timestamp with time zone,
    content_text text,
    file_urls jsonb DEFAULT '[]'::jsonb,
    external_url text,
    status school.submission_status DEFAULT 'pending'::school.submission_status NOT NULL,
    is_late boolean DEFAULT false NOT NULL,
    late_minutes integer,
    marks_obtained numeric(6,2),
    grade_letter character(2),
    feedback text,
    graded_at timestamp with time zone,
    graded_by integer,
    attempt_number smallint DEFAULT 1 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    created_by integer,
    updated_at timestamp with time zone,
    updated_by integer,
    deleted_at timestamp with time zone,
    deleted_by integer,
    is_deleted boolean DEFAULT false NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    ip_address inet,
    user_agent text
);


--
-- Name: assignment_submissions_id_seq; Type: SEQUENCE; Schema: school; Owner: -
--

CREATE SEQUENCE school.assignment_submissions_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: assignment_submissions_id_seq; Type: SEQUENCE OWNED BY; Schema: school; Owner: -
--

ALTER SEQUENCE school.assignment_submissions_id_seq OWNED BY school.assignment_submissions.id;


--
-- Name: assignments; Type: TABLE; Schema: school; Owner: -
--

CREATE TABLE school.assignments (
    id integer NOT NULL,
    uuid uuid DEFAULT gen_random_uuid() NOT NULL,
    class_subject_id integer NOT NULL,
    term_id integer,
    title character varying(200) NOT NULL,
    description text,
    assignment_type school.assignment_type DEFAULT 'homework'::school.assignment_type NOT NULL,
    assigned_date date NOT NULL,
    due_date date NOT NULL,
    due_time time without time zone,
    total_marks numeric(6,2) DEFAULT 100 NOT NULL,
    passing_marks numeric(6,2),
    weight_percent numeric(5,2),
    instructions text,
    resources jsonb DEFAULT '[]'::jsonb,
    allow_late boolean DEFAULT false NOT NULL,
    late_penalty_pct numeric(5,2) DEFAULT 0,
    is_published boolean DEFAULT false NOT NULL,
    is_group_work boolean DEFAULT false NOT NULL,
    max_group_size smallint,
    rubric_url text,
    notes text,
    status character varying(30) DEFAULT 'active'::character varying NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    created_by integer,
    updated_at timestamp with time zone,
    updated_by integer,
    deleted_at timestamp with time zone,
    deleted_by integer,
    is_deleted boolean DEFAULT false NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    ip_address inet,
    user_agent text,
    CONSTRAINT chk_assignment_dates CHECK ((due_date >= assigned_date))
);


--
-- Name: assignments_id_seq; Type: SEQUENCE; Schema: school; Owner: -
--

CREATE SEQUENCE school.assignments_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: assignments_id_seq; Type: SEQUENCE OWNED BY; Schema: school; Owner: -
--

ALTER SEQUENCE school.assignments_id_seq OWNED BY school.assignments.id;


--
-- Name: attendance; Type: TABLE; Schema: school; Owner: -
--

CREATE TABLE school.attendance (
    id integer NOT NULL,
    uuid uuid DEFAULT gen_random_uuid() NOT NULL,
    student_id integer NOT NULL,
    class_id integer NOT NULL,
    lesson_id integer,
    teacher_id integer NOT NULL,
    attendance_date date NOT NULL,
    status school.attendance_status DEFAULT 'present'::school.attendance_status NOT NULL,
    check_in_time time without time zone,
    check_out_time time without time zone,
    minutes_late smallint,
    excuse_reason text,
    excuse_document text,
    is_excused boolean DEFAULT false NOT NULL,
    parent_notified boolean DEFAULT false NOT NULL,
    notified_at timestamp with time zone,
    notes text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    created_by integer,
    updated_at timestamp with time zone,
    updated_by integer,
    deleted_at timestamp with time zone,
    deleted_by integer,
    is_deleted boolean DEFAULT false NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    ip_address inet,
    user_agent text
);


--
-- Name: attendance_id_seq; Type: SEQUENCE; Schema: school; Owner: -
--

CREATE SEQUENCE school.attendance_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: attendance_id_seq; Type: SEQUENCE OWNED BY; Schema: school; Owner: -
--

ALTER SEQUENCE school.attendance_id_seq OWNED BY school.attendance.id;


--
-- Name: attendance_summary; Type: TABLE; Schema: school; Owner: -
--

CREATE TABLE school.attendance_summary (
    id integer NOT NULL,
    student_id integer NOT NULL,
    class_id integer NOT NULL,
    term_id integer NOT NULL,
    total_days smallint DEFAULT 0 NOT NULL,
    days_present smallint DEFAULT 0 NOT NULL,
    days_absent smallint DEFAULT 0 NOT NULL,
    days_late smallint DEFAULT 0 NOT NULL,
    days_excused smallint DEFAULT 0 NOT NULL,
    days_half smallint DEFAULT 0 NOT NULL,
    attendance_pct numeric(5,2) GENERATED ALWAYS AS (round((((days_present)::numeric / (NULLIF(total_days, 0))::numeric) * (100)::numeric), 2)) STORED,
    last_updated_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    created_by integer,
    updated_at timestamp with time zone,
    updated_by integer,
    deleted_at timestamp with time zone,
    deleted_by integer,
    is_deleted boolean DEFAULT false NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    ip_address inet,
    user_agent text
);


--
-- Name: attendance_summary_id_seq; Type: SEQUENCE; Schema: school; Owner: -
--

CREATE SEQUENCE school.attendance_summary_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: attendance_summary_id_seq; Type: SEQUENCE OWNED BY; Schema: school; Owner: -
--

ALTER SEQUENCE school.attendance_summary_id_seq OWNED BY school.attendance_summary.id;


--
-- Name: audit_logs; Type: TABLE; Schema: school; Owner: -
--

CREATE TABLE school.audit_logs (
    id bigint NOT NULL,
    user_id integer,
    session_id bigint,
    action character varying(100) NOT NULL,
    table_name character varying(100),
    record_id integer,
    old_values jsonb,
    new_values jsonb,
    ip_address inet,
    user_agent text,
    notes text,
    occurred_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: audit_logs_id_seq; Type: SEQUENCE; Schema: school; Owner: -
--

CREATE SEQUENCE school.audit_logs_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: audit_logs_id_seq; Type: SEQUENCE OWNED BY; Schema: school; Owner: -
--

ALTER SEQUENCE school.audit_logs_id_seq OWNED BY school.audit_logs.id;


--
-- Name: certificates; Type: TABLE; Schema: school; Owner: -
--

CREATE TABLE school.certificates (
    id integer NOT NULL,
    uuid uuid DEFAULT gen_random_uuid() NOT NULL,
    certificate_type character varying(100) DEFAULT 'honor'::character varying,
    recipient_name character varying(255) NOT NULL,
    recipient_id_card character varying(50),
    academic_year character varying(50) DEFAULT '2026-2027'::character varying,
    description text,
    average_grade numeric(5,2),
    verification_code character varying(100),
    issue_date character varying(50),
    status character varying(50) DEFAULT 'emitido'::character varying,
    is_deleted boolean DEFAULT false,
    deleted_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    recipient_type character varying(50) DEFAULT 'estudiante'::character varying,
    template_id character varying(50) DEFAULT 'classic'::character varying,
    grade_level character varying(100),
    department character varying(100),
    "position" character varying(100),
    batch_id character varying(100),
    metadata jsonb DEFAULT '{}'::jsonb,
    issued_by character varying(255),
    issued_role character varying(150)
);


--
-- Name: certificates_id_seq; Type: SEQUENCE; Schema: school; Owner: -
--

CREATE SEQUENCE school.certificates_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: certificates_id_seq; Type: SEQUENCE OWNED BY; Schema: school; Owner: -
--

ALTER SEQUENCE school.certificates_id_seq OWNED BY school.certificates.id;


--
-- Name: cities; Type: TABLE; Schema: school; Owner: -
--

CREATE TABLE school.cities (
    id integer NOT NULL,
    state_id integer NOT NULL,
    name character varying(100) NOT NULL,
    postal_code character varying(20),
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    created_by integer,
    updated_at timestamp with time zone,
    updated_by integer,
    deleted_at timestamp with time zone,
    deleted_by integer,
    is_deleted boolean DEFAULT false NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    ip_address inet,
    user_agent text
);


--
-- Name: cities_id_seq; Type: SEQUENCE; Schema: school; Owner: -
--

CREATE SEQUENCE school.cities_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: cities_id_seq; Type: SEQUENCE OWNED BY; Schema: school; Owner: -
--

ALTER SEQUENCE school.cities_id_seq OWNED BY school.cities.id;


--
-- Name: class_subjects; Type: TABLE; Schema: school; Owner: -
--

CREATE TABLE school.class_subjects (
    id integer NOT NULL,
    class_id integer NOT NULL,
    subject_id integer NOT NULL,
    teacher_id integer NOT NULL,
    term_id integer,
    hours_week numeric(4,1),
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    created_by integer,
    updated_at timestamp with time zone,
    updated_by integer,
    deleted_at timestamp with time zone,
    deleted_by integer,
    is_deleted boolean DEFAULT false NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    ip_address inet,
    user_agent text
);


--
-- Name: class_subjects_id_seq; Type: SEQUENCE; Schema: school; Owner: -
--

CREATE SEQUENCE school.class_subjects_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: class_subjects_id_seq; Type: SEQUENCE OWNED BY; Schema: school; Owner: -
--

ALTER SEQUENCE school.class_subjects_id_seq OWNED BY school.class_subjects.id;


--
-- Name: classes; Type: TABLE; Schema: school; Owner: -
--

CREATE TABLE school.classes (
    id integer NOT NULL,
    uuid uuid DEFAULT gen_random_uuid() NOT NULL,
    institution_id integer NOT NULL,
    academic_year_id integer NOT NULL,
    grade_id integer NOT NULL,
    name character varying(80) NOT NULL,
    section character varying(20),
    room_id integer,
    homeroom_teacher_id integer,
    capacity smallint,
    description text,
    color_hex character(7),
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    created_by integer,
    updated_at timestamp with time zone,
    updated_by integer,
    deleted_at timestamp with time zone,
    deleted_by integer,
    is_deleted boolean DEFAULT false NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    ip_address inet,
    user_agent text
);


--
-- Name: classes_id_seq; Type: SEQUENCE; Schema: school; Owner: -
--

CREATE SEQUENCE school.classes_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: classes_id_seq; Type: SEQUENCE OWNED BY; Schema: school; Owner: -
--

ALTER SEQUENCE school.classes_id_seq OWNED BY school.classes.id;


--
-- Name: rooms; Type: TABLE; Schema: school; Owner: -
--

CREATE TABLE school.rooms (
    id integer NOT NULL,
    institution_id integer NOT NULL,
    name character varying(80) NOT NULL,
    room_number character varying(20),
    building character varying(80),
    floor character varying(20),
    capacity smallint,
    room_type character varying(50),
    facilities jsonb DEFAULT '[]'::jsonb,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    created_by integer,
    updated_at timestamp with time zone,
    updated_by integer,
    deleted_at timestamp with time zone,
    deleted_by integer,
    is_deleted boolean DEFAULT false NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    ip_address inet,
    user_agent text,
    type character varying(50) DEFAULT 'aula_regular'::character varying,
    status character varying(50) DEFAULT 'disponible'::character varying,
    equipment text
);


--
-- Name: classrooms; Type: VIEW; Schema: school; Owner: -
--

CREATE VIEW school.classrooms AS
 SELECT id,
    institution_id,
    name,
    room_number,
    building,
    floor,
    capacity,
    room_type,
    facilities,
    is_active,
    created_at,
    created_by,
    updated_at,
    updated_by,
    deleted_at,
    deleted_by,
    is_deleted,
    version,
    ip_address,
    user_agent,
    type,
    status,
    equipment
   FROM school.rooms;


--
-- Name: conversation_participants; Type: TABLE; Schema: school; Owner: -
--

CREATE TABLE school.conversation_participants (
    id integer NOT NULL,
    conversation_id integer NOT NULL,
    user_id integer NOT NULL,
    joined_at timestamp with time zone DEFAULT now() NOT NULL,
    left_at timestamp with time zone,
    is_admin boolean DEFAULT false NOT NULL,
    is_muted boolean DEFAULT false NOT NULL,
    last_read_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    created_by integer,
    updated_at timestamp with time zone,
    updated_by integer,
    deleted_at timestamp with time zone,
    deleted_by integer,
    is_deleted boolean DEFAULT false NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    ip_address inet,
    user_agent text
);


--
-- Name: conversation_participants_id_seq; Type: SEQUENCE; Schema: school; Owner: -
--

CREATE SEQUENCE school.conversation_participants_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: conversation_participants_id_seq; Type: SEQUENCE OWNED BY; Schema: school; Owner: -
--

ALTER SEQUENCE school.conversation_participants_id_seq OWNED BY school.conversation_participants.id;


--
-- Name: conversations; Type: TABLE; Schema: school; Owner: -
--

CREATE TABLE school.conversations (
    id integer NOT NULL,
    uuid uuid DEFAULT gen_random_uuid() NOT NULL,
    subject character varying(300),
    is_group boolean DEFAULT false NOT NULL,
    group_name character varying(150),
    created_by integer NOT NULL,
    last_message_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone,
    updated_by integer,
    deleted_at timestamp with time zone,
    deleted_by integer,
    is_deleted boolean DEFAULT false NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    ip_address inet,
    user_agent text
);


--
-- Name: conversations_id_seq; Type: SEQUENCE; Schema: school; Owner: -
--

CREATE SEQUENCE school.conversations_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: conversations_id_seq; Type: SEQUENCE OWNED BY; Schema: school; Owner: -
--

ALTER SEQUENCE school.conversations_id_seq OWNED BY school.conversations.id;


--
-- Name: countries; Type: TABLE; Schema: school; Owner: -
--

CREATE TABLE school.countries (
    id integer NOT NULL,
    code character(2) NOT NULL,
    name character varying(100) NOT NULL,
    phone_code character varying(10),
    currency_code character(3),
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    created_by integer,
    updated_at timestamp with time zone,
    updated_by integer,
    deleted_at timestamp with time zone,
    deleted_by integer,
    is_deleted boolean DEFAULT false NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    ip_address inet,
    user_agent text
);


--
-- Name: countries_id_seq; Type: SEQUENCE; Schema: school; Owner: -
--

CREATE SEQUENCE school.countries_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: countries_id_seq; Type: SEQUENCE OWNED BY; Schema: school; Owner: -
--

ALTER SEQUENCE school.countries_id_seq OWNED BY school.countries.id;


--
-- Name: disciplinary_incidents; Type: TABLE; Schema: school; Owner: -
--

CREATE TABLE school.disciplinary_incidents (
    id integer NOT NULL,
    uuid uuid DEFAULT gen_random_uuid() NOT NULL,
    institution_id integer,
    student_id integer NOT NULL,
    academic_year_id integer,
    reported_by integer,
    incident_date date DEFAULT CURRENT_TIMESTAMP NOT NULL,
    incident_type character varying(60) DEFAULT 'conducta'::character varying NOT NULL,
    severity character varying(30) DEFAULT 'leve'::character varying NOT NULL,
    title character varying(200) NOT NULL,
    description text NOT NULL,
    action_taken text,
    parent_notified boolean DEFAULT false NOT NULL,
    parent_notified_at timestamp with time zone,
    status character varying(30) DEFAULT 'abierta'::character varying NOT NULL,
    is_deleted boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: disciplinary_incidents_id_seq; Type: SEQUENCE; Schema: school; Owner: -
--

CREATE SEQUENCE school.disciplinary_incidents_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: disciplinary_incidents_id_seq; Type: SEQUENCE OWNED BY; Schema: school; Owner: -
--

ALTER SEQUENCE school.disciplinary_incidents_id_seq OWNED BY school.disciplinary_incidents.id;


--
-- Name: event_attendees; Type: TABLE; Schema: school; Owner: -
--

CREATE TABLE school.event_attendees (
    id integer NOT NULL,
    event_id integer NOT NULL,
    user_id integer NOT NULL,
    registered_at timestamp with time zone DEFAULT now() NOT NULL,
    attended boolean,
    check_in_at timestamp with time zone,
    notes text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    created_by integer,
    updated_at timestamp with time zone,
    updated_by integer,
    deleted_at timestamp with time zone,
    deleted_by integer,
    is_deleted boolean DEFAULT false NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    ip_address inet,
    user_agent text
);


--
-- Name: event_attendees_id_seq; Type: SEQUENCE; Schema: school; Owner: -
--

CREATE SEQUENCE school.event_attendees_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: event_attendees_id_seq; Type: SEQUENCE OWNED BY; Schema: school; Owner: -
--

ALTER SEQUENCE school.event_attendees_id_seq OWNED BY school.event_attendees.id;


--
-- Name: event_targets; Type: TABLE; Schema: school; Owner: -
--

CREATE TABLE school.event_targets (
    id integer NOT NULL,
    event_id integer NOT NULL,
    target_type character varying(30) NOT NULL,
    target_id integer,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    created_by integer,
    updated_at timestamp with time zone,
    updated_by integer,
    deleted_at timestamp with time zone,
    deleted_by integer,
    is_deleted boolean DEFAULT false NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    ip_address inet,
    user_agent text
);


--
-- Name: event_targets_id_seq; Type: SEQUENCE; Schema: school; Owner: -
--

CREATE SEQUENCE school.event_targets_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: event_targets_id_seq; Type: SEQUENCE OWNED BY; Schema: school; Owner: -
--

ALTER SEQUENCE school.event_targets_id_seq OWNED BY school.event_targets.id;


--
-- Name: events; Type: TABLE; Schema: school; Owner: -
--

CREATE TABLE school.events (
    id integer NOT NULL,
    uuid uuid DEFAULT gen_random_uuid() NOT NULL,
    institution_id integer NOT NULL,
    title character varying(200) NOT NULL,
    description text,
    event_type school.event_type DEFAULT 'other'::school.event_type NOT NULL,
    start_datetime timestamp with time zone NOT NULL,
    end_datetime timestamp with time zone NOT NULL,
    all_day boolean DEFAULT false NOT NULL,
    location character varying(200),
    room_id integer,
    is_online boolean DEFAULT false NOT NULL,
    online_link text,
    cover_image_url text,
    organizer_id integer,
    capacity integer,
    registration_required boolean DEFAULT false NOT NULL,
    registration_deadline timestamp with time zone,
    is_public boolean DEFAULT true NOT NULL,
    is_published boolean DEFAULT false NOT NULL,
    color_hex character(7),
    recurrence_rule text,
    parent_event_id integer,
    tags jsonb DEFAULT '[]'::jsonb,
    attachments jsonb DEFAULT '[]'::jsonb,
    status character varying(30) DEFAULT 'upcoming'::character varying NOT NULL,
    cancellation_reason text,
    notes text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    created_by integer,
    updated_at timestamp with time zone,
    updated_by integer,
    deleted_at timestamp with time zone,
    deleted_by integer,
    is_deleted boolean DEFAULT false NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    ip_address inet,
    user_agent text,
    CONSTRAINT chk_event_dates CHECK ((end_datetime >= start_datetime))
);


--
-- Name: events_id_seq; Type: SEQUENCE; Schema: school; Owner: -
--

CREATE SEQUENCE school.events_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: events_id_seq; Type: SEQUENCE OWNED BY; Schema: school; Owner: -
--

ALTER SEQUENCE school.events_id_seq OWNED BY school.events.id;


--
-- Name: exam_questions; Type: TABLE; Schema: school; Owner: -
--

CREATE TABLE school.exam_questions (
    id integer NOT NULL,
    exam_id integer NOT NULL,
    question_text text NOT NULL,
    question_type character varying(30) DEFAULT 'multiple_choice'::character varying NOT NULL,
    options jsonb DEFAULT '[]'::jsonb,
    correct_answer text,
    marks numeric(5,2) DEFAULT 1 NOT NULL,
    order_num smallint,
    explanation text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    created_by integer,
    updated_at timestamp with time zone,
    updated_by integer,
    deleted_at timestamp with time zone,
    deleted_by integer,
    is_deleted boolean DEFAULT false NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    ip_address inet,
    user_agent text
);


--
-- Name: exam_questions_id_seq; Type: SEQUENCE; Schema: school; Owner: -
--

CREATE SEQUENCE school.exam_questions_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: exam_questions_id_seq; Type: SEQUENCE OWNED BY; Schema: school; Owner: -
--

ALTER SEQUENCE school.exam_questions_id_seq OWNED BY school.exam_questions.id;


--
-- Name: exam_results; Type: TABLE; Schema: school; Owner: -
--

CREATE TABLE school.exam_results (
    id integer NOT NULL,
    uuid uuid DEFAULT gen_random_uuid() NOT NULL,
    exam_id integer NOT NULL,
    student_id integer NOT NULL,
    marks_obtained numeric(6,2) NOT NULL,
    total_marks numeric(6,2) NOT NULL,
    percentage numeric(5,2) GENERATED ALWAYS AS (round(((marks_obtained / NULLIF(total_marks, (0)::numeric)) * (100)::numeric), 2)) STORED,
    grade_letter character(2),
    is_passed boolean,
    attempt_number smallint DEFAULT 1 NOT NULL,
    is_absent boolean DEFAULT false NOT NULL,
    remarks text,
    graded_by integer,
    graded_at timestamp with time zone,
    published_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    created_by integer,
    updated_at timestamp with time zone,
    updated_by integer,
    deleted_at timestamp with time zone,
    deleted_by integer,
    is_deleted boolean DEFAULT false NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    ip_address inet,
    user_agent text
);


--
-- Name: exam_results_id_seq; Type: SEQUENCE; Schema: school; Owner: -
--

CREATE SEQUENCE school.exam_results_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: exam_results_id_seq; Type: SEQUENCE OWNED BY; Schema: school; Owner: -
--

ALTER SEQUENCE school.exam_results_id_seq OWNED BY school.exam_results.id;


--
-- Name: exams; Type: TABLE; Schema: school; Owner: -
--

CREATE TABLE school.exams (
    id integer NOT NULL,
    uuid uuid DEFAULT gen_random_uuid() NOT NULL,
    class_subject_id integer NOT NULL,
    term_id integer,
    title character varying(200) NOT NULL,
    description text,
    exam_type school.exam_type DEFAULT 'written'::school.exam_type NOT NULL,
    exam_date date NOT NULL,
    start_time time without time zone,
    end_time time without time zone,
    duration_minutes smallint,
    room_id integer,
    total_marks numeric(6,2) DEFAULT 100 NOT NULL,
    passing_marks numeric(6,2),
    weight_percent numeric(5,2),
    instructions text,
    syllabus_topics text,
    is_published boolean DEFAULT false NOT NULL,
    results_published boolean DEFAULT false NOT NULL,
    allow_retake boolean DEFAULT false NOT NULL,
    max_retakes smallint DEFAULT 1 NOT NULL,
    is_online boolean DEFAULT false NOT NULL,
    online_link text,
    status character varying(30) DEFAULT 'scheduled'::character varying NOT NULL,
    notes text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    created_by integer,
    updated_at timestamp with time zone,
    updated_by integer,
    deleted_at timestamp with time zone,
    deleted_by integer,
    is_deleted boolean DEFAULT false NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    ip_address inet,
    user_agent text
);


--
-- Name: exams_id_seq; Type: SEQUENCE; Schema: school; Owner: -
--

CREATE SEQUENCE school.exams_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: exams_id_seq; Type: SEQUENCE OWNED BY; Schema: school; Owner: -
--

ALTER SEQUENCE school.exams_id_seq OWNED BY school.exams.id;


--
-- Name: exchange_rates; Type: TABLE; Schema: school; Owner: -
--

CREATE TABLE school.exchange_rates (
    id integer NOT NULL,
    currency_from character varying(10) DEFAULT 'USD'::character varying NOT NULL,
    currency_to character varying(10) DEFAULT 'VES'::character varying NOT NULL,
    rate numeric(14,4) NOT NULL,
    source character varying(80) DEFAULT 'BCV'::character varying NOT NULL,
    effective_date date NOT NULL,
    notes text,
    created_by integer,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: exchange_rates_id_seq; Type: SEQUENCE; Schema: school; Owner: -
--

CREATE SEQUENCE school.exchange_rates_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: exchange_rates_id_seq; Type: SEQUENCE OWNED BY; Schema: school; Owner: -
--

ALTER SEQUENCE school.exchange_rates_id_seq OWNED BY school.exchange_rates.id;


--
-- Name: fee_types; Type: TABLE; Schema: school; Owner: -
--

CREATE TABLE school.fee_types (
    id integer NOT NULL,
    institution_id integer NOT NULL,
    name character varying(100) NOT NULL,
    description text,
    is_mandatory boolean DEFAULT true NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    created_by integer,
    updated_at timestamp with time zone,
    updated_by integer,
    deleted_at timestamp with time zone,
    deleted_by integer,
    is_deleted boolean DEFAULT false NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    ip_address inet,
    user_agent text
);


--
-- Name: fee_types_id_seq; Type: SEQUENCE; Schema: school; Owner: -
--

CREATE SEQUENCE school.fee_types_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: fee_types_id_seq; Type: SEQUENCE OWNED BY; Schema: school; Owner: -
--

ALTER SEQUENCE school.fee_types_id_seq OWNED BY school.fee_types.id;


--
-- Name: grade_scales; Type: TABLE; Schema: school; Owner: -
--

CREATE TABLE school.grade_scales (
    id integer NOT NULL,
    institution_id integer NOT NULL,
    name character varying(50) NOT NULL,
    min_percent numeric(5,2) NOT NULL,
    max_percent numeric(5,2) NOT NULL,
    grade_letter character(2) NOT NULL,
    grade_point numeric(3,1),
    description character varying(100),
    color_hex character(7),
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    created_by integer,
    updated_at timestamp with time zone,
    updated_by integer,
    deleted_at timestamp with time zone,
    deleted_by integer,
    is_deleted boolean DEFAULT false NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    ip_address inet,
    user_agent text
);


--
-- Name: grade_scales_id_seq; Type: SEQUENCE; Schema: school; Owner: -
--

CREATE SEQUENCE school.grade_scales_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: grade_scales_id_seq; Type: SEQUENCE OWNED BY; Schema: school; Owner: -
--

ALTER SEQUENCE school.grade_scales_id_seq OWNED BY school.grade_scales.id;


--
-- Name: grades; Type: TABLE; Schema: school; Owner: -
--

CREATE TABLE school.grades (
    id integer NOT NULL,
    institution_id integer NOT NULL,
    name character varying(50) NOT NULL,
    order_num smallint NOT NULL,
    description text,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    created_by integer,
    updated_at timestamp with time zone,
    updated_by integer,
    deleted_at timestamp with time zone,
    deleted_by integer,
    is_deleted boolean DEFAULT false NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    ip_address inet,
    user_agent text
);


--
-- Name: grades_id_seq; Type: SEQUENCE; Schema: school; Owner: -
--

CREATE SEQUENCE school.grades_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: grades_id_seq; Type: SEQUENCE OWNED BY; Schema: school; Owner: -
--

ALTER SEQUENCE school.grades_id_seq OWNED BY school.grades.id;


--
-- Name: id_cards; Type: TABLE; Schema: school; Owner: -
--

CREATE TABLE school.id_cards (
    id integer NOT NULL,
    uuid uuid DEFAULT gen_random_uuid() NOT NULL,
    card_code character varying(100),
    recipient_name character varying(255) NOT NULL,
    recipient_id_card character varying(50) NOT NULL,
    recipient_type character varying(50) DEFAULT 'estudiante'::character varying,
    "position" character varying(100) DEFAULT 'Estudiante Regular'::character varying,
    department character varying(100) DEFAULT 'Educación Media'::character varying,
    blood_type character varying(10) DEFAULT 'O+'::character varying,
    emergency_contact character varying(255),
    emergency_phone character varying(50),
    address text,
    photo_url text,
    issue_date character varying(50),
    valid_until character varying(50),
    status character varying(50) DEFAULT 'activo'::character varying,
    is_deleted boolean DEFAULT false,
    deleted_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: id_cards_id_seq; Type: SEQUENCE; Schema: school; Owner: -
--

CREATE SEQUENCE school.id_cards_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: id_cards_id_seq; Type: SEQUENCE OWNED BY; Schema: school; Owner: -
--

ALTER SEQUENCE school.id_cards_id_seq OWNED BY school.id_cards.id;


--
-- Name: institutions; Type: TABLE; Schema: school; Owner: -
--

CREATE TABLE school.institutions (
    id integer NOT NULL,
    uuid uuid DEFAULT gen_random_uuid() NOT NULL,
    name character varying(200) NOT NULL,
    legal_name character varying(200),
    tax_id character varying(50),
    logo_url text,
    website character varying(200),
    email character varying(150) NOT NULL,
    phone_primary character varying(30),
    phone_secondary character varying(30),
    address_line1 character varying(200),
    address_line2 character varying(200),
    city_id integer,
    state_id integer,
    country_id integer,
    postal_code character varying(20),
    principal_name character varying(150),
    founded_year smallint,
    accreditation_no character varying(100),
    grade_system school.grade_system DEFAULT 'numeric'::school.grade_system NOT NULL,
    max_grade numeric(5,2) DEFAULT 100 NOT NULL,
    passing_grade numeric(5,2) DEFAULT 60 NOT NULL,
    timezone character varying(60) DEFAULT 'UTC'::character varying NOT NULL,
    locale character varying(10) DEFAULT 'en_US'::character varying NOT NULL,
    academic_year_start date,
    academic_year_end date,
    settings jsonb DEFAULT '{}'::jsonb,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    created_by integer,
    updated_at timestamp with time zone,
    updated_by integer,
    deleted_at timestamp with time zone,
    deleted_by integer,
    is_deleted boolean DEFAULT false NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    ip_address inet,
    user_agent text
);


--
-- Name: institutions_id_seq; Type: SEQUENCE; Schema: school; Owner: -
--

CREATE SEQUENCE school.institutions_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: institutions_id_seq; Type: SEQUENCE OWNED BY; Schema: school; Owner: -
--

ALTER SEQUENCE school.institutions_id_seq OWNED BY school.institutions.id;


--
-- Name: lesson_plans; Type: TABLE; Schema: school; Owner: -
--

CREATE TABLE school.lesson_plans (
    id integer NOT NULL,
    uuid uuid DEFAULT gen_random_uuid() NOT NULL,
    class_subject_id integer NOT NULL,
    term_id integer,
    title character varying(200) NOT NULL,
    description text,
    objectives text,
    materials jsonb DEFAULT '[]'::jsonb,
    is_published boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    created_by integer,
    updated_at timestamp with time zone,
    updated_by integer,
    deleted_at timestamp with time zone,
    deleted_by integer,
    is_deleted boolean DEFAULT false NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    ip_address inet,
    user_agent text
);


--
-- Name: lesson_plans_id_seq; Type: SEQUENCE; Schema: school; Owner: -
--

CREATE SEQUENCE school.lesson_plans_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: lesson_plans_id_seq; Type: SEQUENCE OWNED BY; Schema: school; Owner: -
--

ALTER SEQUENCE school.lesson_plans_id_seq OWNED BY school.lesson_plans.id;


--
-- Name: lessons; Type: TABLE; Schema: school; Owner: -
--

CREATE TABLE school.lessons (
    id integer NOT NULL,
    uuid uuid DEFAULT gen_random_uuid() NOT NULL,
    plan_id integer,
    class_subject_id integer NOT NULL,
    title character varying(200) NOT NULL,
    description text,
    lesson_date date NOT NULL,
    start_time time without time zone,
    end_time time without time zone,
    duration_minutes smallint,
    room_id integer,
    topic character varying(300),
    objectives text,
    content text,
    methodology text,
    resources jsonb DEFAULT '[]'::jsonb,
    homework_notes text,
    is_online boolean DEFAULT false NOT NULL,
    meeting_url text,
    meeting_id character varying(100),
    meeting_password character varying(50),
    recording_url text,
    status character varying(30) DEFAULT 'scheduled'::character varying NOT NULL,
    cancellation_reason text,
    notes text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    created_by integer,
    updated_at timestamp with time zone,
    updated_by integer,
    deleted_at timestamp with time zone,
    deleted_by integer,
    is_deleted boolean DEFAULT false NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    ip_address inet,
    user_agent text
);


--
-- Name: lessons_id_seq; Type: SEQUENCE; Schema: school; Owner: -
--

CREATE SEQUENCE school.lessons_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: lessons_id_seq; Type: SEQUENCE OWNED BY; Schema: school; Owner: -
--

ALTER SEQUENCE school.lessons_id_seq OWNED BY school.lessons.id;


--
-- Name: message_receipts; Type: TABLE; Schema: school; Owner: -
--

CREATE TABLE school.message_receipts (
    id integer NOT NULL,
    message_id integer NOT NULL,
    recipient_id integer NOT NULL,
    delivered_at timestamp with time zone,
    read_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    created_by integer,
    updated_at timestamp with time zone,
    updated_by integer,
    deleted_at timestamp with time zone,
    deleted_by integer,
    is_deleted boolean DEFAULT false NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    ip_address inet,
    user_agent text
);


--
-- Name: message_receipts_id_seq; Type: SEQUENCE; Schema: school; Owner: -
--

CREATE SEQUENCE school.message_receipts_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: message_receipts_id_seq; Type: SEQUENCE OWNED BY; Schema: school; Owner: -
--

ALTER SEQUENCE school.message_receipts_id_seq OWNED BY school.message_receipts.id;


--
-- Name: messages; Type: TABLE; Schema: school; Owner: -
--

CREATE TABLE school.messages (
    id integer NOT NULL,
    uuid uuid DEFAULT gen_random_uuid() NOT NULL,
    conversation_id integer NOT NULL,
    sender_id integer NOT NULL,
    body text,
    body_html text,
    attachments jsonb DEFAULT '[]'::jsonb,
    status school.message_status DEFAULT 'sent'::school.message_status NOT NULL,
    is_system_msg boolean DEFAULT false NOT NULL,
    reply_to_id integer,
    edited_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    created_by integer,
    updated_at timestamp with time zone,
    updated_by integer,
    deleted_at timestamp with time zone,
    deleted_by integer,
    is_deleted boolean DEFAULT false NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    ip_address inet,
    user_agent text
);


--
-- Name: messages_id_seq; Type: SEQUENCE; Schema: school; Owner: -
--

CREATE SEQUENCE school.messages_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: messages_id_seq; Type: SEQUENCE OWNED BY; Schema: school; Owner: -
--

ALTER SEQUENCE school.messages_id_seq OWNED BY school.messages.id;


--
-- Name: notifications; Type: TABLE; Schema: school; Owner: -
--

CREATE TABLE school.notifications (
    id bigint NOT NULL,
    user_id integer NOT NULL,
    title character varying(200) NOT NULL,
    body text,
    type character varying(50) NOT NULL,
    priority school.notif_priority DEFAULT 'normal'::school.notif_priority NOT NULL,
    data jsonb DEFAULT '{}'::jsonb,
    is_read boolean DEFAULT false NOT NULL,
    read_at timestamp with time zone,
    action_url text,
    icon character varying(50),
    expires_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    created_by integer,
    updated_at timestamp with time zone,
    updated_by integer,
    deleted_at timestamp with time zone,
    deleted_by integer,
    is_deleted boolean DEFAULT false NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    ip_address inet,
    user_agent text
);


--
-- Name: notifications_id_seq; Type: SEQUENCE; Schema: school; Owner: -
--

CREATE SEQUENCE school.notifications_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: notifications_id_seq; Type: SEQUENCE OWNED BY; Schema: school; Owner: -
--

ALTER SEQUENCE school.notifications_id_seq OWNED BY school.notifications.id;


--
-- Name: parents; Type: TABLE; Schema: school; Owner: -
--

CREATE TABLE school.parents (
    id integer NOT NULL,
    uuid uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id integer,
    institution_id integer NOT NULL,
    first_name character varying(80) NOT NULL,
    middle_name character varying(80),
    last_name character varying(80) NOT NULL,
    date_of_birth date,
    gender school.gender_type,
    national_id character varying(50),
    photo_url text,
    email_primary character varying(150),
    email_secondary character varying(150),
    phone_mobile character varying(30),
    phone_home character varying(30),
    phone_work character varying(30),
    whatsapp character varying(30),
    address_line1 character varying(200),
    address_line2 character varying(200),
    city_id integer,
    state_id integer,
    country_id integer,
    postal_code character varying(20),
    occupation character varying(100),
    employer character varying(150),
    work_address text,
    annual_income_range character varying(50),
    education_level character varying(80),
    marital_status school.marital_status,
    preferred_contact character varying(30) DEFAULT 'phone'::character varying,
    preferred_language character varying(30) DEFAULT 'English'::character varying,
    notes text,
    status school.user_status DEFAULT 'active'::school.user_status NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    created_by integer,
    updated_at timestamp with time zone,
    updated_by integer,
    deleted_at timestamp with time zone,
    deleted_by integer,
    is_deleted boolean DEFAULT false NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    ip_address inet,
    user_agent text,
    id_type character varying(10) DEFAULT 'V'::character varying,
    id_number character varying(20)
);


--
-- Name: parents_id_seq; Type: SEQUENCE; Schema: school; Owner: -
--

CREATE SEQUENCE school.parents_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: parents_id_seq; Type: SEQUENCE OWNED BY; Schema: school; Owner: -
--

ALTER SEQUENCE school.parents_id_seq OWNED BY school.parents.id;


--
-- Name: payments; Type: TABLE; Schema: school; Owner: -
--

CREATE TABLE school.payments (
    id character varying(100) NOT NULL,
    uuid uuid DEFAULT gen_random_uuid() NOT NULL,
    payer_first_name character varying(100) NOT NULL,
    payer_last_name character varying(100) NOT NULL,
    payer_id_card character varying(50) NOT NULL,
    payer_phone character varying(50),
    payer_email character varying(150),
    amount numeric(12,2) NOT NULL,
    currency character varying(10) DEFAULT 'USD'::character varying,
    amount_bs numeric(14,2),
    exchange_rate numeric(10,4),
    payment_method character varying(50) DEFAULT 'pago_movil'::character varying,
    payment_type character varying(50) DEFAULT 'mensualidad'::character varying,
    reference_number character varying(100) NOT NULL,
    bank_origin character varying(100),
    bank_destination character varying(100),
    payment_date character varying(50),
    status character varying(50) DEFAULT 'aprobado'::character varying,
    notes text,
    student_id integer,
    created_date character varying(50),
    is_deleted boolean DEFAULT false,
    deleted_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: report_card_subjects; Type: TABLE; Schema: school; Owner: -
--

CREATE TABLE school.report_card_subjects (
    id integer NOT NULL,
    report_card_id integer NOT NULL,
    subject_id integer NOT NULL,
    teacher_id integer,
    exam_marks numeric(6,2),
    assignment_marks numeric(6,2),
    attendance_marks numeric(6,2),
    total_marks numeric(6,2),
    max_marks numeric(6,2),
    percentage numeric(5,2),
    grade_letter character(2),
    is_passed boolean,
    rank smallint,
    teacher_remark text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    created_by integer,
    updated_at timestamp with time zone,
    updated_by integer,
    deleted_at timestamp with time zone,
    deleted_by integer,
    is_deleted boolean DEFAULT false NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    ip_address inet,
    user_agent text
);


--
-- Name: report_card_subjects_id_seq; Type: SEQUENCE; Schema: school; Owner: -
--

CREATE SEQUENCE school.report_card_subjects_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: report_card_subjects_id_seq; Type: SEQUENCE OWNED BY; Schema: school; Owner: -
--

ALTER SEQUENCE school.report_card_subjects_id_seq OWNED BY school.report_card_subjects.id;


--
-- Name: report_cards; Type: TABLE; Schema: school; Owner: -
--

CREATE TABLE school.report_cards (
    id integer NOT NULL,
    uuid uuid DEFAULT gen_random_uuid() NOT NULL,
    student_id integer,
    student_name character varying(255),
    student_code character varying(50),
    grade_level character varying(100),
    academic_year character varying(50) DEFAULT '2026-2027'::character varying,
    period character varying(50) DEFAULT '1er Lapso'::character varying,
    education_level character varying(50) DEFAULT 'media'::character varying,
    final_average numeric(5,2) DEFAULT '18'::numeric,
    final_letter character varying(10) DEFAULT 'A'::character varying,
    is_solvent boolean DEFAULT true,
    verification_code character varying(100),
    status character varying(50) DEFAULT 'emitida'::character varying,
    issue_date character varying(50),
    teacher_observations text,
    subject_grades text,
    is_deleted boolean DEFAULT false,
    deleted_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: report_cards_id_seq; Type: SEQUENCE; Schema: school; Owner: -
--

CREATE SEQUENCE school.report_cards_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: report_cards_id_seq; Type: SEQUENCE OWNED BY; Schema: school; Owner: -
--

ALTER SEQUENCE school.report_cards_id_seq OWNED BY school.report_cards.id;


--
-- Name: rooms_id_seq; Type: SEQUENCE; Schema: school; Owner: -
--

CREATE SEQUENCE school.rooms_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: rooms_id_seq; Type: SEQUENCE OWNED BY; Schema: school; Owner: -
--

ALTER SEQUENCE school.rooms_id_seq OWNED BY school.rooms.id;


--
-- Name: schedule_templates; Type: TABLE; Schema: school; Owner: -
--

CREATE TABLE school.schedule_templates (
    id integer NOT NULL,
    institution_id integer,
    name character varying(150) NOT NULL,
    education_level character varying(80),
    blocks jsonb DEFAULT '[]'::jsonb,
    is_active boolean DEFAULT true,
    is_deleted boolean DEFAULT false,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: schedule_templates_id_seq; Type: SEQUENCE; Schema: school; Owner: -
--

CREATE SEQUENCE school.schedule_templates_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: schedule_templates_id_seq; Type: SEQUENCE OWNED BY; Schema: school; Owner: -
--

ALTER SEQUENCE school.schedule_templates_id_seq OWNED BY school.schedule_templates.id;


--
-- Name: schedules; Type: TABLE; Schema: school; Owner: -
--

CREATE TABLE school.schedules (
    id integer NOT NULL,
    uuid uuid DEFAULT gen_random_uuid() NOT NULL,
    institution_id integer DEFAULT 1,
    subject_id integer,
    teacher_id integer,
    classroom_id character varying(50) DEFAULT 'AULA-101'::character varying,
    grade character varying(50) NOT NULL,
    section character varying(20) DEFAULT 'A'::character varying NOT NULL,
    day_of_week character varying(20) NOT NULL,
    start_time character varying(20) NOT NULL,
    end_time character varying(20) NOT NULL,
    semester character varying(50) DEFAULT '1er Lapso'::character varying,
    academic_year character varying(50) DEFAULT '2026-2027'::character varying,
    is_active boolean DEFAULT true,
    is_deleted boolean DEFAULT false,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: schedules_id_seq; Type: SEQUENCE; Schema: school; Owner: -
--

CREATE SEQUENCE school.schedules_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: schedules_id_seq; Type: SEQUENCE OWNED BY; Schema: school; Owner: -
--

ALTER SEQUENCE school.schedules_id_seq OWNED BY school.schedules.id;


--
-- Name: settings; Type: TABLE; Schema: school; Owner: -
--

CREATE TABLE school.settings (
    id integer NOT NULL,
    institution_id integer,
    user_id integer,
    category character varying(80) NOT NULL,
    key character varying(100) NOT NULL,
    value text,
    value_json jsonb,
    data_type character varying(20) DEFAULT 'string'::character varying NOT NULL,
    is_public boolean DEFAULT false NOT NULL,
    description text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    created_by integer,
    updated_at timestamp with time zone,
    updated_by integer,
    deleted_at timestamp with time zone,
    deleted_by integer,
    is_deleted boolean DEFAULT false NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    ip_address inet,
    user_agent text
);


--
-- Name: settings_id_seq; Type: SEQUENCE; Schema: school; Owner: -
--

CREATE SEQUENCE school.settings_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: settings_id_seq; Type: SEQUENCE OWNED BY; Schema: school; Owner: -
--

ALTER SEQUENCE school.settings_id_seq OWNED BY school.settings.id;


--
-- Name: staff; Type: TABLE; Schema: school; Owner: -
--

CREATE TABLE school.staff (
    id integer NOT NULL,
    uuid uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id integer,
    institution_id integer,
    employee_id character varying(50),
    first_name character varying(80) NOT NULL,
    last_name character varying(80) NOT NULL,
    date_of_birth date,
    gender character varying(20),
    blood_type character varying(10) DEFAULT 'unknown'::character varying,
    national_id character varying(50),
    photo_url character varying(255),
    department character varying(100),
    position_title character varying(100),
    category character varying(50) DEFAULT 'administrative'::character varying,
    phone_mobile character varying(30),
    phone_home character varying(30),
    email_personal character varying(150),
    address_line1 character varying(200),
    emergency_contact_name character varying(150),
    emergency_contact_phone character varying(30),
    status character varying(20) DEFAULT 'active'::character varying,
    is_deleted boolean DEFAULT false,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    hire_date date
);


--
-- Name: staff_id_seq; Type: SEQUENCE; Schema: school; Owner: -
--

CREATE SEQUENCE school.staff_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: staff_id_seq; Type: SEQUENCE OWNED BY; Schema: school; Owner: -
--

ALTER SEQUENCE school.staff_id_seq OWNED BY school.staff.id;


--
-- Name: states; Type: TABLE; Schema: school; Owner: -
--

CREATE TABLE school.states (
    id integer NOT NULL,
    country_id integer NOT NULL,
    code character varying(10),
    name character varying(100) NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    created_by integer,
    updated_at timestamp with time zone,
    updated_by integer,
    deleted_at timestamp with time zone,
    deleted_by integer,
    is_deleted boolean DEFAULT false NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    ip_address inet,
    user_agent text
);


--
-- Name: states_id_seq; Type: SEQUENCE; Schema: school; Owner: -
--

CREATE SEQUENCE school.states_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: states_id_seq; Type: SEQUENCE OWNED BY; Schema: school; Owner: -
--

ALTER SEQUENCE school.states_id_seq OWNED BY school.states.id;


--
-- Name: student_class_history; Type: TABLE; Schema: school; Owner: -
--

CREATE TABLE school.student_class_history (
    id integer NOT NULL,
    student_id integer NOT NULL,
    class_id integer NOT NULL,
    term_id integer,
    enrolled_at date NOT NULL,
    left_at date,
    reason character varying(200),
    is_current boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    created_by integer,
    updated_at timestamp with time zone,
    updated_by integer,
    deleted_at timestamp with time zone,
    deleted_by integer,
    is_deleted boolean DEFAULT false NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    ip_address inet,
    user_agent text
);


--
-- Name: student_class_history_id_seq; Type: SEQUENCE; Schema: school; Owner: -
--

CREATE SEQUENCE school.student_class_history_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: student_class_history_id_seq; Type: SEQUENCE OWNED BY; Schema: school; Owner: -
--

ALTER SEQUENCE school.student_class_history_id_seq OWNED BY school.student_class_history.id;


--
-- Name: student_fees; Type: TABLE; Schema: school; Owner: -
--

CREATE TABLE school.student_fees (
    id integer NOT NULL,
    uuid uuid DEFAULT gen_random_uuid() NOT NULL,
    student_id integer NOT NULL,
    fee_type_id integer NOT NULL,
    academic_year_id integer NOT NULL,
    term_id integer,
    amount numeric(12,2) NOT NULL,
    currency character(3) DEFAULT 'USD'::bpchar NOT NULL,
    due_date date NOT NULL,
    paid_amount numeric(12,2) DEFAULT 0 NOT NULL,
    paid_at timestamp with time zone,
    payment_method character varying(50),
    transaction_id character varying(100),
    receipt_url text,
    is_paid boolean DEFAULT false NOT NULL,
    discount_amount numeric(12,2) DEFAULT 0,
    discount_reason character varying(200),
    notes text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    created_by integer,
    updated_at timestamp with time zone,
    updated_by integer,
    deleted_at timestamp with time zone,
    deleted_by integer,
    is_deleted boolean DEFAULT false NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    ip_address inet,
    user_agent text
);


--
-- Name: student_fees_id_seq; Type: SEQUENCE; Schema: school; Owner: -
--

CREATE SEQUENCE school.student_fees_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: student_fees_id_seq; Type: SEQUENCE OWNED BY; Schema: school; Owner: -
--

ALTER SEQUENCE school.student_fees_id_seq OWNED BY school.student_fees.id;


--
-- Name: student_parents; Type: TABLE; Schema: school; Owner: -
--

CREATE TABLE school.student_parents (
    id integer NOT NULL,
    student_id integer NOT NULL,
    parent_id integer NOT NULL,
    relationship character varying(50) NOT NULL,
    is_primary boolean DEFAULT false NOT NULL,
    is_emergency boolean DEFAULT false NOT NULL,
    can_pickup boolean DEFAULT true NOT NULL,
    has_custody boolean DEFAULT true NOT NULL,
    notes text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    created_by integer,
    updated_at timestamp with time zone,
    updated_by integer,
    deleted_at timestamp with time zone,
    deleted_by integer,
    is_deleted boolean DEFAULT false NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    ip_address inet,
    user_agent text
);


--
-- Name: student_parents_id_seq; Type: SEQUENCE; Schema: school; Owner: -
--

CREATE SEQUENCE school.student_parents_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: student_parents_id_seq; Type: SEQUENCE OWNED BY; Schema: school; Owner: -
--

ALTER SEQUENCE school.student_parents_id_seq OWNED BY school.student_parents.id;


--
-- Name: students; Type: TABLE; Schema: school; Owner: -
--

CREATE TABLE school.students (
    id integer NOT NULL,
    uuid uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id integer,
    institution_id integer NOT NULL,
    student_id character varying(50),
    first_name character varying(80) NOT NULL,
    middle_name character varying(80),
    last_name character varying(80) NOT NULL,
    date_of_birth date,
    gender school.gender_type,
    blood_type school.blood_type DEFAULT 'unknown'::school.blood_type,
    nationality character varying(80),
    national_id character varying(50),
    photo_url text,
    email_personal character varying(150),
    phone_mobile character varying(30),
    address_line1 character varying(200),
    address_line2 character varying(200),
    city_id integer,
    state_id integer,
    country_id integer,
    postal_code character varying(20),
    admission_date date,
    graduation_date date,
    expected_graduation date,
    current_class_id integer,
    current_grade_id integer,
    medical_conditions text,
    allergies text,
    medications text,
    special_needs text,
    disability_info text,
    doctor_name character varying(150),
    doctor_phone character varying(30),
    insurance_provider character varying(100),
    insurance_policy_no character varying(80),
    emergency_contact_name character varying(150),
    emergency_contact_phone character varying(30),
    emergency_contact_rel character varying(50),
    religion character varying(80),
    ethnicity character varying(80),
    first_language character varying(80),
    transport_route character varying(50),
    scholarship boolean DEFAULT false NOT NULL,
    scholarship_details text,
    notes text,
    status school.user_status DEFAULT 'active'::school.user_status NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    created_by integer,
    updated_at timestamp with time zone,
    updated_by integer,
    deleted_at timestamp with time zone,
    deleted_by integer,
    is_deleted boolean DEFAULT false NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    ip_address inet,
    user_agent text,
    photo_history jsonb DEFAULT '[]'::jsonb,
    socioeconomic_data jsonb DEFAULT '{}'::jsonb,
    authorized_pickup jsonb DEFAULT '{}'::jsonb,
    medical_data jsonb DEFAULT '{}'::jsonb
);


--
-- Name: students_id_seq; Type: SEQUENCE; Schema: school; Owner: -
--

CREATE SEQUENCE school.students_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: students_id_seq; Type: SEQUENCE OWNED BY; Schema: school; Owner: -
--

ALTER SEQUENCE school.students_id_seq OWNED BY school.students.id;


--
-- Name: subject_categories; Type: TABLE; Schema: school; Owner: -
--

CREATE TABLE school.subject_categories (
    id integer NOT NULL,
    name character varying(100) NOT NULL,
    description text,
    color_hex character(7),
    icon character varying(50),
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    created_by integer,
    updated_at timestamp with time zone,
    updated_by integer,
    deleted_at timestamp with time zone,
    deleted_by integer,
    is_deleted boolean DEFAULT false NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    ip_address inet,
    user_agent text
);


--
-- Name: subject_categories_id_seq; Type: SEQUENCE; Schema: school; Owner: -
--

CREATE SEQUENCE school.subject_categories_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: subject_categories_id_seq; Type: SEQUENCE OWNED BY; Schema: school; Owner: -
--

ALTER SEQUENCE school.subject_categories_id_seq OWNED BY school.subject_categories.id;


--
-- Name: subjects; Type: TABLE; Schema: school; Owner: -
--

CREATE TABLE school.subjects (
    id integer NOT NULL,
    uuid uuid DEFAULT gen_random_uuid() NOT NULL,
    institution_id integer NOT NULL,
    category_id integer,
    code character varying(20) NOT NULL,
    name character varying(150) NOT NULL,
    short_name character varying(50),
    description text,
    color_hex character(7),
    icon_url text,
    credits numeric(4,1),
    hours_per_week numeric(4,1),
    is_elective boolean DEFAULT false NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    syllabus_url text,
    prerequisites jsonb DEFAULT '[]'::jsonb,
    grade_level character varying(50),
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    created_by integer,
    updated_at timestamp with time zone,
    updated_by integer,
    deleted_at timestamp with time zone,
    deleted_by integer,
    is_deleted boolean DEFAULT false NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    ip_address inet,
    user_agent text
);


--
-- Name: subjects_id_seq; Type: SEQUENCE; Schema: school; Owner: -
--

CREATE SEQUENCE school.subjects_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: subjects_id_seq; Type: SEQUENCE OWNED BY; Schema: school; Owner: -
--

ALTER SEQUENCE school.subjects_id_seq OWNED BY school.subjects.id;


--
-- Name: supply_items; Type: TABLE; Schema: school; Owner: -
--

CREATE TABLE school.supply_items (
    id integer NOT NULL,
    uuid uuid DEFAULT gen_random_uuid() NOT NULL,
    list_id integer NOT NULL,
    category character varying(120),
    item_name character varying(255) NOT NULL,
    specification text,
    quantity character varying(50) DEFAULT '1'::character varying,
    unit character varying(50),
    is_mandatory boolean DEFAULT true NOT NULL,
    order_index integer DEFAULT 0,
    is_deleted boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: supply_items_id_seq; Type: SEQUENCE; Schema: school; Owner: -
--

CREATE SEQUENCE school.supply_items_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: supply_items_id_seq; Type: SEQUENCE OWNED BY; Schema: school; Owner: -
--

ALTER SEQUENCE school.supply_items_id_seq OWNED BY school.supply_items.id;


--
-- Name: supply_lists; Type: TABLE; Schema: school; Owner: -
--

CREATE TABLE school.supply_lists (
    id integer NOT NULL,
    uuid uuid DEFAULT gen_random_uuid() NOT NULL,
    institution_id integer,
    academic_year_id integer,
    academic_year_name character varying(50),
    grade_level character varying(100),
    grade_name character varying(150),
    education_level character varying(100),
    title character varying(255) NOT NULL,
    general_notes text,
    delivery_instructions text,
    is_published boolean DEFAULT true NOT NULL,
    allow_suggestions boolean DEFAULT true NOT NULL,
    created_by integer,
    updated_by integer,
    is_deleted boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: supply_lists_id_seq; Type: SEQUENCE; Schema: school; Owner: -
--

CREATE SEQUENCE school.supply_lists_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: supply_lists_id_seq; Type: SEQUENCE OWNED BY; Schema: school; Owner: -
--

ALTER SEQUENCE school.supply_lists_id_seq OWNED BY school.supply_lists.id;


--
-- Name: supply_suggestions; Type: TABLE; Schema: school; Owner: -
--

CREATE TABLE school.supply_suggestions (
    id integer NOT NULL,
    uuid uuid DEFAULT gen_random_uuid() NOT NULL,
    list_id integer NOT NULL,
    user_id integer,
    user_name character varying(255) NOT NULL,
    user_email character varying(255),
    user_role character varying(50) DEFAULT 'parent'::character varying NOT NULL,
    suggested_item_name character varying(255),
    suggested_category character varying(100),
    suggestion_text text NOT NULL,
    status character varying(50) DEFAULT 'pending'::character varying NOT NULL,
    admin_notes text,
    is_deleted boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: supply_suggestions_id_seq; Type: SEQUENCE; Schema: school; Owner: -
--

CREATE SEQUENCE school.supply_suggestions_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: supply_suggestions_id_seq; Type: SEQUENCE OWNED BY; Schema: school; Owner: -
--

ALTER SEQUENCE school.supply_suggestions_id_seq OWNED BY school.supply_suggestions.id;


--
-- Name: system_feedback; Type: TABLE; Schema: school; Owner: -
--

CREATE TABLE school.system_feedback (
    id integer NOT NULL,
    uuid uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id integer,
    user_name character varying(255) NOT NULL,
    user_email character varying(255),
    user_role character varying(50) DEFAULT 'parent'::character varying NOT NULL,
    rating integer NOT NULL,
    sentiment character varying(50),
    module_tag character varying(100) DEFAULT 'general'::character varying NOT NULL,
    comment text,
    is_deleted boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: system_feedback_id_seq; Type: SEQUENCE; Schema: school; Owner: -
--

CREATE SEQUENCE school.system_feedback_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: system_feedback_id_seq; Type: SEQUENCE OWNED BY; Schema: school; Owner: -
--

ALTER SEQUENCE school.system_feedback_id_seq OWNED BY school.system_feedback.id;


--
-- Name: teacher_qualifications; Type: TABLE; Schema: school; Owner: -
--

CREATE TABLE school.teacher_qualifications (
    id integer NOT NULL,
    teacher_id integer NOT NULL,
    degree character varying(100) NOT NULL,
    field_of_study character varying(150),
    institution character varying(200),
    country_id integer,
    start_year smallint,
    end_year smallint,
    is_verified boolean DEFAULT false NOT NULL,
    document_url text,
    notes text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    created_by integer,
    updated_at timestamp with time zone,
    updated_by integer,
    deleted_at timestamp with time zone,
    deleted_by integer,
    is_deleted boolean DEFAULT false NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    ip_address inet,
    user_agent text
);


--
-- Name: teacher_qualifications_id_seq; Type: SEQUENCE; Schema: school; Owner: -
--

CREATE SEQUENCE school.teacher_qualifications_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: teacher_qualifications_id_seq; Type: SEQUENCE OWNED BY; Schema: school; Owner: -
--

ALTER SEQUENCE school.teacher_qualifications_id_seq OWNED BY school.teacher_qualifications.id;


--
-- Name: teachers; Type: TABLE; Schema: school; Owner: -
--

CREATE TABLE school.teachers (
    id integer NOT NULL,
    uuid uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id integer NOT NULL,
    institution_id integer NOT NULL,
    employee_id character varying(50),
    first_name character varying(80) NOT NULL,
    middle_name character varying(80),
    last_name character varying(80) NOT NULL,
    date_of_birth date,
    gender school.gender_type,
    blood_type school.blood_type DEFAULT 'unknown'::school.blood_type,
    nationality character varying(80),
    national_id character varying(50),
    passport_number character varying(50),
    marital_status school.marital_status,
    photo_url text,
    bio text,
    email_personal character varying(150),
    phone_mobile character varying(30),
    phone_home character varying(30),
    phone_work character varying(30),
    address_line1 character varying(200),
    address_line2 character varying(200),
    city_id integer,
    state_id integer,
    country_id integer,
    postal_code character varying(20),
    hire_date date,
    termination_date date,
    contract_type character varying(50),
    salary numeric(12,2),
    salary_currency character(3) DEFAULT 'USD'::bpchar,
    department character varying(100),
    position_title character varying(100),
    office_location character varying(100),
    highest_education character varying(100),
    specialization character varying(200),
    years_experience smallint,
    certifications jsonb DEFAULT '[]'::jsonb,
    languages jsonb DEFAULT '[]'::jsonb,
    linkedin_url text,
    emergency_contact_name character varying(150),
    emergency_contact_phone character varying(30),
    emergency_contact_rel character varying(50),
    notes text,
    status school.user_status DEFAULT 'active'::school.user_status NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    created_by integer,
    updated_at timestamp with time zone,
    updated_by integer,
    deleted_at timestamp with time zone,
    deleted_by integer,
    is_deleted boolean DEFAULT false NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    ip_address inet,
    user_agent text
);


--
-- Name: teachers_id_seq; Type: SEQUENCE; Schema: school; Owner: -
--

CREATE SEQUENCE school.teachers_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: teachers_id_seq; Type: SEQUENCE OWNED BY; Schema: school; Owner: -
--

ALTER SEQUENCE school.teachers_id_seq OWNED BY school.teachers.id;


--
-- Name: term_report_cards; Type: TABLE; Schema: school; Owner: -
--

CREATE TABLE school.term_report_cards (
    id integer NOT NULL,
    uuid uuid DEFAULT gen_random_uuid() NOT NULL,
    student_id integer NOT NULL,
    class_id integer NOT NULL,
    term_id integer NOT NULL,
    total_marks_obtained numeric(8,2),
    total_marks_possible numeric(8,2),
    overall_percentage numeric(5,2),
    overall_grade character(2),
    gpa numeric(4,2),
    rank_in_class smallint,
    total_students smallint,
    attendance_pct numeric(5,2),
    teacher_comment text,
    principal_comment text,
    parent_viewed_at timestamp with time zone,
    is_published boolean DEFAULT false NOT NULL,
    published_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    created_by integer,
    updated_at timestamp with time zone,
    updated_by integer,
    deleted_at timestamp with time zone,
    deleted_by integer,
    is_deleted boolean DEFAULT false NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    ip_address inet,
    user_agent text
);


--
-- Name: term_report_cards_id_seq; Type: SEQUENCE; Schema: school; Owner: -
--

CREATE SEQUENCE school.term_report_cards_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: term_report_cards_id_seq; Type: SEQUENCE OWNED BY; Schema: school; Owner: -
--

ALTER SEQUENCE school.term_report_cards_id_seq OWNED BY school.term_report_cards.id;


--
-- Name: terms; Type: TABLE; Schema: school; Owner: -
--

CREATE TABLE school.terms (
    id integer NOT NULL,
    academic_year_id integer NOT NULL,
    name character varying(50) NOT NULL,
    term_type school.term_type DEFAULT 'semester'::school.term_type NOT NULL,
    start_date date NOT NULL,
    end_date date NOT NULL,
    order_num smallint DEFAULT 1 NOT NULL,
    is_current boolean DEFAULT false NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    created_by integer,
    updated_at timestamp with time zone,
    updated_by integer,
    deleted_at timestamp with time zone,
    deleted_by integer,
    is_deleted boolean DEFAULT false NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    ip_address inet,
    user_agent text,
    CONSTRAINT chk_term_dates CHECK ((end_date > start_date))
);


--
-- Name: terms_id_seq; Type: SEQUENCE; Schema: school; Owner: -
--

CREATE SEQUENCE school.terms_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: terms_id_seq; Type: SEQUENCE OWNED BY; Schema: school; Owner: -
--

ALTER SEQUENCE school.terms_id_seq OWNED BY school.terms.id;


--
-- Name: timetable_slots; Type: TABLE; Schema: school; Owner: -
--

CREATE TABLE school.timetable_slots (
    id integer NOT NULL,
    institution_id integer NOT NULL,
    class_subject_id integer NOT NULL,
    room_id integer,
    day_of_week school.day_of_week NOT NULL,
    start_time time without time zone NOT NULL,
    end_time time without time zone NOT NULL,
    effective_from date,
    effective_to date,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    created_by integer,
    updated_at timestamp with time zone,
    updated_by integer,
    deleted_at timestamp with time zone,
    deleted_by integer,
    is_deleted boolean DEFAULT false NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    ip_address inet,
    user_agent text
);


--
-- Name: timetable_slots_id_seq; Type: SEQUENCE; Schema: school; Owner: -
--

CREATE SEQUENCE school.timetable_slots_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: timetable_slots_id_seq; Type: SEQUENCE OWNED BY; Schema: school; Owner: -
--

ALTER SEQUENCE school.timetable_slots_id_seq OWNED BY school.timetable_slots.id;


--
-- Name: user_sessions; Type: TABLE; Schema: school; Owner: -
--

CREATE TABLE school.user_sessions (
    id bigint NOT NULL,
    user_id integer NOT NULL,
    token text NOT NULL,
    ip_address inet,
    user_agent text,
    device_type character varying(50),
    os character varying(50),
    browser character varying(50),
    started_at timestamp with time zone DEFAULT now() NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    ended_at timestamp with time zone,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    created_by integer,
    updated_at timestamp with time zone,
    updated_by integer,
    deleted_at timestamp with time zone,
    deleted_by integer,
    is_deleted boolean DEFAULT false NOT NULL,
    version integer DEFAULT 1 NOT NULL
);


--
-- Name: user_sessions_id_seq; Type: SEQUENCE; Schema: school; Owner: -
--

CREATE SEQUENCE school.user_sessions_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: user_sessions_id_seq; Type: SEQUENCE OWNED BY; Schema: school; Owner: -
--

ALTER SEQUENCE school.user_sessions_id_seq OWNED BY school.user_sessions.id;


--
-- Name: users; Type: TABLE; Schema: school; Owner: -
--

CREATE TABLE school.users (
    id integer NOT NULL,
    uuid uuid DEFAULT gen_random_uuid() NOT NULL,
    institution_id integer NOT NULL,
    username character varying(80) NOT NULL,
    email character varying(150) NOT NULL,
    email_verified_at timestamp with time zone,
    phone character varying(30),
    phone_verified_at timestamp with time zone,
    password_hash text NOT NULL,
    password_changed_at timestamp with time zone,
    role school.user_role DEFAULT 'student'::school.user_role NOT NULL,
    status school.user_status DEFAULT 'active'::school.user_status NOT NULL,
    avatar_url text,
    locale character varying(10) DEFAULT 'en_US'::character varying,
    timezone character varying(60) DEFAULT 'UTC'::character varying,
    last_login_at timestamp with time zone,
    last_login_ip inet,
    login_attempts smallint DEFAULT 0 NOT NULL,
    locked_until timestamp with time zone,
    two_factor_enabled boolean DEFAULT false NOT NULL,
    two_factor_secret text,
    remember_token text,
    reset_token text,
    reset_token_exp timestamp with time zone,
    preferences jsonb DEFAULT '{}'::jsonb,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    created_by integer,
    updated_at timestamp with time zone,
    updated_by integer,
    deleted_at timestamp with time zone,
    deleted_by integer,
    is_deleted boolean DEFAULT false NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    ip_address inet,
    user_agent text,
    two_factor_backup_codes text,
    two_factor_temp_secret text
);


--
-- Name: users_id_seq; Type: SEQUENCE; Schema: school; Owner: -
--

CREATE SEQUENCE school.users_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: users_id_seq; Type: SEQUENCE OWNED BY; Schema: school; Owner: -
--

ALTER SEQUENCE school.users_id_seq OWNED BY school.users.id;


--
-- Name: v_attendance_overview; Type: VIEW; Schema: school; Owner: -
--

CREATE VIEW school.v_attendance_overview AS
 SELECT s.id AS student_id,
    (((s.first_name)::text || ' '::text) || (s.last_name)::text) AS full_name,
    c.name AS class_name,
    t.name AS term,
    ats.total_days,
    ats.days_present,
    ats.days_absent,
    ats.days_late,
    ats.attendance_pct
   FROM (((school.attendance_summary ats
     JOIN school.students s ON ((s.id = ats.student_id)))
     JOIN school.classes c ON ((c.id = ats.class_id)))
     JOIN school.terms t ON ((t.id = ats.term_id)))
  WHERE (ats.is_deleted = false);


--
-- Name: v_exam_rankings; Type: VIEW; Schema: school; Owner: -
--

CREATE VIEW school.v_exam_rankings AS
 SELECT er.exam_id,
    e.title AS exam_title,
    (((s.first_name)::text || ' '::text) || (s.last_name)::text) AS student_name,
    er.marks_obtained,
    er.total_marks,
    er.percentage,
    er.grade_letter,
    rank() OVER (PARTITION BY er.exam_id ORDER BY er.marks_obtained DESC) AS rank
   FROM ((school.exam_results er
     JOIN school.exams e ON ((e.id = er.exam_id)))
     JOIN school.students s ON ((s.id = er.student_id)))
  WHERE ((er.is_deleted = false) AND (er.is_absent = false));


--
-- Name: v_students_current; Type: VIEW; Schema: school; Owner: -
--

CREATE VIEW school.v_students_current AS
 SELECT s.id,
    s.student_id,
    (((s.first_name)::text || ' '::text) || (s.last_name)::text) AS full_name,
    s.date_of_birth,
    s.gender,
    s.status,
    c.name AS class_name,
    g.name AS grade_name,
    ay.name AS academic_year
   FROM (((school.students s
     LEFT JOIN school.classes c ON ((c.id = s.current_class_id)))
     LEFT JOIN school.grades g ON ((g.id = s.current_grade_id)))
     LEFT JOIN school.academic_years ay ON ((ay.id = c.academic_year_id)))
  WHERE (s.is_deleted = false);


--
-- Name: academic_plannings id; Type: DEFAULT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.academic_plannings ALTER COLUMN id SET DEFAULT nextval('school.academic_plannings_id_seq'::regclass);


--
-- Name: academic_years id; Type: DEFAULT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.academic_years ALTER COLUMN id SET DEFAULT nextval('school.academic_years_id_seq'::regclass);


--
-- Name: announcement_reads id; Type: DEFAULT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.announcement_reads ALTER COLUMN id SET DEFAULT nextval('school.announcement_reads_id_seq'::regclass);


--
-- Name: announcement_targets id; Type: DEFAULT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.announcement_targets ALTER COLUMN id SET DEFAULT nextval('school.announcement_targets_id_seq'::regclass);


--
-- Name: announcements id; Type: DEFAULT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.announcements ALTER COLUMN id SET DEFAULT nextval('school.announcements_id_seq'::regclass);


--
-- Name: assignment_submissions id; Type: DEFAULT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.assignment_submissions ALTER COLUMN id SET DEFAULT nextval('school.assignment_submissions_id_seq'::regclass);


--
-- Name: assignments id; Type: DEFAULT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.assignments ALTER COLUMN id SET DEFAULT nextval('school.assignments_id_seq'::regclass);


--
-- Name: attendance id; Type: DEFAULT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.attendance ALTER COLUMN id SET DEFAULT nextval('school.attendance_id_seq'::regclass);


--
-- Name: attendance_summary id; Type: DEFAULT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.attendance_summary ALTER COLUMN id SET DEFAULT nextval('school.attendance_summary_id_seq'::regclass);


--
-- Name: audit_logs id; Type: DEFAULT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.audit_logs ALTER COLUMN id SET DEFAULT nextval('school.audit_logs_id_seq'::regclass);


--
-- Name: certificates id; Type: DEFAULT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.certificates ALTER COLUMN id SET DEFAULT nextval('school.certificates_id_seq'::regclass);


--
-- Name: cities id; Type: DEFAULT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.cities ALTER COLUMN id SET DEFAULT nextval('school.cities_id_seq'::regclass);


--
-- Name: class_subjects id; Type: DEFAULT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.class_subjects ALTER COLUMN id SET DEFAULT nextval('school.class_subjects_id_seq'::regclass);


--
-- Name: classes id; Type: DEFAULT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.classes ALTER COLUMN id SET DEFAULT nextval('school.classes_id_seq'::regclass);


--
-- Name: conversation_participants id; Type: DEFAULT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.conversation_participants ALTER COLUMN id SET DEFAULT nextval('school.conversation_participants_id_seq'::regclass);


--
-- Name: conversations id; Type: DEFAULT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.conversations ALTER COLUMN id SET DEFAULT nextval('school.conversations_id_seq'::regclass);


--
-- Name: countries id; Type: DEFAULT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.countries ALTER COLUMN id SET DEFAULT nextval('school.countries_id_seq'::regclass);


--
-- Name: disciplinary_incidents id; Type: DEFAULT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.disciplinary_incidents ALTER COLUMN id SET DEFAULT nextval('school.disciplinary_incidents_id_seq'::regclass);


--
-- Name: event_attendees id; Type: DEFAULT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.event_attendees ALTER COLUMN id SET DEFAULT nextval('school.event_attendees_id_seq'::regclass);


--
-- Name: event_targets id; Type: DEFAULT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.event_targets ALTER COLUMN id SET DEFAULT nextval('school.event_targets_id_seq'::regclass);


--
-- Name: events id; Type: DEFAULT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.events ALTER COLUMN id SET DEFAULT nextval('school.events_id_seq'::regclass);


--
-- Name: exam_questions id; Type: DEFAULT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.exam_questions ALTER COLUMN id SET DEFAULT nextval('school.exam_questions_id_seq'::regclass);


--
-- Name: exam_results id; Type: DEFAULT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.exam_results ALTER COLUMN id SET DEFAULT nextval('school.exam_results_id_seq'::regclass);


--
-- Name: exams id; Type: DEFAULT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.exams ALTER COLUMN id SET DEFAULT nextval('school.exams_id_seq'::regclass);


--
-- Name: exchange_rates id; Type: DEFAULT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.exchange_rates ALTER COLUMN id SET DEFAULT nextval('school.exchange_rates_id_seq'::regclass);


--
-- Name: fee_types id; Type: DEFAULT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.fee_types ALTER COLUMN id SET DEFAULT nextval('school.fee_types_id_seq'::regclass);


--
-- Name: grade_scales id; Type: DEFAULT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.grade_scales ALTER COLUMN id SET DEFAULT nextval('school.grade_scales_id_seq'::regclass);


--
-- Name: grades id; Type: DEFAULT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.grades ALTER COLUMN id SET DEFAULT nextval('school.grades_id_seq'::regclass);


--
-- Name: id_cards id; Type: DEFAULT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.id_cards ALTER COLUMN id SET DEFAULT nextval('school.id_cards_id_seq'::regclass);


--
-- Name: institutions id; Type: DEFAULT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.institutions ALTER COLUMN id SET DEFAULT nextval('school.institutions_id_seq'::regclass);


--
-- Name: lesson_plans id; Type: DEFAULT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.lesson_plans ALTER COLUMN id SET DEFAULT nextval('school.lesson_plans_id_seq'::regclass);


--
-- Name: lessons id; Type: DEFAULT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.lessons ALTER COLUMN id SET DEFAULT nextval('school.lessons_id_seq'::regclass);


--
-- Name: message_receipts id; Type: DEFAULT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.message_receipts ALTER COLUMN id SET DEFAULT nextval('school.message_receipts_id_seq'::regclass);


--
-- Name: messages id; Type: DEFAULT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.messages ALTER COLUMN id SET DEFAULT nextval('school.messages_id_seq'::regclass);


--
-- Name: notifications id; Type: DEFAULT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.notifications ALTER COLUMN id SET DEFAULT nextval('school.notifications_id_seq'::regclass);


--
-- Name: parents id; Type: DEFAULT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.parents ALTER COLUMN id SET DEFAULT nextval('school.parents_id_seq'::regclass);


--
-- Name: report_card_subjects id; Type: DEFAULT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.report_card_subjects ALTER COLUMN id SET DEFAULT nextval('school.report_card_subjects_id_seq'::regclass);


--
-- Name: report_cards id; Type: DEFAULT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.report_cards ALTER COLUMN id SET DEFAULT nextval('school.report_cards_id_seq'::regclass);


--
-- Name: rooms id; Type: DEFAULT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.rooms ALTER COLUMN id SET DEFAULT nextval('school.rooms_id_seq'::regclass);


--
-- Name: schedule_templates id; Type: DEFAULT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.schedule_templates ALTER COLUMN id SET DEFAULT nextval('school.schedule_templates_id_seq'::regclass);


--
-- Name: schedules id; Type: DEFAULT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.schedules ALTER COLUMN id SET DEFAULT nextval('school.schedules_id_seq'::regclass);


--
-- Name: settings id; Type: DEFAULT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.settings ALTER COLUMN id SET DEFAULT nextval('school.settings_id_seq'::regclass);


--
-- Name: staff id; Type: DEFAULT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.staff ALTER COLUMN id SET DEFAULT nextval('school.staff_id_seq'::regclass);


--
-- Name: states id; Type: DEFAULT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.states ALTER COLUMN id SET DEFAULT nextval('school.states_id_seq'::regclass);


--
-- Name: student_class_history id; Type: DEFAULT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.student_class_history ALTER COLUMN id SET DEFAULT nextval('school.student_class_history_id_seq'::regclass);


--
-- Name: student_fees id; Type: DEFAULT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.student_fees ALTER COLUMN id SET DEFAULT nextval('school.student_fees_id_seq'::regclass);


--
-- Name: student_parents id; Type: DEFAULT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.student_parents ALTER COLUMN id SET DEFAULT nextval('school.student_parents_id_seq'::regclass);


--
-- Name: students id; Type: DEFAULT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.students ALTER COLUMN id SET DEFAULT nextval('school.students_id_seq'::regclass);


--
-- Name: subject_categories id; Type: DEFAULT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.subject_categories ALTER COLUMN id SET DEFAULT nextval('school.subject_categories_id_seq'::regclass);


--
-- Name: subjects id; Type: DEFAULT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.subjects ALTER COLUMN id SET DEFAULT nextval('school.subjects_id_seq'::regclass);


--
-- Name: supply_items id; Type: DEFAULT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.supply_items ALTER COLUMN id SET DEFAULT nextval('school.supply_items_id_seq'::regclass);


--
-- Name: supply_lists id; Type: DEFAULT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.supply_lists ALTER COLUMN id SET DEFAULT nextval('school.supply_lists_id_seq'::regclass);


--
-- Name: supply_suggestions id; Type: DEFAULT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.supply_suggestions ALTER COLUMN id SET DEFAULT nextval('school.supply_suggestions_id_seq'::regclass);


--
-- Name: system_feedback id; Type: DEFAULT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.system_feedback ALTER COLUMN id SET DEFAULT nextval('school.system_feedback_id_seq'::regclass);


--
-- Name: teacher_qualifications id; Type: DEFAULT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.teacher_qualifications ALTER COLUMN id SET DEFAULT nextval('school.teacher_qualifications_id_seq'::regclass);


--
-- Name: teachers id; Type: DEFAULT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.teachers ALTER COLUMN id SET DEFAULT nextval('school.teachers_id_seq'::regclass);


--
-- Name: term_report_cards id; Type: DEFAULT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.term_report_cards ALTER COLUMN id SET DEFAULT nextval('school.term_report_cards_id_seq'::regclass);


--
-- Name: terms id; Type: DEFAULT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.terms ALTER COLUMN id SET DEFAULT nextval('school.terms_id_seq'::regclass);


--
-- Name: timetable_slots id; Type: DEFAULT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.timetable_slots ALTER COLUMN id SET DEFAULT nextval('school.timetable_slots_id_seq'::regclass);


--
-- Name: user_sessions id; Type: DEFAULT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.user_sessions ALTER COLUMN id SET DEFAULT nextval('school.user_sessions_id_seq'::regclass);


--
-- Name: users id; Type: DEFAULT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.users ALTER COLUMN id SET DEFAULT nextval('school.users_id_seq'::regclass);


--
-- Name: academic_plannings academic_plannings_pkey; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.academic_plannings
    ADD CONSTRAINT academic_plannings_pkey PRIMARY KEY (id);


--
-- Name: academic_plannings academic_plannings_uuid_unique; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.academic_plannings
    ADD CONSTRAINT academic_plannings_uuid_unique UNIQUE (uuid);


--
-- Name: academic_years academic_years_pkey; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.academic_years
    ADD CONSTRAINT academic_years_pkey PRIMARY KEY (id);


--
-- Name: announcement_reads announcement_reads_announcement_id_user_id_key; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.announcement_reads
    ADD CONSTRAINT announcement_reads_announcement_id_user_id_key UNIQUE (announcement_id, user_id);


--
-- Name: announcement_reads announcement_reads_pkey; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.announcement_reads
    ADD CONSTRAINT announcement_reads_pkey PRIMARY KEY (id);


--
-- Name: announcement_targets announcement_targets_pkey; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.announcement_targets
    ADD CONSTRAINT announcement_targets_pkey PRIMARY KEY (id);


--
-- Name: announcements announcements_pkey; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.announcements
    ADD CONSTRAINT announcements_pkey PRIMARY KEY (id);


--
-- Name: announcements announcements_uuid_key; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.announcements
    ADD CONSTRAINT announcements_uuid_key UNIQUE (uuid);


--
-- Name: assignment_submissions assignment_submissions_assignment_id_student_id_attempt_num_key; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.assignment_submissions
    ADD CONSTRAINT assignment_submissions_assignment_id_student_id_attempt_num_key UNIQUE (assignment_id, student_id, attempt_number);


--
-- Name: assignment_submissions assignment_submissions_pkey; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.assignment_submissions
    ADD CONSTRAINT assignment_submissions_pkey PRIMARY KEY (id);


--
-- Name: assignment_submissions assignment_submissions_uuid_key; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.assignment_submissions
    ADD CONSTRAINT assignment_submissions_uuid_key UNIQUE (uuid);


--
-- Name: assignments assignments_pkey; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.assignments
    ADD CONSTRAINT assignments_pkey PRIMARY KEY (id);


--
-- Name: assignments assignments_uuid_key; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.assignments
    ADD CONSTRAINT assignments_uuid_key UNIQUE (uuid);


--
-- Name: attendance attendance_pkey; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.attendance
    ADD CONSTRAINT attendance_pkey PRIMARY KEY (id);


--
-- Name: attendance attendance_student_id_class_id_attendance_date_key; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.attendance
    ADD CONSTRAINT attendance_student_id_class_id_attendance_date_key UNIQUE (student_id, class_id, attendance_date);


--
-- Name: attendance_summary attendance_summary_pkey; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.attendance_summary
    ADD CONSTRAINT attendance_summary_pkey PRIMARY KEY (id);


--
-- Name: attendance_summary attendance_summary_student_id_class_id_term_id_key; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.attendance_summary
    ADD CONSTRAINT attendance_summary_student_id_class_id_term_id_key UNIQUE (student_id, class_id, term_id);


--
-- Name: attendance attendance_uuid_key; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.attendance
    ADD CONSTRAINT attendance_uuid_key UNIQUE (uuid);


--
-- Name: audit_logs audit_logs_pkey; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.audit_logs
    ADD CONSTRAINT audit_logs_pkey PRIMARY KEY (id);


--
-- Name: certificates certificates_pkey; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.certificates
    ADD CONSTRAINT certificates_pkey PRIMARY KEY (id);


--
-- Name: certificates certificates_uuid_unique; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.certificates
    ADD CONSTRAINT certificates_uuid_unique UNIQUE (uuid);


--
-- Name: certificates certificates_verification_code_unique; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.certificates
    ADD CONSTRAINT certificates_verification_code_unique UNIQUE (verification_code);


--
-- Name: cities cities_pkey; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.cities
    ADD CONSTRAINT cities_pkey PRIMARY KEY (id);


--
-- Name: class_subjects class_subjects_class_id_subject_id_teacher_id_term_id_key; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.class_subjects
    ADD CONSTRAINT class_subjects_class_id_subject_id_teacher_id_term_id_key UNIQUE (class_id, subject_id, teacher_id, term_id);


--
-- Name: class_subjects class_subjects_pkey; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.class_subjects
    ADD CONSTRAINT class_subjects_pkey PRIMARY KEY (id);


--
-- Name: classes classes_pkey; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.classes
    ADD CONSTRAINT classes_pkey PRIMARY KEY (id);


--
-- Name: classes classes_uuid_key; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.classes
    ADD CONSTRAINT classes_uuid_key UNIQUE (uuid);


--
-- Name: conversation_participants conversation_participants_conversation_id_user_id_key; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.conversation_participants
    ADD CONSTRAINT conversation_participants_conversation_id_user_id_key UNIQUE (conversation_id, user_id);


--
-- Name: conversation_participants conversation_participants_pkey; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.conversation_participants
    ADD CONSTRAINT conversation_participants_pkey PRIMARY KEY (id);


--
-- Name: conversations conversations_pkey; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.conversations
    ADD CONSTRAINT conversations_pkey PRIMARY KEY (id);


--
-- Name: conversations conversations_uuid_key; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.conversations
    ADD CONSTRAINT conversations_uuid_key UNIQUE (uuid);


--
-- Name: countries countries_code_key; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.countries
    ADD CONSTRAINT countries_code_key UNIQUE (code);


--
-- Name: countries countries_pkey; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.countries
    ADD CONSTRAINT countries_pkey PRIMARY KEY (id);


--
-- Name: disciplinary_incidents disciplinary_incidents_pkey; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.disciplinary_incidents
    ADD CONSTRAINT disciplinary_incidents_pkey PRIMARY KEY (id);


--
-- Name: disciplinary_incidents disciplinary_incidents_uuid_unique; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.disciplinary_incidents
    ADD CONSTRAINT disciplinary_incidents_uuid_unique UNIQUE (uuid);


--
-- Name: event_attendees event_attendees_event_id_user_id_key; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.event_attendees
    ADD CONSTRAINT event_attendees_event_id_user_id_key UNIQUE (event_id, user_id);


--
-- Name: event_attendees event_attendees_pkey; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.event_attendees
    ADD CONSTRAINT event_attendees_pkey PRIMARY KEY (id);


--
-- Name: event_targets event_targets_pkey; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.event_targets
    ADD CONSTRAINT event_targets_pkey PRIMARY KEY (id);


--
-- Name: events events_pkey; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.events
    ADD CONSTRAINT events_pkey PRIMARY KEY (id);


--
-- Name: events events_uuid_key; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.events
    ADD CONSTRAINT events_uuid_key UNIQUE (uuid);


--
-- Name: exam_questions exam_questions_pkey; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.exam_questions
    ADD CONSTRAINT exam_questions_pkey PRIMARY KEY (id);


--
-- Name: exam_results exam_results_exam_id_student_id_attempt_number_key; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.exam_results
    ADD CONSTRAINT exam_results_exam_id_student_id_attempt_number_key UNIQUE (exam_id, student_id, attempt_number);


--
-- Name: exam_results exam_results_pkey; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.exam_results
    ADD CONSTRAINT exam_results_pkey PRIMARY KEY (id);


--
-- Name: exam_results exam_results_uuid_key; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.exam_results
    ADD CONSTRAINT exam_results_uuid_key UNIQUE (uuid);


--
-- Name: exams exams_pkey; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.exams
    ADD CONSTRAINT exams_pkey PRIMARY KEY (id);


--
-- Name: exams exams_uuid_key; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.exams
    ADD CONSTRAINT exams_uuid_key UNIQUE (uuid);


--
-- Name: exchange_rates exchange_rates_pkey; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.exchange_rates
    ADD CONSTRAINT exchange_rates_pkey PRIMARY KEY (id);


--
-- Name: fee_types fee_types_pkey; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.fee_types
    ADD CONSTRAINT fee_types_pkey PRIMARY KEY (id);


--
-- Name: grade_scales grade_scales_pkey; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.grade_scales
    ADD CONSTRAINT grade_scales_pkey PRIMARY KEY (id);


--
-- Name: grades grades_pkey; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.grades
    ADD CONSTRAINT grades_pkey PRIMARY KEY (id);


--
-- Name: id_cards id_cards_card_code_unique; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.id_cards
    ADD CONSTRAINT id_cards_card_code_unique UNIQUE (card_code);


--
-- Name: id_cards id_cards_pkey; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.id_cards
    ADD CONSTRAINT id_cards_pkey PRIMARY KEY (id);


--
-- Name: id_cards id_cards_uuid_unique; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.id_cards
    ADD CONSTRAINT id_cards_uuid_unique UNIQUE (uuid);


--
-- Name: institutions institutions_pkey; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.institutions
    ADD CONSTRAINT institutions_pkey PRIMARY KEY (id);


--
-- Name: institutions institutions_uuid_key; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.institutions
    ADD CONSTRAINT institutions_uuid_key UNIQUE (uuid);


--
-- Name: lesson_plans lesson_plans_pkey; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.lesson_plans
    ADD CONSTRAINT lesson_plans_pkey PRIMARY KEY (id);


--
-- Name: lesson_plans lesson_plans_uuid_key; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.lesson_plans
    ADD CONSTRAINT lesson_plans_uuid_key UNIQUE (uuid);


--
-- Name: lessons lessons_pkey; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.lessons
    ADD CONSTRAINT lessons_pkey PRIMARY KEY (id);


--
-- Name: lessons lessons_uuid_key; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.lessons
    ADD CONSTRAINT lessons_uuid_key UNIQUE (uuid);


--
-- Name: message_receipts message_receipts_message_id_recipient_id_key; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.message_receipts
    ADD CONSTRAINT message_receipts_message_id_recipient_id_key UNIQUE (message_id, recipient_id);


--
-- Name: message_receipts message_receipts_pkey; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.message_receipts
    ADD CONSTRAINT message_receipts_pkey PRIMARY KEY (id);


--
-- Name: messages messages_pkey; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.messages
    ADD CONSTRAINT messages_pkey PRIMARY KEY (id);


--
-- Name: messages messages_uuid_key; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.messages
    ADD CONSTRAINT messages_uuid_key UNIQUE (uuid);


--
-- Name: notifications notifications_pkey; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.notifications
    ADD CONSTRAINT notifications_pkey PRIMARY KEY (id);


--
-- Name: parents parents_pkey; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.parents
    ADD CONSTRAINT parents_pkey PRIMARY KEY (id);


--
-- Name: parents parents_user_id_key; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.parents
    ADD CONSTRAINT parents_user_id_key UNIQUE (user_id);


--
-- Name: parents parents_uuid_key; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.parents
    ADD CONSTRAINT parents_uuid_key UNIQUE (uuid);


--
-- Name: payments payments_pkey; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.payments
    ADD CONSTRAINT payments_pkey PRIMARY KEY (id);


--
-- Name: payments payments_uuid_unique; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.payments
    ADD CONSTRAINT payments_uuid_unique UNIQUE (uuid);


--
-- Name: report_card_subjects report_card_subjects_pkey; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.report_card_subjects
    ADD CONSTRAINT report_card_subjects_pkey PRIMARY KEY (id);


--
-- Name: report_card_subjects report_card_subjects_report_card_id_subject_id_key; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.report_card_subjects
    ADD CONSTRAINT report_card_subjects_report_card_id_subject_id_key UNIQUE (report_card_id, subject_id);


--
-- Name: report_cards report_cards_pkey; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.report_cards
    ADD CONSTRAINT report_cards_pkey PRIMARY KEY (id);


--
-- Name: report_cards report_cards_uuid_unique; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.report_cards
    ADD CONSTRAINT report_cards_uuid_unique UNIQUE (uuid);


--
-- Name: report_cards report_cards_verification_code_unique; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.report_cards
    ADD CONSTRAINT report_cards_verification_code_unique UNIQUE (verification_code);


--
-- Name: rooms rooms_pkey; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.rooms
    ADD CONSTRAINT rooms_pkey PRIMARY KEY (id);


--
-- Name: schedule_templates schedule_templates_pkey; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.schedule_templates
    ADD CONSTRAINT schedule_templates_pkey PRIMARY KEY (id);


--
-- Name: schedules schedules_pkey; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.schedules
    ADD CONSTRAINT schedules_pkey PRIMARY KEY (id);


--
-- Name: schedules schedules_uuid_unique; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.schedules
    ADD CONSTRAINT schedules_uuid_unique UNIQUE (uuid);


--
-- Name: settings settings_institution_id_user_id_category_key_key; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.settings
    ADD CONSTRAINT settings_institution_id_user_id_category_key_key UNIQUE (institution_id, user_id, category, key);


--
-- Name: settings settings_pkey; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.settings
    ADD CONSTRAINT settings_pkey PRIMARY KEY (id);


--
-- Name: staff staff_pkey; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.staff
    ADD CONSTRAINT staff_pkey PRIMARY KEY (id);


--
-- Name: staff staff_uuid_unique; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.staff
    ADD CONSTRAINT staff_uuid_unique UNIQUE (uuid);


--
-- Name: states states_pkey; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.states
    ADD CONSTRAINT states_pkey PRIMARY KEY (id);


--
-- Name: student_class_history student_class_history_pkey; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.student_class_history
    ADD CONSTRAINT student_class_history_pkey PRIMARY KEY (id);


--
-- Name: student_fees student_fees_pkey; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.student_fees
    ADD CONSTRAINT student_fees_pkey PRIMARY KEY (id);


--
-- Name: student_fees student_fees_uuid_key; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.student_fees
    ADD CONSTRAINT student_fees_uuid_key UNIQUE (uuid);


--
-- Name: student_parents student_parents_pkey; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.student_parents
    ADD CONSTRAINT student_parents_pkey PRIMARY KEY (id);


--
-- Name: student_parents student_parents_student_id_parent_id_key; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.student_parents
    ADD CONSTRAINT student_parents_student_id_parent_id_key UNIQUE (student_id, parent_id);


--
-- Name: students students_pkey; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.students
    ADD CONSTRAINT students_pkey PRIMARY KEY (id);


--
-- Name: students students_student_id_key; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.students
    ADD CONSTRAINT students_student_id_key UNIQUE (student_id);


--
-- Name: students students_user_id_key; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.students
    ADD CONSTRAINT students_user_id_key UNIQUE (user_id);


--
-- Name: students students_uuid_key; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.students
    ADD CONSTRAINT students_uuid_key UNIQUE (uuid);


--
-- Name: subject_categories subject_categories_pkey; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.subject_categories
    ADD CONSTRAINT subject_categories_pkey PRIMARY KEY (id);


--
-- Name: subjects subjects_institution_id_code_key; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.subjects
    ADD CONSTRAINT subjects_institution_id_code_key UNIQUE (institution_id, code);


--
-- Name: subjects subjects_pkey; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.subjects
    ADD CONSTRAINT subjects_pkey PRIMARY KEY (id);


--
-- Name: subjects subjects_uuid_key; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.subjects
    ADD CONSTRAINT subjects_uuid_key UNIQUE (uuid);


--
-- Name: supply_items supply_items_pkey; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.supply_items
    ADD CONSTRAINT supply_items_pkey PRIMARY KEY (id);


--
-- Name: supply_items supply_items_uuid_unique; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.supply_items
    ADD CONSTRAINT supply_items_uuid_unique UNIQUE (uuid);


--
-- Name: supply_lists supply_lists_pkey; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.supply_lists
    ADD CONSTRAINT supply_lists_pkey PRIMARY KEY (id);


--
-- Name: supply_lists supply_lists_uuid_unique; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.supply_lists
    ADD CONSTRAINT supply_lists_uuid_unique UNIQUE (uuid);


--
-- Name: supply_suggestions supply_suggestions_pkey; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.supply_suggestions
    ADD CONSTRAINT supply_suggestions_pkey PRIMARY KEY (id);


--
-- Name: supply_suggestions supply_suggestions_uuid_unique; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.supply_suggestions
    ADD CONSTRAINT supply_suggestions_uuid_unique UNIQUE (uuid);


--
-- Name: system_feedback system_feedback_pkey; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.system_feedback
    ADD CONSTRAINT system_feedback_pkey PRIMARY KEY (id);


--
-- Name: system_feedback system_feedback_uuid_unique; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.system_feedback
    ADD CONSTRAINT system_feedback_uuid_unique UNIQUE (uuid);


--
-- Name: teacher_qualifications teacher_qualifications_pkey; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.teacher_qualifications
    ADD CONSTRAINT teacher_qualifications_pkey PRIMARY KEY (id);


--
-- Name: teachers teachers_employee_id_key; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.teachers
    ADD CONSTRAINT teachers_employee_id_key UNIQUE (employee_id);


--
-- Name: teachers teachers_pkey; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.teachers
    ADD CONSTRAINT teachers_pkey PRIMARY KEY (id);


--
-- Name: teachers teachers_user_id_key; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.teachers
    ADD CONSTRAINT teachers_user_id_key UNIQUE (user_id);


--
-- Name: teachers teachers_uuid_key; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.teachers
    ADD CONSTRAINT teachers_uuid_key UNIQUE (uuid);


--
-- Name: term_report_cards term_report_cards_pkey; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.term_report_cards
    ADD CONSTRAINT term_report_cards_pkey PRIMARY KEY (id);


--
-- Name: term_report_cards term_report_cards_student_id_term_id_key; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.term_report_cards
    ADD CONSTRAINT term_report_cards_student_id_term_id_key UNIQUE (student_id, term_id);


--
-- Name: term_report_cards term_report_cards_uuid_key; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.term_report_cards
    ADD CONSTRAINT term_report_cards_uuid_key UNIQUE (uuid);


--
-- Name: terms terms_pkey; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.terms
    ADD CONSTRAINT terms_pkey PRIMARY KEY (id);


--
-- Name: timetable_slots timetable_slots_pkey; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.timetable_slots
    ADD CONSTRAINT timetable_slots_pkey PRIMARY KEY (id);


--
-- Name: user_sessions user_sessions_pkey; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.user_sessions
    ADD CONSTRAINT user_sessions_pkey PRIMARY KEY (id);


--
-- Name: user_sessions user_sessions_token_key; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.user_sessions
    ADD CONSTRAINT user_sessions_token_key UNIQUE (token);


--
-- Name: users users_email_key; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.users
    ADD CONSTRAINT users_email_key UNIQUE (email);


--
-- Name: users users_pkey; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);


--
-- Name: users users_username_key; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.users
    ADD CONSTRAINT users_username_key UNIQUE (username);


--
-- Name: users users_uuid_key; Type: CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.users
    ADD CONSTRAINT users_uuid_key UNIQUE (uuid);


--
-- Name: certificates_recipient_name_certificate_type_index; Type: INDEX; Schema: school; Owner: -
--

CREATE INDEX certificates_recipient_name_certificate_type_index ON school.certificates USING btree (recipient_name, certificate_type);


--
-- Name: certificates_verification_code_index; Type: INDEX; Schema: school; Owner: -
--

CREATE INDEX certificates_verification_code_index ON school.certificates USING btree (verification_code);


--
-- Name: disciplinary_incidents_severity_status_index; Type: INDEX; Schema: school; Owner: -
--

CREATE INDEX disciplinary_incidents_severity_status_index ON school.disciplinary_incidents USING btree (severity, status);


--
-- Name: disciplinary_incidents_student_id_incident_date_index; Type: INDEX; Schema: school; Owner: -
--

CREATE INDEX disciplinary_incidents_student_id_incident_date_index ON school.disciplinary_incidents USING btree (student_id, incident_date);


--
-- Name: exchange_rates_effective_date_is_active_index; Type: INDEX; Schema: school; Owner: -
--

CREATE INDEX exchange_rates_effective_date_is_active_index ON school.exchange_rates USING btree (effective_date, is_active);


--
-- Name: id_cards_card_code_index; Type: INDEX; Schema: school; Owner: -
--

CREATE INDEX id_cards_card_code_index ON school.id_cards USING btree (card_code);


--
-- Name: id_cards_recipient_type_recipient_id_card_index; Type: INDEX; Schema: school; Owner: -
--

CREATE INDEX id_cards_recipient_type_recipient_id_card_index ON school.id_cards USING btree (recipient_type, recipient_id_card);


--
-- Name: idx_ann_institution; Type: INDEX; Schema: school; Owner: -
--

CREATE INDEX idx_ann_institution ON school.announcements USING btree (institution_id);


--
-- Name: idx_ann_published; Type: INDEX; Schema: school; Owner: -
--

CREATE INDEX idx_ann_published ON school.announcements USING btree (is_published, published_at);


--
-- Name: idx_assign_class_sub; Type: INDEX; Schema: school; Owner: -
--

CREATE INDEX idx_assign_class_sub ON school.assignments USING btree (class_subject_id);


--
-- Name: idx_assign_due; Type: INDEX; Schema: school; Owner: -
--

CREATE INDEX idx_assign_due ON school.assignments USING btree (due_date);


--
-- Name: idx_attend_class; Type: INDEX; Schema: school; Owner: -
--

CREATE INDEX idx_attend_class ON school.attendance USING btree (class_id);


--
-- Name: idx_attend_date; Type: INDEX; Schema: school; Owner: -
--

CREATE INDEX idx_attend_date ON school.attendance USING btree (attendance_date);


--
-- Name: idx_attend_student; Type: INDEX; Schema: school; Owner: -
--

CREATE INDEX idx_attend_student ON school.attendance USING btree (student_id);


--
-- Name: idx_attendance_class_date; Type: INDEX; Schema: school; Owner: -
--

CREATE INDEX idx_attendance_class_date ON school.attendance USING btree (class_id, attendance_date DESC);


--
-- Name: idx_attendance_student_date; Type: INDEX; Schema: school; Owner: -
--

CREATE INDEX idx_attendance_student_date ON school.attendance USING btree (student_id, attendance_date DESC);


--
-- Name: idx_audit_logs_occurred; Type: INDEX; Schema: school; Owner: -
--

CREATE INDEX idx_audit_logs_occurred ON school.audit_logs USING btree (occurred_at DESC);


--
-- Name: idx_audit_logs_table_record; Type: INDEX; Schema: school; Owner: -
--

CREATE INDEX idx_audit_logs_table_record ON school.audit_logs USING btree (table_name, record_id);


--
-- Name: idx_classes_grade; Type: INDEX; Schema: school; Owner: -
--

CREATE INDEX idx_classes_grade ON school.classes USING btree (grade_id);


--
-- Name: idx_classes_teacher; Type: INDEX; Schema: school; Owner: -
--

CREATE INDEX idx_classes_teacher ON school.classes USING btree (homeroom_teacher_id);


--
-- Name: idx_classes_year; Type: INDEX; Schema: school; Owner: -
--

CREATE INDEX idx_classes_year ON school.classes USING btree (academic_year_id);


--
-- Name: idx_exam_res_exam; Type: INDEX; Schema: school; Owner: -
--

CREATE INDEX idx_exam_res_exam ON school.exam_results USING btree (exam_id);


--
-- Name: idx_exam_res_student; Type: INDEX; Schema: school; Owner: -
--

CREATE INDEX idx_exam_res_student ON school.exam_results USING btree (student_id);


--
-- Name: idx_exam_results_student_exam; Type: INDEX; Schema: school; Owner: -
--

CREATE INDEX idx_exam_results_student_exam ON school.exam_results USING btree (student_id, exam_id);


--
-- Name: idx_exams_class_sub; Type: INDEX; Schema: school; Owner: -
--

CREATE INDEX idx_exams_class_sub ON school.exams USING btree (class_subject_id);


--
-- Name: idx_exams_date; Type: INDEX; Schema: school; Owner: -
--

CREATE INDEX idx_exams_date ON school.exams USING btree (exam_date);


--
-- Name: idx_lessons_class_sub; Type: INDEX; Schema: school; Owner: -
--

CREATE INDEX idx_lessons_class_sub ON school.lessons USING btree (class_subject_id);


--
-- Name: idx_lessons_date; Type: INDEX; Schema: school; Owner: -
--

CREATE INDEX idx_lessons_date ON school.lessons USING btree (lesson_date);


--
-- Name: idx_lessons_not_del; Type: INDEX; Schema: school; Owner: -
--

CREATE INDEX idx_lessons_not_del ON school.lessons USING btree (is_deleted) WHERE (is_deleted = false);


--
-- Name: idx_msg_conversation; Type: INDEX; Schema: school; Owner: -
--

CREATE INDEX idx_msg_conversation ON school.messages USING btree (conversation_id);


--
-- Name: idx_msg_sender; Type: INDEX; Schema: school; Owner: -
--

CREATE INDEX idx_msg_sender ON school.messages USING btree (sender_id);


--
-- Name: idx_notif_read; Type: INDEX; Schema: school; Owner: -
--

CREATE INDEX idx_notif_read ON school.notifications USING btree (is_read);


--
-- Name: idx_notif_user; Type: INDEX; Schema: school; Owner: -
--

CREATE INDEX idx_notif_user ON school.notifications USING btree (user_id);


--
-- Name: idx_parents_not_del; Type: INDEX; Schema: school; Owner: -
--

CREATE INDEX idx_parents_not_del ON school.parents USING btree (is_deleted) WHERE (is_deleted = false);


--
-- Name: idx_parents_user; Type: INDEX; Schema: school; Owner: -
--

CREATE INDEX idx_parents_user ON school.parents USING btree (user_id);


--
-- Name: idx_schedules_day_slot; Type: INDEX; Schema: school; Owner: -
--

CREATE INDEX idx_schedules_day_slot ON school.schedules USING btree (day_of_week, start_time, classroom_id) WHERE (is_deleted = false);


--
-- Name: idx_students_class; Type: INDEX; Schema: school; Owner: -
--

CREATE INDEX idx_students_class ON school.students USING btree (current_class_id);


--
-- Name: idx_students_class_status; Type: INDEX; Schema: school; Owner: -
--

CREATE INDEX idx_students_class_status ON school.students USING btree (current_class_id, status) WHERE (is_deleted = false);


--
-- Name: idx_students_inst; Type: INDEX; Schema: school; Owner: -
--

CREATE INDEX idx_students_inst ON school.students USING btree (institution_id);


--
-- Name: idx_students_not_del; Type: INDEX; Schema: school; Owner: -
--

CREATE INDEX idx_students_not_del ON school.students USING btree (is_deleted) WHERE (is_deleted = false);


--
-- Name: idx_students_status; Type: INDEX; Schema: school; Owner: -
--

CREATE INDEX idx_students_status ON school.students USING btree (status);


--
-- Name: idx_students_user; Type: INDEX; Schema: school; Owner: -
--

CREATE INDEX idx_students_user ON school.students USING btree (user_id);


--
-- Name: idx_teachers_inst; Type: INDEX; Schema: school; Owner: -
--

CREATE INDEX idx_teachers_inst ON school.teachers USING btree (institution_id);


--
-- Name: idx_teachers_not_del; Type: INDEX; Schema: school; Owner: -
--

CREATE INDEX idx_teachers_not_del ON school.teachers USING btree (is_deleted) WHERE (is_deleted = false);


--
-- Name: idx_teachers_status; Type: INDEX; Schema: school; Owner: -
--

CREATE INDEX idx_teachers_status ON school.teachers USING btree (status);


--
-- Name: idx_teachers_user; Type: INDEX; Schema: school; Owner: -
--

CREATE INDEX idx_teachers_user ON school.teachers USING btree (user_id);


--
-- Name: idx_users_email; Type: INDEX; Schema: school; Owner: -
--

CREATE INDEX idx_users_email ON school.users USING btree (email);


--
-- Name: idx_users_institution; Type: INDEX; Schema: school; Owner: -
--

CREATE INDEX idx_users_institution ON school.users USING btree (institution_id);


--
-- Name: idx_users_role; Type: INDEX; Schema: school; Owner: -
--

CREATE INDEX idx_users_role ON school.users USING btree (role);


--
-- Name: idx_users_status; Type: INDEX; Schema: school; Owner: -
--

CREATE INDEX idx_users_status ON school.users USING btree (status);


--
-- Name: payments_payer_id_card_status_index; Type: INDEX; Schema: school; Owner: -
--

CREATE INDEX payments_payer_id_card_status_index ON school.payments USING btree (payer_id_card, status);


--
-- Name: payments_reference_number_index; Type: INDEX; Schema: school; Owner: -
--

CREATE INDEX payments_reference_number_index ON school.payments USING btree (reference_number);


--
-- Name: report_cards_student_id_academic_year_period_index; Type: INDEX; Schema: school; Owner: -
--

CREATE INDEX report_cards_student_id_academic_year_period_index ON school.report_cards USING btree (student_id, academic_year, period);


--
-- Name: report_cards_verification_code_index; Type: INDEX; Schema: school; Owner: -
--

CREATE INDEX report_cards_verification_code_index ON school.report_cards USING btree (verification_code);


--
-- Name: schedules_grade_section_academic_year_index; Type: INDEX; Schema: school; Owner: -
--

CREATE INDEX schedules_grade_section_academic_year_index ON school.schedules USING btree (grade, section, academic_year);


--
-- Name: schedules_teacher_id_day_of_week_index; Type: INDEX; Schema: school; Owner: -
--

CREATE INDEX schedules_teacher_id_day_of_week_index ON school.schedules USING btree (teacher_id, day_of_week);


--
-- Name: supply_items_list_id_order_index_index; Type: INDEX; Schema: school; Owner: -
--

CREATE INDEX supply_items_list_id_order_index_index ON school.supply_items USING btree (list_id, order_index);


--
-- Name: supply_suggestions_list_id_index; Type: INDEX; Schema: school; Owner: -
--

CREATE INDEX supply_suggestions_list_id_index ON school.supply_suggestions USING btree (list_id);


--
-- Name: supply_suggestions_status_index; Type: INDEX; Schema: school; Owner: -
--

CREATE INDEX supply_suggestions_status_index ON school.supply_suggestions USING btree (status);


--
-- Name: supply_suggestions_user_id_index; Type: INDEX; Schema: school; Owner: -
--

CREATE INDEX supply_suggestions_user_id_index ON school.supply_suggestions USING btree (user_id);


--
-- Name: system_feedback_module_tag_index; Type: INDEX; Schema: school; Owner: -
--

CREATE INDEX system_feedback_module_tag_index ON school.system_feedback USING btree (module_tag);


--
-- Name: system_feedback_rating_index; Type: INDEX; Schema: school; Owner: -
--

CREATE INDEX system_feedback_rating_index ON school.system_feedback USING btree (rating);


--
-- Name: system_feedback_user_role_index; Type: INDEX; Schema: school; Owner: -
--

CREATE INDEX system_feedback_user_role_index ON school.system_feedback USING btree (user_role);


--
-- Name: academic_years trg_academic_years_audit; Type: TRIGGER; Schema: school; Owner: -
--

CREATE TRIGGER trg_academic_years_audit BEFORE UPDATE ON school.academic_years FOR EACH ROW EXECUTE FUNCTION school.fn_set_audit_updated();


--
-- Name: announcement_reads trg_announcement_reads_audit; Type: TRIGGER; Schema: school; Owner: -
--

CREATE TRIGGER trg_announcement_reads_audit BEFORE UPDATE ON school.announcement_reads FOR EACH ROW EXECUTE FUNCTION school.fn_set_audit_updated();


--
-- Name: announcement_targets trg_announcement_targets_audit; Type: TRIGGER; Schema: school; Owner: -
--

CREATE TRIGGER trg_announcement_targets_audit BEFORE UPDATE ON school.announcement_targets FOR EACH ROW EXECUTE FUNCTION school.fn_set_audit_updated();


--
-- Name: announcements trg_announcements_audit; Type: TRIGGER; Schema: school; Owner: -
--

CREATE TRIGGER trg_announcements_audit BEFORE UPDATE ON school.announcements FOR EACH ROW EXECUTE FUNCTION school.fn_set_audit_updated();


--
-- Name: assignment_submissions trg_assignment_submissions_audit; Type: TRIGGER; Schema: school; Owner: -
--

CREATE TRIGGER trg_assignment_submissions_audit BEFORE UPDATE ON school.assignment_submissions FOR EACH ROW EXECUTE FUNCTION school.fn_set_audit_updated();


--
-- Name: assignments trg_assignments_audit; Type: TRIGGER; Schema: school; Owner: -
--

CREATE TRIGGER trg_assignments_audit BEFORE UPDATE ON school.assignments FOR EACH ROW EXECUTE FUNCTION school.fn_set_audit_updated();


--
-- Name: attendance trg_attendance_audit; Type: TRIGGER; Schema: school; Owner: -
--

CREATE TRIGGER trg_attendance_audit BEFORE UPDATE ON school.attendance FOR EACH ROW EXECUTE FUNCTION school.fn_set_audit_updated();


--
-- Name: attendance_summary trg_attendance_summary_audit; Type: TRIGGER; Schema: school; Owner: -
--

CREATE TRIGGER trg_attendance_summary_audit BEFORE UPDATE ON school.attendance_summary FOR EACH ROW EXECUTE FUNCTION school.fn_set_audit_updated();


--
-- Name: cities trg_cities_audit; Type: TRIGGER; Schema: school; Owner: -
--

CREATE TRIGGER trg_cities_audit BEFORE UPDATE ON school.cities FOR EACH ROW EXECUTE FUNCTION school.fn_set_audit_updated();


--
-- Name: class_subjects trg_class_subjects_audit; Type: TRIGGER; Schema: school; Owner: -
--

CREATE TRIGGER trg_class_subjects_audit BEFORE UPDATE ON school.class_subjects FOR EACH ROW EXECUTE FUNCTION school.fn_set_audit_updated();


--
-- Name: classes trg_classes_audit; Type: TRIGGER; Schema: school; Owner: -
--

CREATE TRIGGER trg_classes_audit BEFORE UPDATE ON school.classes FOR EACH ROW EXECUTE FUNCTION school.fn_set_audit_updated();


--
-- Name: conversation_participants trg_conversation_participants_audit; Type: TRIGGER; Schema: school; Owner: -
--

CREATE TRIGGER trg_conversation_participants_audit BEFORE UPDATE ON school.conversation_participants FOR EACH ROW EXECUTE FUNCTION school.fn_set_audit_updated();


--
-- Name: conversations trg_conversations_audit; Type: TRIGGER; Schema: school; Owner: -
--

CREATE TRIGGER trg_conversations_audit BEFORE UPDATE ON school.conversations FOR EACH ROW EXECUTE FUNCTION school.fn_set_audit_updated();


--
-- Name: countries trg_countries_audit; Type: TRIGGER; Schema: school; Owner: -
--

CREATE TRIGGER trg_countries_audit BEFORE UPDATE ON school.countries FOR EACH ROW EXECUTE FUNCTION school.fn_set_audit_updated();


--
-- Name: event_attendees trg_event_attendees_audit; Type: TRIGGER; Schema: school; Owner: -
--

CREATE TRIGGER trg_event_attendees_audit BEFORE UPDATE ON school.event_attendees FOR EACH ROW EXECUTE FUNCTION school.fn_set_audit_updated();


--
-- Name: event_targets trg_event_targets_audit; Type: TRIGGER; Schema: school; Owner: -
--

CREATE TRIGGER trg_event_targets_audit BEFORE UPDATE ON school.event_targets FOR EACH ROW EXECUTE FUNCTION school.fn_set_audit_updated();


--
-- Name: events trg_events_audit; Type: TRIGGER; Schema: school; Owner: -
--

CREATE TRIGGER trg_events_audit BEFORE UPDATE ON school.events FOR EACH ROW EXECUTE FUNCTION school.fn_set_audit_updated();


--
-- Name: exam_questions trg_exam_questions_audit; Type: TRIGGER; Schema: school; Owner: -
--

CREATE TRIGGER trg_exam_questions_audit BEFORE UPDATE ON school.exam_questions FOR EACH ROW EXECUTE FUNCTION school.fn_set_audit_updated();


--
-- Name: exam_results trg_exam_results_audit; Type: TRIGGER; Schema: school; Owner: -
--

CREATE TRIGGER trg_exam_results_audit BEFORE UPDATE ON school.exam_results FOR EACH ROW EXECUTE FUNCTION school.fn_set_audit_updated();


--
-- Name: exams trg_exams_audit; Type: TRIGGER; Schema: school; Owner: -
--

CREATE TRIGGER trg_exams_audit BEFORE UPDATE ON school.exams FOR EACH ROW EXECUTE FUNCTION school.fn_set_audit_updated();


--
-- Name: fee_types trg_fee_types_audit; Type: TRIGGER; Schema: school; Owner: -
--

CREATE TRIGGER trg_fee_types_audit BEFORE UPDATE ON school.fee_types FOR EACH ROW EXECUTE FUNCTION school.fn_set_audit_updated();


--
-- Name: grade_scales trg_grade_scales_audit; Type: TRIGGER; Schema: school; Owner: -
--

CREATE TRIGGER trg_grade_scales_audit BEFORE UPDATE ON school.grade_scales FOR EACH ROW EXECUTE FUNCTION school.fn_set_audit_updated();


--
-- Name: grades trg_grades_audit; Type: TRIGGER; Schema: school; Owner: -
--

CREATE TRIGGER trg_grades_audit BEFORE UPDATE ON school.grades FOR EACH ROW EXECUTE FUNCTION school.fn_set_audit_updated();


--
-- Name: institutions trg_institutions_audit; Type: TRIGGER; Schema: school; Owner: -
--

CREATE TRIGGER trg_institutions_audit BEFORE UPDATE ON school.institutions FOR EACH ROW EXECUTE FUNCTION school.fn_set_audit_updated();


--
-- Name: lesson_plans trg_lesson_plans_audit; Type: TRIGGER; Schema: school; Owner: -
--

CREATE TRIGGER trg_lesson_plans_audit BEFORE UPDATE ON school.lesson_plans FOR EACH ROW EXECUTE FUNCTION school.fn_set_audit_updated();


--
-- Name: lessons trg_lessons_audit; Type: TRIGGER; Schema: school; Owner: -
--

CREATE TRIGGER trg_lessons_audit BEFORE UPDATE ON school.lessons FOR EACH ROW EXECUTE FUNCTION school.fn_set_audit_updated();


--
-- Name: message_receipts trg_message_receipts_audit; Type: TRIGGER; Schema: school; Owner: -
--

CREATE TRIGGER trg_message_receipts_audit BEFORE UPDATE ON school.message_receipts FOR EACH ROW EXECUTE FUNCTION school.fn_set_audit_updated();


--
-- Name: messages trg_messages_audit; Type: TRIGGER; Schema: school; Owner: -
--

CREATE TRIGGER trg_messages_audit BEFORE UPDATE ON school.messages FOR EACH ROW EXECUTE FUNCTION school.fn_set_audit_updated();


--
-- Name: notifications trg_notifications_audit; Type: TRIGGER; Schema: school; Owner: -
--

CREATE TRIGGER trg_notifications_audit BEFORE UPDATE ON school.notifications FOR EACH ROW EXECUTE FUNCTION school.fn_set_audit_updated();


--
-- Name: parents trg_parents_audit; Type: TRIGGER; Schema: school; Owner: -
--

CREATE TRIGGER trg_parents_audit BEFORE UPDATE ON school.parents FOR EACH ROW EXECUTE FUNCTION school.fn_set_audit_updated();


--
-- Name: report_card_subjects trg_report_card_subjects_audit; Type: TRIGGER; Schema: school; Owner: -
--

CREATE TRIGGER trg_report_card_subjects_audit BEFORE UPDATE ON school.report_card_subjects FOR EACH ROW EXECUTE FUNCTION school.fn_set_audit_updated();


--
-- Name: rooms trg_rooms_audit; Type: TRIGGER; Schema: school; Owner: -
--

CREATE TRIGGER trg_rooms_audit BEFORE UPDATE ON school.rooms FOR EACH ROW EXECUTE FUNCTION school.fn_set_audit_updated();


--
-- Name: settings trg_settings_audit; Type: TRIGGER; Schema: school; Owner: -
--

CREATE TRIGGER trg_settings_audit BEFORE UPDATE ON school.settings FOR EACH ROW EXECUTE FUNCTION school.fn_set_audit_updated();


--
-- Name: states trg_states_audit; Type: TRIGGER; Schema: school; Owner: -
--

CREATE TRIGGER trg_states_audit BEFORE UPDATE ON school.states FOR EACH ROW EXECUTE FUNCTION school.fn_set_audit_updated();


--
-- Name: student_class_history trg_student_class_history_audit; Type: TRIGGER; Schema: school; Owner: -
--

CREATE TRIGGER trg_student_class_history_audit BEFORE UPDATE ON school.student_class_history FOR EACH ROW EXECUTE FUNCTION school.fn_set_audit_updated();


--
-- Name: student_fees trg_student_fees_audit; Type: TRIGGER; Schema: school; Owner: -
--

CREATE TRIGGER trg_student_fees_audit BEFORE UPDATE ON school.student_fees FOR EACH ROW EXECUTE FUNCTION school.fn_set_audit_updated();


--
-- Name: student_parents trg_student_parents_audit; Type: TRIGGER; Schema: school; Owner: -
--

CREATE TRIGGER trg_student_parents_audit BEFORE UPDATE ON school.student_parents FOR EACH ROW EXECUTE FUNCTION school.fn_set_audit_updated();


--
-- Name: students trg_students_audit; Type: TRIGGER; Schema: school; Owner: -
--

CREATE TRIGGER trg_students_audit BEFORE UPDATE ON school.students FOR EACH ROW EXECUTE FUNCTION school.fn_set_audit_updated();


--
-- Name: subject_categories trg_subject_categories_audit; Type: TRIGGER; Schema: school; Owner: -
--

CREATE TRIGGER trg_subject_categories_audit BEFORE UPDATE ON school.subject_categories FOR EACH ROW EXECUTE FUNCTION school.fn_set_audit_updated();


--
-- Name: subjects trg_subjects_audit; Type: TRIGGER; Schema: school; Owner: -
--

CREATE TRIGGER trg_subjects_audit BEFORE UPDATE ON school.subjects FOR EACH ROW EXECUTE FUNCTION school.fn_set_audit_updated();


--
-- Name: teacher_qualifications trg_teacher_qualifications_audit; Type: TRIGGER; Schema: school; Owner: -
--

CREATE TRIGGER trg_teacher_qualifications_audit BEFORE UPDATE ON school.teacher_qualifications FOR EACH ROW EXECUTE FUNCTION school.fn_set_audit_updated();


--
-- Name: teachers trg_teachers_audit; Type: TRIGGER; Schema: school; Owner: -
--

CREATE TRIGGER trg_teachers_audit BEFORE UPDATE ON school.teachers FOR EACH ROW EXECUTE FUNCTION school.fn_set_audit_updated();


--
-- Name: term_report_cards trg_term_report_cards_audit; Type: TRIGGER; Schema: school; Owner: -
--

CREATE TRIGGER trg_term_report_cards_audit BEFORE UPDATE ON school.term_report_cards FOR EACH ROW EXECUTE FUNCTION school.fn_set_audit_updated();


--
-- Name: terms trg_terms_audit; Type: TRIGGER; Schema: school; Owner: -
--

CREATE TRIGGER trg_terms_audit BEFORE UPDATE ON school.terms FOR EACH ROW EXECUTE FUNCTION school.fn_set_audit_updated();


--
-- Name: timetable_slots trg_timetable_slots_audit; Type: TRIGGER; Schema: school; Owner: -
--

CREATE TRIGGER trg_timetable_slots_audit BEFORE UPDATE ON school.timetable_slots FOR EACH ROW EXECUTE FUNCTION school.fn_set_audit_updated();


--
-- Name: users trg_users_audit; Type: TRIGGER; Schema: school; Owner: -
--

CREATE TRIGGER trg_users_audit BEFORE UPDATE ON school.users FOR EACH ROW EXECUTE FUNCTION school.fn_set_audit_updated();


--
-- Name: academic_plannings academic_plannings_institution_id_foreign; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.academic_plannings
    ADD CONSTRAINT academic_plannings_institution_id_foreign FOREIGN KEY (institution_id) REFERENCES school.institutions(id) ON DELETE CASCADE;


--
-- Name: academic_plannings academic_plannings_subject_id_foreign; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.academic_plannings
    ADD CONSTRAINT academic_plannings_subject_id_foreign FOREIGN KEY (subject_id) REFERENCES school.subjects(id) ON DELETE SET NULL;


--
-- Name: academic_plannings academic_plannings_teacher_id_foreign; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.academic_plannings
    ADD CONSTRAINT academic_plannings_teacher_id_foreign FOREIGN KEY (teacher_id) REFERENCES school.teachers(id) ON DELETE SET NULL;


--
-- Name: academic_years academic_years_institution_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.academic_years
    ADD CONSTRAINT academic_years_institution_id_fkey FOREIGN KEY (institution_id) REFERENCES school.institutions(id);


--
-- Name: announcement_reads announcement_reads_announcement_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.announcement_reads
    ADD CONSTRAINT announcement_reads_announcement_id_fkey FOREIGN KEY (announcement_id) REFERENCES school.announcements(id);


--
-- Name: announcement_reads announcement_reads_user_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.announcement_reads
    ADD CONSTRAINT announcement_reads_user_id_fkey FOREIGN KEY (user_id) REFERENCES school.users(id);


--
-- Name: announcement_targets announcement_targets_announcement_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.announcement_targets
    ADD CONSTRAINT announcement_targets_announcement_id_fkey FOREIGN KEY (announcement_id) REFERENCES school.announcements(id);


--
-- Name: announcements announcements_author_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.announcements
    ADD CONSTRAINT announcements_author_id_fkey FOREIGN KEY (author_id) REFERENCES school.users(id);


--
-- Name: announcements announcements_institution_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.announcements
    ADD CONSTRAINT announcements_institution_id_fkey FOREIGN KEY (institution_id) REFERENCES school.institutions(id);


--
-- Name: assignment_submissions assignment_submissions_assignment_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.assignment_submissions
    ADD CONSTRAINT assignment_submissions_assignment_id_fkey FOREIGN KEY (assignment_id) REFERENCES school.assignments(id);


--
-- Name: assignment_submissions assignment_submissions_graded_by_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.assignment_submissions
    ADD CONSTRAINT assignment_submissions_graded_by_fkey FOREIGN KEY (graded_by) REFERENCES school.teachers(id);


--
-- Name: assignment_submissions assignment_submissions_student_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.assignment_submissions
    ADD CONSTRAINT assignment_submissions_student_id_fkey FOREIGN KEY (student_id) REFERENCES school.students(id);


--
-- Name: assignments assignments_class_subject_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.assignments
    ADD CONSTRAINT assignments_class_subject_id_fkey FOREIGN KEY (class_subject_id) REFERENCES school.class_subjects(id);


--
-- Name: assignments assignments_term_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.assignments
    ADD CONSTRAINT assignments_term_id_fkey FOREIGN KEY (term_id) REFERENCES school.terms(id);


--
-- Name: attendance attendance_class_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.attendance
    ADD CONSTRAINT attendance_class_id_fkey FOREIGN KEY (class_id) REFERENCES school.classes(id);


--
-- Name: attendance attendance_lesson_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.attendance
    ADD CONSTRAINT attendance_lesson_id_fkey FOREIGN KEY (lesson_id) REFERENCES school.lessons(id);


--
-- Name: attendance attendance_student_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.attendance
    ADD CONSTRAINT attendance_student_id_fkey FOREIGN KEY (student_id) REFERENCES school.students(id);


--
-- Name: attendance_summary attendance_summary_class_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.attendance_summary
    ADD CONSTRAINT attendance_summary_class_id_fkey FOREIGN KEY (class_id) REFERENCES school.classes(id);


--
-- Name: attendance_summary attendance_summary_student_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.attendance_summary
    ADD CONSTRAINT attendance_summary_student_id_fkey FOREIGN KEY (student_id) REFERENCES school.students(id);


--
-- Name: attendance_summary attendance_summary_term_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.attendance_summary
    ADD CONSTRAINT attendance_summary_term_id_fkey FOREIGN KEY (term_id) REFERENCES school.terms(id);


--
-- Name: attendance attendance_teacher_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.attendance
    ADD CONSTRAINT attendance_teacher_id_fkey FOREIGN KEY (teacher_id) REFERENCES school.teachers(id);


--
-- Name: cities cities_state_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.cities
    ADD CONSTRAINT cities_state_id_fkey FOREIGN KEY (state_id) REFERENCES school.states(id);


--
-- Name: class_subjects class_subjects_class_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.class_subjects
    ADD CONSTRAINT class_subjects_class_id_fkey FOREIGN KEY (class_id) REFERENCES school.classes(id);


--
-- Name: class_subjects class_subjects_subject_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.class_subjects
    ADD CONSTRAINT class_subjects_subject_id_fkey FOREIGN KEY (subject_id) REFERENCES school.subjects(id);


--
-- Name: class_subjects class_subjects_teacher_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.class_subjects
    ADD CONSTRAINT class_subjects_teacher_id_fkey FOREIGN KEY (teacher_id) REFERENCES school.teachers(id);


--
-- Name: class_subjects class_subjects_term_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.class_subjects
    ADD CONSTRAINT class_subjects_term_id_fkey FOREIGN KEY (term_id) REFERENCES school.terms(id);


--
-- Name: classes classes_academic_year_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.classes
    ADD CONSTRAINT classes_academic_year_id_fkey FOREIGN KEY (academic_year_id) REFERENCES school.academic_years(id);


--
-- Name: classes classes_grade_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.classes
    ADD CONSTRAINT classes_grade_id_fkey FOREIGN KEY (grade_id) REFERENCES school.grades(id);


--
-- Name: classes classes_homeroom_teacher_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.classes
    ADD CONSTRAINT classes_homeroom_teacher_id_fkey FOREIGN KEY (homeroom_teacher_id) REFERENCES school.teachers(id);


--
-- Name: classes classes_institution_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.classes
    ADD CONSTRAINT classes_institution_id_fkey FOREIGN KEY (institution_id) REFERENCES school.institutions(id);


--
-- Name: classes classes_room_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.classes
    ADD CONSTRAINT classes_room_id_fkey FOREIGN KEY (room_id) REFERENCES school.rooms(id);


--
-- Name: conversation_participants conversation_participants_conversation_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.conversation_participants
    ADD CONSTRAINT conversation_participants_conversation_id_fkey FOREIGN KEY (conversation_id) REFERENCES school.conversations(id);


--
-- Name: conversation_participants conversation_participants_user_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.conversation_participants
    ADD CONSTRAINT conversation_participants_user_id_fkey FOREIGN KEY (user_id) REFERENCES school.users(id);


--
-- Name: conversations conversations_created_by_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.conversations
    ADD CONSTRAINT conversations_created_by_fkey FOREIGN KEY (created_by) REFERENCES school.users(id);


--
-- Name: disciplinary_incidents disciplinary_incidents_academic_year_id_foreign; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.disciplinary_incidents
    ADD CONSTRAINT disciplinary_incidents_academic_year_id_foreign FOREIGN KEY (academic_year_id) REFERENCES school.academic_years(id) ON DELETE SET NULL;


--
-- Name: disciplinary_incidents disciplinary_incidents_institution_id_foreign; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.disciplinary_incidents
    ADD CONSTRAINT disciplinary_incidents_institution_id_foreign FOREIGN KEY (institution_id) REFERENCES school.institutions(id) ON DELETE CASCADE;


--
-- Name: disciplinary_incidents disciplinary_incidents_reported_by_foreign; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.disciplinary_incidents
    ADD CONSTRAINT disciplinary_incidents_reported_by_foreign FOREIGN KEY (reported_by) REFERENCES school.users(id) ON DELETE SET NULL;


--
-- Name: disciplinary_incidents disciplinary_incidents_student_id_foreign; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.disciplinary_incidents
    ADD CONSTRAINT disciplinary_incidents_student_id_foreign FOREIGN KEY (student_id) REFERENCES school.students(id) ON DELETE CASCADE;


--
-- Name: event_attendees event_attendees_event_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.event_attendees
    ADD CONSTRAINT event_attendees_event_id_fkey FOREIGN KEY (event_id) REFERENCES school.events(id);


--
-- Name: event_attendees event_attendees_user_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.event_attendees
    ADD CONSTRAINT event_attendees_user_id_fkey FOREIGN KEY (user_id) REFERENCES school.users(id);


--
-- Name: event_targets event_targets_event_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.event_targets
    ADD CONSTRAINT event_targets_event_id_fkey FOREIGN KEY (event_id) REFERENCES school.events(id);


--
-- Name: events events_institution_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.events
    ADD CONSTRAINT events_institution_id_fkey FOREIGN KEY (institution_id) REFERENCES school.institutions(id);


--
-- Name: events events_organizer_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.events
    ADD CONSTRAINT events_organizer_id_fkey FOREIGN KEY (organizer_id) REFERENCES school.users(id);


--
-- Name: events events_parent_event_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.events
    ADD CONSTRAINT events_parent_event_id_fkey FOREIGN KEY (parent_event_id) REFERENCES school.events(id);


--
-- Name: events events_room_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.events
    ADD CONSTRAINT events_room_id_fkey FOREIGN KEY (room_id) REFERENCES school.rooms(id);


--
-- Name: exam_questions exam_questions_exam_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.exam_questions
    ADD CONSTRAINT exam_questions_exam_id_fkey FOREIGN KEY (exam_id) REFERENCES school.exams(id);


--
-- Name: exam_results exam_results_exam_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.exam_results
    ADD CONSTRAINT exam_results_exam_id_fkey FOREIGN KEY (exam_id) REFERENCES school.exams(id);


--
-- Name: exam_results exam_results_graded_by_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.exam_results
    ADD CONSTRAINT exam_results_graded_by_fkey FOREIGN KEY (graded_by) REFERENCES school.teachers(id);


--
-- Name: exam_results exam_results_student_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.exam_results
    ADD CONSTRAINT exam_results_student_id_fkey FOREIGN KEY (student_id) REFERENCES school.students(id);


--
-- Name: exams exams_class_subject_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.exams
    ADD CONSTRAINT exams_class_subject_id_fkey FOREIGN KEY (class_subject_id) REFERENCES school.class_subjects(id);


--
-- Name: exams exams_room_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.exams
    ADD CONSTRAINT exams_room_id_fkey FOREIGN KEY (room_id) REFERENCES school.rooms(id);


--
-- Name: exams exams_term_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.exams
    ADD CONSTRAINT exams_term_id_fkey FOREIGN KEY (term_id) REFERENCES school.terms(id);


--
-- Name: exchange_rates exchange_rates_created_by_foreign; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.exchange_rates
    ADD CONSTRAINT exchange_rates_created_by_foreign FOREIGN KEY (created_by) REFERENCES school.users(id) ON DELETE SET NULL;


--
-- Name: fee_types fee_types_institution_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.fee_types
    ADD CONSTRAINT fee_types_institution_id_fkey FOREIGN KEY (institution_id) REFERENCES school.institutions(id);


--
-- Name: grade_scales grade_scales_institution_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.grade_scales
    ADD CONSTRAINT grade_scales_institution_id_fkey FOREIGN KEY (institution_id) REFERENCES school.institutions(id);


--
-- Name: grades grades_institution_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.grades
    ADD CONSTRAINT grades_institution_id_fkey FOREIGN KEY (institution_id) REFERENCES school.institutions(id);


--
-- Name: institutions institutions_city_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.institutions
    ADD CONSTRAINT institutions_city_id_fkey FOREIGN KEY (city_id) REFERENCES school.cities(id);


--
-- Name: institutions institutions_country_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.institutions
    ADD CONSTRAINT institutions_country_id_fkey FOREIGN KEY (country_id) REFERENCES school.countries(id);


--
-- Name: institutions institutions_state_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.institutions
    ADD CONSTRAINT institutions_state_id_fkey FOREIGN KEY (state_id) REFERENCES school.states(id);


--
-- Name: lesson_plans lesson_plans_class_subject_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.lesson_plans
    ADD CONSTRAINT lesson_plans_class_subject_id_fkey FOREIGN KEY (class_subject_id) REFERENCES school.class_subjects(id);


--
-- Name: lesson_plans lesson_plans_term_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.lesson_plans
    ADD CONSTRAINT lesson_plans_term_id_fkey FOREIGN KEY (term_id) REFERENCES school.terms(id);


--
-- Name: lessons lessons_class_subject_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.lessons
    ADD CONSTRAINT lessons_class_subject_id_fkey FOREIGN KEY (class_subject_id) REFERENCES school.class_subjects(id);


--
-- Name: lessons lessons_plan_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.lessons
    ADD CONSTRAINT lessons_plan_id_fkey FOREIGN KEY (plan_id) REFERENCES school.lesson_plans(id);


--
-- Name: lessons lessons_room_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.lessons
    ADD CONSTRAINT lessons_room_id_fkey FOREIGN KEY (room_id) REFERENCES school.rooms(id);


--
-- Name: message_receipts message_receipts_message_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.message_receipts
    ADD CONSTRAINT message_receipts_message_id_fkey FOREIGN KEY (message_id) REFERENCES school.messages(id);


--
-- Name: message_receipts message_receipts_recipient_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.message_receipts
    ADD CONSTRAINT message_receipts_recipient_id_fkey FOREIGN KEY (recipient_id) REFERENCES school.users(id);


--
-- Name: messages messages_conversation_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.messages
    ADD CONSTRAINT messages_conversation_id_fkey FOREIGN KEY (conversation_id) REFERENCES school.conversations(id);


--
-- Name: messages messages_reply_to_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.messages
    ADD CONSTRAINT messages_reply_to_id_fkey FOREIGN KEY (reply_to_id) REFERENCES school.messages(id);


--
-- Name: messages messages_sender_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.messages
    ADD CONSTRAINT messages_sender_id_fkey FOREIGN KEY (sender_id) REFERENCES school.users(id);


--
-- Name: notifications notifications_user_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.notifications
    ADD CONSTRAINT notifications_user_id_fkey FOREIGN KEY (user_id) REFERENCES school.users(id);


--
-- Name: parents parents_city_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.parents
    ADD CONSTRAINT parents_city_id_fkey FOREIGN KEY (city_id) REFERENCES school.cities(id);


--
-- Name: parents parents_country_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.parents
    ADD CONSTRAINT parents_country_id_fkey FOREIGN KEY (country_id) REFERENCES school.countries(id);


--
-- Name: parents parents_institution_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.parents
    ADD CONSTRAINT parents_institution_id_fkey FOREIGN KEY (institution_id) REFERENCES school.institutions(id);


--
-- Name: parents parents_state_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.parents
    ADD CONSTRAINT parents_state_id_fkey FOREIGN KEY (state_id) REFERENCES school.states(id);


--
-- Name: parents parents_user_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.parents
    ADD CONSTRAINT parents_user_id_fkey FOREIGN KEY (user_id) REFERENCES school.users(id);


--
-- Name: payments payments_student_id_foreign; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.payments
    ADD CONSTRAINT payments_student_id_foreign FOREIGN KEY (student_id) REFERENCES school.students(id) ON DELETE SET NULL;


--
-- Name: report_card_subjects report_card_subjects_report_card_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.report_card_subjects
    ADD CONSTRAINT report_card_subjects_report_card_id_fkey FOREIGN KEY (report_card_id) REFERENCES school.term_report_cards(id);


--
-- Name: report_card_subjects report_card_subjects_subject_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.report_card_subjects
    ADD CONSTRAINT report_card_subjects_subject_id_fkey FOREIGN KEY (subject_id) REFERENCES school.subjects(id);


--
-- Name: report_card_subjects report_card_subjects_teacher_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.report_card_subjects
    ADD CONSTRAINT report_card_subjects_teacher_id_fkey FOREIGN KEY (teacher_id) REFERENCES school.teachers(id);


--
-- Name: report_cards report_cards_student_id_foreign; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.report_cards
    ADD CONSTRAINT report_cards_student_id_foreign FOREIGN KEY (student_id) REFERENCES school.students(id) ON DELETE CASCADE;


--
-- Name: rooms rooms_institution_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.rooms
    ADD CONSTRAINT rooms_institution_id_fkey FOREIGN KEY (institution_id) REFERENCES school.institutions(id);


--
-- Name: schedule_templates schedule_templates_institution_id_foreign; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.schedule_templates
    ADD CONSTRAINT schedule_templates_institution_id_foreign FOREIGN KEY (institution_id) REFERENCES school.institutions(id) ON DELETE CASCADE;


--
-- Name: schedules schedules_subject_id_foreign; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.schedules
    ADD CONSTRAINT schedules_subject_id_foreign FOREIGN KEY (subject_id) REFERENCES school.subjects(id) ON DELETE SET NULL;


--
-- Name: schedules schedules_teacher_id_foreign; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.schedules
    ADD CONSTRAINT schedules_teacher_id_foreign FOREIGN KEY (teacher_id) REFERENCES school.teachers(id) ON DELETE SET NULL;


--
-- Name: settings settings_institution_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.settings
    ADD CONSTRAINT settings_institution_id_fkey FOREIGN KEY (institution_id) REFERENCES school.institutions(id);


--
-- Name: settings settings_user_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.settings
    ADD CONSTRAINT settings_user_id_fkey FOREIGN KEY (user_id) REFERENCES school.users(id);


--
-- Name: staff staff_institution_id_foreign; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.staff
    ADD CONSTRAINT staff_institution_id_foreign FOREIGN KEY (institution_id) REFERENCES school.institutions(id) ON DELETE CASCADE;


--
-- Name: staff staff_user_id_foreign; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.staff
    ADD CONSTRAINT staff_user_id_foreign FOREIGN KEY (user_id) REFERENCES school.users(id) ON DELETE SET NULL;


--
-- Name: states states_country_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.states
    ADD CONSTRAINT states_country_id_fkey FOREIGN KEY (country_id) REFERENCES school.countries(id);


--
-- Name: student_class_history student_class_history_class_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.student_class_history
    ADD CONSTRAINT student_class_history_class_id_fkey FOREIGN KEY (class_id) REFERENCES school.classes(id);


--
-- Name: student_class_history student_class_history_student_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.student_class_history
    ADD CONSTRAINT student_class_history_student_id_fkey FOREIGN KEY (student_id) REFERENCES school.students(id);


--
-- Name: student_class_history student_class_history_term_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.student_class_history
    ADD CONSTRAINT student_class_history_term_id_fkey FOREIGN KEY (term_id) REFERENCES school.terms(id);


--
-- Name: student_fees student_fees_academic_year_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.student_fees
    ADD CONSTRAINT student_fees_academic_year_id_fkey FOREIGN KEY (academic_year_id) REFERENCES school.academic_years(id);


--
-- Name: student_fees student_fees_fee_type_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.student_fees
    ADD CONSTRAINT student_fees_fee_type_id_fkey FOREIGN KEY (fee_type_id) REFERENCES school.fee_types(id);


--
-- Name: student_fees student_fees_student_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.student_fees
    ADD CONSTRAINT student_fees_student_id_fkey FOREIGN KEY (student_id) REFERENCES school.students(id);


--
-- Name: student_fees student_fees_term_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.student_fees
    ADD CONSTRAINT student_fees_term_id_fkey FOREIGN KEY (term_id) REFERENCES school.terms(id);


--
-- Name: student_parents student_parents_parent_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.student_parents
    ADD CONSTRAINT student_parents_parent_id_fkey FOREIGN KEY (parent_id) REFERENCES school.parents(id);


--
-- Name: student_parents student_parents_student_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.student_parents
    ADD CONSTRAINT student_parents_student_id_fkey FOREIGN KEY (student_id) REFERENCES school.students(id);


--
-- Name: students students_city_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.students
    ADD CONSTRAINT students_city_id_fkey FOREIGN KEY (city_id) REFERENCES school.cities(id);


--
-- Name: students students_country_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.students
    ADD CONSTRAINT students_country_id_fkey FOREIGN KEY (country_id) REFERENCES school.countries(id);


--
-- Name: students students_current_class_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.students
    ADD CONSTRAINT students_current_class_id_fkey FOREIGN KEY (current_class_id) REFERENCES school.classes(id);


--
-- Name: students students_current_grade_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.students
    ADD CONSTRAINT students_current_grade_id_fkey FOREIGN KEY (current_grade_id) REFERENCES school.grades(id);


--
-- Name: students students_institution_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.students
    ADD CONSTRAINT students_institution_id_fkey FOREIGN KEY (institution_id) REFERENCES school.institutions(id);


--
-- Name: students students_state_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.students
    ADD CONSTRAINT students_state_id_fkey FOREIGN KEY (state_id) REFERENCES school.states(id);


--
-- Name: students students_user_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.students
    ADD CONSTRAINT students_user_id_fkey FOREIGN KEY (user_id) REFERENCES school.users(id);


--
-- Name: subjects subjects_category_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.subjects
    ADD CONSTRAINT subjects_category_id_fkey FOREIGN KEY (category_id) REFERENCES school.subject_categories(id);


--
-- Name: subjects subjects_institution_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.subjects
    ADD CONSTRAINT subjects_institution_id_fkey FOREIGN KEY (institution_id) REFERENCES school.institutions(id);


--
-- Name: supply_items supply_items_list_id_foreign; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.supply_items
    ADD CONSTRAINT supply_items_list_id_foreign FOREIGN KEY (list_id) REFERENCES school.supply_lists(id) ON DELETE CASCADE;


--
-- Name: supply_lists supply_lists_academic_year_id_foreign; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.supply_lists
    ADD CONSTRAINT supply_lists_academic_year_id_foreign FOREIGN KEY (academic_year_id) REFERENCES school.academic_years(id) ON DELETE SET NULL;


--
-- Name: supply_lists supply_lists_institution_id_foreign; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.supply_lists
    ADD CONSTRAINT supply_lists_institution_id_foreign FOREIGN KEY (institution_id) REFERENCES school.institutions(id) ON DELETE CASCADE;


--
-- Name: supply_suggestions supply_suggestions_list_id_foreign; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.supply_suggestions
    ADD CONSTRAINT supply_suggestions_list_id_foreign FOREIGN KEY (list_id) REFERENCES school.supply_lists(id) ON DELETE CASCADE;


--
-- Name: supply_suggestions supply_suggestions_user_id_foreign; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.supply_suggestions
    ADD CONSTRAINT supply_suggestions_user_id_foreign FOREIGN KEY (user_id) REFERENCES school.users(id) ON DELETE SET NULL;


--
-- Name: system_feedback system_feedback_user_id_foreign; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.system_feedback
    ADD CONSTRAINT system_feedback_user_id_foreign FOREIGN KEY (user_id) REFERENCES school.users(id) ON DELETE SET NULL;


--
-- Name: teacher_qualifications teacher_qualifications_country_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.teacher_qualifications
    ADD CONSTRAINT teacher_qualifications_country_id_fkey FOREIGN KEY (country_id) REFERENCES school.countries(id);


--
-- Name: teacher_qualifications teacher_qualifications_teacher_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.teacher_qualifications
    ADD CONSTRAINT teacher_qualifications_teacher_id_fkey FOREIGN KEY (teacher_id) REFERENCES school.teachers(id);


--
-- Name: teachers teachers_city_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.teachers
    ADD CONSTRAINT teachers_city_id_fkey FOREIGN KEY (city_id) REFERENCES school.cities(id);


--
-- Name: teachers teachers_country_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.teachers
    ADD CONSTRAINT teachers_country_id_fkey FOREIGN KEY (country_id) REFERENCES school.countries(id);


--
-- Name: teachers teachers_institution_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.teachers
    ADD CONSTRAINT teachers_institution_id_fkey FOREIGN KEY (institution_id) REFERENCES school.institutions(id);


--
-- Name: teachers teachers_state_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.teachers
    ADD CONSTRAINT teachers_state_id_fkey FOREIGN KEY (state_id) REFERENCES school.states(id);


--
-- Name: teachers teachers_user_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.teachers
    ADD CONSTRAINT teachers_user_id_fkey FOREIGN KEY (user_id) REFERENCES school.users(id);


--
-- Name: term_report_cards term_report_cards_class_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.term_report_cards
    ADD CONSTRAINT term_report_cards_class_id_fkey FOREIGN KEY (class_id) REFERENCES school.classes(id);


--
-- Name: term_report_cards term_report_cards_student_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.term_report_cards
    ADD CONSTRAINT term_report_cards_student_id_fkey FOREIGN KEY (student_id) REFERENCES school.students(id);


--
-- Name: term_report_cards term_report_cards_term_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.term_report_cards
    ADD CONSTRAINT term_report_cards_term_id_fkey FOREIGN KEY (term_id) REFERENCES school.terms(id);


--
-- Name: terms terms_academic_year_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.terms
    ADD CONSTRAINT terms_academic_year_id_fkey FOREIGN KEY (academic_year_id) REFERENCES school.academic_years(id);


--
-- Name: timetable_slots timetable_slots_class_subject_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.timetable_slots
    ADD CONSTRAINT timetable_slots_class_subject_id_fkey FOREIGN KEY (class_subject_id) REFERENCES school.class_subjects(id);


--
-- Name: timetable_slots timetable_slots_institution_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.timetable_slots
    ADD CONSTRAINT timetable_slots_institution_id_fkey FOREIGN KEY (institution_id) REFERENCES school.institutions(id);


--
-- Name: timetable_slots timetable_slots_room_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.timetable_slots
    ADD CONSTRAINT timetable_slots_room_id_fkey FOREIGN KEY (room_id) REFERENCES school.rooms(id);


--
-- Name: user_sessions user_sessions_user_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.user_sessions
    ADD CONSTRAINT user_sessions_user_id_fkey FOREIGN KEY (user_id) REFERENCES school.users(id);


--
-- Name: users users_institution_id_fkey; Type: FK CONSTRAINT; Schema: school; Owner: -
--

ALTER TABLE ONLY school.users
    ADD CONSTRAINT users_institution_id_fkey FOREIGN KEY (institution_id) REFERENCES school.institutions(id);


--
-- PostgreSQL database dump complete
--

