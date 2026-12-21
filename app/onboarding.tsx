"use client";

import { useEffect, useState } from "react";
import {
  ArrowRight,
  CalendarDays,
  Camera,
  Check,
  LoaderCircle,
  Shirt,
  Sparkles,
} from "lucide-react";
import type { Data } from "../lib/model";
import { CameraInput, small } from "./capture";

type Props = {
  data: Data;
  dark: boolean;
  save: (patch: Partial<Data>) => void;
  aiAllowed: boolean;
  setAI: (enabled: boolean) => Promise<void>;
  connectCalendar: () => Promise<void>;
  verifyCalendar: () => Promise<boolean>;
  finish: (addPieces: boolean) => void;
};

const steps = [
  "Meet Cher",
  "Your profile",
  "Your style",
  "AI privacy",
  "Try-on",
  "Calendar",
  "Your closet",
];

export function FirstRun({
  data,
  dark,
  save,
  aiAllowed,
  setAI,
  connectCalendar,
  verifyCalendar,
  finish,
}: Props) {
  const [step, setStep] = useState(data.onboardingProgress ?? 0);
  const [name, setName] = useState(data.name);
  const [age, setAge] = useState(data.age ?? "");
  const [gender, setGender] = useState(data.gender ?? "");
  const [style, setStyle] = useState("");
  const [photo, setPhoto] = useState(!!data.refs[0]);
  const [consentBusy, setConsentBusy] = useState(false);
  const [consentError, setConsentError] = useState("");
  const [calendarConnected, setCalendarConnected] = useState(false);
  const [calendarBusy, setCalendarBusy] = useState(false);
  const [calendarError, setCalendarError] = useState("");

  useEffect(() => {
    verifyCalendar()
      .then(setCalendarConnected)
      .catch(() => setCalendarConnected(false));
  }, []);

  async function addPhoto(files: File[]) {
    if (!files[0]) return;
    const reader = new FileReader();
    reader.onload = async () => {
      if (typeof reader.result !== "string") return;
      const refs = [...data.refs];
      refs[0] = await small(reader.result);
      save({ refs });
      setPhoto(true);
    };
    reader.readAsDataURL(files[0]);
  }

  function next() {
    const patch: Partial<Data> = {};
    if (step === 1) Object.assign(patch, { name: name.trim(), age, gender });
    if (step === 2 && style.trim())
      Object.assign(patch, {
        notes: [
          ...data.notes.filter((n) => n.source !== "Onboarding style"),
          { id: "onboarding-style", source: "Onboarding style", text: style.trim() },
        ],
      });
    const nextStep = Math.min(steps.length - 1, step + 1);
    save({ ...patch, onboardingProgress: nextStep });
    setStep(nextStep);
  }

  function skip() {
    save({
      ...(step === 1 ? { name: name.trim(), age, gender } : {}),
      onboardingProgress: Math.min(steps.length - 1, step + 1),
    });
    setStep((current) => Math.min(steps.length - 1, current + 1));
  }

  return (
    <main className={`first-run ${dark ? "dark" : ""}`}>
      <header className="first-run-head">
        <img src={dark ? "/clad-white.png" : "/clad-black.png"} alt="Clad" />
        <span>GETTING STARTED WITH CHER</span>
      </header>
      <div className="first-run-shell">
        <div className="first-run-progress" aria-label={`Step ${step + 1} of ${steps.length}`}>
          {steps.map((label, i) => (
            <div className={i <= step ? "done" : ""} key={label}>
              <span>{i < step ? <Check /> : i + 1}</span>
              <small>{label}</small>
            </div>
          ))}
        </div>
        <div className="first-run-chat">
          <div className="first-run-cher">
            <span className="first-run-sparkle"><Sparkles /></span>
            <div>
              <small>CHER · YOUR PERSONAL DIGITAL STYLIST</small>
              {step === 0 && <><h1>Let’s make getting dressed feel easy.</h1><p>I’ll get to know your style, help you build a digital closet, and put together looks from pieces you already own. We can do this one little step at a time.</p></>}
              {step === 1 && <><h1>First, tell me a little about you.</h1><p>What should I call you? Age and gender are optional; they can help me tailor fit and styling suggestions.</p></>}
              {step === 2 && <><h1>What feels like your style?</h1><p>Tell me what you love wearing, colors you reach for, and anything you’d rather avoid. You can change these notes any time.</p></>}
              {step === 3 && <><h1>How Cher uses AI</h1><p>Your selected provider receives relevant messages, style preferences and event details. Gemini identifies new clothing photos by default. For daily and requested try-ons, your try-on provider receives your body photo and selected pieces. If a try-on fails, Clad can retry with the other provider (Gemini or OpenAI). You can disable this in Models. Provider data policies apply.</p></>}
              {step === 4 && <><h1>Want to preview a look on you?</h1><p>Add a clear, full-body photo in fitted clothes, with your head and shoes in frame. With AI on, Cher can use it for daily previews and try-ons.</p></>}
              {step === 5 && <><h1>Let Cher plan around your day.</h1><p>Connect your Google Calendar to include upcoming events and dress codes in outfit suggestions. Clad reads events from your primary calendar and never changes them. You can connect now or do it later in Connectors.</p></>}
              {step === 6 && <><h1>Your closet starts with what you wear.</h1><p>Add a few favorite pieces now or explore Clad first. You can photograph items one by one, upload images, or use Closet Sprint to capture a batch.</p></>}
            </div>
          </div>

          {step === 1 && (
            <div className="first-run-form">
              <label>Your name<input autoFocus autoComplete="given-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="What should Cher call you?" /></label>
              <div className="first-run-two">
                <label>Age <small>optional</small><input inputMode="numeric" maxLength={3} value={age} onChange={(e) => /^\d{0,3}$/.test(e.target.value) && setAge(e.target.value)} placeholder="—" /></label>
                <label>Gender <small>optional</small><input value={gender} onChange={(e) => setGender(e.target.value)} placeholder="Add if you’d like" /></label>
              </div>
              <small>Your profile is saved on this device. You can edit it later in Settings.</small>
            </div>
          )}
          {step === 2 && (
            <div className="first-run-form">
              <label>Your style notes<textarea autoFocus value={style} onChange={(e) => setStyle(e.target.value)} placeholder="I like relaxed layers, earthy colors, and simple sneakers…" rows={3} /></label>
              <div className="first-run-chips">
                {["Comfort first", "Classic", "Colorful", "Minimal", "Streetwear", "Dressy"].map((v) => <button key={v} onClick={() => setStyle((current) => current ? `${current}, ${v.toLowerCase()}` : v)}>{v}</button>)}
              </div>
            </div>
          )}
          {step === 3 && (
            <div className="first-run-privacy">
              <Sparkles />
              <p><strong>AI processing is {aiAllowed ? "on" : "off"}</strong><br />Change this anytime in Settings → Models. You can turn off Gemini identification separately in Closet Sprint.</p>
            </div>
          )}
          {step === 4 && (
            <div className="first-run-photo">
              <div className="first-run-photo-mark"><Camera /></div>
              <div><strong>{photo ? "Photo saved on this device" : "A full-body photo is optional"}</strong><p>{photo ? "You can add more angles later from your profile settings." : "Good light and a plain background help virtual try-on look more natural."}</p></div>
              {!photo && <CameraInput body take={addPhoto} />}
              {photo && <span className="first-run-saved"><Check /> Saved locally</span>}
            </div>
          )}
          {step === 5 && (
            <div className="first-run-photo">
              <div className="first-run-photo-mark"><CalendarDays /></div>
              <div>
                <strong>{calendarConnected ? "Google Calendar is connected" : "Google Calendar is optional"}</strong>
                <p>{calendarConnected ? "Cher can use upcoming events when planning outfits." : "Read-only access to your primary calendar. You can disconnect any time in Connectors."}</p>
              </div>
              {!calendarConnected && (
                <button
                  className="first-run-next"
                  disabled={calendarBusy}
                  onClick={async () => {
                    setCalendarBusy(true);
                    setCalendarError("");
                    try {
                      await connectCalendar();
                    } catch (e) {
                      setCalendarError(e instanceof Error ? e.message : "Couldn’t connect Google Calendar. Try again from Connectors.");
                      setCalendarBusy(false);
                    }
                  }}
                >
                  {calendarBusy && <LoaderCircle className="first-run-spin" />}
                  Connect Google Calendar
                </button>
              )}
              {calendarConnected && <span className="first-run-saved"><Check /> Connected</span>}
            </div>
          )}
          {step === 6 && (
            <div className="first-run-privacy"><Shirt /><p><strong>Your wardrobe stays yours.</strong><br />Your closet, photos, and style notes are stored locally in this browser. You can make an encrypted backup from General settings.</p></div>
          )}

          <div className="first-run-actions">
            {step < 6 ? <>
              {step > 0 && step !== 3 && <button className="first-run-quiet" onClick={skip}>{step === 4 ? "I’ll do this later" : step === 5 ? "Connect later" : "Skip for now"}</button>}
              {step === 3 && (
                <button className="first-run-quiet" disabled={consentBusy} onClick={async () => {
                  setConsentBusy(true);
                  setConsentError("");
                  try { await setAI(!aiAllowed); }
                  catch { setConsentError("Couldn’t save that choice. Please try again."); }
                  finally { setConsentBusy(false); }
                }}>
                  {consentBusy && <LoaderCircle className="first-run-spin" />}
                  Turn AI {aiAllowed ? "off" : "on"}
                </button>
              )}
              {step !== 5 && <button className="first-run-next" disabled={consentBusy} onClick={next}>{step === 0 ? "Let’s begin" : step === 4 ? (photo ? "Continue" : "Continue without photo") : step === 3 ? (aiAllowed ? "Continue with AI on" : "Continue with AI off") : "Continue"}<ArrowRight /></button>}
              {step === 5 && calendarConnected && <button className="first-run-next" onClick={next}>Continue<ArrowRight /></button>}
            </> : <>
              <button className="first-run-next" onClick={() => finish(true)}><Camera /> Add my first pieces</button>
              <button className="first-run-quiet" onClick={() => finish(false)}>Explore Clad first</button>
            </>}
          </div>
          {(consentError || calendarError) && <p className="first-run-error" role="status">{consentError || calendarError}</p>}
          {step === 0 && <p className="first-run-foot">About 2 minutes · You can skip any step</p>}
        </div>
      </div>
    </main>
  );
}
