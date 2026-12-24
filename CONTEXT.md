# CaseScriptAI

Mental-health support app for India: an AI companion chat for anyone, plus paid one-on-one sessions with a licensed therapist, with AI-written summaries that only the therapist sees.

## People

**Guest**:
Someone using the app before signing up, limited to the Trial.
_Avoid_: Anonymous user, visitor

**Patient**:
A signed-up person who receives care. A Patient with an active Membership is a **Member**.
_Avoid_: Client, customer, user

**Guardian**:
The parent or lawful guardian who owns the account, gives consent and pays for a Patient under 18.
_Avoid_: Parent account

**Therapist**:
A licensed mental-health professional who holds Sessions and is the only person who reads a Patient's summaries and notes.
_Avoid_: Doctor, counsellor, provider

## AI support

**Companion Chat**:
Text conversation between a Patient or Guest and the AI. It supports people between Sessions; it is never presented as therapy.
_Avoid_: AI therapist, AI therapy, bot

**Trial**:
A Guest's one-time 15 minutes of Companion Chat, once per device, before signup is required.
_Avoid_: Free session

**Crisis Response**:
The fixed reply to any sign of self-harm or danger: helpline numbers (Tele-MANAS 14416, emergency 112) shown immediately, never behind login or payment, and a flag to the Therapist.
_Avoid_: Escalation, SOS

**Chat Summary**:
AI-written, templated summary of a Patient's Companion Chat, delivered to the Therapist before their first Session. Reports what the Patient said; does not diagnose.
_Avoid_: Behavioural report, intake form

## Sessions

**Session**:
A booked one-hour, one-on-one audio or video call between a Member and the Therapist, followed by a 15-minute **Buffer**.
_Avoid_: Appointment, meeting, call

**Availability**:
The Therapist's weekly recurring hours in India time, minus blocked dates.
_Avoid_: Schedule, calendar

**Slot**:
One bookable Session start time inside a Therapist's Availability. Patients see open Slots across all Therapists, soonest first, from one hour ahead up to 14 days ahead.

**Drop**:
A participant leaving a live Session for any reason other than the Therapist ending it, including a Patient pressing Leave. The Session clock pauses.
_Avoid_: Disconnect, hang-up

**End**:
The Therapist deliberately finishing a Session. Only the Therapist can End.
_Avoid_: Cut, hang up, close

**Interrupted Session**:
A Session nobody rejoined within the Buffer after a Drop.

**Leftover Time**:
Unused minutes of an Interrupted Session, whoever dropped, rounded up to 10, 20 or 30 minutes added to the next Session. Under 30 seconds is ignored; over 30 minutes becomes a Session Credit. The Therapist is paid the same flat fee per Session regardless of its length.

**Session Summary**:
AI-written, templated summary of a recorded Session, delivered to the Therapist after it Ends.
_Avoid_: SOAP note, transcript

**Therapist Note**:
The Therapist's own optional private note attached to a Session Summary.

**Patient Record**:
The PDF a Therapist sees for one Patient: the Chat Summary followed by every Session Summary, growing over time. A different Therapist sees it only if the Patient agrees when booking. Therapist Notes stay with the Therapist who wrote them.
_Avoid_: Case file, report

## Money

**Membership**:
A paid one-month plan: four Sessions plus up to 40 hours of Companion Chat, for ₹3,499.
_Avoid_: Subscription, tier, package

**Session Credit**:
A Session owed back to a Member, from an Interrupted Session or a Therapist cancellation. Never paid out as cash.

**Refund Window**:
The three days after payment when a Member gets a full refund, provided no Session has happened yet.
