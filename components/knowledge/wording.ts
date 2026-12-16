import type { Industry } from "@/lib/industry";
import type { SourceType } from "@/lib/workspace";

/** A ready-made start for information most businesses of this kind need. */
export interface Starter {
  key: string;
  title: string;
  type: SourceType;
  body: string;
}

interface Wording {
  title: string;
  description: string;
  customers: string;
  empty: string;
  editorHint: string;
  contentPlaceholder: string;
  titlePlaceholder: string;
  uploadPlaceholder: string;
  uploadHint: string;
  test: { title: string; description: string; placeholder: string; nothing: string };
  notices: { description: string; titlePlaceholder: string; bodyLabel: string; bodyPlaceholder: string; timezone: string };
  /** Categories offered for new information; null means all of them. */
  types: SourceType[] | null;
  labels: Partial<Record<SourceType, string>>;
  starters: Starter[];
}

/** The same screen serves hotels and shops; only the words differ. */
export const WORDING: Record<Industry, Wording> = {
  hotel: {
    title: "Knowledge base",
    description: "Everything your assistant knows about the hotel. It answers guests only from what's here.",
    customers: "Guests",
    empty:
      "Add your rooms, policies, dining and FAQs. The more the assistant knows, the less it hands over to your team.",
    editorHint: "Write it the way you'd brief a new receptionist, or upload a PDF, Word or text file.",
    contentPlaceholder:
      "Breakfast is served 7:00–10:30 am in the Courtyard restaurant.\nIt's included in all room rates…",
    titlePlaceholder: "e.g. Breakfast and dining hours",
    uploadPlaceholder: "e.g. Room rates 2026",
    uploadHint: "Headings and tables are kept, so each room's row stays with its name.",
    test: {
      title: "Test it like a guest",
      description: "Type a question and see which passages the assistant would use to answer.",
      placeholder: "e.g. Is breakfast included? What time is check-out?",
      nothing: "Nothing in the knowledge base matches. The assistant would hand this to your team.",
    },
    notices: {
      description: "Temporary facts that override the knowledge base, like a closed pool or a festival menu.",
      titlePlaceholder: "e.g. Rooftop pool closed",
      bodyLabel: "What guests should be told",
      bodyPlaceholder: "The rooftop pool is closed for repairs. Guests can use the spa pool on the ground floor.",
      timezone: "the hotel's timezone",
    },
    types: null,
    labels: {},
    starters: [],
  },
  retail: {
    title: "Shop info",
    description:
      "Shipping, COD, exchange, payment and address. The assistant answers these questions only from what's here. Prices and stock come from Products.",
    customers: "Customers",
    empty: "Start with one of the topics above. Until then the assistant says it will check with you.",
    editorHint: "Write it the way you'd explain it to a customer, or upload a PDF, Word or text file.",
    contentPlaceholder: "We ship all over India. Delivery takes 4 to 6 days.\nShipping is free above ₹999…",
    titlePlaceholder: "e.g. Shipping and delivery",
    uploadPlaceholder: "e.g. Exchange policy",
    uploadHint: "Headings and tables are kept.",
    test: {
      title: "Test it like a customer",
      description: "Type a question and see what the assistant would use to answer.",
      placeholder: "e.g. COD hai kya? How many days for delivery?",
      nothing: "Nothing here matches. The assistant would say it will check with you.",
    },
    notices: {
      description: "Temporary facts that come before everything else, like a holiday or a delivery delay.",
      titlePlaceholder: "e.g. Closed for Pongal",
      bodyLabel: "What customers should be told",
      bodyPlaceholder: "The shop is closed for Pongal. Orders placed now are sent when we open again.",
      timezone: "the shop's timezone",
    },
    types: ["policies", "faq", "location", "profile", "other"],
    labels: { profile: "About the shop", location: "Address and hours" },
    starters: [
      {
        key: "shipping",
        title: "Shipping and delivery",
        type: "policies",
        body: "Where we ship: \nDelivery time: \nShipping charge: \nFree shipping above: \nHow customers track a parcel: ",
      },
      {
        key: "cod",
        title: "Cash on delivery (COD)",
        type: "policies",
        body: "Is COD available: \nExtra charge for COD: \nOrder limit for COD: \nPlaces without COD: ",
      },
      {
        key: "exchange",
        title: "Exchange and return",
        type: "policies",
        body: "Can customers exchange: \nCan customers return for a refund: \nWithin how many days: \nCondition of the product: \nWho pays the return shipping: ",
      },
      {
        key: "payment",
        title: "Payment",
        type: "policies",
        body: "Ways to pay: \nWhen to pay: \nWhat to send after paying: ",
      },
      {
        key: "address",
        title: "Shop address and hours",
        type: "location",
        body: "Address: \nOpen days: \nOpening hours: \nCan customers visit: \nPhone: ",
      },
    ],
  },
};
