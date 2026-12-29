import { AccountProvider } from "../components/Account";
import type { ReactNode } from "react";
import "@fontsource-variable/geist";
import "@fontsource-variable/instrument-sans";
import "@fontsource-variable/dm-sans";
import "@fontsource/instrument-serif/latin-italic.css";
import "./globals.css";
import "./home.css";
import "./jobs.css";
import "./account.css";
import "./onboarding.css";
import "./studio.css";
import "./library.css";
import "./companies.css";
import "./agents.css";
import { Footer } from "../components/footer/Footer";
import { Header } from "../components/Header";

export const metadata = {
  title: "Fintech Jobs — Finance, fintech & crypto careers",
  description:
    "Find roles in finance, fintech and crypto around the world. Search employer listings, match your skills and apply directly.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <AccountProvider>
          <Header />
          {children}
          <Footer />
        </AccountProvider>
      </body>
    </html>
  );
}
