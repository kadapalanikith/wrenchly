// Response shapes from the Wrenchly API (backend/app/modules/*). Money is integer paise.

export type Role = 'owner' | 'manager' | 'mechanic';

export type Garage = {
  id: string;
  name: string;
  phone: string;
  city: string | null;
  gstin: string | null;
  gst_registered: boolean;
  invoice_prefix: string;
  ui_language: string;
  voice_language: string;
  settings: { mechanic_can_see_prices?: boolean; manager_can_see_revenue?: boolean };
  /** Present on /me and /garage responses. */
  onboarding?: { completed: boolean; parts_template_applied: boolean };
};

export type User = { id: string; phone: string; name: string; role: Role | null; garage_id: string | null };
export type Me = { user: User; garage: Garage | null; permissions: string[] };
export type AuthTokens = { access_token: string; refresh_token: string; user: User; garage: Garage | null };

export type Vehicle = {
  id: string;
  reg_no: string;
  reg_display: string;
  reg_format_ok: boolean;
  customer_id: string;
  customer_name: string | null;
  customer_phone: string | null;
  vehicle_model_id: number | null;
  make: string | null;
  model: string | null;
  is_ev: boolean;
  last_odometer_km: number | null;
};

export type Customer = {
  id: string;
  phone: string;
  name: string | null;
  notes: string | null;
  version: number;
  vehicles: { id: string; reg_no: string; reg_display: string }[];
  dues_paise?: number;
};

export type JobItem = {
  id: string;
  kind: 'labour' | 'part';
  part_id: string | null;
  description: string;
  qty: string;
  unit_price_paise: number | null;
  amount_paise: number | null;
  is_done: boolean;
};

export type JobStatus = 'draft' | 'open' | 'in_progress' | 'ready' | 'delivered' | 'cancelled';

export type Job = {
  id: string;
  job_no: number;
  status: JobStatus;
  source: 'manual' | 'voice';
  version: number;
  complaints: string | null;
  inspection_notes: string | null;
  odometer_km: number | null;
  vehicle: { id: string; reg_no: string; reg_display: string; model: string | null; is_ev: boolean };
  customer: { id: string; name: string | null; phone: string };
  assigned_to: { id: string; name: string } | null;
  items: JobItem[];
  totals: { subtotal_paise: number; discount_paise: number; tax_paise: number; total_paise: number } | null;
  invoice: { id: string; invoice_no: string; status: string } | null;
  created_at: string;
  promised_at: string | null;
  warnings: string[];
};

export type Part = {
  id: string;
  name: string;
  unit: string;
  sale_price_paise: number;
  has_price: boolean;
  purchase_price_paise: number | null;
  stock_qty: string;
  reorder_level: string;
  low_stock: boolean;
};

export type InvoiceSummary = {
  id: string;
  invoice_no: string;
  status: 'issued' | 'partially_paid' | 'paid' | 'void';
  total_paise: number;
  paid_paise: number;
  due_paise: number;
  customer_name: string | null;
  reg_no: string | null;
  issued_at: string;
  job_card_id: string | null;
};

export type Invoice = InvoiceSummary & {
  doc_kind: 'tax_invoice' | 'bill_of_supply';
  subtotal_paise: number;
  discount_paise: number;
  cgst_paise: number;
  sgst_paise: number;
  round_off_paise: number;
  customer: { name: string | null; phone: string };
  lines: { kind: string; description: string; qty: string; unit_price_paise: number; line_total_paise: number }[];
  payments: { id: string; amount_paise: number; method: string; received_at: string }[];
};

export type Dashboard = {
  date: string;
  jobs_by_status: Record<'draft' | 'open' | 'in_progress' | 'ready', number>;
  jobs_created_today: number;
  delivered_today: number;
  dues_total_paise: number;
  dues_customers: number;
  low_stock_count: number;
  reminders_due_count: number;
  collected_paise_by_method: Record<string, number> | null;
  collected_total_paise: number | null;
  invoices_issued: number | null;
  recent_activity: { action: string; text: string; by: string | null; at: string; entity_type: string; entity_id: string | null; detail: any }[];
};

export type Grounded<T = string> = { value: T; evidence: string | null; source: 'heard' | 'parts_list' };

export type VoiceWorkItem = {
  kind: 'labour' | 'part';
  description: Grounded;
  matched_part_id: string | null;
  qty: Grounded | null;
  unit_price_paise: Grounded<number> | null;
  stock_qty?: string;
};

export type VoiceDraft = {
  id: string;
  status: 'awaiting_upload' | 'queued' | 'processing' | 'ready' | 'failed' | 'confirmed' | 'discarded';
  job_card_id: string | null;
  transcript: string | null;
  error_code: string | null;
  warnings: string[];
  draft: null | {
    vehicle: {
      reg_no: Grounded | null;
      make_model: (Grounded & { vehicle_model_id: number | null }) | null;
      matched_vehicle_id?: string;
      matched_customer?: { id: string; name: string | null; phone: string };
    };
    customer: { name: Grounded | null; phone: Grounded | null };
    odometer_km: Grounded | null;
    complaints: Grounded[];
    work_items: VoiceWorkItem[];
  };
};
