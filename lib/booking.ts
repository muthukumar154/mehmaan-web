/**
 * The guest booking form: shared by the /book/<token> page (opened from
 * WhatsApp or Instagram) and the form inside the website widget. The rules
 * mirror the API's `bookingFormSchema`; the API re-checks everything.
 */

export const BOOKING_LIMITS = {
  adults: { min: 1, max: 12 },
  children: { min: 0, max: 6 },
  rooms: { min: 1, max: 4 },
  childAge: { min: 0, max: 17 },
  specialRequests: 500,
} as const;

/** The widget's "Book a room" chip sends exactly this; it opens the form instead. */
export const BOOK_A_ROOM_VALUE = "I'd like to book a room";

export const PHONE_PATTERN = /^\+?[0-9]{10,13}$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface BookingFormValues {
  guestName: string;
  phone: string;
  email: string;
  checkIn: string;
  checkOut: string;
  adults: number;
  children: number;
  /** One per child; null until the guest picks an age. */
  childAges: Array<number | null>;
  rooms: number;
  specialRequests: string;
}

/** What the API accepts. */
export interface BookingFormPayload {
  guestName: string;
  phone: string;
  email: string;
  checkIn: string;
  checkOut: string;
  adults: number;
  children: number;
  childAges: number[];
  rooms: number;
  specialRequests?: string;
}

/** Field errors, plus `form` for a problem that is not about one field. */
export type BookingFormErrors = Partial<
  Record<keyof BookingFormValues | `childAges.${number}` | "form", string>
>;

export function emptyBookingForm(): BookingFormValues {
  return {
    guestName: "",
    phone: "",
    email: "",
    checkIn: "",
    checkOut: "",
    adults: 2,
    children: 0,
    childAges: [],
    rooms: 1,
    specialRequests: "",
  };
}

/** "Under 1" for 0, otherwise the age in years. */
export function childAgeLabel(age: number): string {
  return age === 0 ? "Under 1" : age === 1 ? "1 year" : `${age} years`;
}

export function range(min: number, max: number): number[] {
  return Array.from({ length: max - min + 1 }, (_, index) => min + index);
}

/** The day after an ISO date (YYYY-MM-DD), for the check-out minimum. */
export function nextDay(iso: string): string {
  const date = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return iso;
  date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString().slice(0, 10);
}

export function validateBookingForm(values: BookingFormValues, minCheckIn: string): BookingFormErrors {
  // In on-screen order: the first error is the field that gets focus.
  const errors: BookingFormErrors = {};
  if (!values.checkIn) errors.checkIn = "Choose your check-in date.";
  else if (values.checkIn < minCheckIn) errors.checkIn = "Check-in cannot be in the past.";
  if (!values.checkOut) errors.checkOut = "Choose your check-out date.";
  else if (values.checkIn && values.checkOut <= values.checkIn) {
    errors.checkOut = "Check-out must be after check-in.";
  }
  values.childAges.forEach((age, index) => {
    if (age === null) errors[`childAges.${index}`] = "Choose an age.";
  });
  if (values.guestName.trim().length < 2) errors.guestName = "Enter your full name.";
  if (!PHONE_PATTERN.test(values.phone.replace(/[\s-]/g, ""))) {
    errors.phone = "Enter 10–13 digits, with or without the country code.";
  }
  if (!EMAIL_PATTERN.test(values.email.trim())) errors.email = "Enter a valid email.";
  if (values.specialRequests.length > BOOKING_LIMITS.specialRequests) {
    errors.specialRequests = `Keep it under ${BOOKING_LIMITS.specialRequests} characters.`;
  }
  return errors;
}

export function toBookingPayload(values: BookingFormValues): BookingFormPayload {
  const specialRequests = values.specialRequests.trim();
  return {
    guestName: values.guestName.trim(),
    phone: values.phone.replace(/[\s-]/g, ""),
    email: values.email.trim(),
    checkIn: values.checkIn,
    checkOut: values.checkOut,
    adults: values.adults,
    children: values.children,
    childAges: values.childAges.map((age) => age ?? 0),
    rooms: values.rooms,
    ...(specialRequests ? { specialRequests } : {}),
  };
}

/** Field errors the API sent back (`issues: [{path, message}]`). */
export function apiFieldErrors(body: unknown): BookingFormErrors {
  const issues = (body as { issues?: Array<{ path?: string; message?: string }> } | null)?.issues;
  const errors: BookingFormErrors = {};
  for (const issue of issues ?? []) {
    if (issue.path && issue.message) errors[issue.path as keyof BookingFormErrors] = issue.message;
  }
  if (!Object.keys(errors).length) {
    const message = (body as { message?: unknown } | null)?.message;
    if (typeof message === "string" && message) errors.form = message;
  }
  return errors;
}
