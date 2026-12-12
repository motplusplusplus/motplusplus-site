import { pageTitle } from "@/lib/og";
import type { Metadata } from "next";

export const metadata: Metadata = {
  ...pageTitle("about", "about MoT+++, an independent contemporary art organization and artist residency in Ho Chi Minh City."),
  alternates: { canonical: "https://motplusplusplus.com/about" },
};

export default function AboutPage() {
  return (
    <>
      <div style={{ maxWidth: "1400px", margin: "0 auto", padding: "72px 24px" }}>

        {/* heading */}
        <div style={{ maxWidth: "800px", marginBottom: "80px" }}>
          <h1
            style={{
              fontSize: "clamp(28px, 3.5vw, 48px)",
              fontWeight: 300,
              lineHeight: 1.1,
              letterSpacing: "-0.02em",
              marginBottom: "32px",
            }}
          >
            about MoT+++
          </h1>
          <p style={{ fontSize: "11px", color: "#767676", letterSpacing: "0.08em", marginBottom: "20px" }}>
            our ID
          </p>
          <p style={{ fontSize: "15px", lineHeight: 1.8, color: "#444444", marginBottom: "20px", maxWidth: "640px" }}>
            founded by <a href="/profiles/cam-xanh" style={{ color: "#444444", borderBottom: "1px solid #aaaaaa" }}>Cam Xanh</a> in 2015, MoT+++ is an independent artist-run contemporary art space in Saigon, Vietnam. our list of +1s activities is expanding as the organization continues to evolve.
          </p>
          <p style={{ fontSize: "15px", lineHeight: 1.8, color: "#444444", marginBottom: "20px", maxWidth: "640px" }}>
            in 2018 we co-founded a.Farm international art residency with Nguyen Art Foundation and Din Q. Lê (SANart).
          </p>
          <p style={{ fontSize: "15px", lineHeight: 1.8, color: "#444444", marginBottom: "28px", maxWidth: "640px" }}>
            born as a project space in 2015, our list of +1s activities is expanding as the space continues to grow and evolve its artistic and collaborative practices.
          </p>
          <a
            href="/contact"
            style={{ fontSize: "13px", color: "#111111", borderBottom: "1px solid #111111", paddingBottom: "1px" }}
          >
            contact →
          </a>
        </div>


        {/* programs */}
        <div
          style={{
            borderTop: "1px solid #e5e5e5",
            paddingTop: "48px",
            marginBottom: "80px",
          }}
        >
          <p style={{ fontSize: "11px", color: "#767676", letterSpacing: "0.08em", marginBottom: "32px" }}>
            programs
          </p>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))",
              gap: "32px",
            }}
          >
            {[
              { name: "+1 museum by any other name", href: "/museum" },
              { name: "+a.Farm", href: "/afarm" },
              { name: "+1 trash", href: "/trash" },
              { name: "+1 contemporary project", href: "/contemporary" },
              { name: "+1 nice place for experimentation", href: "/afarm" },
              { name: "+1 art advisory", href: "/advisory" },
              { name: "+1 residency", href: "/afarm" },
              { name: "MoTsound", href: "/sound" },
              { name: "+1 performance", href: "/performance" },
            ].map((p) => (
              <a
                key={p.name}
                href={p.href}
                style={{
                  display: "block",
                  padding: "24px",
                  border: "1px solid #e5e5e5",
                  fontSize: "15px",
                  fontWeight: 300,
                  color: "#111111",
                  lineHeight: 1.4,
                }}
              >
                {p.name}
              </a>
            ))}
          </div>
        </div>

        {/* people */}
        <div style={{ borderTop: "1px solid #e5e5e5", paddingTop: "48px", marginBottom: "80px" }}>
          <p style={{ fontSize: "11px", color: "#767676", letterSpacing: "0.08em", marginBottom: "32px" }}>
            people
          </p>
          <p style={{ fontSize: "15px", color: "#444444", lineHeight: 1.8, maxWidth: "560px", marginBottom: "16px" }}>
            founded by Cam Xanh, MoT+++ is from its inception an artist-run space, physical and non physical.
          </p>
          <p style={{ fontSize: "15px", color: "#444444", lineHeight: 1.8, maxWidth: "560px", marginBottom: "24px" }}>
            we are a team of artists, curators, and writers based in ho chi minh city. MoT+++ Collective supports our team.
          </p>
          <a
            href="/collective"
            style={{ fontSize: "13px", color: "#111111", borderBottom: "1px solid #111111", paddingBottom: "1px" }}
          >
            MoT+++ collective →
          </a>
        </div>

        {/* press */}
        <div style={{ borderTop: "1px solid #e5e5e5", paddingTop: "48px" }}>
          <p style={{ fontSize: "11px", color: "#767676", letterSpacing: "0.08em", marginBottom: "32px" }}>
            press
          </p>
          <a
            href="/press"
            style={{ fontSize: "13px", color: "#111111", borderBottom: "1px solid #111111", paddingBottom: "1px" }}
          >
            press archive →
          </a>
        </div>

      </div>
    </>
  );
}

