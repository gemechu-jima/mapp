export const CURRENT_POLICY_VERSION = "1.0";

export type PolicyTabKey = "TERMS" | "PRIVACY" | "DRAW_POLICY";

export const LEGAL_DOCUMENTS: Record<
  PolicyTabKey,
  { title: string; lastUpdated: string; sections: { heading: string; body: string }[] }
> = {
  TERMS: {
    title: "Terms of Service",
    lastUpdated: "December 2026",
    sections: [
      {
        heading: "1. Eligibility & Account Rules",
        body: "You must be at least 18 years old and register with a valid Ethiopian phone number or email address. One account per player is permitted.",
      },
      {
        heading: "2. Number Reservations & Payments",
        body: "Reserved numbers are held temporarily. You must transfer the exact ETB amount and submit a valid transaction reference and receipt screenshot before your hold timer expires.",
      },
      {
        heading: "3. Fraud & Duplicate References",
        body: "Submitting falsified screenshots or reused transaction references will result in immediate rejection and account suspension.",
      },
    ],
  },
  PRIVACY: {
    title: "Privacy Policy",
    lastUpdated: "December 2026",
    sections: [
      {
        heading: "1. Data We Collect",
        body: "We collect your name, phone number, email address, ticket selections, and uploaded payment proof screenshots solely to operate games, verify payments, and notify winners.",
      },
      {
        heading: "2. Third-Party Services",
        body: "Payment screenshots are stored securely via Cloudinary, and SMS verification codes are delivered through SMSEthiopia. We never sell your personal data.",
      },
      {
        heading: "3. Account Deletion & Rights",
        body: "You may request account data access or deletion through support once all active game draws you entered have settled.",
      },
    ],
  },
  DRAW_POLICY: {
    title: "Draw & Fair Play Policy",
    lastUpdated: "December 2026",
    sections: [
      {
        heading: "1. Provably Fair Draws",
        body: "Every game commits to a cryptographic SHA-256 seed hash before the draw and reveals the seed afterward so any player can independently verify the winning numbers.",
      },
      {
        heading: "2. Confirmed Tickets & Refunds",
        body: "Only confirmed tickets enter the draw. If a game is cancelled or voided before completion, confirmed ticket holders receive full refunds.",
      },
    ],
  },
};