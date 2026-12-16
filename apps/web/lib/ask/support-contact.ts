// The school's support contact, shown with every Ask Epicenter safety reply.
// Client-safe. ONE place to change it.
//
// PLACEHOLDER, TO BE FILLED BY INDUS: the name, phone and email of the school's
// wellbeing / counselling support contact. Until then `confirmed` is false and the
// card says the school will add it. Open question in docs/stage16/AGENT_D.md.
//
// The two public numbers are India's national ones. Indus should confirm them too:
// 112 is the national emergency number; Tele-MANAS (14416) is the Government of
// India's free mental-health helpline.
export const SUPPORT_CONTACT = {
  confirmed: false,
  name: "[PLACEHOLDER: Indus school wellbeing contact]",
  detail: "[PLACEHOLDER: phone / email / room, to be provided by Indus]",
  emergency: { label: "Emergency (India)", number: "112" },
  helpline: { label: "Tele-MANAS, free mental-health helpline", number: "14416" },
} as const;
