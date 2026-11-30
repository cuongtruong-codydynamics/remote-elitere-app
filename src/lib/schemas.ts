import { z } from "zod";

// Validation for master-data forms (§6, §7, §9, §3). The ASP.NET API must
// enforce the same rules server-side; these only give fast client feedback.

export const US_TIME_ZONES = [
  { value: "America/New_York", label: "Eastern (ET)" },
  { value: "America/Chicago", label: "Central (CT)" },
  { value: "America/Denver", label: "Mountain (MT)" },
  { value: "America/Phoenix", label: "Arizona (MST)" },
  { value: "America/Los_Angeles", label: "Pacific (PT)" },
  { value: "America/Anchorage", label: "Alaska (AKT)" },
  { value: "Pacific/Honolulu", label: "Hawaii (HT)" },
] as const;

const TZ_VALUES = US_TIME_ZONES.map((t) => t.value) as [string, ...string[]];

const required = (label: string, max = 120) =>
  z.string().trim().min(1, `${label} is required`).max(max, `${label} must be ${max} characters or fewer`);

const phone = z
  .string()
  .trim()
  .regex(/^[\d\s()+.-]{7,20}$/, "Enter a valid phone number");

const usState = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z]{2}$/, "Use the 2-letter state code");

export const facilitySchema = z.object({
  name: required("Facility name"),
  address: required("Address", 200),
  city: required("City", 80),
  state: usState,
  zipCode: z.string().trim().regex(/^\d{5}(-\d{4})?$/, "Enter a 5-digit ZIP (or ZIP+4)"),
  timeZone: z.enum(TZ_VALUES, { message: "Select a time zone" }),
  contactName: required("Contact name", 100),
  contactPhone: phone,
  contactEmail: z.email("Enter a valid email"),
});
export type FacilityInput = z.infer<typeof facilitySchema>;

export const SCANNER_STATUSES = ["available", "in_use", "offline", "maintenance", "unavailable", "unknown"] as const;

export const scannerSchema = z.object({
  facilityId: z.string().min(1, "Select a facility"),
  name: required("Scanner name", 80),
  modality: z.enum(["MRI", "CT"]),
  manufacturer: required("Manufacturer", 80),
  model: required("Model", 80),
  serialNumber: required("Serial number", 60),
  softwareVersion: required("Software version", 40),
  kvmEndpointId: z.string(),
  operationalStatus: z.enum(SCANNER_STATUSES),
});
export type ScannerInput = z.infer<typeof scannerSchema>;

export const technologistSchema = z.object({
  employeeId: required("Employee ID", 30),
  firstName: required("First name", 60),
  lastName: required("Last name", 60),
  email: z.email("Enter a valid email"),
  phone,
  modality: z.enum(["MRI", "CT"]),
  certification: required("Certification", 80),
  licenseNumber: required("License number", 40),
  licenseState: usState,
  licenseExpiresOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Enter the expiry date"),
  supervisorId: z.string().min(1, "Select a supervisor"),
  facilityIds: z.array(z.string()).min(1, "Assign at least one facility"),
  employmentStatus: z.enum(["active", "on_leave", "terminated"]),
});
export type TechnologistInput = z.infer<typeof technologistSchema>;

export const userSchema = z
  .object({
    name: required("Name", 100),
    email: z.email("Enter a valid email"),
    role: z.enum(["administrator", "supervisor", "technologist", "facility_user"]),
    facilityIds: z.array(z.string()),
  })
  .refine((u) => u.role === "administrator" || u.facilityIds.length > 0, {
    path: ["facilityIds"],
    message: "Non-admin users need at least one facility",
  });
export type UserInput = z.infer<typeof userSchema>;

export const kvmEndpointSchema = z.object({
  label: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9][A-Z0-9-]{2,23}$/, "3–24 letters, digits or dashes (e.g. KVM-017)"),
  provider: z.literal("Mock"),
  supportsPreview: z.boolean(),
  /** Optional scanner to link right away ("" = leave unlinked). */
  scannerId: z.string(),
  notes: z.string().trim().max(300, "Keep notes under 300 characters"),
});
export type KvmEndpointInput = z.infer<typeof kvmEndpointSchema>;
