# Specialty services (#923-#999)

One screen, **خدمات متخصصة / Specialty services** (`care-plus`), holds these features. Code: `app/modules/expansion/`, `backend/payment-gateway-service.js`, `firestore.rules`.

## How a result reaches a patient

1. The patient answers and chooses a verified doctor. Only the answers are saved.
2. A danger sign shows the ambulance number at once, before sending.
3. The doctor sees a draft worked out in their browser, with its source and limits.
4. The patient sees the result only after the doctor approves it. An approval cannot be edited.

Unknown answers stay unknown: they lead to "no level", never to "normal".

## Specialist sign-off

Medical modules are closed to patients until a specialist approves that version, as [DISEASE_MODULE_GUIDE.md](DISEASE_MODULE_GUIDE.md) requires. An administrator records the specialist's name and licence under **اعتماد الوحدات**. The rules check it too. Changing a module's questions or limits means a new version and a new approval.

## Status by task

| Tasks | Feature | What works | What it still needs |
| :--- | :--- | :--- | :--- |
| 923-926 | Heart risk with high blood pressure | Framingham 2008 office model | Cardiologist or internist sign-off |
| 927-930 | Obesity and metabolic risk | BMI, waist-to-height, metabolic syndrome, STOP-BANG | Sign-off |
| 931-934 | Nutrition and activity plan | The doctor writes and approves the plan | Sign-off |
| 935-942 | Lipids, coloured result | ATP III bands, pooled cohort equations, doctor's decision | Sign-off |
| 943-946 | Vein clot risk | Wells DVT and PE, Caprini | Sign-off |
| 947-950 | INR and D-dimer | Doctor's own range, alerts | Sign-off |
| 951-954 | Pulmonary fibrosis | FVC trend, GAP index | Sign-off |
| 955-958 | Chest CT | Doctor's reading of the report | An approved, validated model; none is connected |
| 959-962 | Online payment | Paymob service, signed callback; off without keys. Reported transfers confirmed by the doctor | Merchant account, server deployment, payment screen |
| 963-966 | Wallet | Entries, reversals, receipts, payouts | Commission rate and payout day set by the administration; tax e-invoice |
| 967-970 | Insurance | Printable request justified by the doctor | Contracts and access with insurers |
| 971-974 | Watches and devices | Apple Health file, Bluetooth oximeter and heart-rate strap | Sign-off for the readings form; live phone sync needs the native app |
| 975-978 | Home spirometer | CSV curve, FEV1 and FVC | Sign-off; a link per device maker |
| 979-982 | HL7 and FHIR | Reads R4 JSON and v2 ORU files in the browser | A hospital or lab connection |
| 983-985 | GCC | Ambulance number, currency, manual licence check | Sehhaty and NPHIES accreditation |
| 986-988 | Patients abroad | Review before travel | Agreements with hospitals |
| 989-991 | iOS and Android | App lock with fingerprint, face or phone lock | Push keys, store accounts, a Mac build |
| 992-994 | Offline | Emergency card, encrypted approved reports | - |
| 995-997 | Video visit | Direct WebRTC call between the two people | A TURN relay for restrictive networks |
| 998-999 | Prescription | Issued, printed, shared, cancelled | Licensed e-signature, pharmacy network |

## Data

| Collection | Who reads | Who writes |
| :--- | :--- | :--- |
| `expansion_records` | Patient, assigned verified doctor | Patient creates; doctor decides once |
| `expansion_prescriptions` | Same | Doctor issues from an approved request, may cancel |
| `expansion_ledger` | Doctor, platform administrator | Append only |
| `expansion_transfers` | Patient, doctor | Patient reports; doctor settles once |
| `video_sessions` | The two people | Deleted when the call ends |
| `regional_licences` | Doctor, administrator | Doctor sends; administrator decides |
| `payment_requests` | Server only | Server only |

Account export and deletion include these collections (`backend/privacy-service.js`).

## Settings for online payment

`PAYMOB_SECRET_KEY`, `PAYMOB_PUBLIC_KEY`, `PAYMOB_HMAC_SECRET`, and at least one of `PAYMOB_INTEGRATION_CARD`, `PAYMOB_INTEGRATION_WALLET`, `PAYMOB_INTEGRATION_FAWRY`. Callback address: `/api/payments/gateway/callback`.

## Sources

- D'Agostino et al., Circulation 2008;117:743-753. Goff et al., Circulation 2014;129:S49-S73. Both checked against the test values of the CVrisk R package.
- Alberti et al., Circulation 2009;120:1640-1645. Chung et al., Anesthesiology 2008;108:812-821.
- Wells et al., N Engl J Med 2003;349:1227-1235 and Thromb Haemost 2000;83:416-420. Caprini, Dis Mon 2005;51:70-78.
- Ley et al., Ann Intern Med 2012;156:684-691. Raghu et al., Am J Respir Crit Care Med 2022;205:e18-e47.

The specialist should confirm each limit against the original paper during sign-off.
