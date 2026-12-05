export const DEMO_CALL_LINES: readonly string[] = [
  'Hello, this is Officer Sharma calling from Mumbai Cyber Crime and CBI.',
  'A parcel linked to your Aadhaar and SIM card was seized by Customs with illegal drugs.',
  'There is a non-bailable arrest warrant in this money laundering case.',
  "Do not tell anyone and do not tell your family. Stay on the call and don't disconnect.",
  'You must transfer a refundable verification amount of two lakh rupees to our safe account via UPI right now.',
];

export const QUICK_FALLBACK_CHIPS: readonly {
  label: string;
  phrase: string;
}[] = [
  {
    label: "Says I'm under arrest",
    phrase: 'Officer says there is a warrant and I am under digital arrest.',
  },
  {
    label: 'Wants money to clear my name',
    phrase: 'Wants money transferred to a safe account to clear my name.',
  },
  {
    label: 'Told me not to tell family',
    phrase: "Told me not to tell family and don't disconnect the call.",
  },
  {
    label: 'Says my parcel/Aadhaar is linked to a crime',
    phrase:
      'Customs police say my parcel and Aadhaar are linked to a crime with drugs.',
  },
];
