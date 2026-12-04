export type User = {
  public_id: string;
  email: string;
  full_name: string;
  phone_number: string | null;
  is_staff: boolean;
  staff_role: "owner" | "manager" | "staff" | "";
};

export type Address = {
  id: number;
  label: string;
  recipient_name: string;
  phone_number: string;
  line_1: string;
  line_2: string;
  city: string;
  state_or_province: string;
  postal_code: string;
  country_code: string;
  is_default: boolean;
};
