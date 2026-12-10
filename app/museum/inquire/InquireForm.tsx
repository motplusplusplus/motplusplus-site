"use client";

import { useState } from "react";
import Link from "next/link";
import { submitInquiry } from "@/lib/inquiry";
import { CONTACTS } from "@/lib/contacts";
import LangSwitch from "@/components/i18n/LangSwitch";
import { INQUIRE } from "@/lib/i18n/museumInquire";
import { MUSEUM } from "@/lib/i18n/museum";
import { localePath } from "@/lib/i18n/locale";

/** The hosting inquiry form, in one language (the page picks it; "en | vi" links to the other). */
export default function InquireForm({ lang }: { lang: "en" | "vi" }) {
  const t = INQUIRE[lang];

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [location, setLocation] = useState("");
  const [spaceType, setSpaceType] = useState("");
  const [numSpaces, setNumSpaces] = useState("");
  const [size, setSize] = useState("");
  const [climate, setClimate] = useState("");
  const [security, setSecurity] = useState("");
  const [light, setLight] = useState("");
  const [website, setWebsite] = useState("");
  const [message, setMessage] = useState("");
  const [submitted, setSubmitted] = useState(false);
  // true when the endpoint was unreachable and we fell back to opening mailto
  const [viaMailto, setViaMailto] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const spaceLabel = t.spaceTypes.find((s) => s.value === spaceType)?.label || spaceType;
    const sizeLabel = t.sizes.find((s) => s.value === size)?.label || size;
    const climateLabel = t.climateOptions.find((s) => s.value === climate)?.label || climate;
    const securityLabel = t.securityOptions.find((s) => s.value === security)?.label || security;
    const lightLabel = t.lightOptions.find((s) => s.value === light)?.label || light;

    // pre-built mailto used only if the capture endpoint is unreachable
    const subject = `+1 museum by any other name space inquiry: ${name}`;
    const body = [
      `${t.fields.name}: ${name}`,
      `${t.fields.email}: ${email}`,
      `${t.fields.location}: ${location}`,
      spaceType ? `${t.fields.spaceType}: ${spaceLabel}` : null,
      numSpaces ? `${t.fields.numSpaces}: ${numSpaces}` : null,
      size ? `${t.fields.size}: ${sizeLabel}` : null,
      climate ? `${t.fields.climate}: ${climateLabel}` : null,
      security ? `${t.fields.security}: ${securityLabel}` : null,
      light ? `${t.fields.light}: ${lightLabel}` : null,
      website ? `${t.fields.website}: ${website}` : null,
      message ? `\n${message}` : null,
    ].filter((line) => line !== null).join("\n");
    const mailtoHref = `mailto:${CONTACTS.museum}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

    // the Sanity `inquiry` schema's museum fields are locationName/locationId/
    // hostEmail only, so fold the structured space details into `message` so
    // nothing collected here is lost in the captured document.
    const detailLines = [
      `location: ${location}`,
      spaceType ? `space type: ${spaceLabel}` : null,
      numSpaces ? `number of spaces: ${numSpaces}` : null,
      size ? `approximate size: ${sizeLabel}` : null,
      climate ? `climate controlled: ${climateLabel}` : null,
      security ? `security: ${securityLabel}` : null,
      light ? `natural light: ${lightLabel}` : null,
      website ? `website: ${website}` : null,
    ].filter((line) => line !== null);
    const fullMessage = [message.trim(), message.trim() ? "" : null, ...detailLines]
      .filter((line) => line !== null)
      .join("\n");

    const ok = await submitInquiry({
      type: "museum",
      name,
      email,
      message: fullMessage,
      locationName: location,
    });

    if (!ok) {
      setViaMailto(true);
      window.location.href = mailtoHref;
    }

    setSubmitted(true);
  };

  const inputStyle = {
    width: "100%",
    border: "none",
    borderBottom: "1px solid #cccccc",
    padding: "12px 0",
    fontSize: "16px",
    fontWeight: 300,
    fontFamily: "inherit",
    background: "transparent",
    outline: "none",
    color: "#111111",
    appearance: "none" as const,
    borderRadius: 0,
  };

  const labelStyle = {
    fontSize: "11px",
    color: "#767676",
    letterSpacing: "0.08em",
    display: "block",
    marginBottom: "8px",
  };

  const fieldStyle = { marginBottom: "40px" };

  if (submitted) {
    return (
      <div style={{ maxWidth: "1400px", margin: "0 auto", padding: "64px 24px" }}>
        <div style={{ maxWidth: "640px" }}>
          <h1 style={{
            fontSize: "clamp(28px, 3.5vw, 48px)",
            fontWeight: 300, lineHeight: 1.1, letterSpacing: "-0.02em", marginBottom: "24px",
          }}>
            {t.successHeading}
          </h1>
          <p style={{ fontSize: "15px", color: "#666666", lineHeight: 1.8, maxWidth: "480px" }}>
            {viaMailto ? t.successMessage.replace("{email}", CONTACTS.museum) : t.successRecorded}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: "1400px", margin: "0 auto", padding: "64px 24px 96px" }}>
      <div style={{ maxWidth: "640px" }}>

        {/* breadcrumb + language switch */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "40px", gap: "16px" }}>
          <p style={{ fontSize: "12px", color: "#6e6a64", letterSpacing: "0.06em", margin: 0 }}>
            <Link href={localePath("/museum/", lang)} style={{ color: "#6e6a64" }}>+1 museum</Link>
            {" / "}
            {t.breadcrumb.replace(/^\+1 museum \/ /, "")}
          </p>
          <LangSwitch path="/museum/inquire/" locale={lang} t={MUSEUM[lang].lang} />
        </div>

        <h1 style={{
          fontSize: "clamp(28px, 3.5vw, 48px)",
          fontWeight: 300, lineHeight: 1.1, letterSpacing: "-0.02em", marginBottom: "16px",
        }}>
          {t.heading}
        </h1>
        <p style={{
          fontSize: "15px", color: "#666666", lineHeight: 1.8,
          marginBottom: "64px", maxWidth: "480px",
        }}>
          {t.intro}
        </p>

        <form onSubmit={handleSubmit}>

          {/* name */}
          <div style={fieldStyle}>
            <label style={labelStyle}>{t.fields.name}</label>
            <input type="text" value={name} onChange={(e) => setName(e.target.value)}
              required placeholder={t.fields.namePlaceholder} style={inputStyle} />
          </div>

          {/* email */}
          <div style={fieldStyle}>
            <label style={labelStyle}>{t.fields.email}</label>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)}
              required placeholder={t.fields.emailPlaceholder} style={inputStyle} />
          </div>

          {/* location */}
          <div style={fieldStyle}>
            <label style={labelStyle}>{t.fields.location}</label>
            <input type="text" value={location} onChange={(e) => setLocation(e.target.value)}
              required placeholder={t.fields.locationPlaceholder} style={inputStyle} />
          </div>

          {/* space type */}
          <div style={fieldStyle}>
            <label style={labelStyle}>{t.fields.spaceType} {t.optional}</label>
            <select value={spaceType} onChange={(e) => setSpaceType(e.target.value)}
              style={{ ...inputStyle, cursor: "pointer" }}>
              <option value="">{t.fields.spaceTypePlaceholder}</option>
              {t.spaceTypes.map((s) => (
                <option key={s.value} value={s.value}>{s.label}</option>
              ))}
            </select>
          </div>

          {/* number of spaces */}
          <div style={fieldStyle}>
            <label style={labelStyle}>{t.fields.numSpaces} {t.optional}</label>
            <input type="number" min="1" value={numSpaces} onChange={(e) => setNumSpaces(e.target.value)}
              placeholder={t.fields.numSpacesPlaceholder} style={inputStyle} />
          </div>

          {/* size */}
          <div style={fieldStyle}>
            <label style={labelStyle}>{t.fields.size} {t.optional}</label>
            <select value={size} onChange={(e) => setSize(e.target.value)}
              style={{ ...inputStyle, cursor: "pointer" }}>
              <option value="">{t.fields.sizePlaceholder}</option>
              {t.sizes.map((s) => (
                <option key={s.value} value={s.value}>{s.label}</option>
              ))}
            </select>
          </div>

          {/* climate */}
          <div style={fieldStyle}>
            <label style={labelStyle}>{t.fields.climate} {t.optional}</label>
            <select value={climate} onChange={(e) => setClimate(e.target.value)}
              style={{ ...inputStyle, cursor: "pointer" }}>
              <option value="">{t.fields.climatePlaceholder}</option>
              {t.climateOptions.map((s) => (
                <option key={s.value} value={s.value}>{s.label}</option>
              ))}
            </select>
          </div>

          {/* security */}
          <div style={fieldStyle}>
            <label style={labelStyle}>{t.fields.security} {t.optional}</label>
            <select value={security} onChange={(e) => setSecurity(e.target.value)}
              style={{ ...inputStyle, cursor: "pointer" }}>
              <option value="">{t.fields.securityPlaceholder}</option>
              {t.securityOptions.map((s) => (
                <option key={s.value} value={s.value}>{s.label}</option>
              ))}
            </select>
          </div>

          {/* natural light */}
          <div style={fieldStyle}>
            <label style={labelStyle}>{t.fields.light} {t.optional}</label>
            <select value={light} onChange={(e) => setLight(e.target.value)}
              style={{ ...inputStyle, cursor: "pointer" }}>
              <option value="">{t.fields.lightPlaceholder}</option>
              {t.lightOptions.map((s) => (
                <option key={s.value} value={s.value}>{s.label}</option>
              ))}
            </select>
          </div>

          {/* website */}
          <div style={fieldStyle}>
            <label style={labelStyle}>{t.fields.website}</label>
            <input type="url" value={website} onChange={(e) => setWebsite(e.target.value)}
              placeholder={t.fields.websitePlaceholder} style={inputStyle} />
          </div>

          {/* message */}
          <div style={fieldStyle}>
            <label style={labelStyle}>{t.fields.message}</label>
            <textarea value={message} onChange={(e) => setMessage(e.target.value)}
              rows={6} placeholder={t.fields.messagePlaceholder}
              style={{ ...inputStyle, resize: "vertical" }} />
          </div>

          <button
            type="submit"
            style={{
              fontSize: "15px",
              fontWeight: 400,
              color: "#ffffff",
              backgroundColor: "#111111",
              border: "none",
              padding: "16px 40px",
              cursor: "pointer",
              fontFamily: "inherit",
              display: "block",
              width: "100%",
            }}
          >
            {t.submit}
          </button>

        </form>
      </div>
    </div>
  );
}
